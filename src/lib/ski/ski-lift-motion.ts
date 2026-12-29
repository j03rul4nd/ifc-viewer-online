// ─── ski-lift-motion ──────────────────────────────────────────────────────────
// Cabins and chairs that travel along their cable without costing the processor
// anything: every lift is one closed loop, up one side and down the other, written
// once into a small texture of positions, evenly spaced in time. Each vehicle is an instance that carries
// its place in the loop, and the vertex shader reads where that is now.
//
// The clock only runs while frames are being drawn for something else, and not at
// all for people who ask their system for less motion.
//
// Where a source says which lifts run (ski-states), each has a clock of its own that
// slows down and stops, and what nobody reported is drawn as a sieve: neither moving
// nor plainly there. That path is compiled in the first time it is asked for.

import * as THREE from 'three'
import { createLodSwitch, type LodSide } from './lift-lod'

export interface P3 { x: number; y: number; z: number }

/** Samples per loop: about one every 8 m on a two kilometre lift. */
export const LOOP_SAMPLES = 512

export interface LiftLoop {
  /** Closed: the last point joins the first. For a shuttle: up one track, then down the other. */
  points: P3[]
  speedMps: number
  /**
   * Grips that let go creep through the stations: how many times slower at this distance
   * along the loop. Vehicles bunch up there by themselves, as they do.
   */
  slowAt?: (d: number, lengthM: number) => number
  /** Two cabins on tracks of their own that go to and fro: metres each stops short of the end. */
  shuttleDockM?: number
}

/**
 * Positions round a closed loop, evenly spaced in TIME (in length too when nothing slows
 * it), and its length: weighted by how slowly each part is travelled.
 */
export function sampleLoop(points: readonly P3[], samples = LOOP_SAMPLES, slowAt?: LiftLoop['slowAt']): { xyz: Float32Array; lengthM: number } {
  const n = points.length
  const at = new Float64Array(n + 1)
  for (let i = 0; i < n; i++) {
    const a = points[i], b = points[(i + 1) % n]
    at[i + 1] = at[i] + Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z)
  }
  const plain = at[n]
  // Metres walked at each even step of time.
  const fine = slowAt ? samples * 8 : 0
  const time = new Float64Array(fine + 1)
  for (let i = 0; i < fine; i++) time[i + 1] = time[i] + (plain / fine) * slowAt!(((i + 0.5) / fine) * plain, plain)
  const lengthM = slowAt ? time[fine] : plain
  const xyz = new Float32Array(samples * 3)
  let k = 0, f = 0
  for (let s = 0; s < samples; s++) {
    let d = (s / samples) * lengthM
    if (slowAt) {
      while (f < fine - 1 && time[f + 1] <= d) f++
      d = ((f + (d - time[f]) / (time[f + 1] - time[f])) / fine) * plain
    }
    while (k < n - 1 && at[k + 1] <= d) k++
    const a = points[k], b = points[(k + 1) % n], len = at[k + 1] - at[k]
    const t = len > 0 ? (d - at[k]) / len : 0
    xyz[s * 3] = a.x + (b.x - a.x) * t
    xyz[s * 3 + 1] = a.y + (b.y - a.y) * t
    xyz[s * 3 + 2] = a.z + (b.z - a.z) * t
  }
  return { xyz, lengthM }
}

/** One vehicle: its row of the loop texture, its place in it, and the colour of its body. */
export interface Ride { loop: number; phase: number; tint?: THREE.ColorRepresentation }

/** What one lift's vehicles do: move, stand, or be drawn as something nobody knows about. */
export type RideState = 'run' | 'stop' | 'unknown'
/** Seconds a lift takes to come to a stand, and to be up to speed again. */
export const RAMP_S = 2.2

export interface LiftMotion {
  /** One state per loop, or null: all run on the one clock, as without a source. */
  setRunning(states: ReadonlyArray<RideState> | null): void
  /** True while a lift with a state of its own moves. */
  moving(): boolean
  /** Vehicles of one shape: `geometry` in the vehicle's own frame, +z ahead, the grip at 0. */
  vehicles(geometry: THREE.BufferGeometry, material: THREE.MeshLambertMaterial, on: ReadonlyArray<Ride>, name: string): THREE.Mesh
  /** The same with a plainer shape past `nearM`. */
  nearFar(near: THREE.BufferGeometry, far: THREE.BufferGeometry, material: THREE.MeshLambertMaterial, on: ReadonlyArray<Ride>, nearM: number, name: string): THREE.Mesh[]
  dispose(): void
}

