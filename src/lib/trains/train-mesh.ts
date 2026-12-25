// ─── train-mesh ───────────────────────────────────────────────────────────────
// A commuter train in code: steel cars with four doors a side, a band in the
// colour of its line, a dark front with lamps. No operator's mark and no copy
// of a real series: the colour is the only thing taken from the map.
//
// After dark it is lit from inside, by the map's own night: people against the
// lamps, white light ahead of the front and a glow on the bed beside it.
//
// Ten instanced meshes at most (seven by day) draw every train there is. Metres: x along the car, y
// left, z up from the top of the rails.

import * as THREE from 'three'

type Tone = [number, number, number]
const STEEL: Tone = [0.62, 0.635, 0.65], ROOF: Tone = [0.4, 0.41, 0.42]
const GLASS: Tone = [0.03, 0.042, 0.055], UNDER: Tone = [0.055, 0.056, 0.06], FRONT: Tone = [0.035, 0.037, 0.043], SEAM: Tone = [0.09, 0.09, 0.095]

export const CAR_LENGTH_M = 19.5
const HALF = CAR_LENGTH_M / 2, W = 1.4
/** Side of the body, from the floor up: (y, z) of its left half. It leans in at the eaves. */
const SECTION: Array<[number, number]> = [[1.3, 0.95], [W, 1.12], [W, 3.12], [1.32, 3.42], [1.05, 3.6], [0.55, 3.68], [0, 3.7]]

/** How much of the glass band a pane shows: (metres along + 1/2 car, height in it). */
const U = (x: number): number => (x + HALF) / CAR_LENGTH_M, GLASS_Z0 = 1.9, GLASS_Z1 = 2.9

class Builder {
  readonly pos: number[] = []
  readonly uv: number[] = []
  readonly col: number[] = []
  quad(a: number[], b: number[], c: number[], d: number[], t: Tone): void {
    for (const p of [a, b, c, a, c, d]) { this.pos.push(p[0], p[1], p[2]); this.col.push(...t) }
  }
  /** Axis-aligned box, by its corners. */
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, t: Tone, bottom = false): void {
    const p = (x: number, y: number, z: number): number[] => [x, y, z]
    this.quad(p(x0, y0, z0), p(x1, y0, z0), p(x1, y0, z1), p(x0, y0, z1), t)
    this.quad(p(x1, y1, z0), p(x0, y1, z0), p(x0, y1, z1), p(x1, y1, z1), t)
    this.quad(p(x1, y0, z0), p(x1, y1, z0), p(x1, y1, z1), p(x1, y0, z1), t)
    this.quad(p(x0, y1, z0), p(x0, y0, z0), p(x0, y0, z1), p(x0, y1, z1), t)
    this.quad(p(x0, y0, z1), p(x1, y0, z1), p(x1, y1, z1), p(x0, y1, z1), t)
    if (bottom) this.quad(p(x0, y1, z0), p(x1, y1, z0), p(x1, y0, z0), p(x0, y0, z0), t)
  }
  /** A pane on both sides of the car, a hair proud of it. */
  sides(x0: number, x1: number, z0: number, z1: number, t: Tone, out = 0.03): void {
    const y = W + out
    this.quad([x1, y, z0], [x0, y, z0], [x0, y, z1], [x1, y, z1], t)
    this.quad([x0, -y, z0], [x1, -y, z0], [x1, -y, z1], [x0, -y, z1], t)
  }
  /** Panes of glass on both sides, placed in the picture of the inside. */
  panes(x0: number, x1: number, z0: number, z1: number, out = 0.03): void {
    this.sides(x0, x1, z0, z1, [1, 1, 1], out)
    const v = (z: number): number => (z - GLASS_Z0) / (GLASS_Z1 - GLASS_Z0)
    for (const [a, b] of [[x1, x0], [x0, x1]]) {
      const c = [[U(a), v(z0)], [U(b), v(z0)], [U(b), v(z1)], [U(a), v(z1)]]
      for (const i of [0, 1, 2, 0, 2, 3]) this.uv.push(c[i][0], c[i][1])
    }
  }
  /** A flat patch whose light fades to nothing at its rim. */
  fade(a: number[], b: number[], c: number[], d: number[], ka: number, kb: number, kc: number, kd: number): void {
    for (const [p, k] of [[a, ka], [b, kb], [c, kc], [a, ka], [c, kc], [d, kd]] as Array<[number[], number]>) { this.pos.push(p[0], p[1], p[2]); this.col.push(k, k, k) }
  }
  done(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry()
    if (this.uv.length > 0) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2))
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3))
    g.computeVertexNormals()
    return g
  }
}

