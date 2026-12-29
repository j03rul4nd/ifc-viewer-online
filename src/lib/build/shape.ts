// ─── The pieces of a model in one drawing ─────────────────────────────────────
// Every piece at full detail in a few buffers, with its number in each corner:
// the day of the bar is then one number for the GPU and moving it costs nothing,
// with 800 pieces or with 60,000. The library streams a model in tiles and paints
// them in another thread: what stands one day would arrive some moments later.

import * as THREE from 'three'

export interface Part { /** It comes from a worker: only its numbers. */ transform?: { elements: ArrayLike<number> }; sampleId?: number; indices?: ArrayLike<number>; positions?: ArrayLike<number>; normals?: Int16Array | Float32Array }
export interface Source {
  getItemsGeometry(ids: number[]): Promise<Part[][]>
  getSamples?(ids?: Iterable<number>): Promise<Map<number, { material: number }>>
  getMaterials?(ids?: Iterable<number>): Promise<Map<number, { r: number; g: number; b: number; a: number }>>
  getBoxes?(ids: number[]): Promise<Array<{ min: THREE.Vector3Like; max: THREE.Vector3Like }>>
}
export interface Shape { chunks: THREE.BufferGeometry[]; /** The borders of each piece; none in a very big model. */ lines: THREE.BufferGeometry[]; /** Of each piece, whether it has something to see. */ drawn: Uint8Array; triangles: number; /** So big a model that these are drawn as their box. */ boxes: number }

const BATCH = 400, CORNERS = 900_000, /** With more triangles than these the borders are a black stain, and take seconds to find. */ LINED = 1_500_000
// theme-allow-color: what the file gives no colour to
const PLAIN = [176, 180, 186, 255] as const

interface Bin { pos: Float32Array[]; nor: Int8Array[]; col: Uint8Array[]; of: Float32Array[]; idx: Uint32Array[]; n: number; i: number; edge: number[]; edgeOf: number[] }
const bin = (): Bin => ({ pos: [], nor: [], col: [], of: [], idx: [], n: 0, i: 0, edge: [], edgeOf: [] })
const join = <T extends Float32Array | Int8Array | Uint8Array | Uint32Array>(make: new (n: number) => T, l: T[], n: number): T => { const out = new make(n); let o = 0; for (const x of l) { out.set(x, o); o += x.length } return out }

function geometryOf(b: Bin): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(join(Float32Array, b.pos, b.n * 3), 3))
  g.setAttribute('normal', new THREE.BufferAttribute(join(Int8Array, b.nor, b.n * 4), 4, true))
  g.setAttribute('tone', new THREE.BufferAttribute(join(Uint8Array, b.col, b.n * 4), 4, true))
  g.setAttribute('piece', new THREE.BufferAttribute(join(Float32Array, b.of, b.n), 1))
  g.setIndex(new THREE.BufferAttribute(join(Uint32Array, b.idx, b.i), 1))
  g.computeBoundingSphere()
  return g
}

