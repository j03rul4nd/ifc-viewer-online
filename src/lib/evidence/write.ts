// ─── What a photo taken here says of itself ──────────────────────────────────
// The picture of a camera inside a page comes without any data: hour, place and
// direction are written in the file, so that it is a photo like the others,
// here and in any other program.

export type Value = string | number | number[] | { rational: Array<[number, number]> } | { signed: Array<[number, number]> }
export interface Tags { order?: 'II' | 'MM'; main?: Record<number, Value>; photo?: Record<number, Value>; gps?: Record<number, Value> }

export const chars = (s: string): number[] => Array.from(s, (c) => c.charCodeAt(0))
export const be = (v: number, n: number): number[] => Array.from({ length: n }, (_, i) => Math.floor(v / 256 ** (n - 1 - i)) & 255)

/** Numbers go as SHORT, text as ASCII, pairs as RATIONAL (or SRATIONAL). */
export function tiff(s: Tags): number[] {
  const mm = s.order === 'MM', n = (v: number, k: number): number[] => { const x = be(v < 0 ? v + 256 ** k : v, k); return mm ? x : x.reverse() }
  const dirs = [{ ...s.main }, s.photo, s.gps] as Array<Record<number, Value | { ptr: number }> | undefined>
  const size = (d: typeof dirs[number]): number => (d ? 2 + Object.keys(d).length * 12 + 4 : 0)
  if (s.photo) dirs[0]![0x8769] = { ptr: 0 }
  if (s.gps) dirs[0]![0x8825] = { ptr: 0 }
  const at = [8, 8 + size(dirs[0]), 8 + size(dirs[0]) + size(s.photo)]
  if (s.photo) dirs[0]![0x8769] = { ptr: at[1] }
  if (s.gps) dirs[0]![0x8825] = { ptr: at[2] }
  let data = at[2] + size(s.gps)
  const out = [...chars(mm ? 'MM' : 'II'), ...n(42, 2), ...n(8, 4)], tail: number[] = []
  for (const d of dirs) {
    if (!d) continue
    const ids = Object.keys(d).map(Number).sort((a, b) => a - b)
    out.push(...n(ids.length, 2))
    for (const id of ids) {
      const v = d[id]
      const [type, count, bytes] = typeof v === 'string' ? [2, v.length + 1, [...chars(v), 0]]
        : typeof v === 'number' ? [3, 1, n(v, 2)]
          : Array.isArray(v) ? [1, v.length, v]
            : 'ptr' in v ? [4, 1, n(v.ptr, 4)]
              : 'rational' in v ? [5, v.rational.length, v.rational.flatMap(([a, b]) => [...n(a, 4), ...n(b, 4)])]
                : [10, v.signed.length, v.signed.flatMap(([a, b]) => [...n(a, 4), ...n(b, 4)])]
      out.push(...n(id, 2), ...n(type, 2), ...n(count, 4))
      if (bytes.length <= 4) out.push(...bytes, ...Array(4 - bytes.length).fill(0))
      else { out.push(...n(data, 4)); tail.push(...bytes); data += bytes.length }
    }
    out.push(0, 0, 0, 0)
  }
  return [...out, ...tail]
}

export const segment = (marker: number, body: number[]): number[] => [0xff, marker, ...be(body.length + 2, 2), ...body]

const pad = (n: number): string => String(n).padStart(2, '0')
const dms = (v: number): Value => { const a = Math.abs(v), d = Math.floor(a), m = Math.floor((a - d) * 60); return { rational: [[d, 1], [m, 1], [Math.round(((a - d) * 60 - m) * 60 * 10000), 10000]] } }

export interface Shot { at: Date; place: { lat: number; lon: number; errorM: number } | null; /** Degrees from the magnetic north. */ look: number | null }

/** The tags of a shot, on the clock of this device and with its zone. */
export function tagsOf({ at, place, look }: Shot): Tags {
  const off = -at.getTimezoneOffset(), z = `${off < 0 ? '-' : '+'}${pad(Math.floor(Math.abs(off) / 60))}:${pad(Math.abs(off) % 60)}`
  const gps: Record<number, Value> = {}
  if (place) Object.assign(gps, { 1: place.lat < 0 ? 'S' : 'N', 2: dms(place.lat), 3: place.lon < 0 ? 'W' : 'E', 4: dms(place.lon), 0x1f: { rational: [[Math.max(1, Math.round(place.errorM * 100)), 100]] } })
  if (look !== null) Object.assign(gps, { 0x10: 'M', 0x11: { rational: [[Math.round(look * 100), 100]] } })
  return {
    main: { 0x131: 'IFC Viewer Online' },
    photo: { 0x9003: `${at.getFullYear()}:${pad(at.getMonth() + 1)}:${pad(at.getDate())} ${pad(at.getHours())}:${pad(at.getMinutes())}:${pad(at.getSeconds())}`, 0x9011: z },
    ...(Object.keys(gps).length ? { gps } : {}),
  }
}

/** The same JPEG with its data in front. */
export async function stamped(jpeg: Blob, shot: Shot): Promise<Blob> {
  const app1 = new Uint8Array(segment(0xe1, [...chars('Exif\0\0'), ...tiff(tagsOf(shot))]))
  return new Blob([jpeg.slice(0, 2), app1, jpeg.slice(2)], { type: 'image/jpeg' })
}

/**
 * Where the camera at the back looks, clockwise from north, from the three
 * angles of the device (W3C DeviceOrientation, absolute). Null when it looks to
 * the floor or to the ceiling: then there is no direction on a plan.
 */
export function headingOf(alpha: number, beta: number, gamma: number): number | null {
  const r = Math.PI / 180, [sa, ca, sb, sg, cg] = [Math.sin(alpha * r), Math.cos(alpha * r), Math.sin(beta * r), Math.sin(gamma * r), Math.cos(gamma * r)]
  const east = -(ca * sg + sa * sb * cg), north = -(sa * sg - ca * sb * cg)
  return Math.hypot(east, north) < 0.35 ? null : ((Math.atan2(east, north) / r) + 360) % 360
}
