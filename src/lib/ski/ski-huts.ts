// ─── ski-huts ─────────────────────────────────────────────────────────────────
// Where people stop on the mountain: the hut on its stone base with a deep snowy roof, the
// terrace on the side the skiers come from, and what stands on it: tables, parasols,
// deckchairs, racks full of skis.
//
// The PLACE, its name and its outline are mapped (geo/ski-places). A house drawn for a place
// mapped as a point is INVENTED, and so is every terrace and all that stands on one.

import * as THREE from 'three'
import { runToEnd, type Steps } from '../geo/steps'
import { attachSnowCap } from './ski-ground-shader'
import { LIFT_COLORS as C, bar, box, fuse, joinFused, moved, type Part } from './lift-parts'
import { createLodSwitch } from './lift-lod'
import type { SignText } from './ski-signs'
import type { SkiPlaceKind } from '../geo/ski-places'

export interface HutSpot {
  kind: SkiPlaceKind
  name: string | null
  x: number; z: number
  /** Unit vector to the snow people come from. */
  toSnow: { x: number; z: number }
  /** The wall a terrace stands against, when the house is mapped; null = the house is drawn too. */
  wall: { x: number; z: number; nx: number; nz: number; len: number } | null
  /** False when the map says nobody is served outside. */
  terrace: boolean
}

export interface BuiltHuts {
  group: THREE.Group; triangles: number; houses: number; terraces: number
  signs: SignText[]
  /** Snow lies thick on the roofs, or not. */
  setWinter(on: boolean): void
  dispose(): void
}

const STONE = '#8d8982', PLANK = '#6c5342', DARK_PLANK = '#483930', DECK = '#86715b', TRIM = '#e3ddd2', ROOF = '#544d48' // theme-allow-color: 3D scene material
/** Cloth without a brand on it. */
const CLOTH = ['#96413a', '#cfc8ba', '#46607a', '#ad8344', '#5d7052'] // theme-allow-color: 3D scene material
const NEAR_M = 260

interface HouseSize { w: number; d: number; base: number; wall: number; rise: number }

/** Size by what it is. An estimate: the map has a point. */
export function houseSize(kind: SkiPlaceKind): HouseSize {
  switch (kind) {
    case 'hut': return { w: 15, d: 10.5, base: 2.9, wall: 3.6, rise: 3 }
    case 'eat': return { w: 14, d: 9.5, base: 1, wall: 3.9, rise: 2.7 }
    case 'bar': return { w: 8.5, d: 6.5, base: 0.6, wall: 2.9, rise: 1.9 }
    case 'shelter': return { w: 6, d: 4.6, base: 0.7, wall: 2.4, rise: 1.6 }
    default: return { w: 9, d: 6.5, base: 0.5, wall: 2.9, rise: 1.8 }
  }
}

/** A roof plate over the gable: the front (+z) and back both slope, ridge along x. */
function roofPlate(s: HouseSize, over: number, from: number, thick: number, shrink = 0): THREE.BufferGeometry {
  const half = s.d / 2 + over - shrink, slope = s.rise / (s.d / 2), eave = s.rise - half * slope
  const shape = new THREE.Shape()
  shape.moveTo(-half, eave + from); shape.lineTo(0, s.rise + from); shape.lineTo(half, eave + from)
  shape.lineTo(half, eave + from + thick); shape.lineTo(0, s.rise + from + thick * 1.15); shape.lineTo(-half, eave + from + thick)
  const len = s.w + 2 * over - 2 * shrink
  // The section is drawn in (z, y); turned so the ridge runs along x.
  return new THREE.ExtrudeGeometry(shape, { depth: len, bevelEnabled: false }).translate(0, 0, -len / 2).rotateY(Math.PI / 2)
}

