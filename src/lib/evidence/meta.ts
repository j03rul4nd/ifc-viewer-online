// ─── What a photo says about itself ───────────────────────────────────────────
// The one reader of photo metadata: when, where and which way, from the bytes,
// without decoding the picture. JPEG (EXIF and XMP) and HEIC (its boxes).
//   rawPhoto     the tags as written, for readers with rules of their own
//   readPhoto    what they mean; whatever is missing or says nothing is null
// Nothing here throws, and no count or size in the file is trusted: only a few
// known tags are read, and every loop is bounded by the bytes that are there.

export interface Reading {
  v: 1
  /** Date and time on the camera's clock, never moved to another zone: "2026-12-24T10:31:05". */
  at: string | null
  /** Offset the camera wrote for `at`: "+01:00". */
  zone: string | null
  /** Time of the satellites, UTC. Not when the photo was taken: only to find out how far off the clock is. */
  gpsAt: string | null
  place: { lat: number; lon: number; /** Metres, when the device says so. */ errorM: number | null } | null
  /** Metres over the sea, as the device says. */
  altM: number | null
  /** Where it looked, degrees clockwise from the north it names; null = it does not say which. */
  look: { deg: number; north: 'true' | 'magnetic' | null } | null
  /** Focal length in 35 mm. */
  focal35: number | null
  /** Field of view in degrees, of the picture as it is seen (already turned). Null when cropped, zoomed or a panorama. */
  fov: { h: number; v: number } | null
  /** EXIF orientation, 1 to 8. */
  orientation: number | null
  make: string | null
  model: string | null
  /** The camera of a drone. `relM` is over the take-off, not over the ground. */
  drone: { yaw: number | null; pitch: number | null; roll: number | null; relM: number | null } | null
  pano: { projection: string | null; heading: number | null; pitch: number | null; roll: number | null; /** Degrees it covers across. */ acrossDeg: number | null } | null
}

// ── Tags ─────────────────────────────────────────────────────────────────────

type Tag = string | number[]
export type Tags = ReadonlyMap<number, Tag>

export interface RawPhoto {
  kind: 'jpeg' | 'heic' | null
  /** Null when the file has no EXIF at all. */
  exif: { main: Tags; photo: Tags; gps: Tags } | null
  /** The XMP packet, or '' . */
  xmp: string
  /** Pixels as stored, before turning. */
  size: { w: number; h: number } | null
  /** Turn from the boxes of a HEIC, which is the one that is applied. */
  turn: number | null
}

const MAIN = new Set([0x010f, 0x0110, 0x0112, 0x8769, 0x8825])
const PHOTO = new Set([0x9003, 0x9011, 0xa002, 0xa003, 0xa404, 0xa405])
const GPS = new Set([1, 2, 3, 4, 5, 6, 7, 0x10, 0x11, 0x1d, 0x1f])
const SIZE: Record<number, number> = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 6: 1, 7: 1, 8: 2, 9: 4, 10: 8 }
const MAX_TEXT = 128, MAX_NUMBERS = 4

const viewOf = (b: Uint8Array): DataView => new DataView(b.buffer, b.byteOffset, b.byteLength)
const attempt = <T>(fn: () => T, otherwise: T): T => { try { return fn() } catch { return otherwise } }
const latin = (b: Uint8Array, from: number, n: number): string => { let s = ''; for (let i = from; i < Math.min(b.length, from + n); i++) s += String.fromCharCode(b[i]); return s }

