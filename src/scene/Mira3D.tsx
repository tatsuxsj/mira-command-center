import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useStore } from '@/store'
import { markCenter, miraCenter } from '@/lib/layout'
import { Dmira, ease, loop, motion } from '@/tokens/motion'
import { cubicBezier, lerp } from '@/lib/bezier'
import { GOLD, TEAL, coreFrag, passthroughVert } from './shaders'
import { toWorld } from './coords'
import { Tween } from './tween'

const R_INNER = 104
const R_MID = 138
const R_OUTER = 170
const CORE_R = 64
const MARK_SCALE = 44 / 360

const easeEnter = cubicBezier(ease.enter)

function dashedRing(r: number, dashes: number, fill = 0.55): THREE.BufferGeometry {
  const pts: number[] = []
  const step = (Math.PI * 2) / dashes
  for (let i = 0; i < dashes; i++) {
    const a0 = i * step
    const a1 = a0 + step * fill
    const segs = 6
    for (let s = 0; s < segs; s++) {
      const t0 = a0 + ((a1 - a0) * s) / segs
      const t1 = a0 + ((a1 - a0) * (s + 1)) / segs
      pts.push(Math.cos(t0) * r, Math.sin(t0) * r, 0, Math.cos(t1) * r, Math.sin(t1) * r, 0)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
  return g
}

function ticks(r: number, n: number, len: number): THREE.BufferGeometry {
  const pts: number[] = []
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2
    const l = i % 4 === 0 ? len * 1.8 : len
    pts.push(Math.cos(a) * (r - l), Math.sin(a) * (r - l), 0, Math.cos(a) * r, Math.sin(a) * r, 0)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
  return g
}

/**
 * Mira on the world plane: gold core in three teal rings. Collapses toward the HUD
 * companion mark when a widget opens and hands off to it (DEPTH.md § HUD).
 * Writes the collapse progress to `collapseRef` so DOM can time the hand-off.
 */
export function Mira3D({ collapseRef }: { collapseRef: React.MutableRefObject<number> }) {
  const group = useRef<THREE.Group>(null)
  const inner = useRef<THREE.Group>(null)
  const mid = useRef<THREE.Group>(null)
  const outer = useRef<THREE.Group>(null)
  const core = useRef<THREE.Mesh>(null)
  const tween = useRef(new Tween(0))

  const coreMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: passthroughVert,
        fragmentShader: coreFrag,
        transparent: true,
        depthWrite: false,
        uniforms: { uColor: { value: new THREE.Color(...GOLD) }, uAlpha: { value: 1 }, uBreath: { value: 0 } },
      }),
    [],
  )
  const teal = useMemo(() => new THREE.Color(...TEAL), [])
  const gold = useMemo(() => new THREE.Color(...GOLD), [])
  const outerGeo = useMemo(() => dashedRing(R_OUTER, 48, 0.5), [])
  const tickGeo = useMemo(() => ticks(R_MID, 36, 5), [])
  const lineMats = useRef<THREE.LineBasicMaterial[]>([])
  const meshMats = useRef<THREE.MeshBasicMaterial[]>([])

  useFrame((state, dt) => {
    const s = useStore.getState()
    const { w, h } = s.viewport
    const t = state.clock.elapsedTime
    const target = s.layout.mode === 'widget' ? 1 : 0
    const lin = tween.current.step(target, dt * 1000, Dmira())
    const p = easeEnter(lin)
    collapseRef.current = p

    const m = miraCenter(w, h)
    const k = markCenter()
    const [mx, my] = toWorld(m.x, m.y, w, h)
    const [kx, ky] = toWorld(k.x, k.y, w, h)
    const g = group.current
    if (g) {
      g.position.set(lerp(mx, kx, p), lerp(my, ky, p), 0)
      const sc = lerp(1, MARK_SCALE, p)
      g.scale.setScalar(sc)
      // hand-off: world Mira fades over the last 25 % while the DOM mark fades in
      const alpha = p < 0.75 ? 1 : 1 - (p - 0.75) / 0.25
      g.visible = alpha > 0.002
      coreMat.uniforms.uAlpha!.value = alpha
      for (const lm of lineMats.current) lm.opacity = lm.userData.base * alpha
      for (const mm of meshMats.current) mm.opacity = mm.userData.base * alpha
    }
    if (!motion.reduced) {
      if (inner.current) inner.current.rotation.z = -(t / loop.ring.inner) * Math.PI * 2
      if (mid.current) mid.current.rotation.z = (t / loop.ring.mid) * Math.PI * 2
      if (outer.current) outer.current.rotation.z = -(t / loop.ring.outer) * Math.PI * 2
      const breath = 0.5 + 0.5 * Math.sin((t / loop.core) * Math.PI * 2)
      coreMat.uniforms.uBreath!.value = breath
      if (core.current) core.current.scale.setScalar(1 + 0.04 * breath)
    }
  })

  const regLine = (base: number) => (mat: THREE.LineBasicMaterial | null) => {
    if (mat && !lineMats.current.includes(mat)) {
      mat.userData.base = base
      lineMats.current.push(mat)
    }
  }
  const regMesh = (base: number) => (mat: THREE.MeshBasicMaterial | null) => {
    if (mat && !meshMats.current.includes(mat)) {
      mat.userData.base = base
      meshMats.current.push(mat)
    }
  }

  // z 60: in front of the dim plane (z 50). Mira is never dimmed, she collapses instead.
  return (
    <group ref={group} position={[0, 0, 60]}>
      {/* inner ring, clockwise, carries the gold satellite */}
      <group ref={inner}>
        <mesh>
          <ringGeometry args={[R_INNER - 0.8, R_INNER + 0.8, 128]} />
          <meshBasicMaterial ref={regMesh(0.55)} color={teal} transparent opacity={0.55} depthWrite={false} />
        </mesh>
        <mesh position={[R_INNER, 0, 1]}>
          <circleGeometry args={[4.5, 24]} />
          <meshBasicMaterial ref={regMesh(1)} color={gold} transparent opacity={1} depthWrite={false} />
        </mesh>
        <mesh position={[R_INNER, 0, 0.5]}>
          <circleGeometry args={[11, 24]} />
          <meshBasicMaterial ref={regMesh(0.22)} color={gold} transparent opacity={0.22} depthWrite={false} />
        </mesh>
      </group>
      {/* middle ring, counter-clockwise, ticks */}
      <group ref={mid}>
        <mesh>
          <ringGeometry args={[R_MID - 0.6, R_MID + 0.6, 160]} />
          <meshBasicMaterial ref={regMesh(0.4)} color={teal} transparent opacity={0.4} depthWrite={false} />
        </mesh>
        <lineSegments geometry={tickGeo}>
          <lineBasicMaterial ref={regLine(0.5)} color={teal} transparent opacity={0.5} depthWrite={false} />
        </lineSegments>
      </group>
      {/* outer ring, dashed, slow */}
      <group ref={outer}>
        <lineSegments geometry={outerGeo}>
          <lineBasicMaterial ref={regLine(0.32)} color={teal} transparent opacity={0.32} depthWrite={false} />
        </lineSegments>
      </group>
      {/* core */}
      <mesh ref={core} material={coreMat} position={[0, 0, 2]}>
        <planeGeometry args={[CORE_R * 2 * 1.72, CORE_R * 2 * 1.72]} />
      </mesh>
    </group>
  )
}
