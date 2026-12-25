// ─── train-mesh ───────────────────────────────────────────────────────────────
// Draws every moving train. What a car is made of is in car-model, what it looks
// like in train-material; here is which one is drawn how finely, and where.
//
// A car close by has a saloon one can look into, one in the next street has its
// doors and its bogies, one far off is a body with a picture on its windows. Each
// kind and grade is one instanced mesh for all its cars and one for their glass,
// made when the first such car comes near.
//
// After dark it is lit from inside, by the map's own night, with white light
// ahead of the front and a glow on the bed beside it. Metres: x along the car,
// y left, z up from the top of the rails.

import * as THREE from 'three'
import { buildCar, lampPlaces, lampX, WIRE_M, type Grade } from './car-model'
import type { CarMaker } from './car-maker'
import { CAR_SPECS, type CarKind, type CarSpec } from './car-types'
import { createTrainMaterials } from './train-material'
import { insideTexture } from './window-picture'

export const CAR_LENGTH_M = 19.5

/** Triangles that fade: light on the ground and glare. */
class Glow {
  private readonly pos: number[] = []
  private readonly col: number[] = []
  quad(a: number[], b: number[], c: number[], d: number[], ka: number, kb: number, kc: number, kd: number): void {
    for (const [p, k] of [[a, ka], [b, kb], [c, kc], [a, ka], [c, kc], [d, kd]] as Array<[number[], number]>) { this.pos.push(p[0], p[1], p[2]); this.col.push(k, k, k) }
  }
  done(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3))
    return g
  }
}

/** Light of the front on the rails: from the nose on, wider and fainter. */
function beamOf(spec: CarSpec): THREE.BufferGeometry {
  const b = new Glow(), n = 12, m = 6, far = 42, x0 = (spec.pitch - spec.gap) / 2 + 0.6
  const at = (i: number, j: number): number[] => { const s = i / n, y = (j / m - 0.5) * 2; return [x0 + far * s * s, y * (1.1 + 1.7 * s), 0.05] }
  const k = (i: number, j: number): number => { const s = i / n, y = (j / m - 0.5) * 2; return (1 - s) ** 1.6 * Math.min(1, s * 5) * (1 - y * y) ** 1.2 }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) b.quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), k(i, j), k(i + 1, j), k(i + 1, j + 1), k(i, j + 1))
  return b.done()
}

/** What the windows leave on the bed on either side of a car. */
function spillOf(spec: CarSpec): THREE.BufferGeometry {
  const b = new Glow(), rows: Array<[number, number]> = [[1.45, 0.25], [2.1, 1], [3, 0.6], [4.2, 0.2], [5.6, 0]], h = spec.pitch / 2
  // Weaker at the ends, so that a train leaves a pool a car and no edge.
  const along: Array<[number, number]> = [[-h, 0], [-h + 3.5, 1], [h - 3.5, 1], [h, 0]]
  for (const side of [-1, 1]) for (let i = 1; i < rows.length; i++) for (let k = 1; k < along.length; k++) {
    const [y0, k0] = rows[i - 1], [y1, k1] = rows[i], [x0, e0] = along[k - 1], [x1, e1] = along[k]
    const q = [[x0, y0 * side, 0.04], [x1, y0 * side, 0.04], [x1, y1 * side, 0.04], [x0, y1 * side, 0.04]], g = [k0 * e0, k0 * e1, k1 * e1, k1 * e0]
    if (side > 0) b.quad(q[0], q[1], q[2], q[3], g[0], g[1], g[2], g[3]); else b.quad(q[3], q[2], q[1], q[0], g[3], g[2], g[1], g[0])
  }
  return b.done()
}

