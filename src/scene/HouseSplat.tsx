import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { SparkRenderer, SplatMesh } from '@sparkjsdev/spark'
import { useStore } from '@/store'
import { homeAdapter, levels, roomBounds, roomById, rooms } from '@/adapters/home'
import type { HouseSnapshot, RoomLive } from '@/adapters/home'
import { homeSceneRect } from '@/lib/layout'
import { D, ease, motion } from '@/tokens/motion'
import { cubicBezier, lerp } from '@/lib/bezier'
import { anchorSlot, bumpAnchors, setAnchor } from './anchors'
import { Tween } from './tween'
import { lightDot } from './textures'
import { GOLD } from './shaders'

const easeLayout = cubicBezier(ease.layout)
const UP = new THREE.Vector3(0, 0, 1)
const gold = new THREE.Color(...GOLD)

interface Loaded {
  room: string
  /** bounds of this room's splat in house metres, once loaded */
  box: THREE.Box3 | null
  on: SplatMesh
  /** lights-off counterpart, when the room has one */
  off: SplatMesh | null
  /** 0 = off state shown, 1 = on; tweened on dur.state */
  lit: number
}

/**
 * Photoreal mode. Gaussian splats live in house metres (z up) and are rendered by Spark in a
 * second pass with a perspective camera, scissored to the Home panel's scene slot. The main
 * scene stays orthographic and pixel-aligned; this pass draws on top of it inside the slot.
 * Hotspots are device anchors projected through the same camera into the anchor bridge.
 *
 * Light state: a room with an `offFile` cross-fades between its two splats; otherwise lit
 * devices get an additive gold glow at their anchor. Shift-click inside the slot raycasts the
 * splat and reports the hit as a room-local anchor (dev pick tool, D-027).
 */
