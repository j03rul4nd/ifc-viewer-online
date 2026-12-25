// ─── track-detail ─────────────────────────────────────────────────────────────
// What lies between and beside the rails, for whoever stands next to them:
// cast sleepers with their fastenings and the loose stones round them. The whole
// layer has plain sleepers on a flat bed (rail-detail); only the few hundred
// round the eye get this, and they are chosen again as the eye moves. Four draw
// calls, however long the railway is.
//
// Map units in the plane (x east, y north), like the layer it hangs from.

import * as THREE from 'three'
import { Solid, type Tone } from '../trains/solid'

/** One sleeper: its middle, on the bed, which way the track runs, the gauge, and whether it lies in stone. */
export interface SleeperAt { x: number; y: number; z: number; yaw: number; gauge: number; stone: boolean }

/** So many are dressed at once, and none further than this. */
const MOST = 1000, FAR_M = 80
/** Of those, the nearest have their stones and clips. */
const CLOSE = 320
/** The eye moves this much before they are chosen again. */
const MOVED_M = 5
const CONCRETE: Tone = [0.27, 0.262, 0.245], IRON: Tone = [0.12, 0.095, 0.075], CLIP: Tone = [0.085, 0.08, 0.075], PAD: Tone = [0.025, 0.025, 0.026]

/** A prestressed sleeper: wide and high under the rails, lower in the middle. Length 1 is a length of 2.4 m. */
function sleeper(): THREE.BufferGeometry {
  const o = new Solid(), L = 1.2, s: Array<[number, number, number, number]> = [[-L, 0.11, 0.085, 0.155], [-0.93, 0.135, 0.1, 0.172], [-0.5, 0.135, 0.1, 0.172], [-0.28, 0.115, 0.088, 0.142], [0.28, 0.115, 0.088, 0.142], [0.5, 0.135, 0.1, 0.172], [0.93, 0.135, 0.1, 0.172], [L, 0.11, 0.085, 0.155]]
  o.paint(CONCRETE)
  for (let i = 1; i < s.length; i++) {
    const [y0, b0, t0, z0] = s[i - 1], [y1, b1, t1, z1] = s[i], e = 0.018
    o.quad([t0, y0, z0], [t1, y1, z1], [-t1, y1, z1], [-t0, y0, z0])
    o.bothEnds(() => { o.quad([t0 + e * 0.5, y0, z0 - e], [t1 + e * 0.5, y1, z1 - e], [t1, y1, z1], [t0, y0, z0]); o.quad([b0, y0, 0], [b1, y1, 0], [t1 + e * 0.5, y1, z1 - e], [t0 + e * 0.5, y0, z0 - e]) })
  }
  o.bothSides(() => { const [y, b, t, z] = s[s.length - 1]; o.quad([b, y, 0], [-b, y, 0], [-t, y, z], [t, y, z]) })
  return o.done()
}

/** Under one rail: plate, pad, the two shoulders and the bent clips that hold its foot. */
function fastening(): THREE.BufferGeometry {
  const o = new Solid()
  o.paint(PAD); o.box(-0.085, 0.085, -0.09, 0.09, 0.165, 0.181)
  o.bothSides((side) => {
    o.paint(IRON); o.box(-0.055, 0.055, 0.082, 0.135, 0.165, 0.2, 0.006)
    o.paint(CLIP); const s = side
    o.pipe([[-0.06 * s, 0.13, 0.19], [-0.05 * s, 0.1, 0.225], [-0.02 * s, 0.066, 0.196], [0.02 * s, 0.066, 0.196], [0.05 * s, 0.1, 0.225], [0.06 * s, 0.13, 0.19]], 0.0095, 4)
  })
  return o.done()
}

