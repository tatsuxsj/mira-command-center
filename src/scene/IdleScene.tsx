import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useStore } from '@/store'
import { miraCenter, MIRA_R_OUTER } from '@/lib/layout'
import { loop } from '@/tokens/motion'
import { GOLD, TEAL, gridFrag, passthroughVert, radarFrag } from './shaders'
import { toWorld } from './coords'

const RADAR_R = 240
const RING_2 = 300
const ARC_R = 330

/**
 * Landing furniture: grid, radar sweep, two rings, two gold guide arcs, horizon line.
 * `alpha` is driven by the parent each frame (world fade).
 */
export function IdleScene({ alphaRef }: { alphaRef: React.MutableRefObject<number> }) {
  const { w, h } = useStore((s) => s.viewport)
  const m = miraCenter(w, h)
  const [mx, my] = toWorld(m.x, m.y, w, h)

  const gridMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: passthroughVert,
        fragmentShader: gridFrag,
        transparent: true,
        depthWrite: false,
        uniforms: {
          uSize: { value: new THREE.Vector2(w, h) },
          uCenter: { value: new THREE.Vector2(m.x, m.y) },
          uColor: { value: new THREE.Color(...TEAL) },
          uAlpha: { value: 1 },
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )
  const radarMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: passthroughVert,
        fragmentShader: radarFrag,
        transparent: true,
        depthWrite: false,
        uniforms: {
          uTime: { value: 0 },
          uPeriod: { value: loop.radar },
          uColor: { value: new THREE.Color(...TEAL) },
          uAlpha: { value: 1 },
        },
      }),
    [],
  )
  const furniture = useRef<THREE.Group>(null)
  const reduced = useRef(false)

  useFrame((state) => {
    const t = state.clock.elapsedTime
    gridMat.uniforms.uSize!.value.set(w, h)
    gridMat.uniforms.uCenter!.value.set(m.x, m.y)
    // The grid never fully leaves: it is the world's floor. Furniture fades with alpha.
    const a = alphaRef.current
    gridMat.uniforms.uAlpha!.value = 0.45 + 0.55 * a
    radarMat.uniforms.uAlpha!.value = a
    if (!reduced.current) radarMat.uniforms.uTime!.value = t
    if (furniture.current) {
      furniture.current.visible = a > 0.002
      furniture.current.traverse((o) => {
        const mesh = o as THREE.Mesh
        const mat = mesh.material as THREE.MeshBasicMaterial | undefined
        if (mat && 'opacity' in mat && mesh.userData.baseOpacity !== undefined) {
          mat.opacity = mesh.userData.baseOpacity * a
        }
      })
    }
  })

  return (
    <group>
      {/* grid floor */}
      <mesh position={[0, 0, -40]} material={gridMat}>
        <planeGeometry args={[w, h]} />
      </mesh>

      <group ref={furniture} position={[mx, my, -30]}>
        {/* radar disc */}
        <mesh material={radarMat}>
          <planeGeometry args={[RADAR_R * 2, RADAR_R * 2]} />
        </mesh>
        {/* second ring */}
        <mesh userData={{ baseOpacity: 0.28 }}>
          <ringGeometry args={[RING_2 - 0.6, RING_2 + 0.6, 180]} />
          <meshBasicMaterial color={new THREE.Color(...TEAL)} transparent opacity={0.28} depthWrite={false} />
        </mesh>
        {/* gold guide arcs, upper-left and lower-right */}
        <mesh userData={{ baseOpacity: 0.55 }} rotation={[0, 0, Math.PI * 0.62]}>
          <ringGeometry args={[ARC_R - 0.75, ARC_R + 0.75, 64, 1, 0, Math.PI * 0.26]} />
          <meshBasicMaterial color={new THREE.Color(...GOLD)} transparent opacity={0.55} depthWrite={false} />
        </mesh>
        <mesh userData={{ baseOpacity: 0.55 }} rotation={[0, 0, Math.PI * 1.62]}>
          <ringGeometry args={[ARC_R - 0.75, ARC_R + 0.75, 64, 1, 0, Math.PI * 0.26]} />
          <meshBasicMaterial color={new THREE.Color(...GOLD)} transparent opacity={0.55} depthWrite={false} />
        </mesh>
        {/* horizon line under Mira */}
        <mesh userData={{ baseOpacity: 0.18 }} position={[0, -(MIRA_R_OUTER + 84), 0]}>
          <planeGeometry args={[w * 0.46, 1]} />
          <meshBasicMaterial color={new THREE.Color(...TEAL)} transparent opacity={0.18} depthWrite={false} />
        </mesh>
      </group>
    </group>
  )
}