/** Local frame: origin at the middle of the house at its floor, +z to the snow. `legs` = how far the base goes down. */
export function houseParts(kind: SkiPlaceKind, legs: number): { parts: Part[]; snow: Part[]; size: HouseSize } {
  const s = houseSize(kind), { w, d, base, wall, rise } = s, top = base + wall, parts: Part[] = []
  parts.push({ g: box(w, base + legs, d, 0, (base - legs) / 2, 0), color: STONE })
  parts.push({ g: box(w - 0.3, wall, d - 0.3, 0, base + wall / 2, 0), color: PLANK })
  // Boards show as a shadow line every so often; the corners as posts.
  for (let y = base + 0.55; y < top - 0.2; y += 0.62) parts.push({ g: box(w - 0.26, 0.05, d - 0.26, 0, y, 0), color: DARK_PLANK })
  for (const x of [-1, 1]) for (const z of [-1, 1]) parts.push({ g: box(0.32, wall, 0.32, x * (w / 2 - 0.16), base + wall / 2, z * (d / 2 - 0.16)), color: DARK_PLANK })
  const gable = new THREE.Shape()
  gable.moveTo(-(d - 0.3) / 2, 0); gable.lineTo((d - 0.3) / 2, 0); gable.lineTo(0, rise * ((d - 0.3) / d))
  parts.push({ g: new THREE.ExtrudeGeometry(gable, { depth: w - 0.3, bevelEnabled: false }).translate(0, 0, -(w - 0.3) / 2).rotateY(Math.PI / 2).translate(0, top, 0), color: DARK_PLANK })
  const over = kind === 'shelter' ? 0.6 : 1.15
  parts.push({ g: roofPlate(s, over, 0.02, 0.24).translate(0, top, 0), color: ROOF })
  const snow: Part[] = [{ g: roofPlate(s, over, 0.27, 0.36, 0.14).translate(0, top, 0), color: C.snow }]
  // Rafters under the eaves, seen from the terrace.
  const drop = rise / (d / 2)
  for (let x = -w / 2 + 0.3; x <= w / 2; x += 1.6) parts.push({ g: box(0.14, 0.2, over + 0.1, x, top - drop * over / 2 - 0.12, d / 2 + over / 2), color: DARK_PLANK })
  if (kind !== 'shelter') {
    parts.push({ g: box(0.9, 2, 0.9, w * 0.28, top + rise + 0.1, -0.9), color: STONE }, { g: box(1.15, 0.14, 1.15, w * 0.28, top + rise + 1.15, -0.9), color: ROOF })
    snow.push({ g: box(1, 0.2, 1, w * 0.28, top + rise + 1.3, -0.9), color: C.snow })
  }
  const window = (x: number, y: number, z: number, side: 'z' | 'x', out: number, ww = 1.15, hh = 1.25): void => {
    const flat = (a: number, b: number, t: number, dx: number, dy: number, more: number): THREE.BufferGeometry => (side === 'z'
      ? box(a, b, t, x + dx, y + dy, z + out * more) : box(t, b, a, x + out * more, y + dy, z + dx))
    parts.push({ g: flat(ww + 0.2, hh + 0.2, 0.08, 0, 0, 0.03), color: TRIM }, { g: flat(ww, hh, 0.08, 0, 0, 0.05), color: C.glass })
    parts.push({ g: flat(0.06, hh, 0.04, 0, 0, 0.1), color: TRIM })
    for (const e of [-1, 1]) parts.push({ g: flat(0.42, hh + 0.1, 0.07, e * (ww / 2 + 0.34), 0, 0.05), color: DARK_PLANK })
  }
  const zf = d / 2 - 0.15, storey = base > 2 ? [base + 1.7] : [base + 1.75], n = Math.max(2, Math.round(w / 3.1))
  for (const y of storey) for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) / n - 0.5) * (w - 1.4)
    if (kind !== 'hut' && i === Math.floor(n / 2)) {
      parts.push({ g: box(1.7, 2.35, 0.1, x, base + 1.17, zf + 0.04), color: TRIM }, { g: box(1.5, 2.2, 0.1, x, base + 1.1, zf + 0.07), color: C.glass })
      continue
    }
    window(x, y, zf, 'z', 1, kind === 'eat' ? 1.7 : 1.15, kind === 'eat' ? 1.6 : 1.25); window(x, y, -zf, 'z', -1)
  }
  for (const e of [-1, 1]) {
    for (const z of [-d / 4, d / 4]) window(e * (w / 2 - 0.15), storey[0], z, 'x', e)
    if (kind === 'hut' || kind === 'eat') window(e * (w / 2 - 0.15), top + rise * 0.32, 0, 'x', e, 1, 1)
  }
  if (kind === 'hut') {
    // The stone floor has the door; the balcony runs along the boards above it.
    parts.push({ g: box(1.6, 2.2, 0.12, 0, 1.1, d / 2 + 0.02), color: TRIM }, { g: box(1.35, 2.1, 0.12, 0, 1.05, d / 2 + 0.05), color: DARK_PLANK })
    for (const x of [-w * 0.33, -w * 0.17, w * 0.17, w * 0.33]) window(x, 1.55, d / 2, 'z', 1, 0.9, 0.9)
    parts.push({ g: box(w * 0.9, 0.16, 1.3, 0, base + 0.02, d / 2 + 0.6), color: DARK_PLANK }, { g: box(w * 0.9, 0.1, 0.1, 0, base + 1.02, d / 2 + 1.2), color: PLANK })
    for (let x = -w * 0.45 + 0.05; x <= w * 0.45; x += 0.42) parts.push({ g: box(0.24, 0.72, 0.05, x, base + 0.56, d / 2 + 1.2), color: PLANK })
  }
  return { parts, snow, size: s }
}