/** The stones of one bay, 0.6 m along and 3.4 m across, banked up at the ends of the sleeper. */
function stones(): THREE.BufferGeometry {
  const o = new Solid()
  let seed = 5
  const rnd = (): number => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
  for (let i = 0; i < 84; i++) {
    const y = (rnd() - 0.5) * 3.5, end = Math.abs(y) > 1.25, x = end ? (rnd() - 0.5) * 0.6 : (rnd() < 0.5 ? -1 : 1) * (0.14 + rnd() * 0.17), r = 0.03 + rnd() * 0.026
    const z = 0.02 + (end ? 0.075 * Math.max(0, 1 - Math.abs(Math.abs(y) - 1.42) / 0.36) : 0.055 + rnd() * 0.035)
    const k = 0.62 + rnd() * 0.62, warm = rnd(), turn = rnd() * 3
    o.paint([0.235 * k, (0.222 - 0.02 * warm) * k, (0.205 - 0.045 * warm) * k])
    // A broken stone: four corners round and a face on top, tilted, no two alike.
    const n = 4, tilt = (rnd() - 0.5) * 0.9, cap = 0.5 + rnd() * 0.25, ring = Array.from({ length: n }, (_, q): [number, number, number] => { const a = turn + (q / n) * Math.PI * 2, R = r * (0.75 + rnd() * 0.5); return [x + Math.cos(a) * R, y + Math.sin(a) * R, z - r * 0.5 + rnd() * r * 0.5] })
    const top = ring.map(([a, b, c], q): [number, number, number] => [x + (a - x) * cap + r * 0.1, y + (b - y) * cap, c + r * (0.85 + tilt * Math.cos(q * 1.57))])
    for (let q = 0; q < n; q++) o.quad(ring[q], ring[(q + 1) % n], top[(q + 1) % n], top[q])
    o.quad(top[0], top[1], top[2], top[3])
  }
  return o.done()
}

/** Null where there is nothing to dress. */
export function createTrackDetail(all: ReadonlyArray<SleeperAt>, mToN: number): THREE.Group | null {
  if (all.length === 0) return null
  const cell = 25 * mToN, grid = new Map<string, number[]>()
  all.forEach((s, i) => { const k = `${Math.floor(s.x / cell)}:${Math.floor(s.y / cell)}`, had = grid.get(k); if (had) had.push(i); else grid.set(k, [i]) })
  const group = new THREE.Group(), material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0.05, transparent: true, depthWrite: true })
  group.name = 'osm-track-detail'
  const make = (name: string, g: THREE.BufferGeometry, n: number): THREE.InstancedMesh => {
    const m = new THREE.InstancedMesh(g, material, n)
    m.name = `osm-track-${name}`; m.count = 0; m.frustumCulled = false; m.receiveShadow = true; m.raycast = () => {}
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.renderOrder = 4.1
    group.add(m)
    return m
  }
  const beds = make('stones', stones(), CLOSE), bars = make('sleepers', sleeper(), MOST), clips = make('fastenings', fastening(), CLOSE * 2), steel = make('rails', rails(), MOST * 2)
  const eye = new THREE.Vector3(), was = new THREE.Vector3(Infinity, 0, 0), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(), up = new THREE.Vector3(0, 0, 1)
  const choose = (): void => {
    const near: Array<[number, number]> = [], far = FAR_M * mToN, n = Math.ceil(far / cell), cx = Math.floor(eye.x / cell), cy = Math.floor(eye.y / cell)
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (const k of grid.get(`${cx + i}:${cy + j}`) ?? []) { const s = all[k], d = Math.hypot(s.x - eye.x, s.y - eye.y, s.z - eye.z); if (d < far) near.push([d, k]) }
    near.sort((a, b) => a[0] - b[0]); near.length = Math.min(near.length, MOST)
    let laid = 0
    near.forEach(([, k], i) => {
      const s = all[k], h = Math.sin(k * 12.9898) * 43758.5453, r = h - Math.floor(h)
      q.setFromAxisAngle(up, s.yaw)
      bars.setMatrixAt(i, m4.compose(p.set(s.x, s.y, s.z), q, sc.set(mToN, (mToN * (s.gauge + 0.97)) / 2.4, mToN)))
      const nx = -Math.sin(s.yaw), ny = Math.cos(s.yaw), w = s.gauge / 2 * mToN
      for (const side of [-1, 1]) { const at = i * 2 + (side + 1) / 2; steel.setMatrixAt(at, m4.compose(p.set(s.x + nx * w * side, s.y + ny * w * side, s.z), q, sc.setScalar(mToN))); if (i < CLOSE) clips.setMatrixAt(at, m4) }
      // The same stones turned and mirrored lie differently in every bay.
      if (s.stone && i < CLOSE) beds.setMatrixAt(laid++, m4.compose(p, q.setFromAxisAngle(up, s.yaw + (r > 0.5 ? Math.PI : 0)), sc.set(mToN, (mToN * (s.gauge + 0.97)) / 2.4 * (0.96 + 0.08 * r), mToN * (0.85 + 0.3 * r))).setPosition(s.x, s.y, s.z))
    })
    bars.count = near.length; steel.count = near.length * 2; clips.count = Math.min(CLOSE, near.length) * 2; beds.count = laid
    for (const m of [bars, clips, beds, steel]) m.instanceMatrix.needsUpdate = true
  }
  // Asked by the picture itself: this layer has no clock of its own.
  bars.onBeforeRender = (_r, _s, camera) => {
    if (!(camera as THREE.PerspectiveCamera).isPerspectiveCamera && !(camera as THREE.OrthographicCamera).isOrthographicCamera) return
    group.worldToLocal(eye.setFromMatrixPosition(camera.matrixWorld))
    if (eye.distanceTo(was) < MOVED_M * mToN) return
    was.copy(eye); choose()
  }
  bars.count = 1; bars.setMatrixAt(0, m4.makeScale(0, 0, 0))
  return group
}