const DOORS = [-7.2, -2.4, 2.4, 7.2]
const NOSE_M = 0.75

/** `cab`: the front of the train is at +x. */
function carBody(cab: boolean): THREE.BufferGeometry {
  const b = new Builder(), end = cab ? HALF - NOSE_M : HALF
  for (let i = 1; i < SECTION.length; i++) {
    const [y0, z0] = SECTION[i - 1], [y1, z1] = SECTION[i], t = z0 >= 3.3 ? ROOF : STEEL
    b.quad([end, y0, z0], [-HALF, y0, z0], [-HALF, y1, z1], [end, y1, z1], t)
    b.quad([-HALF, -y0, z0], [end, -y0, z0], [end, -y1, z1], [-HALF, -y1, z1], t)
  }
  b.quad([-HALF, 1.3, 0.95], [end, 1.3, 0.95], [end, -1.3, 0.95], [-HALF, -1.3, 0.95], UNDER)
  const face = (x: number, dir: 1 | -1, t: Tone): void => {
    for (let i = 1; i < SECTION.length; i++) {
      const [y0, z0] = SECTION[i - 1], [y1, z1] = SECTION[i]
      if (dir === 1) b.quad([x, -y0, z0], [x, y0, z0], [x, y1, z1], [x, -y1, z1], t)
      else b.quad([x, y0, z0], [x, -y0, z0], [x, -y1, z1], [x, y1, z1], t)
    }
  }
  face(-HALF, -1, SEAM)
  // The bellows to the next car.
  b.box(-HALF - 0.28, -HALF, -0.62, 0.62, 1.1, 3.1, SEAM)
  if (!cab) { face(HALF, 1, SEAM); b.box(HALF, HALF + 0.28, -0.62, 0.62, 1.1, 3.1, SEAM) } else {
    // The front leans back above the desk: a dark mask with the screen in it.
    const low = HALF, high = HALF - 0.42
    const ring = SECTION.map(([y, z]) => [z < 2 ? low : low + ((z - 2) / 1.7) * (high - low), y * 0.93, z] as [number, number, number])
    for (let i = 1; i < SECTION.length; i++) {
      const [y0, z0] = SECTION[i - 1], [y1, z1] = SECTION[i], p = ring[i - 1], q = ring[i], t = z0 >= 3.3 ? ROOF : STEEL
      b.quad([p[0], p[1], p[2]], [end, y0, z0], [end, y1, z1], [q[0], q[1], q[2]], t)
      b.quad([end, -y0, z0], [p[0], -p[1], p[2]], [q[0], -q[1], q[2]], [end, -y1, z1], t)
      b.quad([p[0], -p[1], p[2]], [p[0], p[1], p[2]], [q[0], q[1], q[2]], [q[0], -q[1], q[2]], z0 < 1.1 ? UNDER : FRONT)
    }
    const at = (z: number): number => (z < 2 ? low : low + ((z - 2) / 1.7) * (high - low)) + 0.015
    b.quad([at(2.1), -1.12, 2.1], [at(2.1), 1.12, 2.1], [at(3.2), 1.06, 3.2], [at(3.2), -1.06, 3.2], GLASS)
    b.box(low - 0.5, low + 0.16, -1.05, 1.05, 0.28, 0.82, UNDER)
  }
  // The joint of the doors. The glass is carGlass.
  for (const x of DOORS) if (!cab || x < 6) b.sides(x - 0.02, x + 0.02, 1.13, 2.94, SEAM, 0.1)
  // Pillars between the windows, away from the doors.
  for (const x of [-4.8, 0, 4.8]) b.sides(x - 0.07, x + 0.07, 1.98, 2.86, STEEL, 0.06)
  // Bogies, wheels and boxes under the floor.
  for (const x of [-6.9, 6.9]) {
    b.box(x - 1.55, x + 1.55, -1.05, 1.05, 0.42, 0.8, UNDER)
    for (const w of [-1.05, 1.05]) for (const y of [-0.79, 0.65]) b.box(x + w - 0.4, x + w + 0.4, y, y + 0.14, 0, 0.8, [0.12, 0.12, 0.125])
  }
  b.box(-4.6, -0.6, -1.2, 1.2, 0.36, 0.95, UNDER); b.box(0.4, 4.7, -1.15, 1.15, 0.42, 0.95, UNDER)
  // Air conditioning, and a frame for the wire on the middle cars.
  b.box(-2.2, 1.6, -0.85, 0.85, 3.6, 3.98, ROOF)
  if (!cab) b.box(-7.6, -5.4, -0.7, 0.7, 3.62, 3.8, SEAM)
  return b.done()
}

