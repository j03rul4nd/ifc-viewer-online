// ─── The photos inside a scan (E57) ──────────────────────────────────────────
// Many scanners take pictures from the tripod and write them in the same file,
// with where the camera was and where it looked (ASTM E2807, `images2D`). The
// cloud reader leaves them out; here they are listed without reading them, and
// each one is read when it is asked for. The original file is not touched.
//
// In the metres of the file, Z up. A flat camera looks along its −Z with Y up;
// a whole turn has its middle on +X. Only the header, the XML and the pages of
// each picture are read: a file of 20 GB is not a problem.

import { CHECKSUM_BYTES, physicalToLogical, stripPages } from '../pointcloud/e57-codec'
import { parseXml, type XmlNode } from '../pointcloud/e57-xml'

export interface InsidePhoto {
  name: string
  /** `flat`: a camera. `sphere`: a whole turn, or a piece of one. `loose`: a picture that does not say how it was taken. */
  kind: 'flat' | 'sphere' | 'loose'
  type: 'image/jpeg' | 'image/png'
  size: number
  /** Where the camera was, in the metres of the file, or null: it does not say. */
  at: [number, number, number] | null
  /** Unit vectors in the file: where it looks and what is up in the picture. Null when it does not say. */
  look: { to: [number, number, number]; up: [number, number, number] } | null
  /** Degrees that the picture covers from side to side and from top to bottom. */
  field: [number, number] | null
  /** Pixels, as the file says. */
  px: [number, number] | null
  /** ISO, or null. */
  taken: string | null
  /** The scan it goes with, as the file calls it. */
  scan: string | null
  read: () => Promise<Blob>
}
/** `n`: the ones the file has. `list` may be shorter: the rest cannot be read, and it has to be said. */
export interface Inside { list: InsidePhoto[]; n: number }

const HEADER = 48, SECTION = 16, MAX_XML = 128 * 1024 * 1024, MAX_PICTURE = 512 * 1024 * 1024
const GPS_MS = Date.UTC(1980, 0, 6), LEAP_S = 18

const child = (n: XmlNode | undefined, name: string): XmlNode | undefined => n?.children.find((c) => c.name === name)
function num(n: XmlNode | undefined): number | null {
  if (!n) return null
  // An empty element is zero in E57: writers leave zeros out.
  const v = Number(n.text.trim() || '0')
  if (!Number.isFinite(v)) return null
  return n.attributes.type === 'ScaledInteger' ? v * Number(n.attributes.scale || 1) + Number(n.attributes.offset || 0) : v
}
const text = (n: XmlNode | undefined): string => n?.text.trim() ?? ''

type V = [number, number, number]
function turn([w, x, y, z]: readonly number[], [a, b, c]: V): V {
  return [
    (1 - 2 * (y * y + z * z)) * a + 2 * (x * y - w * z) * b + 2 * (x * z + w * y) * c,
    2 * (x * y + w * z) * a + (1 - 2 * (x * x + z * z)) * b + 2 * (y * z - w * x) * c,
    2 * (x * z - w * y) * a + 2 * (y * z + w * x) * b + (1 - 2 * (x * x + y * y)) * c,
  ].map((v) => (Object.is(v, -0) ? 0 : v)) as V
}

function takenAt(n: XmlNode | undefined): string | null {
  const s = num(child(n, 'dateTimeValue'))
  if (!s || s <= 0) return null
  const ms = GPS_MS + (s - LEAP_S) * 1000
  // A clock of the year 2090 is a clock that was not set.
  return ms > Date.now() + 86_400_000 ? null : new Date(ms).toISOString()
}

const HOW = [['pinholeRepresentation', 'flat'], ['sphericalRepresentation', 'sphere'], ['cylindricalRepresentation', 'loose'], ['visualReferenceRepresentation', 'loose']] as const
const deg = (r: number): number => (r * 180) / Math.PI

