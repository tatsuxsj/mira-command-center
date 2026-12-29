import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useStore } from '@/store'
import { homeAdapter, levels, rooms, roomBounds, houseBounds } from '@/adapters/home'
import type { HouseSnapshot, Room, RoomLive } from '@/adapters/home'
import { homeSceneRect } from '@/lib/layout'
import { D, ease, loop, motion } from '@/tokens/motion'
import { cubicBezier, lerp } from '@/lib/bezier'
import { GOLD, TEAL } from './shaders'
import { toWorld } from './coords'
import { Tween } from './tween'
import { anchorSlot, bumpAnchors, setAnchor } from './anchors'

const ELEV = (35 * Math.PI) / 180 // camera elevation
const TILT = -(Math.PI / 2 - ELEV)
const SPIN = Math.PI / 4
/**
 * The lower level is drawn as a second plate beside the main floor, not stacked under it:
 * in this projection a stacked lower level needs a 13 m gap before it stops overlapping the
 * front rooms, which would shrink everything. Side by side keeps both legible (D-021).
 */
const mainB = houseBounds('main')
const lowerB = houseBounds('lower')
const LOWER_DX = mainB.minX - 3 - lowerB.maxX
const LOWER_DZ = -1.0
const WALL = 0.42 // cutaway wall height as a fraction of room height
const Z_BASE = -400
const easeLayout = cubicBezier(ease.layout)

const teal = new THREE.Color(...TEAL)
const gold = new THREE.Color(...GOLD)
const amber = new THREE.Color('#F2B05E')

interface RoomNode {
  room: Room
  group: THREE.Group
  floor: THREE.Mesh<THREE.ShapeGeometry, THREE.MeshBasicMaterial>
  walls: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>
  edges: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>
  lights: { id: string; sprite: THREE.Sprite }[]
  center: THREE.Vector3
  anchor: number
}

function offsetOf(room: Room): [number, number, number] {
  if (room.floor === 'lower') return [LOWER_DX, 0, LOWER_DZ]
  return [0, 0, levels[room.floor].elevation]
}

let dotTexture: THREE.Texture | null = null
function lightDot(): THREE.Texture {
  if (dotTexture) return dotTexture
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const ctx = c.getContext('2d')!
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.35, 'rgba(255,255,255,0.9)')
  g.addColorStop(0.6, 'rgba(255,255,255,0.25)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 64, 64)
  dotTexture = new THREE.CanvasTexture(c)
  return dotTexture
}

function buildRoom(room: Room): RoomNode {
  const [dx, dy, z0] = offsetOf(room)
  const shape = new THREE.Shape(room.footprint.map(([x, y]) => new THREE.Vector2(x, y)))
  const floorGeo = new THREE.ShapeGeometry(shape)
  const floorMat = new THREE.MeshBasicMaterial({ color: teal, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide })
  const floor = new THREE.Mesh(floorGeo, floorMat)
  floor.position.z = 0.01

  // walls: one quad per footprint edge, cutaway height
  const h = room.floor === 'exterior' ? 0 : room.height * WALL
  const pos: number[] = []
  const edge: number[] = []
  const n = room.footprint.length
  for (let i = 0; i < n; i++) {
    const [ax, ay] = room.footprint[i]!
    const [bx, by] = room.footprint[(i + 1) % n]!
    if (h > 0) {
      pos.push(ax, ay, 0, bx, by, 0, bx, by, h, ax, ay, 0, bx, by, h, ax, ay, h)
      edge.push(ax, ay, h, bx, by, h, ax, ay, 0, ax, ay, h)
    }
    edge.push(ax, ay, 0, bx, by, 0)
  }
  const wallGeo = new THREE.BufferGeometry()
  wallGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  const wallMat = new THREE.MeshBasicMaterial({ color: teal, transparent: true, opacity: 0.06, depthWrite: false, side: THREE.DoubleSide })
  const walls = new THREE.Mesh(wallGeo, wallMat)
  const edgeGeo = new THREE.BufferGeometry()
  edgeGeo.setAttribute('position', new THREE.Float32BufferAttribute(edge, 3))
  const edgeMat = new THREE.LineBasicMaterial({ color: teal, transparent: true, opacity: 0.45, depthWrite: false })
  const edges = new THREE.LineSegments(edgeGeo, edgeMat)

  const group = new THREE.Group()
  group.position.set(room.origin[0] + dx, room.origin[1] + dy, z0)
  group.add(floor, walls, edges)

  const lights = room.devices
    .filter((d) => d.kind === 'light')
    .map((d) => {
      const mat = new THREE.SpriteMaterial({ map: lightDot(), color: gold, transparent: true, opacity: 0.25, depthWrite: false })
      const sprite = new THREE.Sprite(mat)
      sprite.position.set(d.anchor[0], d.anchor[1], Math.min(d.anchor[2], h > 0 ? room.height * WALL + 0.2 : 0.2))
      sprite.scale.setScalar(0.42)
      group.add(sprite)
      return { id: d.id, sprite }
    })

  const b = roomBounds(room)
  const center = new THREE.Vector3((b.minX + b.maxX) / 2 + dx, (b.minY + b.maxY) / 2 + dy, z0 + 0.05)
  return { room, group, floor, walls, edges, lights, center, anchor: anchorSlot(`room:${room.id}`) }
}