function readTiff(b: Uint8Array, t: number): RawPhoto['exif'] {
  const dv = viewOf(b), order = latin(b, t, 2)
  if (order !== 'II' && order !== 'MM') return null
  const le = order === 'II'
  const ifd = (off: number | undefined, want: ReadonlySet<number>): Map<number, Tag> => {
    const out = new Map<number, Tag>()
    if (!off || off < 0 || t + off + 2 > b.length) return out
    const n = dv.getUint16(t + off, le)
    for (let i = 0; i < n; i++) {
      const e = t + off + 2 + i * 12
      if (e + 12 > b.length) break
      const id = dv.getUint16(e, le), type = dv.getUint16(e + 2, le), count = dv.getUint32(e + 4, le), size = SIZE[type]
      if (!want.has(id) || !size || !count) continue
      const at = size * count > 4 ? t + dv.getUint32(e + 8, le) : e + 8
      // Half a text is another text: "10:3" of "10:31:05".
      if (type === 2) { if (at + count <= b.length) out.set(id, latin(b, at, Math.min(count, MAX_TEXT)).replace(/\0[\s\S]*$/, '')); continue }
      const list = attempt(() => Array.from({ length: Math.min(count, MAX_NUMBERS) }, (_, k) => {
        const o = at + k * size
        if (type === 5 || type === 10) { const d = type === 5 ? dv.getUint32(o + 4, le) : dv.getInt32(o + 4, le); return d ? (type === 5 ? dv.getUint32(o, le) : dv.getInt32(o, le)) / d : NaN }
        return size === 1 ? dv.getUint8(o) : size === 2 ? dv.getUint16(o, le) : type === 9 ? dv.getInt32(o, le) : dv.getUint32(o, le)
      }), null)
      if (list) out.set(id, list)
    }
    return out
  }
  if (t + 8 > b.length) return null
  const main = ifd(dv.getUint32(t + 4, le), MAIN)
  return { main, photo: ifd(num(main, 0x8769), PHOTO), gps: ifd(num(main, 0x8825), GPS) }
}

/** The number `i` of a tag. A rational over zero is NaN. */
export function num(t: Tags | undefined, id: number, i = 0): number | undefined { const v = t?.get(id); return Array.isArray(v) ? v[i] : undefined }
export function text(t: Tags | undefined, id: number): string | undefined { const v = t?.get(id); return typeof v === 'string' ? v : undefined }

/** Degrees, minutes and seconds as one number; NaN when any of the three is missing. */
export function degrees(t: Tags | undefined, id: number): number { return (num(t, id) ?? NaN) + (num(t, id, 1) ?? NaN) / 60 + (num(t, id, 2) ?? NaN) / 3600 }

/** Metres over the sea; negative when the reference says below. */
export function altitude(t: Tags | undefined): number | null {
  const a = num(t, 6)
  return a === undefined || !Number.isFinite(a) ? null : num(t, 5) === 1 ? -a : a
}

/** A property of an XMP packet as written, attribute or element. */
export function xmpValue(xmp: string, name: string): string | null {
  const m = new RegExp(`${name}\\s*=\\s*(?:"([^"]{0,200})"|'([^']{0,200})')|<${name}>([^<]{0,200})<`, 'i').exec(xmp)
  return m ? m[1] ?? m[2] ?? m[3] : null
}

// ── Where the tags are ───────────────────────────────────────────────────────

const EXIF_ID = 'Exif\0', XMP_ID = 'http://ns.adobe.com/xap/1.0/\0'
const MAX_XMP = 1 << 20, HEAD = 1 << 20, WHOLE = 64 << 20

export function isHeic(b: Uint8Array): boolean {
  return b.length >= 12 && latin(b, 4, 4) === 'ftyp' && /^(heic|heix|hevc|mif1|msf1|heim|heis)$/.test(latin(b, 8, 4))
}

const utf8 = (b: Uint8Array, from: number, to: number): string => new TextDecoder().decode(b.subarray(from, Math.min(to, from + MAX_XMP)))

/** The first whole packet anywhere in the bytes, for files that are neither JPEG nor HEIC, or are cut. */
function looseXmp(b: Uint8Array): string {
  const s = new TextDecoder('latin1').decode(b.subarray(0, HEAD)), a = s.indexOf('<x:xmpmeta'), z = a < 0 ? -1 : s.indexOf('</x:xmpmeta>', a)
  return z < 0 ? '' : s.slice(a, Math.min(z + 12, a + MAX_XMP))
}