/** Windows, and the panes of the doors over them. */
function carGlass(cab: boolean): THREE.BufferGeometry {
  const b = new Builder()
  b.panes(-HALF + 0.5, cab ? HALF - 2.7 : HALF - 0.5, 1.98, 2.86)
  for (const x of DOORS) if (!cab || x < 6) { b.panes(x - 0.52, x - 0.08, 1.98, 2.8, 0.1); b.panes(x + 0.08, x + 0.52, 1.98, 2.8, 0.1) }
  if (cab) b.panes(HALF - 2.1, HALF - 1.4, 1.9, 2.86)
  return b.done()
}

/**
 * What a window shows after dark: the lamps along the ceiling, the far side
 * with its black panes, and heads and shoulders in front of it. Made here,
 * the same for every car; no picture is loaded.
 */
function insideTexture(): THREE.DataTexture {
  const w = 1024, h = 64, d = new Uint8Array(w * h * 4)
  let seed = 7
  const rnd = (): number => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
  const people: Array<{ x: number; top: number; r: number; hair: number; wear: Tone }> = []
  const wear: Tone[] = [[0.2, 0.23, 0.32], [0.34, 0.32, 0.3], [0.46, 0.42, 0.36], [0.3, 0.16, 0.15], [0.16, 0.26, 0.25], [0.52, 0.52, 0.54], [0.14, 0.14, 0.16]]
  for (let x = -HALF + 0.8; x < HALF - 0.8; x += 0.42 + rnd() * 0.75) {
    const standing = rnd() < 0.35
    people.push({ x, top: standing ? 2.5 + rnd() * 0.18 : 2.16 + rnd() * 0.12, r: 0.105 + rnd() * 0.02, hair: 0.07 + rnd() * 0.1, wear: wear[Math.floor(rnd() * wear.length)] })
  }
  const seen = (x: number, z: number, door: number, near: typeof people): Tone => {
    // Wall, brighter towards the lamps.
    let c: Tone | null = null, k = 0.56 + 0.34 * ((z - GLASS_Z0) / (GLASS_Z1 - GLASS_Z0))
    if (z > 2.76) k = 1
    if (z > 2.1 && z < 2.66 && (door < 0.55 ? door > 0.07 : (((x + 40) % 1.6) > 0.14))) k = 0.11
    // The rail and its straps.
    if (z > 2.7 && z < 2.725) k = 0.42
    if (z > 2.58 && z < 2.7 && ((x + 40) % 0.42) < 0.05) k = 0.62
    for (const p of near) {
      const dx = Math.abs(x - p.x)
      const head = Math.hypot(dx, (z - (p.top - 0.12)) * 0.85) < p.r
      const body = z < p.top - 0.24 && dx < 0.23 - Math.max(0, z - (p.top - 0.36)) * 0.9
      if (body) c = p.wear.map((q) => q * (0.75 + 0.5 * (z - GLASS_Z0))) as Tone
      if (head) c = [p.hair * 1.15, p.hair, p.hair * 0.9]
    }
    return c ?? [k, k * 0.965, k * 0.87]
  }
  // Four looks a point: from the next track an edge in steps is easy to see.
  const sum = new Float32Array(w * h * 3)
  for (let i = 0; i < w * 2; i++) {
    const x = ((i + 0.5) / (w * 2) - 0.5) * CAR_LENGTH_M, door = Math.min(...DOORS.map((q) => Math.abs(q - x))), near = people.filter((p) => Math.abs(p.x - x) <= 0.3)
    for (let j = 0; j < h * 2; j++) {
      const c = seen(x, GLASS_Z0 + ((j + 0.5) / (h * 2)) * (GLASS_Z1 - GLASS_Z0), door, near), o = ((j >> 1) * w + (i >> 1)) * 3
      for (let m = 0; m < 3; m++) sum[o + m] += c[m] / 4
    }
  }
  for (let i = 0; i < w * h; i++) { for (let m = 0; m < 3; m++) d[i * 4 + m] = Math.min(255, 255 * sum[i * 3 + m]); d[i * 4 + 3] = 255 }
  const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat)
  t.colorSpace = THREE.SRGBColorSpace
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8
  t.needsUpdate = true
  return t
}

