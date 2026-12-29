import { useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useStore } from '@/store'
import { Dworld } from '@/tokens/motion'
import { IdleScene } from './IdleScene'
import { Mira3D } from './Mira3D'
import { Tween } from './tween'

/**
 * The one always-mounted canvas. Orthographic, 1 unit = 1 CSS px, origin at viewport centre.
 * Owns the world fade and dim; scenes read `alphaRef` each frame.
 */
export function SceneCanvas({ collapseRef }: { collapseRef: React.MutableRefObject<number> }) {
  const { w, h } = useStore((s) => s.viewport)
  const idleAlpha = useRef(1)
  return (
    <div className="world" aria-hidden>
      <Canvas
        orthographic
        camera={{ position: [0, 0, 100], near: 0.1, far: 1000, zoom: 1 }}
        dpr={[1, 1.5]}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance', premultipliedAlpha: true }}
        frameloop="always"
        style={{ width: w, height: h }}
        flat
      >
        <WorldDriver idleAlpha={idleAlpha} />
        <IdleScene alphaRef={idleAlpha} />
        <Mira3D collapseRef={collapseRef} />
        <DimPlane />
      </Canvas>
    </div>
  )
}

/** Fades landing furniture when the scene leaves idle, or when a widget dims the world. */
function WorldDriver({ idleAlpha }: { idleAlpha: React.MutableRefObject<number> }) {
  const tw = useRef(new Tween(1))
  useFrame((_, dt) => {
    const s = useStore.getState()
    const target = s.scene.type === 'idle' && s.layout.mode === 'landing' ? 1 : 0
    idleAlpha.current = tw.current.step(target, dt * 1000, Dworld())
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