/** The front edge of the roof: height over the floor, and how far out of the wall. */
function houseEave(kind: SkiPlaceKind): { y: number; z: number } {
  const s = houseSize(kind), over = kind === 'shelter' ? 0.6 : 1.15
  return { y: s.base + s.wall - (s.rise / (s.d / 2)) * over + 0.12, z: over + 0.05 }
}

/** Boards on posts with a rail on its three open sides; origin at the middle of its back edge, +z out. */
export function terraceParts(w: number, d: number, legs: number): Part[] {
  const parts: Part[] = [{ g: box(w, 0.22, d, 0, -0.11, d / 2), color: DECK }]
  for (let z = 0.4; z < d; z += 0.8) parts.push({ g: box(w - 0.1, 0.012, 0.05, 0, 0.004, z), color: DARK_PLANK })
  // A skirt of boards down into the snow, so no light shows under it.
  parts.push({ g: box(w - 0.3, legs, 0.1, 0, -0.2 - legs / 2, d - 0.15), color: PLANK }, { g: box(0.1, legs, d - 0.2, -w / 2 + 0.15, -0.2 - legs / 2, d / 2), color: PLANK }, { g: box(0.1, legs, d - 0.2, w / 2 - 0.15, -0.2 - legs / 2, d / 2), color: PLANK })
  const rail = (ax: number, az: number, bx: number, bz: number): void => {
    const len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(len / 1.9))
    parts.push({ g: bar(0.05, [ax, 1.02, az], [bx, 1.02, bz], 4), color: PLANK }, { g: bar(0.03, [ax, 0.55, az], [bx, 0.55, bz], 4), color: PLANK })
    for (let i = 0; i <= n; i++) parts.push({ g: box(0.1, 1.02, 0.1, ax + ((bx - ax) * i) / n, 0.51, az + ((bz - az) * i) / n), color: DARK_PLANK })
  }
  const x = w / 2 - 0.12, z = d - 0.12, gap = Math.min(1.6, w * 0.15)
  rail(-x, 0.3, -x, z); rail(x, 0.3, x, z); rail(-x, z, -gap, z); rail(gap, z, x, z)
  // Steps down to the snow through the gap in the rail.
  for (let i = 0; i < Math.min(8, Math.ceil(legs / 0.18)); i++) parts.push({ g: box(gap * 2, 0.18, 0.4, 0, -0.18 * (i + 1), d + 0.15 + i * 0.32), color: DECK })
  return parts
}