/** Both rails over one bay: foot, web and a head with round shoulders, polished on top. */
function rails(): THREE.BufferGeometry {
  const o = new Solid(), half: Array<[number, number]> = [[0.076, 0.178], [0.074, 0.191], [0.02, 0.205], [0.0105, 0.222], [0.0105, 0.278], [0.036, 0.292], [0.0375, 0.318], [0.029, 0.33], [0, 0.3335]], x = 0.302
  const tones: Tone[] = [[0.12, 0.085, 0.062], [0.13, 0.092, 0.066], [0.1, 0.072, 0.054], [0.105, 0.075, 0.056], [0.12, 0.09, 0.068], [0.19, 0.165, 0.145], [0.36, 0.36, 0.36], [0.52, 0.53, 0.54]]
  for (let i = 1; i < half.length; i++) {
    const [y0, z0] = half[i - 1], [y1, z1] = half[i]
    o.paint(tones[i - 1], { metal: i > 6 ? 1 : 0 })
    o.quad([x, y0, z0], [-x, y0, z0], [-x, y1, z1], [x, y1, z1]); o.quad([-x, -y0, z0], [x, -y0, z0], [x, -y1, z1], [-x, -y1, z1])
  }
  return o.done()
}

/** Broken stone on the flat bed, further off than the loose stones go: tone only, and gone where it would shimmer. */
export function stonyBed(m: THREE.MeshStandardMaterial, beds: ReadonlyArray<readonly number[]>): void {
  const had = m.onBeforeCompile, key = m.customProgramCacheKey?.bind(m)
  m.onBeforeCompile = (s, r) => {
    had?.call(m, s, r)
    s.uniforms.uBeds = { value: beds.map((c) => new THREE.Vector3(c[0], c[1], c[2])) }
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vBedAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBedAt = (modelMatrix * vec4(position, 1.0)).xz;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vBedAt; uniform vec3 uBeds[${beds.length}];
      float stoneHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }`)
      .replace('#include <emissivemap_fragment>', `float bed = 0.0; for (int i = 0; i < ${beds.length}; i++) bed = max(bed, 1.0 - smoothstep(0.004, 0.02, distance(vColor.rgb, uBeds[i])));
      if (bed > 0.0) {
        vec2 at = vBedAt / 0.062, id = floor(at); float best = 9.0, tone = 0.5, px = length(fwidth(vBedAt));
        for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) { vec2 c = id + vec2(float(i), float(j)); vec2 o = c + vec2(stoneHash(c), stoneHash(c + 7.3)); float d = distance(at, o); if (d < best) { best = d; tone = stoneHash(c + 3.1); } }
        float seen = 1.0 - smoothstep(0.03, 0.12, px), big = stoneHash(floor(vBedAt / 1.9)) * 0.5 + stoneHash(floor(vBedAt / 0.8)) * 0.5;
        diffuseColor.rgb *= mix(1.0, (0.62 + 0.62 * tone) * (1.12 - 0.55 * smoothstep(0.25, 0.85, best)), bed * seen);
        // Rust and brake dust make it browner and darker than fresh stone.
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.8, 0.71, 0.62), bed * 0.55);
        diffuseColor.rgb *= 1.0 + bed * 0.05 * (big - 0.5);
      }
      #include <emissivemap_fragment>`)
  }
  m.customProgramCacheKey = () => `${key ? key() : ''}|stony${beds.length}`
}
