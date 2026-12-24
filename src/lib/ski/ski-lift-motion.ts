// ─── ski-lift-motion ──────────────────────────────────────────────────────────
// Cabins and chairs that travel along their cable without costing the processor
// anything: every lift is one closed loop, up one side and down the other, written
// once into a small texture of positions. Each vehicle is an instance that carries
// its place in the loop, and the vertex shader reads where that is now.
//
// The clock only runs while frames are being drawn for something else, and not at
// all for people who ask their system for less motion.

import * as THREE from 'three'

export interface P3 { x: number; y: number; z: number }

/** Samples per loop: about one every 8 m on a two kilometre lift. */
export const LOOP_SAMPLES = 512

export interface LiftLoop {
  /** Closed: the last point joins the first. */
  points: P3[]
  speedMps: number
}

/** Evenly spaced positions round a closed loop, and its length. */
export function sampleLoop(points: readonly P3[], samples = LOOP_SAMPLES): { xyz: Float32Array; lengthM: number } {
  const n = points.length
  const at = new Float64Array(n + 1)
  for (let i = 0; i < n; i++) {
    const a = points[i], b = points[(i + 1) % n]
    at[i + 1] = at[i] + Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z)
  }
  const lengthM = at[n]
  const xyz = new Float32Array(samples * 3)
  let k = 0
  for (let s = 0; s < samples; s++) {
    const d = (s / samples) * lengthM
    while (k < n - 1 && at[k + 1] <= d) k++
    const a = points[k], b = points[(k + 1) % n], len = at[k + 1] - at[k]
    const t = len > 0 ? (d - at[k]) / len : 0
    xyz[s * 3] = a.x + (b.x - a.x) * t
    xyz[s * 3 + 1] = a.y + (b.y - a.y) * t
    xyz[s * 3 + 2] = a.z + (b.z - a.z) * t
  }
  return { xyz, lengthM }
}

export interface LiftMotion {
  /** Vehicles of one shape: `geometry` in the vehicle's own frame, +z ahead, the grip at 0. */
  vehicles(geometry: THREE.BufferGeometry, material: THREE.MeshLambertMaterial, on: ReadonlyArray<{ loop: number; phase: number }>, name: string): THREE.Mesh
  dispose(): void
}

function reducedMotion(): boolean {
  try { return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches } catch { return false }
}

function frameTime(): number {
  const t = typeof document === 'undefined' ? null : document.timeline?.currentTime
  return typeof t === 'number' ? t : performance.now()
}

export function createLiftMotion(loops: readonly LiftLoop[]): LiftMotion {
  const rows = Math.max(1, loops.length)
  const data = new Float32Array(LOOP_SAMPLES * rows * 4)
  const box = new THREE.Box3()
  const p = new THREE.Vector3()
  const lengths = loops.map((l, row) => {
    const { xyz, lengthM } = sampleLoop(l.points)
    for (let s = 0; s < LOOP_SAMPLES; s++) {
      const o = (row * LOOP_SAMPLES + s) * 4
      data[o] = xyz[s * 3]; data[o + 1] = xyz[s * 3 + 1]; data[o + 2] = xyz[s * 3 + 2]
      box.expandByPoint(p.set(data[o], data[o + 1], data[o + 2]))
    }
    return Math.max(1, lengthM)
  })
  const path = new THREE.DataTexture(data, LOOP_SAMPLES, rows, THREE.RGBAFormat, THREE.FloatType)
  path.minFilter = path.magFilter = THREE.NearestFilter
  path.needsUpdate = true
  const uniforms = { uLoops: { value: path }, uRide: { value: 0 } }
  const still = reducedMotion()
  let last = 0
  // Drawn four times a second, a map would make them jump: time stands still between far frames.
  const tick = (): void => {
    if (still) return
    // The page's own frame time, the same for every pass of a frame: a cabin that moved
    // between the depth pass and the colour one kept only its rim.
    const now = frameTime()
    if (now !== last) { uniforms.uRide.value = (uniforms.uRide.value + Math.min(50, now - last) / 1000) % 36_000; last = now }
  }
  const made: THREE.Mesh[] = []
  const wire = (m: THREE.MeshLambertMaterial): void => {
    if (m.userData.liftMotion) return
    m.userData.liftMotion = true
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms)
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', /* glsl */ `#include <common>
          attribute vec3 aRide; // place in the loop, row, loops per second
          uniform highp sampler2D uLoops;
          uniform float uRide;
          vec3 onLoop( float s ) {
            float x = fract( s ) * ${LOOP_SAMPLES}.0;
            int i = int( x ), row = int( aRide.y + 0.5 );
            vec3 a = texelFetch( uLoops, ivec2( i % ${LOOP_SAMPLES}, row ), 0 ).xyz;
            vec3 b = texelFetch( uLoops, ivec2( ( i + 1 ) % ${LOOP_SAMPLES}, row ), 0 ).xyz;
            return mix( a, b, fract( x ) );
          }
          vec3 rideAt; vec2 rideTo;`)
        .replace('#include <beginnormal_vertex>', /* glsl */ `#include <beginnormal_vertex>
          {
            float s = aRide.x + uRide * aRide.z;
            rideAt = onLoop( s );
            vec2 d = onLoop( s + ${(0.7 / LOOP_SAMPLES).toFixed(6)} ).xz - onLoop( s - ${(0.7 / LOOP_SAMPLES).toFixed(6)} ).xz;
            rideTo = d / max( 1e-4, length( d ) );
            objectNormal = vec3( objectNormal.x * rideTo.y + objectNormal.z * rideTo.x, objectNormal.y, objectNormal.z * rideTo.y - objectNormal.x * rideTo.x );
          }`)
        .replace('#include <begin_vertex>', /* glsl */ `
          vec3 transformed = vec3( position.x * rideTo.y + position.z * rideTo.x, position.y, position.z * rideTo.y - position.x * rideTo.x ) + rideAt;`)
    }
    m.customProgramCacheKey = () => 'ski-lift-motion'
  }
  return {
    vehicles(geometry, material, on, name) {
      wire(material)
      const g = new THREE.InstancedBufferGeometry()
      g.index = geometry.index
      for (const [k, a] of Object.entries(geometry.attributes)) g.setAttribute(k, a)
      const ride = new Float32Array(on.length * 3)
      on.forEach((v, i) => {
        ride[i * 3] = v.phase; ride[i * 3 + 1] = v.loop
        ride[i * 3 + 2] = (loops[v.loop]?.speedMps ?? 0) / (lengths[v.loop] ?? 1)
      })
      g.setAttribute('aRide', new THREE.InstancedBufferAttribute(ride, 3))
      g.instanceCount = on.length
      g.boundingBox = box.clone().expandByScalar(6)
      g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere())
      const mesh = new THREE.Mesh(g, material)
      mesh.name = name
      // Nothing to point at with a ray: the instances are only where the shader puts them.
      mesh.raycast = () => {}
      mesh.userData.noShadow = true
      mesh.userData.vehicles = on.length
      mesh.onBeforeRender = tick
      made.push(mesh)
      return mesh
    },
    dispose() {
      for (const m of made) m.geometry.dispose()
      path.dispose()
    },
  }
}