const m3 = new THREE.Matrix3(), t = new THREE.Matrix4()
/** One part of a piece, in the space of the model. */
function put(b: Bin, part: Part, piece: number, tone: readonly number[], lined: boolean): number {
  const p = part.positions, n = p ? Math.floor(p.length / 3) : 0
  if (!p || n < 3) return 0
  if (part.transform) t.fromArray(part.transform.elements); else t.identity()
  const e = t.elements, pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), col = new Uint8Array(n * 4), of = new Float32Array(n).fill(piece), src = part.normals
  const idx = part.indices ? Uint32Array.from(part.indices as ArrayLike<number>) : Uint32Array.from({ length: n - (n % 3) }, (_, i) => i), q = m3.getNormalMatrix(t).elements, flip = t.determinant() < 0
  for (let i = 0; i < n; i++) {
    const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2]
    pos[i * 3] = e[0] * x + e[4] * y + e[8] * z + e[12]; pos[i * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; pos[i * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]
    if (src) {
      const a = src[i * 3], c = src[i * 3 + 1], d = src[i * 3 + 2], u = q[0] * a + q[3] * c + q[6] * d, v = q[1] * a + q[4] * c + q[7] * d, w = q[2] * a + q[5] * c + q[8] * d, l = Math.hypot(u, v, w) || 1
      nor[i * 4] = (u / l) * 127; nor[i * 4 + 1] = (v / l) * 127; nor[i * 4 + 2] = (w / l) * 127
    }
    col.set(tone, i * 4)
  }
  if (!src) flat(pos, idx, nor)
  if (lined) { borders(pos, idx, b.edge); for (let i = b.edgeOf.length * 3; i < b.edge.length; i += 3) b.edgeOf.push(piece) }
  for (let i = 0; i < idx.length; i++) idx[i] += b.n
  if (flip) for (let i = 0; i + 2 < idx.length; i += 3) { const k = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = k }
  b.pos.push(pos); b.nor.push(nor); b.col.push(col); b.of.push(of); b.idx.push(idx); b.n += n; b.i += idx.length
  return idx.length / 3
}
function flat(p: Float32Array, idx: Uint32Array, nor: Int8Array): void {
  const s = new Float32Array(p.length)
  for (let i = 0; i + 2 < idx.length; i += 3) {
    const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2]
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx
    for (const k of [a, b, c]) { s[k] += x; s[k + 1] += y; s[k + 2] += z }
  }
  for (let i = 0; i < p.length / 3; i++) { const l = Math.hypot(s[i * 3], s[i * 3 + 1], s[i * 3 + 2]) || 1; for (let k = 0; k < 3; k++) nor[i * 4 + k] = (s[i * 3 + k] / l) * 127 }
}
const CORNER = 1000, SHARP = Math.cos((28 * Math.PI) / 180)
/** Where two faces meet at an angle, and where there is only one: what an architect would draw. */
export function borders(p: Float32Array, idx: Uint32Array, out: number[]): void {
  const at = new Map<string, number>(), same = new Uint32Array(p.length / 3), open = new Map<number, [number, number, number, number, number]>()
  for (let i = 0; i < same.length; i++) { const k = `${Math.round(p[i * 3] * CORNER)},${Math.round(p[i * 3 + 1] * CORNER)},${Math.round(p[i * 3 + 2] * CORNER)}`, had = at.get(k); if (had === undefined) at.set(k, i); same[i] = had ?? i }
  const n = same.length, draw = (a: number, b: number): void => { out.push(p[a * 3], p[a * 3 + 1], p[a * 3 + 2], p[b * 3], p[b * 3 + 1], p[b * 3 + 2]) }
  for (let i = 0; i + 2 < idx.length; i += 3) {
    const v = [same[idx[i]], same[idx[i + 1]], same[idx[i + 2]]], [a, b, c] = v.map((x) => x * 3)
    if (a === b || b === c || a === c) continue
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2]
    let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z); if (!l) continue
    x /= l; y /= l; z /= l
    for (let k = 0; k < 3; k++) {
      const s = v[k], e = v[(k + 1) % 3], key = Math.min(s, e) * n + Math.max(s, e), o = open.get(key)
      if (!o) open.set(key, [x, y, z, s, e]); else { if (Math.abs(o[0] * x + o[1] * y + o[2] * z) < SHARP) draw(s, e); open.delete(key) }
    }
  }
  for (const o of open.values()) draw(o[3], o[4])
}
function linesOf(b: Bin): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(b.edge), 3)); g.setAttribute('piece', new THREE.BufferAttribute(new Float32Array(b.edgeOf), 1)); g.computeBoundingSphere()
  return g
}
function boxPart(b: { min: THREE.Vector3Like; max: THREE.Vector3Like }): Part {
  const g = new THREE.BoxGeometry(Math.max(0.01, b.max.x - b.min.x), Math.max(0.01, b.max.y - b.min.y), Math.max(0.01, b.max.z - b.min.z)).toNonIndexed()
  return { positions: g.getAttribute('position').array as Float32Array, normals: g.getAttribute('normal').array as Float32Array, transform: new THREE.Matrix4().makeTranslation((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2) }
}

/** `ids` in the order of the pieces, that are numbered from `from`. `most`: how many triangles this device is asked to hold. */
export async function shapeOf(model: Source, ids: readonly number[], most: number, told?: (share: number) => void, from = 0): Promise<Shape> {
  const drawn = new Uint8Array(ids.length), chunks: THREE.BufferGeometry[] = [], lines: THREE.BufferGeometry[] = [], tones = new Map<number, readonly number[]>()
  try {
    const [samples, mats] = await Promise.all([model.getSamples?.(), model.getMaterials?.()])
    if (samples && mats) for (const [id, s] of samples) { const m = mats.get(s.material); if (m) tones.set(id, [m.r, m.g, m.b, m.a]) }
  } catch { /* without the colours of the file */ }
  let b = bin(), triangles = 0, boxes = 0
  const turn = (): void => { if (b.i) chunks.push(geometryOf(b)); if (b.edgeOf.length) lines.push(linesOf(b)); b = bin() }
  for (let at = 0; at < ids.length; at += BATCH) {
    const some = ids.slice(at, at + BATCH), box = triangles > most && !!model.getBoxes
    const got = box ? (await model.getBoxes!(some)).map((x) => (!(x.max.x >= x.min.x) || !Number.isFinite(x.min.x) ? [] : [boxPart(x)])) : await model.getItemsGeometry(some)
    some.forEach((_, j) => {
      let n = 0
      for (const part of got[j] ?? []) if (part) n += put(b, part, from + at + j, tones.get(part.sampleId ?? -1) ?? PLAIN, triangles < LINED)
      if (n) { drawn[at + j] = 1; triangles += n; if (box) boxes++ }
      if (b.n > CORNERS) turn()
    })
    told?.(Math.min(1, (at + some.length) / ids.length))
  }
  turn()
  if (triangles >= LINED) { for (const g of lines) g.dispose(); lines.length = 0 }
  return { chunks, lines, drawn, triangles, boxes }
}