export function HouseSplat({ alphaRef }: { alphaRef: React.MutableRefObject<number> }) {
  const { gl, scene, camera, size } = useThree()
  const sub = useMemo(() => new THREE.Scene(), [])
  const cam = useMemo(() => {
    const c = new THREE.PerspectiveCamera(52, 1, 0.1, 300)
    c.up.copy(UP)
    return c
  }, [])
  const spark = useMemo(() => new SparkRenderer({ renderer: gl }), [gl])
  const loaded = useRef<Loaded[]>([])
  /** union bounds of every loaded splat, in house metres; drives the default framing */
  const bounds = useRef<THREE.Box3 | null>(null)
  const hotspots = useMemo(
    () =>
      rooms
        .filter((r) => r.splat)
        .flatMap((r) =>
          r.devices.map((d) => ({
            id: d.id,
            room: r.id,
            kind: d.kind,
            pos: new THREE.Vector3(r.origin[0] + d.anchor[0], r.origin[1] + d.anchor[1], levels[r.floor].elevation + d.anchor[2]),
            slot: anchorSlot(`hotspot:${d.id}`),
          })),
        ),
    [],
  )
  /** glow sprites for lights in rooms without an off-file */
  const glows = useMemo(() => {
    const tex = lightDot()
    return hotspots
      .filter((h) => h.kind === 'light' && !roomById[h.room]?.splat?.offFile)
      .map((h) => {
        const mat = new THREE.SpriteMaterial({ map: tex, color: gold, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })
        const sprite = new THREE.Sprite(mat)
        sprite.position.copy(h.pos)
        sprite.scale.setScalar(0.9)
        return { id: h.id, room: h.room, sprite, mat, a: 0 }
      })
  }, [hotspots])
  const orbit = useRef({ yaw: 0.6, from: { x: 0, y: 0, z: 0, d: 20 }, to: { x: 0, y: 0, z: 0, d: 20 }, tw: new Tween(1), target: null as string | null, framed: false })
  const replay = useRef<{ t: number; snap: HouseSnapshot | null }>({ t: NaN, snap: null })
  const tmp = useMemo(() => new THREE.Vector3(), [])
  const raycaster = useMemo(() => new THREE.Raycaster(), [])

  // load every room that has a splat file (plus its off-file), add glows
  useEffect(() => {
    sub.add(spark)
    for (const g of glows) sub.add(g.sprite)
    const withSplat = rooms.filter((r) => r.splat)
    const st = useStore.getState()
    if (withSplat.length === 0) {
      st.patch('splat', { status: 'missing', file: null, count: 0 })
      return () => {
        for (const g of glows) sub.remove(g.sprite)
        sub.remove(spark)
      }
    }
    st.patch('splat', { status: 'loading', file: withSplat.map((r) => r.splat!.file).join(', '), count: 0 })
    const expected = withSplat.reduce((n, r) => n + (r.splat!.offFile ? 2 : 1), 0)
    let done = 0
    let count = 0
    let cancelled = false // StrictMode mounts twice in dev; a cancelled run must not report

    const make = (r: (typeof withSplat)[number], file: string, primary: boolean) => {
      const mesh = new SplatMesh({
        url: `/splats/${file}`,
        raycastable: true,
        onLoad: (m) => {
          if (cancelled) return
          done++
          if (primary) {
            count += m.numSplats
            // per-splat bounds from a sample of centres, trimmed to the 5–95 % range per axis so a
            // few stray points do not blow up the framing
            const stride = Math.max(1, Math.floor(m.numSplats / 20000))
            const xs: number[] = []
            const ys: number[] = []
            const zs: number[] = []
            const v = new THREE.Vector3()
            m.updateMatrixWorld(true)
            m.forEachSplat((i, center) => {
              if (i % stride) return
              v.copy(center).applyMatrix4(m.matrixWorld)
              xs.push(v.x)
              ys.push(v.y)
              zs.push(v.z)
            })
            const q = (arr: number[], f: number) => {
              const a = [...arr].sort((p, q2) => p - q2)
              return a[Math.min(a.length - 1, Math.floor(f * a.length))] ?? 0
            }
            const box = new THREE.Box3(new THREE.Vector3(q(xs, 0.05), q(ys, 0.05), q(zs, 0.05)), new THREE.Vector3(q(xs, 0.95), q(ys, 0.95), q(zs, 0.95)))
            const entry = loaded.current.find((l) => l.on === m)
            if (entry) entry.box = box
            bounds.current = (bounds.current ?? new THREE.Box3()).union(box)
          }
          useStore.getState().patch('splat', { status: done === expected ? 'ready' : 'loading', count })
        },
      })
      mesh.matrixAutoUpdate = false
      mesh.matrix.fromArray(r.splat!.transform)
      mesh.matrixWorldNeedsUpdate = true
      mesh.opacity = 0
      sub.add(mesh)
      ;(mesh as unknown as { initialized?: Promise<unknown> }).initialized?.catch?.(() => {
        if (!cancelled) useStore.getState().patch('splat', { status: 'missing' })
      })
      return mesh
    }
    for (const r of withSplat) {
      loaded.current.push({ room: r.id, box: null, on: make(r, r.splat!.file, true), off: r.splat!.offFile ? make(r, r.splat!.offFile, false) : null, lit: 1 })
    }
    return () => {
      cancelled = true
      for (const l of loaded.current) {
        sub.remove(l.on)
        if (l.off) sub.remove(l.off)
      }
      loaded.current = []
      for (const g of glows) sub.remove(g.sprite)
      sub.remove(spark)
    }
  }, [sub, spark, glows])

  // dev pick tool: shift-click in the slot → room-local anchor in the console, clipboard and store
  useEffect(() => {
    const el = gl.domElement
    const onDown = (e: PointerEvent) => {
      if (!e.shiftKey) return
      const s = useStore.getState()
      if (s.scene.type !== 'house.splat' || s.splat.status !== 'ready') return
      const rect = homeSceneRect(s.viewport.w, s.viewport.h)
      const nx = ((e.clientX - rect.x) / rect.w) * 2 - 1
      const ny = -(((e.clientY - rect.y) / rect.h) * 2 - 1)
      if (Math.abs(nx) > 1 || Math.abs(ny) > 1) return
      raycaster.setFromCamera(new THREE.Vector2(nx, ny), cam)
      const hits = raycaster.intersectObjects(
        loaded.current.map((l) => l.on),
        false,
      )
      const hit = hits[0]
      if (!hit) return
      const p = hit.point
      // which room footprint contains the hit in plan? fall back to the splat's own room
      const owner =
        rooms.find((r) => {
          const b = roomBounds(r)
          return p.x >= b.minX && p.x <= b.maxX && p.y >= b.minY && p.y <= b.maxY && r.floor !== 'exterior'
        }) ?? roomById[loaded.current.find((l) => l.on === hit.object)?.room ?? '']
      if (!owner) return
      const anchor = [p.x - owner.origin[0], p.y - owner.origin[1], p.z - levels[owner.floor].elevation].map((v) => Math.round(v * 100) / 100)
      const text = `${owner.id} anchor [${anchor.join(', ')}]`
      console.info('[helm pick]', text, { house: [p.x, p.y, p.z] })
      void navigator.clipboard?.writeText(JSON.stringify({ room: owner.id, anchor })).catch(() => {})
      useStore.getState().patch('splat', { lastPick: text })
      e.preventDefault()
    }
    el.addEventListener('pointerdown', onDown)
    return () => el.removeEventListener('pointerdown', onDown)
  }, [gl, cam, raycaster])

  // default framing: the largest loaded splat; a focused room frames its own splat if it has
  // one, else its footprint. Framing the union of far-apart partial scans shrinks them all.
  const frameBox = (b: THREE.Box3) => {
    const c = b.getCenter(new THREE.Vector3())
    const size = b.getSize(new THREE.Vector3())
    const span = Math.max(size.x, size.y, size.z * 1.6)
    return { x: c.x, y: c.y, z: Math.min(c.z, b.min.z + 1.2), d: Math.max(4, span * 1.05) }
  }
  const frameFor = (target: string | null) => {
    const withBox = loaded.current.filter((l) => l.box)
    if (target) {
      const own = withBox.find((l) => l.room === target)
      if (own?.box) return frameBox(own.box)
    } else if (withBox.length) {
      const largest = withBox.reduce((a, b) => (a.on.numSplats >= b.on.numSplats ? a : b))
      return frameBox(largest.box!)
    }
    const list = target && roomById[target] ? [roomById[target]!] : rooms.filter((r) => r.splat)
    const set = list.length ? list : rooms.filter((r) => r.floor === 'main')
    const bs = set.map(roomBounds)
    const minX = Math.min(...bs.map((b) => b.minX))
    const maxX = Math.max(...bs.map((b) => b.maxX))
    const minY = Math.min(...bs.map((b) => b.minY))
    const maxY = Math.max(...bs.map((b) => b.maxY))
    const span = Math.max(maxX - minX, maxY - minY)
    const zc = set[0] ? levels[set[0].floor].elevation + 1.2 : 1.2
    return { x: (minX + maxX) / 2, y: (minY + maxY) / 2, z: zc, d: Math.max(6, span * 1.15) }
  }

  useFrame((_, dt) => {
    const s = useStore.getState()
    const alpha = alphaRef.current
    const active = alpha > 0.002 && s.splat.status !== 'missing'

    // the splat pass takes over rendering for the whole canvas (R3F disables its own when a
    // positive-priority subscriber exists), so draw the main scene first
    gl.render(scene, camera)
    if (!active) {
      for (const h of hotspots) setAnchor(h.slot, 0, 0, -1)
      return
    }

    // camera: slow drift around the framed set, fly to a focused room on dur.layout
    const o = orbit.current
    if (s.splat.status === 'ready' && !o.framed) {
      o.framed = true
      o.from = { ...o.to }
      o.to = frameFor(s.scene.target)
      o.tw.value = 0
    }
    if (s.scene.target !== o.target) {
      o.target = s.scene.target
      o.from = { ...o.to }
      o.to = frameFor(o.target)
      o.tw.value = 0
    }
    const p = easeLayout(o.tw.step(1, dt * 1000, D('layout')))
    const fx = lerp(o.from.x, o.to.x, p)
    const fy = lerp(o.from.y, o.to.y, p)
    const fz = lerp(o.from.z, o.to.z, p)
    const fd = lerp(o.from.d, o.to.d, p)
    if (!motion.reduced) o.yaw += dt * 0.04
    const elev = 0.42
    cam.position.set(fx + Math.cos(o.yaw) * fd * Math.cos(elev), fy + Math.sin(o.yaw) * fd * Math.cos(elev), fz + fd * Math.sin(elev))
    cam.lookAt(fx, fy, fz)

    // light state: live or replay, same source as the schematic
    let roomState: Map<string, RoomLive> = new Map(s.home.rooms.map((r) => [r.id, r]))
    const t = s.scene.timeline
    if (!Number.isNaN(t)) {
      if (replay.current.t !== t) replay.current = { t, snap: homeAdapter.at(t) }
      roomState = new Map(replay.current.snap!.rooms.map((r) => [r.id, r]))
    }
    const rate = (dt * 1000) / D('state')
    for (const l of loaded.current) {
      const want = roomState.get(l.room)?.lightsOn ? 1 : 0
      l.lit += Math.sign(want - l.lit) * Math.min(Math.abs(want - l.lit), rate)
      if (l.off) {
        l.on.opacity = alpha * l.lit
        l.off.opacity = alpha * (1 - l.lit)
      } else {
        l.on.opacity = alpha
      }
    }
    for (const g of glows) {
      const on = roomState.get(g.room)?.lights[g.id] ?? false
      const want = on ? 0.85 : 0
      g.a += Math.sign(want - g.a) * Math.min(Math.abs(want - g.a), rate)
      g.mat.opacity = g.a * alpha
      g.sprite.visible = g.a > 0.01
    }

    const { w, h } = s.viewport
    const rect = homeSceneRect(w, h)
    const dpr = gl.getPixelRatio()
    cam.aspect = rect.w / rect.h
    cam.updateProjectionMatrix()

    gl.autoClear = false
    gl.setScissorTest(true)
    gl.setScissor(rect.x * dpr, (h - rect.y - rect.h) * dpr, rect.w * dpr, rect.h * dpr)
    gl.setViewport(rect.x * dpr, (h - rect.y - rect.h) * dpr, rect.w * dpr, rect.h * dpr)
    gl.render(sub, cam)
    gl.setScissorTest(false)
    gl.setViewport(0, 0, size.width * dpr, size.height * dpr)
    gl.autoClear = true

    // hotspots → anchor bridge, in CSS px of the viewport
    for (const hs of hotspots) {
      tmp.copy(hs.pos).project(cam)
      const inside = tmp.z > -1 && tmp.z < 1 && Math.abs(tmp.x) < 1 && Math.abs(tmp.y) < 1
      const vis = inside && (!s.scene.target || s.scene.target === hs.room)
      setAnchor(hs.slot, rect.x + ((tmp.x + 1) / 2) * rect.w, rect.y + ((1 - tmp.y) / 2) * rect.h, vis ? alpha : -1)
    }
    bumpAnchors()
  }, 1)

  return null
}