/** A picnic table with its two benches. */
const tableParts = (): Part[] => [
  { g: box(1.9, 0.06, 0.78, 0, 0.75, 0), color: DECK }, { g: box(1.9, 0.05, 0.28, 0, 0.45, 0.68), color: DECK }, { g: box(1.9, 0.05, 0.28, 0, 0.45, -0.68), color: DECK },
  ...[-0.7, 0.7].flatMap((x): Part[] => [{ g: box(0.07, 0.72, 0.09, x, 0.37, 0.18), color: PLANK }, { g: box(0.07, 0.72, 0.09, x, 0.37, -0.18), color: PLANK }, { g: box(0.07, 0.07, 1.5, x, 0.4, 0), color: PLANK }]),
]

/** An open parasol: the cloth takes the instance's colour. */
const parasolParts = (): Part[] => [
  { g: bar(0.03, [0, 0, 0], [0, 2.5, 0], 5), color: C.galva },
  { g: new THREE.CylinderGeometry(0.06, 1.55, 0.5, 8, 1, true).translate(0, 2.32, 0), color: C.white, body: true },
  { g: new THREE.CylinderGeometry(1.56, 1.56, 0.16, 8, 1, true).translate(0, 2.0, 0), color: C.white, body: true },
  // Its underside, seen from the bench.
  { g: new THREE.CylinderGeometry(1.5, 0.06, 0.48, 8, 1, true).rotateX(Math.PI).translate(0, 2.29, 0), color: C.dark },
]

function chairParts(): Part[] {
  const cloth = (a: readonly [number, number], b: readonly [number, number]): Part => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), t = Math.atan2(b[1] - a[1], b[0] - a[0])
    return { g: box(0.52, 0.04, len).rotateX(-t).translate(0, (a[1] + b[1]) / 2, (a[0] + b[0]) / 2), color: C.white, body: true }
  }
  // It leans back from the sun in front (+z).
  return [
    cloth([-0.62, 0.86], [-0.05, 0.32]), cloth([-0.05, 0.32], [0.55, 0.42]),
    ...[-0.3, 0.3].flatMap((x): Part[] => [{ g: bar(0.025, [x, 0.95, -0.7], [x, 0.02, 0.4], 4), color: PLANK }, { g: bar(0.025, [x, 0.48, 0.62], [x, 0.02, -0.5], 4), color: PLANK }]),
  ]
}

/** A rail with a row of skis leaning on it, in pairs of their own colours. */
function rackParts(): Part[] {
  const parts: Part[] = [{ g: bar(0.04, [-1.6, 1.05, 0], [1.6, 1.05, 0], 5), color: C.galva }]
  for (const x of [-1.6, 1.6]) parts.push({ g: bar(0.04, [x, -0.3, 0], [x, 1.05, 0], 5), color: C.galva })
  const tones = [CLOTH[0], C.dark, CLOTH[2], C.yellow, C.sky, CLOTH[4], TRIM]
  for (let i = 0; i < 9; i++) {
    if (i === 3) continue
    const x = -1.4 + i * 0.35
    for (const e of [0, 0.1]) parts.push({ g: box(0.08, 1.72, 0.03).rotateX(-0.2).translate(x + e, 0.8, 0.13), color: tones[(i * 3) % tones.length] })
  }
  return parts
}

const hash = (a: number, b: number): number => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s) }

export function buildSkiHuts(spots: readonly HutSpot[], groundAt: (x: number, z: number) => number | null): BuiltHuts {
  return runToEnd(buildSkiHutsSteps(spots, groundAt))
}