function fromJpeg(b: Uint8Array, out: RawPhoto): void {
  let p = 2
  while (p + 4 <= b.length && b[p] === 0xff) {
    const m = b[p + 1]
    if (m === 0xff) { p++; continue }
    if (m === 0xda || m === 0xd9) break
    const len = (b[p + 2] << 8) | b[p + 3], end = p + 2 + len
    if (m === 0xe1) {
      if (!out.exif && latin(b, p + 4, 5) === EXIF_ID) out.exif = attempt(() => readTiff(b, p + 10), null)
      else if (!out.xmp && latin(b, p + 4, XMP_ID.length) === XMP_ID) out.xmp = utf8(b, p + 4 + XMP_ID.length, end)
    } else if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc && p + 9 <= b.length) {
      out.size = { h: (b[p + 5] << 8) | b[p + 6], w: (b[p + 7] << 8) | b[p + 8] }
      break
    }
    if (len < 2) break
    p = end
  }
}

interface Box { type: string; at: number; end: number }

/** The boxes between two offsets. Each is at least 8 bytes, and there is a limit on how many are looked at. */
function boxes(b: Uint8Array, from: number, to: number): Box[] {
  const dv = viewOf(b), out: Box[] = []
  for (let p = from; p + 8 <= to && out.length < 4096;) {
    let size = dv.getUint32(p), head = 8
    if (size === 1) { if (p + 16 > to) break; size = dv.getUint32(p + 8) * 2 ** 32 + dv.getUint32(p + 12); head = 16 }
    if (size === 0) size = to - p
    if (size < head) break
    out.push({ type: latin(b, p + 4, 4), at: p + head, end: Math.min(to, p + size) })
    p += size
  }
  return out
}

function fromHeic(b: Uint8Array, out: RawPhoto): void {
  const dv = viewOf(b), meta = boxes(b, 0, b.length).find((x) => x.type === 'meta')
  if (!meta) return
  const inside = boxes(b, meta.at + 4, meta.end), box = (t: string): Box | undefined => inside.find((x) => x.type === t)

  // Which items hold the metadata.
  const wanted = new Map<number, 'exif' | 'xmp'>()
  attempt(() => {
    const iinf = box('iinf')!
    for (const e of boxes(b, iinf.at + (dv.getUint8(iinf.at) ? 8 : 6), iinf.end)) {
      const v = dv.getUint8(e.at)
      if (e.type !== 'infe' || v < 2) continue
      const id = v === 2 ? dv.getUint16(e.at + 4) : dv.getUint32(e.at + 4), o = e.at + (v === 2 ? 8 : 10), type = latin(b, o, 4)
      if (type === 'Exif') wanted.set(id, 'exif')
      else if (type === 'mime' && latin(b, o + 4, Math.min(256, e.end - o - 4)).includes('application/rdf+xml')) wanted.set(id, 'xmp')
    }
  }, undefined)

  // And where they are. Only their extents are read: the counts of the rest are the file's word.
  attempt(() => {
    const iloc = box('iloc')!, v = dv.getUint8(iloc.at), sizes = dv.getUint16(iloc.at + 4), idat = box('idat')
    const width = [sizes >> 12, (sizes >> 8) & 15, (sizes >> 4) & 15, v ? sizes & 15 : 0]
    if (width.some((x) => x !== 0 && x !== 4 && x !== 8)) return
    const uint = (o: number, n: number): number => (n === 0 ? 0 : n === 4 ? dv.getUint32(o) : dv.getUint32(o) * 2 ** 32 + dv.getUint32(o + 4))
    const [offW, lenW, baseW, idxW] = width, wide = v === 2 ? 4 : 2
    let p = iloc.at + 6
    const count = wide === 4 ? dv.getUint32(p) : dv.getUint16(p); p += wide
    for (let i = 0; i < count && p < iloc.end; i++) {
      const id = wide === 4 ? dv.getUint32(p) : dv.getUint16(p); p += wide
      const method = v ? dv.getUint16(p) & 15 : 0; p += v ? 4 : 2
      const base = uint(p, baseW); p += baseW
      const extents = dv.getUint16(p); p += 2
      const what = wanted.get(id)
      if (what && extents && method < 2 && (method === 0 || idat)) {
        // One extent is what every camera writes; the rest of a split one is left out.
        const at = (method ? idat!.at : 0) + base + uint(p + idxW, offW), n = uint(p + idxW + offW, lenW)
        if (what === 'xmp' && !out.xmp) out.xmp = utf8(b, at, at + n)
        // The offset of the header comes first, and some writers get it wrong.
        if (what === 'exif' && !out.exif) for (const t of [at + 4 + attempt(() => dv.getUint32(at), 0), at + 10, at + 4, at]) if ((out.exif ??= attempt(() => readTiff(b, t), null))) break
      }
      p += extents * (idxW + offW + lenW)
    }
  }, undefined)

  // Size and turn of the main picture.
  attempt(() => {
    const pitm = box('pitm')!, main = dv.getUint8(pitm.at) ? dv.getUint32(pitm.at + 4) : dv.getUint16(pitm.at + 4)
    const iprp = box('iprp')!, parts = boxes(b, iprp.at, iprp.end), ipco = parts.find((x) => x.type === 'ipco')!, ipma = parts.find((x) => x.type === 'ipma')!
    const props = boxes(b, ipco.at, ipco.end), v = dv.getUint8(ipma.at), big = dv.getUint8(ipma.at + 3) & 1
    let p = ipma.at + 8
    for (let i = dv.getUint32(ipma.at + 4); i > 0 && p < ipma.end; i--) {
      const id = v ? dv.getUint32(p) : dv.getUint16(p); p += v ? 4 : 2
      const n = dv.getUint8(p++)
      if (id === main) {
        let turn: number | null = 1
        for (let k = 0; k < n; k++) {
          const prop = props[(big ? dv.getUint16(p + k * 2) & 0x7fff : dv.getUint8(p + k) & 0x7f) - 1]
          if (!prop) turn = null // The file is cut before it.
          if (prop?.type === 'ispe') out.size = { w: dv.getUint32(prop.at + 4), h: dv.getUint32(prop.at + 8) }
          if (prop?.type === 'irot') turn = [1, 8, 3, 6][dv.getUint8(prop.at) & 3]
        }
        out.turn = turn
        return
      }
      p += n * (big ? 2 : 1)
    }
  }, undefined)
}