/** Light of the front on the rails: from the nose on, wider and fainter. */
function carBeam(): THREE.BufferGeometry {
  const b = new Builder(), n = 12, m = 6, far = 42
  const at = (i: number, j: number): number[] => { const s = i / n, y = (j / m - 0.5) * 2; return [HALF + 0.6 + far * s * s, y * (1.1 + 1.7 * s), 0.05] }
  const k = (i: number, j: number): number => { const s = i / n, y = (j / m - 0.5) * 2; return (1 - s) ** 1.6 * Math.min(1, 0.35 + s * 4) * (1 - y * y) ** 1.2 }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) b.fade(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), k(i, j), k(i + 1, j), k(i + 1, j + 1), k(i, j + 1))
  return b.done()
}

/** What the windows leave on the bed on either side of a car. */
function carSpill(): THREE.BufferGeometry {
  const b = new Builder(), rows: Array<[number, number]> = [[1.45, 0.25], [2.1, 1], [3, 0.6], [4.2, 0.2], [5.6, 0]]
  for (const side of [-1, 1]) for (let i = 1; i < rows.length; i++) {
    const [y0, k0] = rows[i - 1], [y1, k1] = rows[i]
    const q = [[-HALF - 0.25, y0 * side, 0.04], [HALF + 0.25, y0 * side, 0.04], [HALF + 0.25, y1 * side, 0.04], [-HALF - 0.25, y1 * side, 0.04]]
    if (side > 0) b.fade(q[0], q[1], q[2], q[3], k0, k0, k1, k1); else b.fade(q[3], q[2], q[1], q[0], k1, k1, k0, k0)
  }
  return b.done()
}

/** The glare round each lamp. */
function carHalo(): THREE.BufferGeometry {
  const b = new Builder(), x = HALF + 0.22, n = 14
  for (const y of [-0.98, 0.98]) for (const [r0, r1, k0, k1] of [[0, 0.22, 0.9, 0.42], [0.22, 0.5, 0.42, 0.12], [0.5, 1.05, 0.12, 0]]) for (let i = 0; i < n; i++) {
    const p = (r: number, a: number): number[] => [x, y + Math.cos(a) * r, 1.21 + Math.sin(a) * r], a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2
    b.fade(p(r0, a0), p(r1, a0), p(r1, a1), p(r0, a1), k0, k1, k1, k0)
  }
  return b.done()
}