function reducedMotion(): boolean {
  try { return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches } catch { return false }
}

const frac = (v: number): number => v - Math.floor(v)

function frameTime(): number {
  const t = typeof document === 'undefined' ? null : document.timeline?.currentTime
  return typeof t === 'number' ? t : performance.now()
}

export function createLiftMotion(loops: readonly LiftLoop[]): LiftMotion {
  const rows = Math.max(1, loops.length)
  const data = new Float32Array(LOOP_SAMPLES * rows * 4)
  const box = new THREE.Box3()
  const p = new THREE.Vector3()
  const store = (row: number, s: number, x: number, y: number, z: number): void => {
    const o = (row * LOOP_SAMPLES + s) * 4
    data[o] = x; data[o + 1] = y; data[o + 2] = z
    box.expandByPoint(p.set(x, y, z))
  }
  const lengths = loops.map((l, row) => {
    if (l.shuttleDockM !== undefined) {
      // Half the row for each track: neither ever crosses over to the other.
      const half = l.points.length / 2, S = LOOP_SAMPLES / 2
      let lengthM = 0
      for (const h of [0, 1]) {
        const pts = l.points.slice(h * half, (h + 1) * half), along = [0]
        for (let i = 1; i < half; i++) along.push(along[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y, pts[i].z - pts[i - 1].z))
        lengthM = along[half - 1]
        let k = 0
        for (let s = 0; s < S; s++) {
          const d = (s / (S - 1)) * lengthM
          while (k < half - 2 && along[k + 1] <= d) k++
          const t = (d - along[k]) / Math.max(1e-6, along[k + 1] - along[k]), a = pts[k], b = pts[k + 1]
          store(row, h * S + s, a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t)
        }
      }
      return Math.max(1, lengthM)
    }
    const { xyz, lengthM } = sampleLoop(l.points, LOOP_SAMPLES, l.slowAt)
    for (let s = 0; s < LOOP_SAMPLES; s++) store(row, s, xyz[s * 3], xyz[s * 3 + 1], xyz[s * 3 + 2])
    return Math.max(1, lengthM)
  })
  /** place, row, loops a second (below zero: to and fro), share of the row a shuttle stops short. */
  const rideOf = (v: Ride): [number, number, number, number] => {
    const l = loops[v.loop], len = lengths[v.loop] ?? 1
    if (l?.shuttleDockM !== undefined) return [v.phase < 0.5 ? 0 : 0.5, v.loop, -(l.speedMps / len) * 0.4, Math.min(0.2, (l.shuttleDockM / len) * 0.5)]
    return [v.phase, v.loop, (l?.speedMps ?? 0) / len, 0]
  }
  // Per loop: its own seconds, and whether nobody knows. Only once states are given.
  let clocks: THREE.DataTexture | null = null, clock = new Float32Array(0)
  let states: ReadonlyArray<RideState> | null = null
  const pace = new Float32Array(rows)
  const wired = new Set<THREE.MeshLambertMaterial>()
  const rideS = (row: number): number => (states ? clock[row * 4] : uniforms.uRide.value)
  /** The shader's own sum, for whoever sorts vehicles by distance. */
  const whereNow = (r: ArrayLike<number>, o: number, out: THREE.Vector3): void => {
    const t = rideS(r[o + 1])
    let s = r[o] + t * r[o + 2]
    if (r[o + 2] < 0) {
      const u = 1 - Math.abs(2 * frac(-t * r[o + 2]) - 1), q = Math.min(1, Math.max(0, (u - 0.07) / 0.86))
      s = r[o] + r[o + 3] + (0.5 - 2 * r[o + 3]) * q * q * (3 - 2 * q)
    }
    const i = (Math.floor(frac(s) * LOOP_SAMPLES) + r[o + 1] * LOOP_SAMPLES) * 4
    out.set(data[i], data[i + 1], data[i + 2])
  }
  const path = new THREE.DataTexture(data, LOOP_SAMPLES, rows, THREE.RGBAFormat, THREE.FloatType)
  path.minFilter = path.magFilter = THREE.NearestFilter
  path.needsUpdate = true
  const uniforms = { uLoops: { value: path }, uRide: { value: 0 }, uClocks: { value: null as THREE.DataTexture | null } }
  const still = reducedMotion()
  let last = 0
  // Drawn four times a second, a map would make them jump: time stands still between far frames.
  const tick = (): void => {
    if (still) return
    // The page's own frame time, the same for every pass of a frame: a cabin that moved
    // between the depth pass and the colour one kept only its rim.
    const now = frameTime()
    if (now === last) return
    const dt = Math.min(50, now - last) / 1000
    last = now
    uniforms.uRide.value = (uniforms.uRide.value + dt) % 36_000
    if (!states) return
    for (let row = 0; row < rows; row++) {
      const want = states[row] === 'run' ? 1 : 0
      pace[row] += Math.max(-dt / RAMP_S, Math.min(dt / RAMP_S, want - pace[row]))
      clock[row * 4] = (clock[row * 4] + dt * pace[row]) % 36_000
    }
    clocks!.needsUpdate = true
  }
  const made: THREE.Mesh[] = []
  const wire = (m: THREE.MeshLambertMaterial): void => {
    if (m.userData.liftMotion) return
    m.userData.liftMotion = true
    wired.add(m)
    if (states) m.defines = { ...m.defines, LIFT_CLOCKS: '' }
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms)
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', /* glsl */ `#include <common>
          attribute vec4 aRide; // place in the loop, row, loops per second (< 0: to and fro), dock
          uniform highp sampler2D uLoops;
          uniform float uRide;
          #ifdef LIFT_CLOCKS
          uniform highp sampler2D uClocks;
          varying float vNobodyKnows;
          #endif
          vec3 onLoop( float s ) {
            float x = fract( s ) * ${LOOP_SAMPLES}.0;
            int i = int( x ), row = int( aRide.y + 0.5 );
            vec3 a = texelFetch( uLoops, ivec2( i % ${LOOP_SAMPLES}, row ), 0 ).xyz;
            vec3 b = texelFetch( uLoops, ivec2( ( i + 1 ) % ${LOOP_SAMPLES}, row ), 0 ).xyz;
            return mix( a, b, fract( x ) );
          }
          #ifdef LIFT_TINT
          attribute vec3 aTint;
          attribute float aBody;
          #endif
          vec3 rideAt; vec2 rideTo; float ridePlace;`)
        .replace('#include <color_vertex>', /* glsl */ `#include <color_vertex>
          #ifdef LIFT_TINT
          vColor.rgb = mix( vColor.rgb, vColor.rgb * aTint, aBody );
          #endif`)
        .replace('#include <beginnormal_vertex>', /* glsl */ `#include <beginnormal_vertex>
          {
            float ride = uRide;
            #ifdef LIFT_CLOCKS
            vec4 own = texelFetch( uClocks, ivec2( 0, int( aRide.y + 0.5 ) ), 0 );
            ride = own.x; vNobodyKnows = own.y;
            #endif
            float s = aRide.x + ride * aRide.z;
            if ( aRide.z < 0.0 ) {
              float u = 1.0 - abs( 2.0 * fract( - ride * aRide.z ) - 1.0 );
              s = aRide.x + aRide.w + ( 0.5 - 2.0 * aRide.w ) * smoothstep( 0.07, 0.93, u );
            }
            ridePlace = fract( s );
            rideAt = onLoop( s );
            vec2 d = onLoop( s + ${(0.7 / LOOP_SAMPLES).toFixed(6)} ).xz - onLoop( s - ${(0.7 / LOOP_SAMPLES).toFixed(6)} ).xz;
            rideTo = d / max( 1e-4, length( d ) );
            objectNormal = vec3( objectNormal.x * rideTo.y + objectNormal.z * rideTo.x, objectNormal.y, objectNormal.z * rideTo.y - objectNormal.x * rideTo.x );
          }`)
        .replace('#include <begin_vertex>', /* glsl */ `
          vec3 own = position;
          #ifdef LIFT_TOW
          // Paid out and trailing behind the grip on the way up; wound in on the way back.
          float hauling = smoothstep( 0.004, 0.016, ridePlace ) * ( 1.0 - smoothstep( 0.484, 0.496, ridePlace ) );
          own.z += min( 0.0, own.y + 0.4 ) * 0.62 * hauling;
          own.y = min( own.y, 0.0 ) * mix( 0.42, 1.0, hauling ) + max( own.y, 0.0 );
          #endif
          vec3 transformed = vec3( own.x * rideTo.y + own.z * rideTo.x, own.y, own.z * rideTo.y - own.x * rideTo.x ) + rideAt;`)
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
          #ifdef LIFT_CLOCKS
          varying float vNobodyKnows;
          #endif`)
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
          #ifdef LIFT_CLOCKS
          if ( vNobodyKnows > 0.5 && mod( floor( gl_FragCoord.x ) + floor( gl_FragCoord.y ), 2.0 ) < 0.5 ) discard;
          #endif`)
    }
    m.customProgramCacheKey = () => 'ski-lift-motion'
  }
  const instanced = (geometry: THREE.BufferGeometry, material: THREE.MeshLambertMaterial, on: ReadonlyArray<Ride>, name: string) => {
    wire(material)
    const g = new THREE.InstancedBufferGeometry()
    g.index = geometry.index
    for (const [k, a] of Object.entries(geometry.attributes)) g.setAttribute(k, a)
    const ride = new Float32Array(on.length * 4)
    on.forEach((v, i) => ride.set(rideOf(v), i * 4))
    const aRide = new THREE.InstancedBufferAttribute(ride, 4)
    g.setAttribute('aRide', aRide)
    let aTint: THREE.InstancedBufferAttribute | null = null
    if (geometry.getAttribute('aBody')) {
      const tint = new Float32Array(on.length * 3), c = new THREE.Color()
      on.forEach((v, i) => { c.set(v.tint ?? 0xffffff); tint.set([c.r, c.g, c.b], i * 3) })
      aTint = new THREE.InstancedBufferAttribute(tint, 3)
      g.setAttribute('aTint', aTint)
    }
    g.instanceCount = on.length
    g.boundingBox = box.clone().expandByScalar(9)
    g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere())
    const mesh = new THREE.Mesh(g, material)
    mesh.name = name
    // Nothing to point at with a ray: the instances are only where the shader puts them.
    mesh.raycast = () => {}
    mesh.userData.noShadow = true
    mesh.userData.vehicles = on.length
    mesh.onBeforeRender = tick
    made.push(mesh)
    return { mesh, g, aRide, aTint }
  }
  return {
    setRunning(next) {
      if (next && !clocks) {
        clock = new Float32Array(rows * 4)
        clocks = new THREE.DataTexture(clock, 1, rows, THREE.RGBAFormat, THREE.FloatType)
        clocks.minFilter = clocks.magFilter = THREE.NearestFilter
        uniforms.uClocks.value = clocks
      }
      const first = !!next && !states
      if (first) for (let i = 0; i < rows; i++) clock[i * 4] = uniforms.uRide.value
      if (!!next !== !!states) for (const m of wired) {
        const { LIFT_CLOCKS: _, ...defines } = m.defines ?? {}
        m.defines = next ? { ...defines, LIFT_CLOCKS: '' } : defines
        m.needsUpdate = true
      }
      states = next
      if (!next || !clocks) return
      for (let i = 0; i < rows; i++) {
        // Known from the first moment: it stands or it runs, and does not come to a stop for show.
        if (first) pace[i] = next[i] === 'run' ? 1 : 0
        clock[i * 4 + 1] = next[i] === 'unknown' ? 1 : 0
      }
      clocks.needsUpdate = true
    },
    moving: () => !still && !!states && pace.some((p, i) => p > 0 || states![i] === 'run'),
    vehicles: (geometry, material, on, name) => instanced(geometry, material, on, name).mesh,
    nearFar(near, far, material, on, nearM, name) {
      const two = [instanced(near, material, on, name), instanced(far, material, on, `${name}-far`)]
      const ride = (two[0].aRide.array as Float32Array).slice(), tint = (two[0].aTint?.array as Float32Array | undefined)?.slice()
      const side = ({ g, aRide, aTint }: typeof two[0]): LodSide => ({
        put(slot, i) {
          for (let k = 0; k < 4; k++) aRide.array[slot * 4 + k] = ride[i * 4 + k]
          if (aTint && tint) for (let k = 0; k < 3; k++) aTint.array[slot * 3 + k] = tint[i * 3 + k]
        },
        touch() { aRide.needsUpdate = true; if (aTint) aTint.needsUpdate = true },
        setCount(n) { g.instanceCount = n },
      })
      const lod = createLodSwitch(on.length, (i, out) => whereNow(ride, i * 4, out), nearM, side(two[0]), side(two[1]))
      for (const { mesh } of two) mesh.onBeforeRender = (_r, _s, camera) => { tick(); lod.tick(camera, mesh.matrixWorld) }
      return two.map((t) => t.mesh)
    },
    dispose() {
      for (const m of made) m.geometry.dispose()
      path.dispose(); clocks?.dispose()
    },
  }
}
