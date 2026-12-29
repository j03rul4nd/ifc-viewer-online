// ─── A picture without what the camera wrote in it ───────────────────────────
// Its points are not touched. The place, the phone, the small copy from before it
// was covered, a second picture or the film of a «motion photo» do not go. What
// is not understood to its end is not said to be clean: null.

import { readPhoto } from '../../evidence/meta'
import { chars, segment, tiff } from '../../evidence/write'

const text = (b: Uint8Array, at: number, n: number): string => String.fromCharCode(...b.subarray(at, at + n))
const joined = (l: Uint8Array[], type: string): Blob => new Blob(l as BlobPart[], { type })

function jpegOf(b: Uint8Array): Blob | null {
  const turn = readPhoto(b).orientation ?? 1, out: Uint8Array[] = [b.subarray(0, 2)]
  // Lying on its side it is only right with this one, that says nothing else.
  if (turn > 1 && turn <= 8) out.push(new Uint8Array(segment(0xe1, [...chars('Exif\0\0'), ...tiff({ main: { 0x112: turn } })])))
  for (let i = 2; i + 1 < b.length;) {
    if (b[i] !== 0xff) return null
    const m = b[i + 1]
    if (m === 0xff) { i++; continue }
    if (m === 0xd9) { out.push(b.subarray(i, i + 2)); return joined(out, 'image/jpeg') }
    if (i + 4 > b.length) return null
    let end = i + 2 + (b[i + 2] << 8 | b[i + 3])
    if (end > b.length || end < i + 4) return null
    const keep = m === 0xe0 ? text(b, i + 4, 5) === 'JFIF\0' : m === 0xe2 ? text(b, i + 4, 12) === 'ICC_PROFILE\0' : m === 0xee ? text(b, i + 4, 5) === 'Adobe' : !(m >= 0xe1 && m <= 0xef) && m !== 0xfe
    // After a scan come its points, up to a mark that is not one of its own.
    if (m === 0xda) while (end + 1 < b.length && !(b[end] === 0xff && b[end + 1] !== 0 && !(b[end + 1] >= 0xd0 && b[end + 1] <= 0xd7))) end++
    if (keep) out.push(b.subarray(i, end))
    i = end
  }
  return null
}
const PNG_SAYS = new Set(['eXIf', 'tEXt', 'zTXt', 'iTXt', 'tIME'])
function pngOf(b: Uint8Array): Blob | null {
  const v = new DataView(b.buffer, b.byteOffset, b.length), out = [b.subarray(0, 8)]
  for (let i = 8; i + 12 <= b.length;) { const kind = text(b, i + 4, 4), end = i + 12 + v.getUint32(i); if (end > b.length) return null; if (!PNG_SAYS.has(kind)) out.push(b.subarray(i, end)); if (kind === 'IEND') return joined(out, 'image/png'); i = end }
  return null
}
function webpOf(b: Uint8Array): Blob | null {
  const v = new DataView(b.buffer, b.byteOffset, b.length), out: Uint8Array[] = []; let size = 4
  for (let i = 12; i + 8 <= b.length;) {
    const kind = text(b, i, 4), n = v.getUint32(i + 4, true), end = i + 8 + n + (n % 2); if (i + 8 + n > b.length) return null
    const its = b.slice(i, end); if (kind === 'VP8X') its[8] &= ~0x0c // It says that they come, and they do not.
    if (kind !== 'EXIF' && kind !== 'XMP ') { out.push(its); size += its.length }
    i = end
  }
  const head = new Uint8Array(12); head.set([...chars('RIFF'), 0, 0, 0, 0, ...chars('WEBP')]); new DataView(head.buffer).setUint32(4, size, true)
  return joined([head, ...out], 'image/webp')
}

export type Shape = 'jpeg' | 'png' | 'webp' | null
export async function shapeOf(f: Blob): Promise<Shape> { const b = new Uint8Array(await f.slice(0, 12).arrayBuffer()); return b[0] === 0xff && b[1] === 0xd8 ? 'jpeg' : text(b, 0, 4) === '\x89PNG' ? 'png' : text(b, 0, 4) === 'RIFF' && text(b, 8, 4) === 'WEBP' ? 'webp' : null }
/** The same of a picture that is kept as an address with all of it inside. */
export async function cleanUrl(url: string): Promise<string | null> {
  const m = /^data:image\/(?:png|jpeg|webp);base64,(.+)$/.exec(url); if (!m) return null
  try {
    const f = await withoutData(new Blob([Uint8Array.from(atob(m[1]), (c) => c.charCodeAt(0))])); if (!f?.type) return null
    const b = new Uint8Array(await f.arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000))
    return `data:${f.type};base64,${btoa(s)}`
  } catch { return null }
}
/** What is not one of these pictures goes back as it is. */
export async function withoutData(f: Blob): Promise<Blob | null> {
  const shape = await shapeOf(f); if (!shape) return f
  const b = new Uint8Array(await f.arrayBuffer())
  try { return shape === 'jpeg' ? jpegOf(b) : shape === 'png' ? pngOf(b) : webpOf(b) } catch { return null }
}
