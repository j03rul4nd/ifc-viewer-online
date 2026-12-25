// ─── geometry-pack ────────────────────────────────────────────────────────────
// A layer's triangles as the card wants them. The builders write three loose
// float32 corners a triangle, 40 to 88 bytes each, in one mesh as large as the
// district: nothing of it could be left out of a picture, and a street-level view
// drew 1.4 km of city behind the camera.
//
// Here the same triangles come out
//   · in one piece, or if asked in square cells that can be culled or left out;
//   · welded: corners that are equal in everything are one vertex;
//   · in small integers: normal and colour 8 bits, and in cells the position 16 an axis.
//
// One piece is the rule. Cells halve the triangles in view, but each is a draw, and it
// is draws that a page runs out of: over Shinjuku, on an RTX 5060 and a busy processor,
// a turn went from 64-75 frames a second to 48-50 with cells of 400 m, less with smaller.
//
// ── Two kinds of mesh ────────────────────────────────────────────────────────
// What writes depth can be shared out triangle by triangle, by its middle. What
// is laid in order without depth (asphalt, paint, kerb, pavement: see
// createSurfaceMaterial) cannot: over a border, a later triangle of one cell would
// be painted under an earlier one of the next. Those are CUT at the border, so
// each cell holds every triangle that reaches it, in the order it was laid, and
// the picture is the same pixel by pixel.
//
// ── Precision ────────────────────────────────────────────────────────────────
// All the cells of a mesh share one lattice, 3 to 12 mm (see STEP_M), so two
// triangles that met before still meet, across a border too: no pinholes. The
// least lift there is between two things of a mesh is the 2 cm of paint on a deck.
//
// Pure: typed arrays in and out, no three.js, so a worker can run it as it is.

export type PackArray = Float32Array | Int16Array | Uint16Array | Int8Array | Uint8Array

export interface PackAttribute {
  array: PackArray
  itemSize: number
  /** Components from one vertex to the next, when they are not `itemSize`. */
  stride?: number
  offset?: number
  normalized?: boolean
}

export interface PackGroup { start: number; count: number; materialIndex: number }

/** A run of corners (index positions) that belongs to one feature. */
export interface PackRange { start: number; end: number; id: string }

export interface PackSource {
  attributes: Readonly<Record<string, PackAttribute>>
  index: Uint16Array | Uint32Array | null
  /** Empty: the whole mesh is one group of material 0. */
  groups: ReadonlyArray<PackGroup>
  /** Features kept whole in one cell, in corner order. Only for a mesh without groups. */
  ranges?: ReadonlyArray<PackRange>
}

export interface PackOptions {
  /** Units of the positions in a metre. */
  metre: number
  /** Materials laid in order, without depth: cut at the borders instead of shared out. */
  ordered?: (materialIndex: number) => boolean
  /** In cells, not in one piece. */
  cells?: boolean
  /** Triangles a cell should not pass, down to the smallest size. */
  cellTriangles?: number
}

export interface PackedCell {
  attributes: Record<string, PackAttribute>
  index: Uint16Array | Uint32Array
  groups: PackGroup[]
  ranges: PackRange[]
  /** Where the cell's own [-1, 1] box sits in the source's space, and its size. */
  centre: [number, number, number]
  scale: number
  /** In the cell's own space. */
  sphere: { centre: [number, number, number]; radius: number }
  box: { min: [number, number, number]; max: [number, number, number] }
  triangles: number
  /** Side of the cell's square, metres; 0 for a mesh kept in one piece. */
  sideM: number
}

/** Lattice steps to choose from, metres. */
const STEP_M = [1 / 320, 1 / 160, 1 / 80]
/** From this many triangles a mesh is worth cells. */
const CELLS_FROM = 16_000
const CELL_M = 400
const CELL_TRIANGLES = 60_000
/** A cell is halved at most twice. */
const HALVINGS = 2
/** Never more cells across than this, however far a river runs. */
const MAX_ACROSS = 12
const INT16 = 32767