/** The dark under a car: deepest between the wheels, gone a metre out to either side. */
function shadeOf(spec: CarSpec, cab: boolean): THREE.BufferGeometry {
  const b = new Glow(), h = spec.pitch / 2, w = spec.half, nose = cab && spec.front === 'nose'
  const across: Array<[number, number]> = [[-w - 0.9, 0], [-w - 0.1, 0.42], [-w * 0.55, 0.72], [w * 0.55, 0.72], [w + 0.1, 0.42], [w + 0.9, 0]]
  // Along the car: how dark, how wide. It ends where the car ends, a long nose earlier and to a point.
  const along: Array<[number, number, number]> = [[-h - 0.5, 0, 1], [-h + 0.5, 0.8, 1], [-h + 1.5, 1, 1], ...(nose ? [[h - 6, 1, 1], [h - 2, 0.8, 0.8], [h + 0.2, 0, 0.45]] : [[h - 1.5, 1, 1], [h - 0.5, 0.8, 1], [h + 0.5, 0, 1]]) as Array<[number, number, number]>]
  for (let i = 1; i < along.length; i++) for (let j = 1; j < across.length; j++) {
    const [x0, e0, s0] = along[i - 1], [x1, e1, s1] = along[i], [y0, k0] = across[j - 1], [y1, k1] = across[j]
    b.quad([x0, y0 * s0, 0.015], [x1, y0 * s1, 0.015], [x1, y1 * s1, 0.015], [x0, y1 * s0, 0.015], k0 * e0, k0 * e1, k1 * e1, k1 * e0)
  }
  return b.done()
}

/** What falls out of the windows and door panes of one side on a platform beside it: brighter before each pane, gone by the third metre. */
function apronOf(spec: CarSpec): THREE.BufferGeometry {
  const b = new Glow(), h = (spec.pitch - spec.gap) / 2, n = 56, rows: Array<[number, number]> = [[0, 0.5], [0.35, 1], [0.95, 0.72], [1.8, 0.28], [2.9, 0]]
  const at = (x: number): number => { let k = Math.min(1, (h - Math.abs(x)) / 1.2) * 0.62; for (const d of spec.doors) k += 0.38 * Math.exp(-(((x - d) / (spec.door * 0.55)) ** 2)); return k }
  for (let i = 0; i < n; i++) for (let j = 1; j < rows.length; j++) {
    const x0 = -h + (2 * h * i) / n, x1 = -h + (2 * h * (i + 1)) / n, [y0, k0] = rows[j - 1], [y1, k1] = rows[j], Y = spec.half + 0.08
    b.quad([x0, Y + y0, 0], [x1, Y + y0, 0], [x1, Y + y1, 0], [x0, Y + y1, 0], k0 * at(x0), k0 * at(x1), k1 * at(x1), k1 * at(x0))
  }
  return b.done()
}

/** The glare round each lamp. */
function haloOf(spec: CarSpec): THREE.BufferGeometry {
  const b = new Glow(), x = lampX(spec) + 0.12, n = 14, [[y0, z]] = lampPlaces(spec)
  for (const y of [-y0, y0]) for (const [r0, r1, k0, k1] of [[0, 0.13, 0.7, 0.26], [0.13, 0.32, 0.26, 0.06], [0.32, 0.7, 0.06, 0]]) for (let i = 0; i < n; i++) {
    const p = (r: number, a: number): number[] => [x, y + Math.cos(a) * r, z + Math.sin(a) * r], a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2
    b.quad(p(r0, a0), p(r1, a0), p(r1, a1), p(r0, a1), k0, k1, k1, k0)
  }
  return b.done()
}

export interface TrainPose { x: number; y: number; z: number; yaw: number; pitch: number; /** In a tunnel: dark round it, and no wire over it. */ under?: boolean; /** Metres along its line, for the lamps it goes by. */ along?: number; /** Platforms beside it: +1 left, −1 right, and how high over the rails. */ platforms?: ReadonlyArray<{ side: 1 | -1; up: number }> }
export interface DrawnTrain {
  colour: THREE.Color
  /** What kind of train it is; a plain commuter train when nobody says. */
  kind?: CarKind
  /** Its cars against the length of that kind: 1 is as long. */
  size?: number
  /** It stands in the model of a station, which has light of its own. */
  lit?: boolean
  /** Between the rails, metres. */
  gauge?: number
  /** There is a wire over the track. */
  wire?: boolean
  /** On rails in a street, which lie lower under the wire. */
  street?: boolean
  /** Only the cars that are on the map. */
  cars: Array<TrainPose & { first: boolean; last: boolean }>
}

/** Light on the body of a train in a lit station at night. */
const STATION_LIGHT = 0.6
/** How near a car is drawn with its saloon, and how near with its bogies and doors. */
const NEAR_M = 65, MIDDLE_M = 330

const HEAD = new THREE.Color(2.2, 2.1, 1.8), TAIL = new THREE.Color(1.6, 0.05, 0.04), WHITE = new THREE.Color(1, 1, 1)