export function rawPhoto(b: Uint8Array): RawPhoto {
  const out: RawPhoto = { kind: b[0] === 0xff && b[1] === 0xd8 ? 'jpeg' : latin(b, 4, 4) === 'ftyp' ? 'heic' : null, exif: null, xmp: '', size: null, turn: null }
  attempt(() => { if (out.kind === 'jpeg') fromJpeg(b, out); else if (out.kind === 'heic') fromHeic(b, out) }, undefined)
  // A JPEG read up to its picture has no more to say: looking through a megabyte of each of 500 photos takes seconds.
  if (!out.xmp && !(out.kind === 'jpeg' && out.size)) out.xmp = attempt(() => looseXmp(b), '')
  return out
}

// ── What they mean ───────────────────────────────────────────────────────────

const RAD = 180 / Math.PI
const round = (v: number, digits: number): number => { const k = 10 ** digits; return Math.round(v * k) / k + 0 }

/** A date that exists, or null: 0000:00:00, blanks and the zero of a computer's clock say nothing. */
function clock(s: string | null | undefined): { at: string; zone: string | null } | null {
  const m = /^\s*(\d{4})[:\-/.](\d\d)[:\-/.](\d\d)[ T](\d\d):(\d\d)(?::(\d\d))?(?:\.\d+)?\s*(Z|[+-]\d\d:\d\d)?/.exec(s ?? '')
  if (!m) return null
  const [y, mo, d, h, mi, se] = m.slice(1, 7).map((x) => Number(x ?? 0)), day = new Date(Date.UTC(y, mo - 1, d))
  if (y < 1900 || day.getUTCMonth() !== mo - 1 || day.getUTCDate() !== d || h > 23 || mi > 59 || se > 59) return null
  const at = `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6] ?? '00'}`
  return at === '1970-01-01T00:00:00' ? null : { at, zone: offset(m[7]) }
}