/** How a known attribute is kept; anything else stays in float32. */
interface Layout {
  /** `w`: beside the position. `i16`: integers of `unit`. `u16`: 0..1 times `unit`. */
  as: 'w01' | 'wInt' | 'i16' | 'u16'
  unit?: readonly number[]
}
export const LAYOUT: Readonly<Record<string, Layout>> = {
  aRough: { as: 'w01' }, aShade: { as: 'w01' }, aTopH: { as: 'wInt' },
  // The facade shader multiplies back by the same units (FACADE_UNITS).
  aFacA: { as: 'i16', unit: [0.01, 0.01, 0.01, 0.01] },
  aFacB: { as: 'i16', unit: [1 / 1024, 1 / 1024, 1 / 1024, 1 / 1024] },
  aFacC: { as: 'u16', unit: [1, 1, 1, 32] },
}
const FACADE = ['aFacA', 'aFacB', 'aFacC']

type Steps<T> = Generator<void, T, void>
/** Triangles between two pauses. */
const PER_STEP = 8_192

interface Bank { attr: PackAttribute; at: PackArray; stride: number; offset: number; k: number }

function bankOf(a: PackAttribute): Bank {
  const full = a.array instanceof Int16Array ? 32767 : a.array instanceof Uint16Array ? 65535
    : a.array instanceof Int8Array ? 127 : a.array instanceof Uint8Array ? 255 : 1
  return { attr: a, at: a.array, stride: a.stride ?? a.itemSize, offset: a.offset ?? 0, k: a.normalized ? 1 / full : 1 }
}

/** Whether every value of an attribute fits its small form. */
function* fits(name: string, b: Bank, count: number): Steps<boolean> {
  const layout = LAYOUT[name]
  const n = b.attr.itemSize
  if (name === 'normal') return n === 3
  if (name !== 'color' && !layout) return false
  if (name === 'color' && n !== 3) return false
  for (let i = 0; i < count; i++) for (let c = 0; c < n; c++) {
    if (c === 0 && i % (PER_STEP * 12) === 0) yield
    const v = b.at[i * b.stride + b.offset + c] * b.k
    if (name === 'color' || layout.as === 'w01') { if (!(v >= -0.0005 && v <= 1.0005)) return false }
    else if (layout.as === 'wInt') { if (!(v >= 0 && v <= INT16)) return false }
    else if (layout.as === 'i16') { if (!(Math.abs(v) / layout.unit![c] <= INT16)) return false }
    else if (!(v >= 0 && v <= layout.unit![c])) return false
  }
  return true
}

/**
 * One mesh in, its cells out. Null when there is nothing to gain or something in
 * it is not a number: the caller keeps what it has.
 */