export interface TrainMeshes {
  group: THREE.Group
  /** `eye` is where one looks from, in the trains' own metres. Without it every car is drawn at the middle grade. */
  draw(trains: ReadonlyArray<DrawnTrain>, eye?: { x: number; y: number; z: number } | null): void
  /** A finer car is being made and will want a picture. */
  waiting(): boolean
  /** 0 by day, 1 at night: the map's own measure of how much glass is lit. */
  setNight(k: number): void
  dispose(): void
}

interface Batch { mesh: THREE.InstancedMesh; car: THREE.InstancedBufferAttribute | null; seed: THREE.InstancedBufferAttribute | null; n: number }

export function createTrainMeshes(opts: { /** A weaker machine sees the saloon from less far. */ reach?: number; /** Makes the finest grade elsewhere; without it, on the spot. */ maker?: CarMaker | null } = {}): TrainMeshes {
  const group = new THREE.Group(), reach = opts.reach ?? 1
  group.name = 'moving-trains'
  const picture = insideTexture(), materials = createTrainMaterials(picture)
  const glow = (): THREE.MeshBasicMaterial => { const m = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }); m.userData.subsurfaceOwned = true; return m }
  const pool = glow(), beam = glow(), halo = glow(), apron = glow()
  apron.side = THREE.DoubleSide
  // It takes light away instead of adding any.
  const shade = glow()
  shade.blending = THREE.CustomBlending; shade.blendSrc = THREE.ZeroFactor; shade.blendDst = THREE.OneMinusSrcColorFactor; shade.blendSrcAlpha = THREE.ZeroFactor; shade.blendDstAlpha = THREE.OneFactor
  let night = 0
  const batches = new Map<string, Batch>()

  /** The batch a car goes in, with room for one more. */
  const batch = (key: string, geometry: () => THREE.BufferGeometry, mat: THREE.Material, perCar: boolean, colours: boolean): Batch => {
    const had = batches.get(key)
    if (had && had.n < had.mesh.instanceMatrix.count) return had
    const g = had ? had.mesh.geometry : geometry(), size = had ? had.mesh.instanceMatrix.count * 2 : 12, mesh = new THREE.InstancedMesh(g, mat, size)
    const grown = (a: THREE.InstancedBufferAttribute | null | undefined, w: number): THREE.InstancedBufferAttribute => { const b = new THREE.InstancedBufferAttribute(new Float32Array(size * w), w); if (a) (b.array as Float32Array).set(a.array as Float32Array); b.setUsage(THREE.DynamicDrawUsage); return b }
    mesh.name = `moving-trains-${key}`; mesh.frustumCulled = false
    mesh.instanceMatrix = grown(had?.mesh.instanceMatrix, 16)
    if (colours) mesh.instanceColor = grown(had?.mesh.instanceColor, 3)
    const b: Batch = { mesh, car: null, seed: null, n: had?.n ?? 0 }
    if (perCar) { b.car = grown(had?.car, 4); b.seed = grown(had?.seed, 2); g.setAttribute('iCar', b.car); g.setAttribute('iSeed', b.seed) }
    mesh.receiveShadow = mat === materials.body
    if (mat === shade) mesh.renderOrder = 5
    // The glass goes after the saloon behind it, the glare after both.
    if (mat === materials.glass) mesh.renderOrder = 10
    if (mat === pool || mat === beam || mat === halo || mat === apron) { mesh.renderOrder = 20; mesh.visible = night > 0.05 }
    // Moving things are not picked: the map's own objects are behind them.
    mesh.raycast = () => {}
    if (had) { group.remove(had.mesh); had.mesh.dispose() }
    group.add(mesh); batches.set(key, b)
    return b
  }
  const parts = new Map<string, ReturnType<typeof buildCar>>()
  const partOf = (kind: CarKind, cab: boolean, grade: Grade): ReturnType<typeof buildCar> => {
    const key = `${kind}-${cab}-${grade}`, had = parts.get(key)
    if (had) return had
    const made = buildCar(CAR_SPECS[kind], cab, grade)
    parts.set(key, made)
    return made
  }

  const asked = new Set<string>()
  /** The grade there is to draw: the finest takes a moment to be made. */
  const ready = (kind: CarKind, cab: boolean, grade: Grade): Grade => {
    const key = `${kind}-${cab}-2`
    if (grade < 2 || !opts.maker || parts.has(key)) return grade
    if (!asked.has(key)) { asked.add(key); opts.maker.make(kind, cab, (p) => { parts.set(key, p) }) }
    return 1
  }

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'ZYX'), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), band = new THREE.Color()
  return {
    group,
    draw(trains, eye) {
      for (const b of batches.values()) b.n = 0
      for (const t of trains) {
        const kind = t.kind ?? 'commuter', spec = CAR_SPECS[kind], shift = ((t.gauge ?? spec.gauge) - spec.gauge) / 2
        band.copy(t.colour)
        t.cars.forEach((c, i) => {
          const cab = c.first || c.last, back = c.last && !c.first, far = eye ? Math.hypot(c.x - eye.x, c.y - eye.y, c.z - eye.z) : 200
          const grade = ready(kind, cab, far < NEAR_M * reach ? 2 : far < MIDDLE_M * reach ? 1 : 0), name = `${kind}-${cab ? 'cab' : 'mid'}-${grade}`
          q.setFromEuler(e.set(0, back ? c.pitch : -c.pitch, c.yaw + (back ? Math.PI : 0)))
          m4.compose(p.set(c.x, c.y, c.z), q, one.setScalar(t.size ?? 1))
          // Down on the roof where there is no wire to touch.
          const raised = (t.wire ?? true) && !c.under, down = raised ? (t.street ? 0.33 : 0) : spec.roof + 0.52 - WIRE_M
          const put = (b: Batch, col: THREE.Color): void => {
            b.mesh.setMatrixAt(b.n, m4); if (b.mesh.instanceColor) b.mesh.setColorAt(b.n, col)
            b.car?.setXYZW(b.n, shift, down, t.lit ? STATION_LIGHT * night : 0, (back ? 1 : 0) + (c.under ? 2 : 0)); b.seed?.setXY(b.n, ((i * 37 + Math.round(t.colour.r * 97)) % 101) / 101, ((back ? -1 : 1) * (c.along ?? i * 5)) % 13)
            b.n++
          }
          put(batch(name, () => partOf(kind, cab, grade).solid, materials.body, true, true), band)
          put(batch(`${name}-glass`, () => partOf(kind, cab, grade).glass, grade === 2 ? materials.glass : materials.far, true, true), band)
          put(batch(`${kind}-${cab ? 'cab' : 'mid'}-shade`, () => shadeOf(spec, cab), shade, false, false), WHITE)
          if (night <= 0.05) return
          put(batch(`${kind}-spill`, () => spillOf(spec), pool, false, false), WHITE)
          for (const f of c.platforms ?? []) {
            const had = m4.clone(); m4.multiply(new THREE.Matrix4().makeScale(1, back ? -f.side : f.side, 1).setPosition(0, 0, f.up / (t.size ?? 1) + 0.025))
            put(batch(`${kind}-apron`, () => apronOf(spec), apron, false, false), WHITE); m4.copy(had)
          }
          if (cab) { put(batch(`${kind}-halo`, () => haloOf(spec), halo, false, true), back ? TAIL : HEAD); if (!back) put(batch(`${kind}-beam`, () => beamOf(spec), beam, false, false), WHITE) }
        })
      }
      for (const b of batches.values()) {
        b.mesh.count = b.n
        for (const a of [b.mesh.instanceMatrix, b.mesh.instanceColor, b.car, b.seed]) if (a) a.needsUpdate = true
      }
    },
    waiting: () => [...asked].some((k) => !parts.has(k)),
    setNight(k) {
      if (k === night) return
      night = k
      materials.setNight(k)
      beam.color.setRGB(0.3 * k, 0.285 * k, 0.24 * k); apron.color.setRGB(0.2 * k, 0.186 * k, 0.16 * k); pool.color.setRGB(0.06 * k, 0.054 * k, 0.043 * k); halo.color.setScalar(0.2 * k)
      for (const b of batches.values()) if ([pool, beam, halo, apron].includes(b.mesh.material as THREE.MeshBasicMaterial)) b.mesh.visible = k > 0.05
    },
    dispose() {
      opts.maker?.dispose()
      group.removeFromParent()
      for (const b of batches.values()) { b.mesh.geometry.dispose(); b.mesh.dispose() }
      for (const m of [pool, beam, halo, apron, shade]) m.dispose()
      batches.clear(); materials.dispose(); picture.dispose()
    },
  }
}