export function* buildSkiHutsSteps(spots: readonly HutSpot[], groundAt: (x: number, z: number) => number | null): Steps<BuiltHuts> {
  const group = new THREE.Group()
  group.name = 'ski-huts'
  group.userData.illustrative = 'houses of places mapped as a point, terraces and what stands on them: invented'
  const keep: Array<{ dispose(): void }> = [], signs: SignText[] = []
  const solid: THREE.BufferGeometry[] = [], snow: THREE.BufferGeometry[] = []
  const things = { table: [] as THREE.Matrix4[], parasol: [] as THREE.Matrix4[], chair: [] as THREE.Matrix4[], rack: [] as THREE.Matrix4[] }
  let houses = 0, terraces = 0
  const g = (x: number, z: number): number => groundAt(x, z) ?? 0
  const put = (parts: Part[], to: THREE.BufferGeometry[], at: THREE.Matrix4): void => { to.push(moved(fuse(parts), at)) }

  for (const spot of spots) {
    yield
    // The frame of the front wall: +z out to the snow.
    const n = spot.wall ? { x: spot.wall.nx, z: spot.wall.nz } : spot.toSnow
    const turn = Math.atan2(n.x, n.z), right = { x: Math.cos(turn), z: -Math.sin(turn) }
    const place = (x: number, y: number, z: number, more = 0): THREE.Matrix4 => new THREE.Matrix4()
      .makeRotationY(turn + more).setPosition(fx + right.x * x + n.x * z, y, fz + right.z * x + n.z * z)
    const own = houseSize(spot.kind)
    const fx = spot.wall ? spot.wall.x : spot.x + (n.x * own.d) / 2, fz = spot.wall ? spot.wall.z : spot.z + (n.z * own.d) / 2
    const under = (x: number, z: number): number => g(fx + right.x * x + n.x * z, fz + right.z * x + n.z * z)

    const serves = spot.terrace && (spot.kind === 'hut' || spot.kind === 'eat' || spot.kind === 'bar')
    const w = serves ? Math.min(spot.wall ? Math.max(6, spot.wall.len) : own.w, 20) : 0
    let d = serves ? (spot.kind === 'bar' ? 5.5 : 8) : 0
    const spread = (deep: number): [number, number] => {
      let lo = Infinity, hi = -Infinity
      for (const x of [-w / 2, 0, w / 2]) for (const z of [0, deep / 2, deep]) { const y = under(x, z); lo = Math.min(lo, y); hi = Math.max(hi, y) }
      return [lo, hi]
    }
    // On a steep slope a terrace is narrow, or there is none.
    while (d > 3.4 && spread(d)[1] - spread(d)[0] > 3) d -= 1.2
    let floor = under(0, 0.5)
    if (d > 3.4) floor = Math.max(floor, Math.min(spread(d)[1] + 0.2, floor + 1.6))

    if (!spot.wall) {
      const back = [-own.w / 2, own.w / 2].flatMap((x) => [under(x, 0), under(x, -own.d)])
      // Into the hill rather than on stilts: the base shows down to the lowest corner.
      const legs = Math.max(0.6, floor - Math.min(...back) + 0.6)
      const h = houseParts(spot.kind, legs), at = place(0, floor, -own.d / 2)
      put(h.parts, solid, at); put(h.snow, snow, at)
      houses++
    }
    if (d > 3.4) {
      const [lo] = spread(d)
      put(terraceParts(w, d, Math.max(0.35, floor - lo + 0.5)), solid, place(0, floor + 0.02, 0.05))
      terraces++
      // Tables in rows, a parasol over most; deckchairs along the rail, all to the sun side.
      const cols = Math.max(1, Math.floor((w - 1.6) / 2.9)), rows = Math.max(1, Math.floor((d - 3.6) / 2.3))
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const x = (c - (cols - 1) / 2) * 2.9, z = 1.7 + r * 2.35, seed = hash(spot.x + c * 3.1, spot.z + r * 7.7)
        // The way from the steps to the door stays free.
        if (seed < 0.12 || (Math.abs(x) < 1.1 && cols > 2)) continue
        things.table.push(place(x, floor + 0.03, z, (seed - 0.5) * 0.12))
        if (seed > 0.35) things.parasol.push(place(x, floor + 0.03, z, seed * 3))
      }
      for (let x = -w / 2 + 0.9; x < w / 2 - 0.6; x += 0.95) {
        if (Math.abs(x) < 1.9 || hash(x + spot.x, spot.z) < 0.25) continue
        things.chair.push(place(x, floor + 0.03, d - 1.35, (hash(spot.z, x) - 0.5) * 0.3))
      }
    }
    if (spot.kind !== 'shelter') for (const e of [-1, 1]) {
      const x = e * (Math.max(w, spot.wall ? 6 : own.w) / 2 + 2.3), z = d > 3.4 ? d * 0.55 : 1.6
      things.rack.push(place(x, under(x, z), z, e * 0.12))
    }
    if (spot.name) {
      // On a mapped wall over the door; on a house of ours along the edge of the eaves, clear of them.
      const eave = houseEave(spot.kind)
      signs.push({ text: spot.name, h: 0.6, at: spot.wall ? place(0, floor + 2.95, 0.14) : place(0, floor + eave.y, eave.z), wood: true })
    }
  }

  let triangles = 0
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true })
  attachSnowCap(mat)
  keep.push(mat)
  let whites: THREE.Mesh | null = null
  const still = (parts: THREE.BufferGeometry[], name: string): THREE.Mesh | null => {
    if (parts.length === 0) return null
    const geo = joinFused(parts), m = new THREE.Mesh(geo, mat)
    m.name = name; m.castShadow = true; m.receiveShadow = true
    keep.push(geo); group.add(m); triangles += geo.getAttribute('position').count / 3
    return m
  }
  still(solid, 'ski-hut-houses')
  whites = still(snow, 'ski-hut-snow')

  // Small things are drawn from near only: past a few hundred metres they are less than a pixel.
  const plain = new THREE.MeshLambertMaterial({ vertexColors: true })
  const cloth = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })
  keep.push(plain, cloth)
  const small = (parts: Part[], list: THREE.Matrix4[], name: string, tinted: boolean): void => {
    if (list.length === 0) return
    const geo = fuse(parts)
    const m = new THREE.InstancedMesh(geo, tinted ? cloth : plain, list.length)
    list.forEach((at, i) => m.setMatrixAt(i, at))
    m.computeBoundingSphere()
    if (tinted) {
      // One colour of cloth to a terrace, white posts and frames keep a hint of it.
      const c = new THREE.Color(), p = new THREE.Vector3()
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 3), 3)
      const tone = (at: THREE.Matrix4): THREE.Color => { p.setFromMatrixPosition(at); return c.set(CLOTH[Math.floor(hash(Math.round(p.x / 40), Math.round(p.z / 40)) * CLOTH.length)]) }
      const near = createLodSwitch(list.length, (i, out) => out.setFromMatrixPosition(list[i]), NEAR_M,
        { put: (slot, i) => { m.setMatrixAt(slot, list[i]); m.setColorAt(slot, tone(list[i])) }, touch: () => { m.instanceMatrix.needsUpdate = true; m.instanceColor!.needsUpdate = true }, setCount: (n) => { m.count = n } },
        { put() {}, touch() {}, setCount() {} })
      m.onBeforeRender = (_r, _s, camera) => near.tick(camera, m.matrixWorld)
    } else {
      const near = createLodSwitch(list.length, (i, out) => out.setFromMatrixPosition(list[i]), NEAR_M,
        { put: (slot, i) => m.setMatrixAt(slot, list[i]), touch: () => { m.instanceMatrix.needsUpdate = true }, setCount: (n) => { m.count = n } },
        { put() {}, touch() {}, setCount() {} })
      m.onBeforeRender = (_r, _s, camera) => near.tick(camera, m.matrixWorld)
    }
    m.name = name; m.receiveShadow = true
    keep.push(geo, m); group.add(m)
    // What one terrace or two puts in a frame, not the whole resort's.
    triangles += (geo.getAttribute('position').count / 3) * Math.min(list.length, 24)
  }
  small(tableParts(), things.table, 'ski-hut-tables', false)
  small(parasolParts(), things.parasol, 'ski-hut-parasols', true)
  small(chairParts(), things.chair, 'ski-hut-deckchairs', true)
  small(rackParts(), things.rack, 'ski-hut-racks', false)

  return {
    group, triangles: Math.round(triangles), houses, terraces, signs,
    setWinter(on) { if (whites) whites.visible = on },
    dispose() { group.removeFromParent(); for (const k of keep) k.dispose(); group.clear() },
  }
}