export function* packSteps(src: PackSource, opts: PackOptions): Steps<PackedCell[] | null> {
  const position = src.attributes.position
  if (!position || position.itemSize !== 3) return null
  const pos = bankOf(position)
  const vertexCount = Math.floor((position.array.length - pos.offset + pos.stride - 3) / pos.stride)
  const index = src.index
  const corners = index ? index.length : vertexCount
  const groups = src.groups.length > 0 ? src.groups : [{ start: 0, count: corners, materialIndex: 0 }]
  let triangles = 0
  for (const g of groups) triangles += Math.floor(Math.min(g.count, corners - g.start) / 3)
  if (triangles === 0) return null
  const m = 1 / opts.metre
  const vertexOf = (c: number): number => (index ? index[c] : c)

  // ── What travels, and how ─────────────────────────────────────────────────
  const banks: Record<string, Bank> = {}
  let beside: string | null = null
  const small = new Set<string>()
  for (const [name, a] of Object.entries(src.attributes)) {
    banks[name] = bankOf(a)
    if (name === 'position') continue
    if (!(yield* fits(name, banks[name], vertexCount))) continue
    const as = LAYOUT[name]?.as
    if (as === 'w01' || as === 'wInt') { if (beside === null) { beside = name; small.add(name) } } else small.add(name)
  }
  // One switch tells the shader about the three of them.
  if (!FACADE.every((n) => small.has(n))) for (const n of FACADE) small.delete(n)
  const rest = Object.keys(banks).filter((n) => n !== 'position' && n !== 'normal' && n !== 'color' && n !== beside)
  /** Each attribute's 32-bit words in a vertex's record. */
  const words: Array<{ name: string; at: number; n: number }> = []
  let width = 2
  const place = (name: string, n: number): void => { words.push({ name, at: width, n }); width += n }

  // ── Extent ────────────────────────────────────────────────────────────────
  let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity
  const px = pos.at, ps = pos.stride, po = pos.offset, pk = pos.k * m
  for (const g of groups) for (let c = g.start, e = Math.min(corners, g.start + g.count); c < e; c++) {
    if (c % (PER_STEP * 12) === 0) yield
    const i = vertexOf(c) * ps + po
    const x = px[i] * pk, y = px[i + 1] * pk, z = px[i + 2] * pk
    if (x < minX) minX = x; if (x > maxX) maxX = x
    if (y < minY) minY = y; if (y > maxY) maxY = y
    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z
    if (x !== x || y !== y || z !== z) return null
  }
  if (!Number.isFinite(maxX - minX + maxY - minY + maxZ - minZ)) return null
  yield

  // ── The squares ───────────────────────────────────────────────────────────
  const extent = Math.max(maxX - minX, maxY - minY)
  let side = opts.cells && triangles >= CELLS_FROM ? CELL_M : 0
  const pieces = side > 0 && extent > side * 0.75
  if (!pieces) side = 0
  while (side > 0 && extent / side > MAX_ACROSS) side *= 2
  // Fine squares: a cell is one, four or sixteen of them.
  const fine = side > 0 ? side / 2 ** HALVINGS : 1
  const x0 = side > 0 ? Math.floor(minX / side) * side : 0, y0 = side > 0 ? Math.floor(minY / side) * side : 0
  const per = 2 ** HALVINGS
  const nx = side > 0 ? (Math.floor((maxX - x0) / side) + 1) * per : 1
  const ny = side > 0 ? (Math.floor((maxY - y0) / side) + 1) * per : 1
  const squareOf = (x: number, y: number): number => {
    if (side === 0) return 0
    const i = Math.min(nx - 1, Math.max(0, Math.floor((x - x0) / fine))), j = Math.min(ny - 1, Math.max(0, Math.floor((y - y0) / fine)))
    return j * nx + i
  }
  /** Of each fine square, the cell it is part of, and each cell's rectangle. */
  const cellOf = new Int32Array(nx * ny)
  const rects: Array<{ x0: number; y0: number; x1: number; y1: number; side: number }> = []
  const corner = (c: number): number => vertexOf(c) * ps + po
  if (side > 0) {
    const load = new Int32Array(nx * ny)
    let n = 0
    for (const g of groups) for (let c = g.start, e = g.start + g.count; c + 2 < Math.min(corners, e) + 0; c += 3) {
      const a = corner(c), b = corner(c + 1), d = corner(c + 2)
      load[squareOf((px[a] + px[b] + px[d]) * pk / 3, (px[a + 1] + px[b + 1] + px[d + 1]) * pk / 3)]++
      if (++n % PER_STEP === 0) yield
    }
    const cap = opts.cellTriangles ?? CELL_TRIANGLES
    const settle = (i: number, j: number, k: number): void => {
      let sum = 0
      for (let y = j; y < j + k; y++) for (let x = i; x < i + k; x++) sum += load[y * nx + x]
      if (sum > cap && k > 1) {
        const h = k / 2
        settle(i, j, h); settle(i + h, j, h); settle(i, j + h, h); settle(i + h, j + h, h)
        return
      }
      const id = rects.length
      rects.push({ x0: x0 + i * fine, y0: y0 + j * fine, x1: x0 + (i + k) * fine, y1: y0 + (j + k) * fine, side: k * fine })
      for (let y = j; y < j + k; y++) for (let x = i; x < i + k; x++) cellOf[y * nx + x] = id
    }
    for (let j = 0; j < ny; j += per) for (let i = 0; i < nx; i += per) settle(i, j, per)
  } else rects.push({ x0: -Infinity, y0: -Infinity, x1: Infinity, y1: Infinity, side: 0 })
  yield

  // ── Which triangle goes where: (cell, first corner, group), in laid order ──
  // A corner is stored as it is; the bit-inverse means "cut it to the cell".
  let entries = 0
  let eCell = new Int32Array(triangles + 1024), eCorner = new Int32Array(triangles + 1024), eGroup = new Uint16Array(triangles + 1024)
  const enter = (cell: number, c: number, g: number): void => {
    if (entries === eCell.length) {
      const grow = <T extends Int32Array | Uint16Array>(a: T, to: T): T => { to.set(a); return to }
      const n = entries * 2
      eCell = grow(eCell, new Int32Array(n)); eCorner = grow(eCorner, new Int32Array(n)); eGroup = grow(eGroup, new Uint16Array(n))
    }
    eCell[entries] = cell; eCorner[entries] = c; eGroup[entries++] = g
  }
  let seen = 0
  /** The range each corner run belongs to, when features stay whole. */
  const ranges = src.groups.length === 0 ? src.ranges ?? [] : []
  let r = 0
  const rangeCell = new Int32Array(ranges.length)
  for (let k = 0, n = 0; k < ranges.length; k++) {
    let sx = 0, sy = 0
    if ((n += ranges[k].end - ranges[k].start) > PER_STEP * 12) { n = 0; yield }
    for (let c = ranges[k].start; c < ranges[k].end; c++) { const i = corner(c); sx += px[i]; sy += px[i + 1] }
    const count = Math.max(1, ranges[k].end - ranges[k].start)
    rangeCell[k] = cellOf[squareOf((sx / count) * pk, (sy / count) * pk)]
  }
  for (let gi = 0; gi < groups.length; gi++) {
    const g = groups[gi], end = Math.min(corners, g.start + g.count)
    const cut = side > 0 && (opts.ordered?.(g.materialIndex) ?? false)
    for (let c = g.start; c + 2 < end; c += 3) {
      if (++seen % PER_STEP === 0) yield
      if (side === 0) { enter(0, c, gi); continue }
      if (ranges.length > 0) {
        while (r < ranges.length && ranges[r].end <= c) r++
        if (r < ranges.length && ranges[r].start <= c) { enter(rangeCell[r], c, gi); continue }
      }
      const a = corner(c), b = corner(c + 1), d = corner(c + 2)
      const ax = px[a] * pk, ay = px[a + 1] * pk, bx = px[b] * pk, by = px[b + 1] * pk, dx = px[d] * pk, dy = px[d + 1] * pk
      if (!cut) { enter(cellOf[squareOf((ax + bx + dx) / 3, (ay + by + dy) / 3)], c, gi); continue }
      const ca = cellOf[squareOf(ax, ay)], cb = cellOf[squareOf(bx, by)], cd = cellOf[squareOf(dx, dy)]
      // Squares are convex: three corners inside is the whole of it inside.
      if (ca === cb && cb === cd) { enter(ca, c, gi); continue }
      const lo = squareOf(Math.min(ax, bx, dx), Math.min(ay, by, dy)), hi = squareOf(Math.max(ax, bx, dx), Math.max(ay, by, dy))
      const done = new Set<number>()
      for (let j = Math.floor(lo / nx); j <= Math.floor(hi / nx); j++) for (let i = lo % nx; i <= hi % nx; i++) {
        const id = cellOf[j * nx + i]
        if (done.has(id)) continue
        done.add(id)
        enter(id, ~c, gi)
      }
    }
  }
  // Stable: inside a cell the laid order stays.
  const starts = new Int32Array(rects.length + 1)
  yield
  for (let e = 0; e < entries; e++) starts[eCell[e] + 1]++
  for (let c = 0; c < rects.length; c++) starts[c + 1] += starts[c]
  const order = new Int32Array(entries), fill = starts.slice()
  for (let e = 0; e < entries; e++) order[fill[eCell[e]]++] = e
  yield

  // ── The lattice ───────────────────────────────────────────────────────────
  const boxes = rects.map(() => [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity])
  for (let e = 0; e < entries; e++) {
    if (e % (PER_STEP * 4) === 0) yield
    const box = boxes[eCell[e]], rect = rects[eCell[e]], c = eCorner[e] < 0 ? ~eCorner[e] : eCorner[e]
    for (let k = 0; k < 3; k++) {
      const i = corner(c + k)
      let x = px[i] * pk, y = px[i + 1] * pk
      const z = px[i + 2] * pk
      if (eCorner[e] < 0) { x = Math.min(rect.x1, Math.max(rect.x0, x)); y = Math.min(rect.y1, Math.max(rect.y0, y)) }
      if (x < box[0]) box[0] = x; if (y < box[1]) box[1] = y; if (z < box[2]) box[2] = z
      if (x > box[3]) box[3] = x; if (y > box[4]) box[4] = y; if (z > box[5]) box[5] = z
    }
  }
  let half = 0
  for (const b of boxes) if (b[0] <= b[3]) half = Math.max(half, b[3] - b[0], b[4] - b[1], b[5] - b[2])
  const step = side > 0 ? STEP_M.find((s) => half / 2 + 2 * s <= INT16 * s) ?? 0 : 0
  const whole = step > 0
  // A mesh in one piece, or too large for the lattice, keeps its metres in float32.
  if (!whole) width = 4
  if (banks.normal) place('normal', small.has('normal') ? 1 : banks.normal.attr.itemSize)
  if (banks.color) place('color', small.has('color') ? 1 : banks.color.attr.itemSize)
  for (const n of rest) place(n, small.has(n) ? Math.ceil(banks[n].attr.itemSize / 2) : banks[n].attr.itemSize)

  // ── The vertices ──────────────────────────────────────────────────────────
  const out: PackedCell[] = []
  const most = Math.max(...rects.map((_, c) => starts[c + 1] - starts[c]))
  // A triangle cut by a square has at most seven corners: five triangles.
  let room = Math.max(1_024, most * 3 + 64)
  let rec = new ArrayBuffer(room * width * 4)
  let u32 = new Uint32Array(rec), f32 = new Float32Array(rec), i16 = new Int16Array(rec), u16 = new Uint16Array(rec), i8 = new Int8Array(rec), u8 = new Uint8Array(rec)
  let hashSize = 1
  while (hashSize < room * 2) hashSize *= 2
  let table = new Int32Array(hashSize)
  const widen = (): void => {
    const was = u32
    room *= 2
    rec = new ArrayBuffer(room * width * 4)
    u32 = new Uint32Array(rec); u32.set(was)
    f32 = new Float32Array(rec); i16 = new Int16Array(rec); u16 = new Uint16Array(rec); i8 = new Int8Array(rec); u8 = new Uint8Array(rec)
    hashSize *= 2
    table = new Int32Array(hashSize).fill(-1)
    for (let v = 0; v < verts; v++) { let h = hashAt(v); while (table[h] >= 0) h = (h + 1) & (hashSize - 1); table[h] = v }
  }
  let verts = 0
  const hashAt = (v: number): number => {
    let h = 2166136261
    for (let k = v * width, e = k + width; k < e; k++) h = Math.imul(h ^ u32[k], 16777619)
    h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13
    return h & (hashSize - 1)
  }
  let cx = 0, cy = 0, cz = 0
  const k = whole ? 1 / step : 1
  const clampI = (v: number): number => (v > INT16 ? INT16 : v < -INT16 ? -INT16 : v)
  /** Write a vertex's record after the last one, and give the number it has. */
  const put = (from: Record<string, Bank>, v: number): number => {
    if (verts === room) widen()
    const p = from.position, w = verts * width, at = v * p.stride + p.offset, s = p.k * m
    const side4 = beside ? from[beside].at[v * from[beside].stride + from[beside].offset] * from[beside].k : 0
    if (whole) {
      i16[w * 2] = clampI(Math.round((p.at[at] * s - cx) * k))
      i16[w * 2 + 1] = clampI(Math.round((p.at[at + 1] * s - cy) * k))
      i16[w * 2 + 2] = clampI(Math.round((p.at[at + 2] * s - cz) * k))
      i16[w * 2 + 3] = beside ? Math.round(LAYOUT[beside].as === 'w01' ? side4 * INT16 : side4) : 0
    } else {
      // + 0 so that −0 and 0 weld.
      f32[w] = p.at[at] * p.k + 0; f32[w + 1] = p.at[at + 1] * p.k + 0; f32[w + 2] = p.at[at + 2] * p.k + 0; f32[w + 3] = side4 + 0
    }
    for (const { name, at: a, n } of words) {
      const b = from[name], q = v * b.stride + b.offset, o = w + a
      if (!small.has(name)) { for (let c = 0; c < n; c++) f32[o + c] = b.at[q + c] * b.k + 0; continue }
      if (name === 'normal') {
        const x = b.at[q] * b.k, y = b.at[q + 1] * b.k, z = b.at[q + 2] * b.k, l = Math.sqrt(x * x + y * y + z * z) || 1
        i8[o * 4] = Math.round((x / l) * 127); i8[o * 4 + 1] = Math.round((y / l) * 127); i8[o * 4 + 2] = Math.round((z / l) * 127); i8[o * 4 + 3] = 0
      } else if (name === 'color') {
        for (let c = 0; c < 3; c++) u8[o * 4 + c] = Math.min(255, Math.max(0, Math.round(b.at[q + c] * b.k * 255)))
        u8[o * 4 + 3] = 255
      } else {
        const l = LAYOUT[name], size = b.attr.itemSize
        u32[o + n - 1] = 0
        for (let c = 0; c < size; c++) {
          const x = (b.at[q + c] * b.k) / l.unit![c]
          if (l.as === 'i16') i16[o * 2 + c] = Math.round(x); else u16[o * 2 + c] = Math.round(x * 65535)
        }
      }
    }
    let h = hashAt(verts)
    for (;;) {
      const t = table[h]
      if (t < 0) { table[h] = verts; return verts++ }
      let same = true
      for (let a = t * width, b = verts * width, e = a + width; a < e; a++, b++) if (u32[a] !== u32[b]) { same = false; break }
      if (same) return t
      h = (h + 1) & (hashSize - 1)
    }
  }

  // Corners made by cutting: a bank of the same shape for a handful of vertices.
  const CUT = 24
  const made: Record<string, Bank> = {}
  for (const [name, b] of Object.entries(banks)) {
    made[name] = { attr: b.attr, at: new Float32Array(CUT * b.attr.itemSize), stride: b.attr.itemSize, offset: 0, k: 1 }
  }
  let nMade = 0
  const copyCorner = (v: number): number => {
    for (const name in banks) {
      const b = banks[name], t = made[name]
      for (let c = 0; c < t.stride; c++) t.at[nMade * t.stride + c] = b.at[v * b.stride + b.offset + c] * b.k
    }
    return nMade++
  }
  /** Where the edge a–b meets a line: the same point whichever way the edge runs. */
  const meet = (a: number, b: number, axis: 0 | 1, line: number): number => {
    const p = made.position.at
    let i = a, j = b
    if (p[a * 3] > p[b * 3] || (p[a * 3] === p[b * 3] && p[a * 3 + 1] > p[b * 3 + 1])) { i = b; j = a }
    const from = p[i * 3 + axis] * m, to = p[j * 3 + axis] * m, t = (line - from) / (to - from)
    for (const name in made) {
      const at = made[name].at, s = made[name].stride
      for (let c = 0; c < s; c++) at[nMade * s + c] = at[i * s + c] + (at[j * s + c] - at[i * s + c]) * t
    }
    p[nMade * 3 + axis] = line / m
    return nMade++
  }
  const clip = (poly: number[], axis: 0 | 1, line: number, keepAbove: boolean): number[] => {
    const p = made.position.at, res: number[] = []
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length]
      const da = p[a * 3 + axis] * m - line, db = p[b * 3 + axis] * m - line
      const ina = keepAbove ? da >= 0 : da <= 0, inb = keepAbove ? db >= 0 : db <= 0
      if (ina) res.push(a)
      if (ina !== inb && da !== 0 && db !== 0) res.push(meet(a, b, axis, line))
    }
    return res
  }

  let work = 0
  for (let cell = 0; cell < rects.length; cell++) {
    const from = starts[cell], to = starts[cell + 1]
    if (to === from) continue
    const rect = rects[cell], b = boxes[cell]
    const onStep = (v: number): number => (whole ? Math.round(v / step) * step : 0)
    cx = onStep((b[0] + b[3]) / 2); cy = onStep((b[1] + b[4]) / 2); cz = onStep((b[2] + b[5]) / 2)
    verts = 0
    table.fill(-1)
    let idx = new Uint32Array((to - from) * 3 + 64), n = 0
    const cellGroups: PackGroup[] = [], cellRanges: PackRange[] = []
    let rr = 0
    let last = -1
    for (let e = from; e < to; e++) {
      if (++work % PER_STEP === 0) yield
      const entry = order[e], gi = eGroup[entry], c = eCorner[entry]
      if (gi !== last) {
        if (cellGroups.length > 0) { const g = cellGroups[cellGroups.length - 1]; g.count = n - g.start }
        cellGroups.push({ start: n, count: 0, materialIndex: groups[gi].materialIndex })
        last = gi
      }
      if (n + 18 > idx.length) { const wider = new Uint32Array(idx.length * 2); wider.set(idx); idx = wider }
      const first = n
      if (c >= 0) {
        const p = put(banks, vertexOf(c)), q = put(banks, vertexOf(c + 1)), s = put(banks, vertexOf(c + 2))
        // Nothing is left of a sliver thinner than the lattice; a feature's runs stay whole triangles.
        if (p !== q && q !== s && s !== p) { idx[n++] = p; idx[n++] = q; idx[n++] = s }
      } else {
        nMade = 0
        let poly = [copyCorner(vertexOf(~c)), copyCorner(vertexOf(~c + 1)), copyCorner(vertexOf(~c + 2))]
        poly = clip(poly, 0, rect.x0, true)
        if (poly.length > 2) poly = clip(poly, 0, rect.x1, false)
        if (poly.length > 2) poly = clip(poly, 1, rect.y0, true)
        if (poly.length > 2) poly = clip(poly, 1, rect.y1, false)
        if (poly.length > 2) {
          const ids = poly.map((v) => put(made, v))
          for (let i = 1; i + 1 < ids.length; i++) {
            if (ids[0] === ids[i] || ids[i] === ids[i + 1] || ids[0] === ids[i + 1]) continue
            idx[n++] = ids[0]; idx[n++] = ids[i]; idx[n++] = ids[i + 1]
          }
        }
      }
      if (ranges.length > 0 && n > first) {
        while (rr < ranges.length && ranges[rr].end <= c) rr++
        const own = rr < ranges.length && ranges[rr].start <= c ? ranges[rr].id : null
        const prev = cellRanges[cellRanges.length - 1]
        if (own !== null && prev && prev.id === own && prev.end === first) prev.end = n
        else if (own !== null) cellRanges.push({ start: first, end: n, id: own })
      }
    }
    if (n === 0) continue
    const tail = cellGroups[cellGroups.length - 1]
    tail.count = n - tail.start
    yield
    out.push(finish(cell, idx.slice(0, n), cellGroups.filter((g) => g.count > 0), cellRanges))
    yield
  }

  function finish(cell: number, idx: Uint32Array, cellGroups: PackGroup[], cellRanges: PackRange[]): PackedCell {
    const attributes: Record<string, PackAttribute> = {}
    const lo: [number, number, number] = [Infinity, Infinity, Infinity], hi: [number, number, number] = [-Infinity, -Infinity, -Infinity]
    const p = whole ? new Int16Array(verts * 4) : new Float32Array(verts * 4)
    const read = whole ? i16 : f32, perVertex = whole ? width * 2 : width, unit = whole ? 1 / INT16 : 1
    for (let v = 0; v < verts; v++) for (let c = 0; c < 4; c++) {
      const x = p[v * 4 + c] = read[v * perVertex + c]
      if (c < 3) { if (x * unit < lo[c]) lo[c] = x * unit; if (x * unit > hi[c]) hi[c] = x * unit }
    }
    attributes.position = { array: p, itemSize: 3, stride: 4, normalized: whole }
    if (beside) attributes[beside] = { array: p, itemSize: 1, stride: 4, offset: 3, normalized: whole && LAYOUT[beside].as === 'w01' }
    for (const { name, at, n } of words) {
      if (!small.has(name)) {
        const a = new Float32Array(verts * n)
        for (let v = 0; v < verts; v++) for (let c = 0; c < n; c++) a[v * n + c] = f32[v * width + at + c]
        attributes[name] = { array: a, itemSize: n }
      } else if (name === 'normal' || name === 'color') {
        const a = name === 'normal' ? new Int8Array(verts * 4) : new Uint8Array(verts * 4)
        const words32 = new Uint32Array(a.buffer)
        for (let v = 0; v < verts; v++) words32[v] = u32[v * width + at]
        attributes[name] = { array: a, itemSize: 3, stride: 4, normalized: true }
      } else {
        const l = LAYOUT[name], a = l.as === 'i16' ? new Int16Array(verts * n * 2) : new Uint16Array(verts * n * 2)
        const words32 = new Uint32Array(a.buffer)
        for (let v = 0; v < verts; v++) for (let c = 0; c < n; c++) words32[v * n + c] = u32[v * width + at + c]
        attributes[name] = { array: a, itemSize: banks[name].attr.itemSize, stride: n * 2, normalized: l.as === 'u16' }
      }
    }
    const centre: [number, number, number] = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2]
    let r2 = 0
    for (let v = 0; v < verts; v++) {
      const dx = p[v * 4] * unit - centre[0], dy = p[v * 4 + 1] * unit - centre[1], dz = p[v * 4 + 2] * unit - centre[2]
      r2 = Math.max(r2, dx * dx + dy * dy + dz * dz)
    }
    return {
      attributes, index: verts <= 65_535 ? Uint16Array.from(idx) : idx, groups: cellGroups, ranges: cellRanges,
      centre: whole ? [cx * opts.metre, cy * opts.metre, cz * opts.metre] : [0, 0, 0],
      scale: whole ? INT16 * step * opts.metre : 1,
      sphere: { centre, radius: Math.sqrt(r2) }, box: { min: lo, max: hi },
      triangles: idx.length / 3, sideM: rects[cell].side,
    }
  }
  return out
}

/** The whole of it at once, for a worker or a test. */
export function packGeometry(src: PackSource, opts: PackOptions): PackedCell[] | null {
  const steps = packSteps(src, opts)
  for (;;) { const r = steps.next(); if (r.done) return r.value }
}

/** Every buffer of some cells once, to hand them over from a worker. */
export function packTransfers(cells: ReadonlyArray<PackedCell>): ArrayBuffer[] {
  const out = new Set<ArrayBuffer>()
  for (const c of cells) {
    out.add(c.index.buffer as ArrayBuffer)
    for (const a of Object.values(c.attributes)) out.add(a.array.buffer as ArrayBuffer)
  }
  return [...out]
}

export function packedBytes(cells: ReadonlyArray<PackedCell>): number {
  return packTransfers(cells).reduce((n, b) => n + b.byteLength, 0)
}
