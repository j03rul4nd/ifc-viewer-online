// ─── night sky ────────────────────────────────────────────────────────────────
// The stars. In the dome's own picture one texel is a third of a degree, which on
// screen is a blot, so they are points: one draw call, a pixel or two each, fixed to
// the world like the dome and always behind everything.
//
// Not a star chart: positions and brightness are drawn from a fixed seed, with the
// many faint and few bright ones a real sky has, thinning out into the haze.

import * as THREE from 'three'

const COUNT = 900

/** Unit directions above the horizon and a brightness 0–1. Deterministic. */
export function starField(count = COUNT): { dir: Float32Array; light: Float32Array } {
  let seed = 20261224
  const next = (): number => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296 }
  const dir = new Float32Array(count * 3), light = new Float32Array(count)
  for (let i = 0; i < count; i++) {
    const up = 0.04 + 0.96 * next(), a = next() * Math.PI * 2, r = Math.sqrt(1 - up * up)
    dir.set([r * Math.cos(a), up, r * Math.sin(a)], i * 3)
    // Magnitudes: ten faint ones for each bright one.
    const m = 0.16 + 0.84 * next() ** 5
    light[i] = m * Math.min(1, Math.max(0, (up - 0.05) / 0.30))
  }
  return { dir, light }
}

/** `amount` 0 by day to 1 at night: how much of them shows. */
export interface Stars { object: THREE.Points; setAmount(amount: number): void; dispose(): void }

export function createStars(): Stars {
  const { dir, light } = starField()
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(dir, 3))
  geometry.setAttribute('aLight', new THREE.BufferAttribute(light, 1))
  const uniforms = { uAmount: { value: 0 }, uPixel: { value: 1 } }
  const material = new THREE.ShaderMaterial({
    name: 'night-sky', uniforms, transparent: true, depthWrite: false, toneMapped: false, fog: false,
    vertexShader: /* glsl */ `
      attribute float aLight;
      varying float vLight;
      uniform float uPixel;
      void main() {
        vLight = aLight;
        gl_Position = projectionMatrix * vec4( mat3( viewMatrix ) * position, 1.0 );
        // On the far plane, or a hair in front of it: the city covers them.
        gl_Position.z = gl_Position.w * 0.999999;
        gl_PointSize = ( 1.1 + 1.5 * aLight ) * uPixel;
      }`,
    fragmentShader: /* glsl */ `
      varying float vLight;
      uniform float uAmount;
      void main() {
        float d = length( gl_PointCoord - 0.5 ) * 2.0;
        gl_FragColor = vec4( mix( vec3( 0.78, 0.85, 1.0 ), vec3( 1.0, 0.95, 0.86 ), fract( vLight * 57.0 ) ), uAmount * vLight * ( 1.0 - smoothstep( 0.45, 1.0, d ) ) );
      }`,
  })
  const object = new THREE.Points(geometry, material)
  object.name = 'night-sky'
  object.frustumCulled = false
  // Right after the background, before anything else see-through.
  object.renderOrder = -1000
  object.raycast = () => {}
  object.userData.noShadow = true
  object.visible = false
  object.onBeforeRender = (renderer) => { uniforms.uPixel.value = renderer.getPixelRatio() }
  return {
    object,
    setAmount(amount) { uniforms.uAmount.value = amount; object.visible = amount > 0.02 },
    dispose() { object.removeFromParent(); geometry.dispose(); material.dispose() },
  }
}