/** What wears the colour of the line: the doors, a band along the eaves and one under the windows, and the front. */
function carBand(cab: boolean): THREE.BufferGeometry {
  const b = new Builder(), w: Tone = [1, 1, 1], end = cab ? HALF - NOSE_M : HALF
  b.sides(-HALF + 0.05, end, 1.62, 1.86, w, 0.06)
  b.sides(-HALF + 0.05, end, 2.94, 3.14, w, 0.06)
  for (const x of DOORS) if (!cab || x < 6) b.sides(x - 0.7, x + 0.7, 1.13, 2.94, w, 0.07)
  if (cab) b.quad([HALF + 0.02, -1.27, 1.42], [HALF + 0.02, 1.27, 1.42], [HALF + 0.02, 1.27, 1.95], [HALF + 0.02, -1.27, 1.95], w)
  return b.done()
}

/** Two lamps of the front, their colour the instance's. */
function carLamps(): THREE.BufferGeometry {
  const b = new Builder(), w: Tone = [1, 1, 1], x = HALF + 0.05
  for (const y of [-0.98, 0.98]) b.quad([x, y - 0.17, 1.1], [x, y + 0.17, 1.1], [x, y + 0.17, 1.32], [x, y - 0.17, 1.32], w)
  return b.done()
}

export interface TrainPose { x: number; y: number; z: number; yaw: number; pitch: number }
export interface DrawnTrain { colour: THREE.Color; /** 1 is a car of 20 m; a small-profile metro is smaller all round. */ size?: number; /** It stands in the model of a station, which has light of its own. */ lit?: boolean; /** Only the cars that are on the map. */ cars: Array<TrainPose & { first: boolean; last: boolean }> }

/** Light on the body of a train in a lit station at night. */
const STATION_LIGHT = 0.6

const HEAD = new THREE.Color(2.2, 2.1, 1.8), TAIL = new THREE.Color(1.6, 0.05, 0.04)

export interface TrainMeshes {
  group: THREE.Group
  draw(trains: ReadonlyArray<DrawnTrain>): void
  /** 0 by day, 1 at night: the map's own measure of how much glass is lit. */
  setNight(k: number): void
  dispose(): void
}