function StairLink() {
  const geo = useMemo(() => {
    const stair = rooms.find((r) => r.id === 'downstairs-stairwell')
    if (!stair) return null
    const b = roomBounds(stair)
    const cx = (b.minX + b.maxX) / 2
    const cy = (b.minY + b.maxY) / 2
    const pts: number[] = []
    // dashed straight run from the main-floor stair head to the lower plate's stairwell
    const x0 = cx
    const x1 = cx + LOWER_DX
    const n = 18
    for (let i = 0; i < n; i += 2) {
      const a = i / n
      const bq = (i + 1) / n
      pts.push(lerp(x0, x1, a), cy, lerp(0.05, LOWER_DZ + 0.05, a), lerp(x0, x1, bq), cy, lerp(0.05, LOWER_DZ + 0.05, bq))
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
    return g
  }, [])
  if (!geo) return null
  return (
    <lineSegments geometry={geo}>
      <lineBasicMaterial color={gold} transparent opacity={0.35} depthWrite={false} />
    </lineSegments>
  )
}

/**
 * Generated cutaway isometric of the house. Lives in the world canvas; the Home panel leaves a
 * transparent slot for it. Fit and fly-in are transforms on one group (the camera never moves).
 */
export function HouseSchematic({ alphaRef }: { alphaRef: React.MutableRefObject<number> }) {
  const house = useRef<THREE.Group>(null)
  const scan = useRef<THREE.Mesh>(null)
  const { camera, size } = useThree()
  const nodes = useMemo(() => rooms.map(buildRoom), [])
  const fit = useRef<{ scale: number; center: THREE.Vector3; box: THREE.Box3 } | null>(null)
  const focusTween = useRef(new Tween(0))
  const from = useRef({ x: 0, y: 0, s: 1 })
  const to = useRef({ x: 0, y: 0, s: 1 })
  const cur = useRef({ x: 0, y: 0, s: 1 })
  const lastTarget = useRef<string | null>(null)
  const replay = useRef<{ t: number; snap: HouseSnapshot | null }>({ t: NaN, snap: null })
  const roomDim = useRef(new Map<string, number>())
  const tmp = useMemo(() => new THREE.Vector3(), [])

  // mount geometry once
  useEffect(() => {
    const g = house.current!
    for (const n of nodes) g.add(n.group)
    g.rotation.set(TILT, 0, SPIN)
    g.updateMatrixWorld(true)
    const box = new THREE.Box3().setFromObject(g)
    fit.current = { scale: 1, center: box.getCenter(new THREE.Vector3()), box }
    return () => {
      for (const n of nodes) g.remove(n.group)
    }
  }, [nodes])

  const liveRooms = useStore((s) => s.home.rooms)
  const liveMap = useMemo(() => new Map(liveRooms.map((r) => [r.id, r])), [liveRooms])

  const setClick = (id: string) => {
    const st = useStore.getState()
    st.focusScene(st.scene.target === id ? null : id)
  }

  useFrame((state, dt) => {
    const g = house.current
    const f = fit.current
    if (!g || !f) return
    const s = useStore.getState()
    const { w, h } = s.viewport
    const rect = homeSceneRect(w, h)
    const alpha = alphaRef.current
    g.visible = alpha > 0.002

    // base fit: whole house inside the scene slot
    const bw = f.box.max.x - f.box.min.x
    const bh = f.box.max.y - f.box.min.y
    const s0 = Math.min(rect.w / bw, rect.h / bh) * 0.92
    const [cx, cy] = toWorld(rect.x + rect.w / 2, rect.y + rect.h / 2, w, h)
    const basePos = { x: cx - f.center.x * s0, y: cy - f.center.y * s0, s: s0 }

    // focus target
    const target = s.scene.target
    let goal = basePos
    const node = target ? nodes.find((n) => n.room.id === target) : undefined
    if (node) {
      const s1 = s0 * 1.6
      // room centre in rotated (unscaled) house space
      tmp.copy(node.center).applyEuler(g.rotation)
      goal = { x: cx - tmp.x * s1, y: cy - tmp.y * s1 - rect.h * 0.04, s: s1 }
    }
    if (target !== lastTarget.current) {
      from.current = { ...cur.current }
      to.current = goal
      focusTween.current.value = 0
      lastTarget.current = target
    } else {
      to.current = goal
    }
    const p = easeLayout(focusTween.current.step(1, dt * 1000, D('layout')))
    cur.current = {
      x: lerp(from.current.x, to.current.x, p),
      y: lerp(from.current.y, to.current.y, p),
      s: lerp(from.current.s, to.current.s, p),
    }
    g.position.set(cur.current.x, cur.current.y, Z_BASE)
    g.scale.setScalar(cur.current.s)

    // which snapshot to draw: live, or replay at timeline
    let snapRooms: Map<string, RoomLive> = liveMap
    const t = s.scene.timeline
    if (!Number.isNaN(t)) {
      if (replay.current.t !== t) replay.current = { t, snap: homeAdapter.at(t) }
      snapRooms = new Map(replay.current.snap!.rooms.map((r) => [r.id, r]))
    }

    // per-room appearance
    const time = state.clock.elapsedTime
    const dimRate = (dt * 1000) / D('state')
    for (const n of nodes) {
      const live = snapRooms.get(n.room.id)
      const lit = live?.lightsOn ?? false
      const selected = target === n.room.id
      const wantDim = target && !selected ? 0.3 : 1
      const prev = roomDim.current.get(n.room.id) ?? 1
      const dim = prev + Math.sign(wantDim - prev) * Math.min(Math.abs(wantDim - prev), dimRate)
      roomDim.current.set(n.room.id, dim)
      const a = alpha * dim

      const isExterior = n.room.floor === 'exterior'
      n.floor.material.color.copy(lit ? gold : teal)
      const occupiedPulse = live?.occupied && !motion.reduced ? 0.03 * Math.sin(time * 2.2) : 0
      n.floor.material.opacity = (isExterior ? 0.03 : lit ? 0.26 : 0.1) * a + occupiedPulse * a + (selected ? 0.08 : 0)
      n.walls.material.opacity = 0.06 * a + (selected ? 0.05 : 0)
      n.edges.material.color.copy(selected ? gold : n.room.id === 'garage' && s.home.alerts.some((al) => al.room === 'garage') ? amber : teal)
      n.edges.material.opacity = (selected ? 0.95 : isExterior ? 0.14 : n.room.floor === 'lower' ? 0.36 : 0.45) * a
      for (const l of n.lights) {
        const on = live?.lights[l.id] ?? false
        l.sprite.material.opacity = (on ? 0.95 : 0.18) * a
        l.sprite.scale.setScalar(on ? 0.5 : 0.3)
      }

      // anchor: room centre projected to CSS px
      g.localToWorld(tmp.copy(n.center)) // centre is in house space
      tmp.project(camera)
      const px = ((tmp.x + 1) / 2) * size.width
      const py = ((1 - tmp.y) / 2) * size.height
      setAnchor(n.anchor, px, py, g.visible ? dim * alpha : -1)
    }
    bumpAnchors()

    // scan sweep across the house, along local y
    if (scan.current) {
      const sm = scan.current.material as THREE.MeshBasicMaterial
      if (motion.reduced) {
        scan.current.visible = false
      } else {
        scan.current.visible = true
        const span = mainB.maxY - mainB.minY + 2
        const yy = mainB.minY - 1 + ((time / loop.scan) % 1) * span
        scan.current.position.set((mainB.minX + mainB.maxX) / 2, yy, 0.05)
        sm.opacity = 0.16 * alpha * (1 - Math.abs(((time / loop.scan) % 1) * 2 - 1) * 0.6)
      }
    }
  })

  return (
    <group ref={house} position={[0, 0, Z_BASE]}>
      {/* pick targets: one transparent plane per room floor, in room-local coordinates */}
      {nodes.map((n) => (
        <group key={n.room.id} position={[n.room.origin[0] + offsetOf(n.room)[0], n.room.origin[1] + offsetOf(n.room)[1], offsetOf(n.room)[2] + 0.02]}>
          <mesh
            geometry={n.floor.geometry}
            onClick={(e) => {
              e.stopPropagation()
              setClick(n.room.id)
            }}
            onPointerOver={() => (document.body.style.cursor = 'pointer')}
            onPointerOut={() => (document.body.style.cursor = '')}
          >
            <meshBasicMaterial transparent opacity={0} depthWrite={false} side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}
      {/* stair connector: where the main-floor hall meets the lower stairwell plate */}
      <StairLink />
      {/* scan sweep plane */}
      <mesh ref={scan} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[mainB.maxX - mainB.minX + 1, 0.1]} />
        <meshBasicMaterial color={teal} transparent opacity={0.16} depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
    </group>
  )
}
