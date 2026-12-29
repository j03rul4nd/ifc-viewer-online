// ─── Placement axes that point at nothing ─────────────────────────────────────
// An IfcAxis2Placement3D names its two directions by reference:
//
//   #2325192= IFCAXIS2PLACEMENT3D(#2325188,#19,#2325190);
//
// and some files never define one of them (there is no "#19=" anywhere; seen in
// four Revit 2015 exports that share a site placement). web-ifc does not check:
// it reads three numbers from wherever its cursor happens to be, so the axis is
// leftover memory. GetFlatMesh keeps the first value it read; the Stream* calls
// clear their placement cache after every element and read it again, so the first
// element lands right and the rest turn and move together, up to 226 m in those
// files. web-ifc starts that number at 0 since 0.0.80, which ends in the default
// axis, the same result as here: this can go when the dependency gets there.
//
// Both directions are optional in the schema and "$" means the default axis, so
// the unresolved reference is rewritten as "$", padded with spaces: the file
// keeps its length and every other byte. A file whose directions all exist (any
// valid one) is only read, never written.

const HASH = 0x23
const EQUALS = 0x3d
const DOLLAR = 0x24
const SPACE = 0x20
const COMMA = 0x2c
const OPEN = 0x28
const ENTITY = Array.from('IFCAXIS2PLACEMENT3D', (c) => c.charCodeAt(0))

/** The ids a file defines, marked in pages of 65 536 bits: sparse numbering stays cheap. */
const PAGE = 65_536
type IdSet = Map<number, Uint32Array>

function mark(ids: IdSet, id: number): void {
  const page = Math.floor(id / PAGE)
  let bits = ids.get(page)
  if (!bits) ids.set(page, bits = new Uint32Array(PAGE / 32))
  const bit = id % PAGE
  bits[bit >> 5] |= 1 << (bit & 31)
}

function has(ids: IdSet, id: number): boolean {
  const bits = ids.get(Math.floor(id / PAGE))
  const bit = id % PAGE
  return bits !== undefined && (bits[bit >> 5] & (1 << (bit & 31))) !== 0
}

const isDigit = (b: number): boolean => b >= 0x30 && b <= 0x39
const isBlank = (b: number): boolean => b === SPACE || (b >= 0x09 && b <= 0x0d)

/**
 * Rewrite, IN PLACE, the Axis and RefDirection of every IfcAxis2Placement3D
 * that reference an entity the file does not define. Call it on the bytes about
 * to be handed to `IfcAPI.OpenModel` when positions are going to be read, never
 * on bytes that will be saved or exported. Returns how many it rewrote.
 */
export function defaultUnresolvedAxes(bytes: Uint8Array): number {
  const n = bytes.length
  const defined: IdSet = new Map()
  // Where each direction not defined YET is referenced. Exporters write the
  // directions first, so in most files this stays empty.
  const pending = new Map<number, number[]>()

  let i = bytes.indexOf(HASH)
  while (i >= 0) {
    let j = i + 1
    let id = 0
    while (j < n && isDigit(bytes[j])) id = id * 10 + (bytes[j++] - 0x30)
    const digits = j > i + 1
    while (j < n && isBlank(bytes[j])) j++
    // "#19 =" counts as a definition wherever it is, a string included: a doubt
    // must end in leaving the file alone.
    if (digits && bytes[j] === EQUALS) {
      mark(defined, id)
      j++
      while (j < n && isBlank(bytes[j])) j++
      j = readAxes(bytes, j, defined, pending)
    }
    i = bytes.indexOf(HASH, j)
  }

  let rewritten = 0
  for (const [id, offsets] of pending) {
    if (has(defined, id)) continue
    for (const at of offsets) {
      bytes[at] = DOLLAR
      for (let k = at + 1; k < n && isDigit(bytes[k]); k++) bytes[k] = SPACE
      rewritten++
    }
  }
  return rewritten
}

/**
 * At an entity name: when it is an IfcAxis2Placement3D, note the references in
 * its second and third arguments that are still undefined. Returns where to go
 * on reading.
 */
function readAxes(bytes: Uint8Array, start: number, defined: IdSet, pending: Map<number, number[]>): number {
  for (let k = 0; k < ENTITY.length; k++) if (bytes[start + k] !== ENTITY[k]) return start
  let j = start + ENTITY.length
  while (isBlank(bytes[j])) j++
  if (bytes[j] !== OPEN) return j
  for (let arg = 0; arg < 3; arg++) {
    j++ // the "(" or "," before this argument
    while (isBlank(bytes[j])) j++
    if (bytes[j] === HASH) {
      const at = j
      let id = 0
      while (isDigit(bytes[++j])) id = id * 10 + (bytes[j] - 0x30)
      if (arg > 0 && j > at + 1 && !has(defined, id)) {
        const seen = pending.get(id)
        if (seen) seen.push(at)
        else pending.set(id, [at])
      }
    } else if (bytes[j] === DOLLAR) {
      j++
    }
    while (isBlank(bytes[j])) j++
    if (bytes[j] !== COMMA) return j // ")", or something this does not know: leave it
  }
  return j
}