export function createTrainMeshes(): TrainMeshes {
  const group = new THREE.Group()
  group.name = 'moving-trains'
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.15, roughness: 0.42 })
  const colour = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0, roughness: 0.45 })
  // The body has no colour per train, so that slot says how much of a station's light falls on it, over 1.
  paint.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <color_pars_vertex>', '#include <color_pars_vertex>\nvarying float vLit;')
      .replace('#include <color_vertex>', 'vColor.rgb = color;\nvLit = instanceColor.r - 1.0;')
    s.fragmentShader = s.fragmentShader.replace('#include <color_pars_fragment>', '#include <color_pars_fragment>\nvarying float vLit;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vLit;')
  }
  const light = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })
  const inside = insideTexture()
  const glass = new THREE.MeshStandardMaterial({ color: new THREE.Color(...GLASS), metalness: 0, roughness: 0.12, emissive: 0xffffff, emissiveMap: inside, emissiveIntensity: 0 })
  const glow = (): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false })
  const pool = glow(), beamLight = glow(), halo = glow()
  let night = 0
  // Solid in the see-through view: a train is what one looks for there.
  for (const m of [paint, colour, light, glass, pool, beamLight, halo]) m.userData.subsurfaceOwned = true
  const geos = { mid: carBody(false), cab: carBody(true), midBand: carBand(false), cabBand: carBand(true), midGlass: carGlass(false), cabGlass: carGlass(true), lamps: carLamps(), halo: carHalo(), beam: carBeam(), spill: carSpill() }
  let room = 0
  let meshes: Record<keyof typeof geos, THREE.InstancedMesh> | null = null
  const make = (n: number): void => {
    if (meshes) for (const m of Object.values(meshes)) { group.remove(m); m.dispose() }
    room = n
    const of = (k: keyof typeof geos, mat: THREE.Material): THREE.InstancedMesh => {
      const m = new THREE.InstancedMesh(geos[k], mat, n)
      m.name = `moving-trains-${k}`; m.count = 0; m.frustumCulled = false
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
      m.receiveShadow = mat === paint || mat === colour
      if (mat === pool || mat === beamLight || mat === halo) { m.renderOrder = 20; m.visible = night > 0.05 }
      if (mat === colour || mat === light || mat === halo || mat === paint) { m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); m.instanceColor.setUsage(THREE.DynamicDrawUsage) }
      // Moving things are not picked: the map's own objects are behind them.
      m.raycast = () => {}
      group.add(m)
      return m
    }
    meshes = { mid: of('mid', paint), cab: of('cab', paint), midBand: of('midBand', colour), cabBand: of('cabBand', colour), midGlass: of('midGlass', glass), cabGlass: of('cabGlass', glass), lamps: of('lamps', light), halo: of('halo', halo), beam: of('beam', beamLight), spill: of('spill', pool) }
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'ZYX'), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), lit = new THREE.Color(), band = new THREE.Color()
  return {
    group,
    draw(trains) {
      const need = trains.reduce((n, t) => n + t.cars.length, 0)
      if (need > room) make(Math.max(32, Math.ceil(need * 1.5)))
      if (!meshes) return
      const n = { mid: 0, cab: 0, beam: 0, spill: 0 }
      for (const t of trains) for (const c of t.cars) {
        lit.setScalar(1 + (t.lit ? STATION_LIGHT * night : 0)); band.copy(t.colour).multiplyScalar(t.lit ? 1 + 3 * night : 1)
        const end = c.first || c.last, back = c.last && !c.first
        q.setFromEuler(e.set(0, back ? c.pitch : -c.pitch, c.yaw + (back ? Math.PI : 0)))
        m4.compose(p.set(c.x, c.y, c.z), q, one.setScalar(t.size ?? 1))
        meshes.spill.setMatrixAt(n.spill++, m4)
        if (end) {
          meshes.cabGlass.setMatrixAt(n.cab, m4); meshes.halo.setMatrixAt(n.cab, m4); meshes.halo.setColorAt(n.cab, back ? TAIL : HEAD)
          if (!back) meshes.beam.setMatrixAt(n.beam++, m4)
          meshes.cab.setMatrixAt(n.cab, m4); meshes.cabBand.setMatrixAt(n.cab, m4); meshes.lamps.setMatrixAt(n.cab, m4)
          meshes.cab.setColorAt(n.cab, lit); meshes.cabBand.setColorAt(n.cab, band); meshes.lamps.setColorAt(n.cab, back ? TAIL : HEAD)
          n.cab++
        } else { meshes.midGlass.setMatrixAt(n.mid, m4); meshes.mid.setMatrixAt(n.mid, m4); meshes.midBand.setMatrixAt(n.mid, m4); meshes.mid.setColorAt(n.mid, lit); meshes.midBand.setColorAt(n.mid, band); n.mid++ }
      }
      for (const [k, m] of Object.entries(meshes)) {
        m.count = k === 'beam' ? n.beam : k === 'spill' ? n.spill : k.startsWith('mid') ? n.mid : n.cab
        m.instanceMatrix.needsUpdate = true
        if (m.instanceColor) m.instanceColor.needsUpdate = true
      }
    },
    setNight(k) {
      if (k === night) return
      night = k
      glass.emissiveIntensity = 2.1 * k
      // The street and the platforms light a train too; the moon alone leaves its colour black.
      paint.color.setScalar(1 + 0.4 * k); colour.color.setScalar(1 + 1.1 * k)
      beamLight.color.setRGB(0.3 * k, 0.285 * k, 0.24 * k); pool.color.setRGB(0.075 * k, 0.068 * k, 0.054 * k); halo.color.setScalar(0.45 * k)
      if (meshes) for (const m of [meshes.beam, meshes.spill, meshes.halo]) m.visible = k > 0.05
    },
    dispose() {
      group.removeFromParent()
      if (meshes) for (const m of Object.values(meshes)) m.dispose()
      for (const g of Object.values(geos)) g.dispose()
      for (const m of [paint, colour, light, glass, pool, beamLight, halo]) m.dispose()
      inside.dispose()
    },
  }
}
