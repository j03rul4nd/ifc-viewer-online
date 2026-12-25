// ─── train-mesh ───────────────────────────────────────────────────────────────
// A commuter train in code: steel cars with four doors a side, a band in the
// colour of its line, a dark front with lamps. No operator's mark and no copy
// of a real series: the colour is the only thing taken from the map.
//
// Five instanced meshes draw every train there is. Metres: x along the car, y
// left, z up from the top of the rails.

import * as THREE from 'three'

type Tone = [number, number, number]
const STEEL: Tone = [0.62, 0.635, 0.65], ROOF: Tone = [0.4, 0.41, 0.42]
const GLASS: Tone = [0.03, 0.042, 0.055], UNDER: Tone = [0.055, 0.056, 0.06], FRONT: Tone = [0.035, 0.037, 0.043], SEAM: Tone = [0.09, 0.09, 0.095]

export const CAR_LENGTH_M = 19.5
const HALF = CAR_LENGTH_M / 2, W = 1.4
/** Side of the body, from the floor up: (y, z) of its left half. It leans in at the eaves. */
const SECTION: Array<[number, number]> = [[1.3, 0.95], [W, 1.12], [W, 3.12], [1.32, 3.42], [1.05, 3.6], [0.55, 3.68], [0, 3.7]]

class Builder {
  readonly pos: number[] = []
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
  done(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry()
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
  // Windows, then the doors over them.
  const from = cab ? [-HALF + 0.5, HALF - 2.7] : [-HALF + 0.5, HALF - 0.5]
  b.sides(from[0], from[1], 1.98, 2.86, GLASS)
  for (const x of DOORS) {
    if (cab && x > 6) continue
    b.sides(x - 0.52, x - 0.08, 1.98, 2.8, GLASS, 0.1); b.sides(x + 0.08, x + 0.52, 1.98, 2.8, GLASS, 0.1)
    b.sides(x - 0.02, x + 0.02, 1.13, 2.94, SEAM, 0.1)
  }
  if (cab) b.sides(HALF - 2.1, HALF - 1.4, 1.9, 2.86, GLASS)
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
export interface DrawnTrain { colour: THREE.Color; /** Only the cars that are on the map. */ cars: Array<TrainPose & { first: boolean; last: boolean }> }

const HEAD = new THREE.Color(2.2, 2.1, 1.8), TAIL = new THREE.Color(1.6, 0.05, 0.04)

export interface TrainMeshes { group: THREE.Group; draw(trains: ReadonlyArray<DrawnTrain>): void; dispose(): void }

export function createTrainMeshes(): TrainMeshes {
  const group = new THREE.Group()
  group.name = 'moving-trains'
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.15, roughness: 0.42 })
  const colour = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0, roughness: 0.45 })
  const light = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })
  // Solid in the see-through view: a train is what one looks for there.
  for (const m of [paint, colour, light]) m.userData.subsurfaceOwned = true
  const geos = { mid: carBody(false), cab: carBody(true), midBand: carBand(false), cabBand: carBand(true), lamps: carLamps() }
  let room = 0
  let meshes: Record<keyof typeof geos, THREE.InstancedMesh> | null = null
  const make = (n: number): void => {
    if (meshes) for (const m of Object.values(meshes)) { group.remove(m); m.dispose() }
    room = n
    const of = (k: keyof typeof geos, mat: THREE.Material): THREE.InstancedMesh => {
      const m = new THREE.InstancedMesh(geos[k], mat, n)
      m.name = `moving-trains-${k}`; m.count = 0; m.frustumCulled = false
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
      m.receiveShadow = mat !== light
      if (mat !== paint) { m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); m.instanceColor.setUsage(THREE.DynamicDrawUsage) }
      // Moving things are not picked: the map's own objects are behind them.
      m.raycast = () => {}
      group.add(m)
      return m
    }
    meshes = { mid: of('mid', paint), cab: of('cab', paint), midBand: of('midBand', colour), cabBand: of('cabBand', colour), lamps: of('lamps', light) }
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'ZYX'), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1)
  return {
    group,
    draw(trains) {
      const need = trains.reduce((n, t) => n + t.cars.length, 0)
      if (need > room) make(Math.max(32, Math.ceil(need * 1.5)))
      if (!meshes) return
      const n = { mid: 0, cab: 0 }
      for (const t of trains) for (const c of t.cars) {
        const end = c.first || c.last, back = c.last && !c.first
        q.setFromEuler(e.set(0, back ? c.pitch : -c.pitch, c.yaw + (back ? Math.PI : 0)))
        m4.compose(p.set(c.x, c.y, c.z), q, one)
        if (end) {
          meshes.cab.setMatrixAt(n.cab, m4); meshes.cabBand.setMatrixAt(n.cab, m4); meshes.lamps.setMatrixAt(n.cab, m4)
          meshes.cabBand.setColorAt(n.cab, t.colour); meshes.lamps.setColorAt(n.cab, back ? TAIL : HEAD)
          n.cab++
        } else { meshes.mid.setMatrixAt(n.mid, m4); meshes.midBand.setMatrixAt(n.mid, m4); meshes.midBand.setColorAt(n.mid, t.colour); n.mid++ }
      }
      for (const [k, m] of Object.entries(meshes)) {
        m.count = k.startsWith('mid') ? n.mid : n.cab
        m.instanceMatrix.needsUpdate = true
        if (m.instanceColor) m.instanceColor.needsUpdate = true
      }
    },
    dispose() {
      group.removeFromParent()
      if (meshes) for (const m of Object.values(meshes)) m.dispose()
      for (const g of Object.values(geos)) g.dispose()
      for (const m of [paint, colour, light]) m.dispose()
    },
  }
}
