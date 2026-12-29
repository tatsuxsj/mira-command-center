import { Suspense, lazy, useEffect, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useStore } from '@/store'
import { Dworld } from '@/tokens/motion'
import { IdleScene } from './IdleScene'
import { Mira3D } from './Mira3D'
import { Tween } from './tween'
import { hideAllAnchors } from './anchors'

const HouseSchematic = lazy(() => import('./HouseSchematic').then((m) => ({ default: m.HouseSchematic })))
const HouseSplat = lazy(() => import('./HouseSplat').then((m) => ({ default: m.HouseSplat })))

/**
 * The one always-mounted canvas. Orthographic, 1 unit = 1 CSS px, origin at viewport centre.
 * Scenes cross-fade through per-scene alpha refs driven here; they never remount.
 */
export function SceneCanvas({ collapseRef }: { collapseRef: React.MutableRefObject<number> }) {
  const { w, h } = useStore((s) => s.viewport)
  const idleAlpha = useRef(1)
  const houseAlpha = useRef(0)
  const splatAlpha = useRef(0)
  const houseWanted = useStore((s) => s.scene.type.startsWith('house'))
  const splatWanted = useStore((s) => s.scene.type === 'house.splat')
  const everHouse = useRef(false)
  const everSplat = useRef(false)
  if (houseWanted) everHouse.current = true
  if (splatWanted) everSplat.current = true
  const pick = houseWanted

  useEffect(() => {
    if (!houseWanted) hideAllAnchors()
  }, [houseWanted])

  return (
    <div className={`world ${pick ? 'pick' : ''}`} aria-hidden={!pick}>
      <Canvas
        orthographic
        camera={{ position: [0, 0, 100], near: 0.1, far: 1200, zoom: 1 }}
        dpr={[1, 1.5]}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance', premultipliedAlpha: true }}
        frameloop="always"
        style={{ width: w, height: h }}
        flat
      >
        <WorldDriver idleAlpha={idleAlpha} houseAlpha={houseAlpha} splatAlpha={splatAlpha} />
        <IdleScene alphaRef={idleAlpha} />
        {everHouse.current && (
          <Suspense fallback={null}>
            <HouseSchematic alphaRef={houseAlpha} />
          </Suspense>
        )}
        <Mira3D collapseRef={collapseRef} />
        <DimPlane />
        {everSplat.current && (
          <Suspense fallback={null}>
            <HouseSplat alphaRef={splatAlpha} />
          </Suspense>
        )}
      </Canvas>
    </div>
  )
}

/** Cross-fades scenes: idle furniture on the landing, the house while Home is open. */
function WorldDriver({ idleAlpha, houseAlpha, splatAlpha }: { idleAlpha: React.MutableRefObject<number>; houseAlpha: React.MutableRefObject<number>; splatAlpha: React.MutableRefObject<number> }) {
  const idle = useRef(new Tween(1))
  const house = useRef(new Tween(0))
  const splat = useRef(new Tween(0))
  useFrame((_, dt) => {
    const s = useStore.getState()
    const ms = dt * 1000
    idleAlpha.current = idle.current.step(s.scene.type === 'idle' && s.layout.mode === 'landing' ? 1 : 0, ms, Dworld())
    // the schematic stays visible under the splat only until the splat is ready; the two projections differ
    const splatOn = s.scene.type === 'house.splat' && s.splat.status !== 'missing'
    const schematicTarget = s.scene.type === 'house.schematic' ? 1 : s.scene.type === 'house.splat' ? (s.splat.status === 'ready' ? 0 : 1) : 0
    houseAlpha.current = house.current.step(schematicTarget, ms, Dworld())
    splatAlpha.current = splat.current.step(splatOn ? 1 : 0, ms, Dworld())
  })
  return null
}

/** World dim as one fullscreen plane in front of every scene; see DECISIONS.md D-014. */
function DimPlane() {
  const mat = useRef<THREE.MeshBasicMaterial>(null)
  const mesh = useRef<THREE.Mesh>(null)
  const tw = useRef(new Tween(1))
  useFrame((_, dt) => {
    const s = useStore.getState()
    const dim = tw.current.step(s.scene.dim, dt * 1000, Dworld())
    if (mat.current) mat.current.opacity = (1 - dim) * 0.7
    if (mesh.current) {
      mesh.current.visible = dim < 0.999
      mesh.current.scale.set(s.viewport.w, s.viewport.h, 1)
    }
  })
  return (
    <mesh ref={mesh} position={[0, 0, 50]} renderOrder={100}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial ref={mat} color="#060a12" transparent opacity={0} depthWrite={false} />
    </mesh>
  )
}