function describe(node: XmlNode, i: number, scans: ReadonlyMap<string, string>, blob: (from: number, length: number, type: InsidePhoto['type']) => Promise<Blob>): InsidePhoto | null {
  const found = HOW.map(([tag, kind]) => ({ rep: child(node, tag), kind })).find((x) => x.rep)
  const rep = found?.rep, jpg = child(rep, 'jpegImage'), pic = jpg ?? child(rep, 'pngImage')
  if (!rep || !pic || pic.attributes.type !== 'Blob') return null
  const from = Number(pic.attributes.fileOffset), size = Number(pic.attributes.length), type = jpg ? 'image/jpeg' as const : 'image/png' as const
  if (!Number.isSafeInteger(from) || from < HEADER || !Number.isSafeInteger(size) || size <= 0 || size > MAX_PICTURE) return null
  const pose = child(node, 'pose'), t = child(pose, 'translation'), q = child(pose, 'rotation'), kind = found.kind
  const at = t ? (['x', 'y', 'z'].map((k) => num(child(t, k)) ?? 0) as V) : null
  const raw = q ? ['w', 'x', 'y', 'z'].map((k) => num(child(q, k)) ?? 0) : null, len = raw ? Math.hypot(...raw) : 0
  // No turn, or one of all zeros, is that nobody wrote it: "looks at the ground" would be made up.
  const unit = raw && len > 1e-9 ? raw.map((v) => v / len) : null
  const w = num(child(rep, 'imageWidth')), h = num(child(rep, 'imageHeight')), pw = num(child(rep, 'pixelWidth')), ph = num(child(rep, 'pixelHeight')), f = num(child(rep, 'focalLength'))
  let field: InsidePhoto['field'] = null
  if (w && h && pw && ph && w > 0 && h > 0 && pw > 0 && ph > 0) {
    if (kind === 'flat' && f && f > 0) field = [deg(2 * Math.atan((w * pw) / (2 * f))), deg(2 * Math.atan((h * ph) / (2 * f)))]
    else if (kind === 'sphere') field = [Math.min(360, deg(w * pw)), Math.min(180, deg(h * ph))]
  }
  const near = text(child(node, 'associatedData3DGuid'))
  return {
    name: text(child(node, 'name')) || `${i + 1}`, kind, type, size, at,
    look: unit && at && kind !== 'loose' ? (kind === 'flat' ? { to: turn(unit, [0, 0, -1]), up: turn(unit, [0, 1, 0]) } : { to: turn(unit, [1, 0, 0]), up: turn(unit, [0, 0, 1]) }) : null,
    field, px: w && h && w > 0 && h > 0 ? [Math.round(w), Math.round(h)] : null, taken: takenAt(child(node, 'acquisitionDateTime')), scan: scans.get(near) ?? null,
    read: () => blob(from, size, type),
  }
}

/** Null: it is not an E57, or it is damaged where they are described. */
export async function photosInside(file: Blob): Promise<Inside | null> {
  try {
    const head = new DataView(await file.slice(0, HEADER).arrayBuffer())
    if (head.byteLength < HEADER || new TextDecoder().decode(new Uint8Array(head.buffer, 0, 8)) !== 'ASTM-E57') return null
    const at = Number(head.getBigUint64(24, true)), length = Number(head.getBigUint64(32, true)), page = Number(head.getBigUint64(40, true))
    if (page < 64 || page > 1024 * 1024 || page % 4 || length <= 0 || length > MAX_XML || file.size < Number(head.getBigUint64(16, true))) return null
    const full = page - CHECKSUM_BYTES
    /** Bytes of the file without its checksums, each page checked against its own. */
    const logical = async (from: number, to: number): Promise<Uint8Array> => {
      const first = Math.floor(from / full), last = Math.ceil(to / full), bytes = new Uint8Array(await file.slice(first * page, last * page).arrayBuffer())
      if (bytes.length < (last - first) * page) throw new Error('e57Truncated')
      stripPages(bytes, page)
      return bytes.subarray(from - first * full, to - first * full)
    }
    const blob = async (from: number, size: number, type: string): Promise<Blob> => {
      const start = physicalToLogical(from, page), sec = await logical(start, start + SECTION)
      if (sec[0] !== 0) throw new Error('e57Malformed')
      if (Number(new DataView(sec.buffer, sec.byteOffset, SECTION).getBigUint64(8, true)) < size + SECTION) throw new Error('e57Malformed')
      const data = (await logical(start + SECTION, start + SECTION + size)).slice()
      // What it says it is, it has to be: the first bytes of a JPEG or of a PNG.
      if (!(type === 'image/jpeg' ? data[0] === 0xff && data[1] === 0xd8 : data[0] === 0x89 && data[1] === 0x50)) throw new Error('e57Malformed')
      return new Blob([data], { type })
    }
    const xml = physicalToLogical(at, page), root = parseXml(new TextDecoder('utf-8').decode(await logical(xml, xml + length)))
    if (root.name !== 'e57Root') return null
    const scans = new Map((child(root, 'data3D')?.children ?? []).map((s) => [text(child(s, 'guid')), text(child(s, 'name'))] as const).filter(([g, n]) => g && n))
    const all = child(root, 'images2D')?.children ?? []
    return { n: all.length, list: all.flatMap((x, i) => { const p = describe(x, i, scans, blob); return p ? [p] : [] }) }
  } catch { return null }
}