function offset(s: string | null | undefined): string | null {
  const v = s?.trim()
  if (v === 'Z') return '+00:00'
  const m = /^[+-](\d\d):(\d\d)$/.exec(v ?? '')
  return m && Number(m[1]) <= 14 && Number(m[2]) < 60 ? v! : null
}

/** Degrees as XMP writes them: "41,24.2028N" or "41,24,12N". */
function xmpDegrees(s: string | null): number {
  const m = /^(\d+),(\d+(?:\.\d+)?)(?:,(\d+(?:\.\d+)?))?([NSEW])$/i.exec(s?.trim() ?? '')
  return m ? (Number(m[1]) + Number(m[2]) / 60 + Number(m[3] ?? 0) / 3600) * (/[SW]/i.test(m[4]) ? -1 : 1) : NaN
}

function placeAt(lat: number, lon: number, errorM: number | undefined): Reading['place'] {
  if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180) || (lat === 0 && lon === 0)) return null
  return { lat: round(lat, 7), lon: round(lon, 7), errorM: errorM !== undefined && errorM > 0 && Number.isFinite(errorM) ? round(errorM, 2) : null }
}

const compass = (v: number | null | undefined): number | null => (v === null || v === undefined || !(v >= -360 && v <= 360) ? null : round(((v % 360) + 360) % 360, 2) % 360)
const words = (s: string | undefined): string | null => s?.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 64) || null

export function readPhoto(b: Uint8Array): Reading {
  const r: Reading = { v: 1, at: null, zone: null, gpsAt: null, place: null, altM: null, look: null, focal35: null, fov: null, orientation: null, make: null, model: null, drone: null, pano: null }
  attempt(() => fill(r, rawPhoto(b)), undefined)
  return r
}

function fill(r: Reading, raw: RawPhoto): void {
  const main = raw.exif?.main, photo = raw.exif?.photo, gps = raw.exif?.gps
  const x = (name: string): string | null => (raw.xmp ? xmpValue(raw.xmp, name) : null)
  const xn = (name: string): number | null => { const v = x(name)?.trim(), n = v ? Number(v) : NaN; return Number.isFinite(n) ? n : null }

  // Only the moment it was taken. The other dates of a file are of its last edit.
  const taken = clock(text(photo, 0x9003)) ?? clock(x('exif:DateTimeOriginal'))
  if (taken) { r.at = taken.at; r.zone = offset(text(photo, 0x9011)) ?? taken.zone }

  const day = text(gps, 0x1d), hms = [0, 1, 2].map((i) => Math.floor(num(gps, 7, i) ?? NaN))
  if (day && hms.every((v) => v >= 0 && v < 60)) { const c = clock(`${day.trim()} ${hms.map((v) => String(v).padStart(2, '0')).join(':')}`); r.gpsAt = c ? `${c.at}Z` : null }

  // Without its N or S and its E or W a number is two places.
  const side = (id: number, plus: string, minus: string): number => { const s = text(gps, id)?.trim().toUpperCase(); return s === plus ? 1 : s === minus ? -1 : NaN }
  r.place = placeAt(degrees(gps, 2) * side(1, 'N', 'S'), degrees(gps, 4) * side(3, 'E', 'W'), num(gps, 0x1f))
    ?? placeAt(xn('drone-dji:GpsLatitude') ?? NaN, xn('drone-dji:GpsLongitude') ?? xn('drone-dji:GpsLongtitude') ?? NaN, undefined)
    ?? placeAt(xmpDegrees(x('exif:GPSLatitude')), xmpDegrees(x('exif:GPSLongitude')), undefined)
  const alt = altitude(gps) ?? (r.place ? xn('drone-dji:AbsoluteAltitude') : null)
  if (alt !== null && Math.abs(alt) < 100_000 && (alt !== 0 || r.place)) r.altM = round(alt, 2)

  const looked = compass(num(gps, 0x11)), north = text(gps, 0x10)?.trim().toUpperCase()
  if (looked !== null && num(gps, 0x11)! >= 0) r.look = { deg: looked, north: north === 'T' ? 'true' : north === 'M' ? 'magnetic' : null }

  r.make = words(text(main, 0x010f)); r.model = words(text(main, 0x0110))
  const turn = raw.turn ?? num(main, 0x0112)
  if (turn !== undefined && turn >= 1 && turn <= 8) r.orientation = turn

  const yaw = xn('drone-dji:GimbalYawDegree'), pitch = xn('drone-dji:GimbalPitchDegree'), roll = xn('drone-dji:GimbalRollDegree'), relM = xn('drone-dji:RelativeAltitude')
  // Many drones write 0, 0, 0 while they turn: it is "not known", not "to the north, level".
  const known = [yaw, pitch, roll].some((v) => v !== null && v !== 0)
  if (known || relM !== null) r.drone = { yaw: known ? yaw : null, pitch: known ? pitch : null, roll: known ? roll : null, relM }

  const projection = words(x('GPano:ProjectionType') ?? undefined), pose = ['Heading', 'Pitch', 'Roll'].map((k) => xn(`GPano:Pose${k}Degrees`))
  const whole = xn('GPano:FullPanoWidthPixels'), part = xn('GPano:CroppedAreaImageWidthPixels'), posed = pose.some((v) => v !== null && v !== 0)
  const acrossDeg = whole && part && whole > 0 && part > 0 && part <= whole ? round((part / whole) * 360, 1) : null
  if (projection || posed || acrossDeg) r.pano = { projection, heading: posed ? compass(pose[0]) : null, pitch: posed ? pose[1] : null, roll: posed ? pose[2] : null, acrossDeg }

  const f = num(photo, 0xa405)
  if (f !== undefined && f > 0 && f < 10_000) r.focal35 = f
  r.fov = fieldOf(r, raw.size, { w: num(photo, 0xa002), h: num(photo, 0xa003) }, num(photo, 0xa404))
}

