import * as THREE from 'three'

let dot: THREE.Texture | null = null

/** Soft radial dot used for light markers and glows, shared by the schematic and the splat pass. */
export function lightDot(): THREE.Texture {
  if (dot) return dot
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
  dot = new THREE.CanvasTexture(c)
  return dot
}
