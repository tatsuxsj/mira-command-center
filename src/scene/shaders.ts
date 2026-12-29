export const TEAL = [94 / 255, 225 / 255, 198 / 255] as const
export const GOLD = [226 / 255, 196 / 255, 127 / 255] as const

export const passthroughVert = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

/** 64 px grid with a soft vignette toward the viewport edges. */
export const gridFrag = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform vec2 uSize;      // plane size in px
  uniform vec2 uCenter;    // vignette centre in px from top-left
  uniform vec3 uColor;
  uniform float uAlpha;
  void main() {
    vec2 px = vec2(vUv.x * uSize.x, (1.0 - vUv.y) * uSize.y);
    vec2 g = mod(px, 64.0);
    float minor = step(g.x, 1.0) + step(g.y, 1.0);
    vec2 G = mod(px, 256.0);
    float major = step(G.x, 1.0) + step(G.y, 1.0);
    float line = clamp(minor * 0.06 + major * 0.05, 0.0, 0.12);
    float d = distance(px, uCenter) / (0.72 * max(uSize.x, uSize.y));
    float vig = 1.0 - smoothstep(0.35, 1.0, d);
    gl_FragColor = vec4(uColor, line * (0.35 + 0.65 * vig) * uAlpha);
  }
`

/** Radar disc: soft fill, conic sweep with a bright leading edge, two rings. */
export const radarFrag = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform float uTime;     // seconds
  uniform float uPeriod;   // seconds per revolution
  uniform vec3 uColor;
  uniform float uAlpha;
  #define PI 3.141592653589793
  void main() {
    vec2 p = vUv * 2.0 - 1.0;        // -1..1, radius 1 = disc edge
    float r = length(p);
    if (r > 1.0) discard;
    float a = atan(p.y, p.x);         // -PI..PI
    float sweep = mod(uTime / uPeriod, 1.0) * 2.0 * PI;
    float d = mod(sweep - a, 2.0 * PI) / (2.0 * PI);   // 0 at the leading edge
    float tail = pow(1.0 - d, 7.0) * 0.24;
    float edge = smoothstep(0.012, 0.0, d) * 0.5;
    float fill = (1.0 - smoothstep(0.0, 1.0, r)) * 0.06;
    float rim = smoothstep(0.015, 0.0, abs(r - 0.985)) * 0.45;
    float inner = smoothstep(0.012, 0.0, abs(r - 0.8)) * 0.22;
    float edgeFade = 1.0 - smoothstep(0.92, 1.0, r);
    float alpha = (fill + (tail + edge) * edgeFade + rim + inner) * uAlpha;
    gl_FragColor = vec4(uColor, alpha);
  }
`

/** Mira core: gold disc with a bright centre and a soft outer halo. */
export const coreFrag = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform vec3 uColor;
  uniform float uAlpha;
  uniform float uBreath;   // 0..1
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0) discard;
    // core radius 0.58 of the quad, halo beyond
    float core = 1.0 - smoothstep(0.52, 0.60, r);
    float hot = (1.0 - smoothstep(0.0, 0.45, r)) * 0.55;
    float halo = (1.0 - smoothstep(0.58, 1.0, r)) * (0.22 + 0.10 * uBreath);
    vec3 col = mix(uColor, vec3(1.0, 0.97, 0.88), hot);
    float alpha = core * (0.92 + 0.08 * uBreath) + halo * (1.0 - core);
    gl_FragColor = vec4(col, alpha * uAlpha);
  }
`
