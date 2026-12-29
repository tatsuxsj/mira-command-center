import type * as THREE from 'three'

let lastFrame = -1

/**
 * Scenes that render in their own pass take over R3F's render loop (any positive-priority
 * useFrame disables the automatic render). Each calls this first so the main orthographic
 * scene is drawn exactly once per frame, whichever of them runs first.
 */
export function renderMainOnce(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, frameTime: number): void {
  if (frameTime === lastFrame) return
  lastFrame = frameTime
  gl.render(scene, camera)
}