/**
 * The 35 mm focal length is given over the diagonal of the sensor, 43.27 mm. A
 * picture wider or squarer than any sensor is a 4:3 one with a side cut, which
 * is how phones and drones make them.
 */
function fieldOf(r: Reading, size: RawPhoto['size'], shot: { w?: number; h?: number }, zoom?: number): Reading['fov'] {
  if (!r.focal35 || r.pano || !size?.w || !size.h) return null
  const long = Math.max(size.w, size.h), short = Math.min(size.w, size.h), shape = long / short
  // Wider than any frame: joined from several. Zoomed: some cameras count it in the focal length and some do not.
  if (shape > 2.4 || (zoom !== undefined && zoom > 1.05)) return null
  // Not the shape it was shot in: cropped since.
  if (shot.w && shot.h && Math.abs(Math.max(shot.w, shot.h) / Math.min(shot.w, shot.h) - shape) > 0.02) return null
  const whole = shape > 1.55 || shape < 1.3 ? 4 / 3 : shape, high = 43.27 / Math.hypot(whole, 1)
  const mm = shape < whole ? high / short : (high * whole) / long
  const angle = (px: number): number => round(2 * Math.atan((px * mm) / (2 * r.focal35!)) * RAD, 1), w = angle(size.w), h = angle(size.h)
  return (r.orientation ?? 1) >= 5 ? { h, v: w } : { h: w, v: h }
}

/** Nothing worth keeping: a screenshot, or a photo that came through a chat. */
export const saysNothing = (r: Reading): boolean => Object.entries(r).every(([k, v]) => k === 'v' || v === null || (k === 'orientation' && v === 1))

/** Of a file: its first megabyte, or all of it when it is a HEIC, which can keep its metadata anywhere. */
export async function readPhotoFile(file: Blob): Promise<Reading> {
  try {
    const head = new Uint8Array(await file.slice(0, HEAD).arrayBuffer())
    return readPhoto(file.size > HEAD && latin(head, 4, 4) === 'ftyp' ? new Uint8Array(await file.slice(0, WHOLE).arrayBuffer()) : head)
  } catch { return readPhoto(new Uint8Array(0)) }
}
