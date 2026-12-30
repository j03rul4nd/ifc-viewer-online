// ─── Any picture, without what the camera or a program wrote in it ───────────
// Known by its first bytes and not by its name. What is not a picture is not
// touched. One that cannot be read to its end is drawn again if the browser can;
// if not, nobody can say that it is clean: null.

import { copyToGive } from '../../evidence/share'
import { withoutData } from '../end/clean'

export interface Bare { b: Uint8Array; /** It is a JPEG now, whatever it was. */ jpg?: true }

const say = (b: Uint8Array, at: number, n: number): string => String.fromCharCode(...b.subarray(at, at + n))
const bytesOf = async (f: Blob): Promise<Uint8Array> => new Uint8Array(await f.arrayBuffer())
export const alike = (a: Uint8Array, b: Uint8Array): boolean => a.length === b.length && a.every((x, i) => x === b[i])

type Kind = 'jpeg' | 'png' | 'webp' | 'gif' | 'tiff' | 'svg' | 'plain' | 'closed'
/** `plain`: it has no place for such data. `closed`: it has, and here nobody reads it. Null: not a picture. */
export function kindOf(b: Uint8Array): Kind | null {
  const four = say(b, 0, 4)
  if (b[0] === 0xff && b[1] === 0xd8) return 'jpeg'
  if (four === '\x89PNG') return 'png'
  if (four === 'RIFF') return say(b, 8, 4) === 'WEBP' ? 'webp' : null
  if (four === 'GIF8') return 'gif'
  if (/^BM/.test(four) && b[6] + b[7] + b[8] + b[9] === 0 && b.length > 26) return 'plain'
  // The raw files of cameras are written like a TIFF, some with a word of their own.
  if (/^(II[*+]\0|MM\0[*+]|IIU\0|II\xbc\x01|IIR[OS]|MMOR)/.test(four)) return 'tiff'
  if (say(b, 4, 4) === 'ftyp') return /hei|hev|mif|msf|avi|crx/.test(say(b, 8, Math.min(48, Math.max(0, ((b[2] << 8) | b[3]) - 8)))) ? 'closed' : null
  if (four === '8BPS' || (b[0] === 0xff && b[1] === 0x0a) || say(b, 4, 4) === 'jP  ' || say(b, 4, 4) === 'JXL ' || say(b, 0, 8) === 'FUJIFILM') return 'closed'
  const top = say(b, 0, 2048); return /^\s*(\xef\xbb\xbf)?\s*</.test(top) && /<(\w+:)?svg[\s>]/.test(top) ? 'svg' : null
}

/** Its comments and what a program wrote in it do not go; how many times it turns does. */
function gifOf(b: Uint8Array): Uint8Array | null {
  let i = 13 + (b[10] & 0x80 ? 3 << ((b[10] & 7) + 1) : 0); const out = [b.subarray(0, i)]
  const rows = (at: number): number => { while (at < b.length && b[at]) at += b[at] + 1; return at + 1 }
  while (i < b.length) {
    if (b[i] === 0x3b) { out.push(b.subarray(i, i + 1)); const all = new Uint8Array(out.reduce((n, x) => n + x.length, 0)); let at = 0; for (const x of out) { all.set(x, at); at += x.length } return all }
    const image = b[i] === 0x2c; if (!image && b[i] !== 0x21) return null
    const end = rows(image ? i + 11 + (b[i + 9] & 0x80 ? 3 << ((b[i + 9] & 7) + 1) : 0) : i + 2); if (end > b.length) return null
    if (image || b[i + 1] === 0xf9 || b[i + 1] === 1 || (b[i + 1] === 0xff && say(b, i + 3, 8) === 'NETSCAPE')) out.push(b.subarray(i, end))
    i = end
  }
  return null
}

/** Place, camera, author, XMP, IPTC, Photoshop, and folders inside that nobody looks at here. */
const TOLD = new Set([0x8825, 0x8769, 0x2bc, 0x83bb, 0x8649, 0x13b, 0x14a, 0xc62f, 0xc634, 0x9c9d, 0x10e, 0x13c])
/** A scan of an office says nothing of these. Any other one is not opened up to be written again. */
function quiet(b: Uint8Array): boolean {
  const v = new DataView(b.buffer, b.byteOffset, b.length), le = b[0] === 0x49; if (v.getUint16(2, le) !== 42) return false
  try {
    let at = v.getUint32(4, le)
    for (let n = 0; at; n++) { if (n > 2000) return false; const k = v.getUint16(at, le); for (let i = 0; i < k; i++) if (TOLD.has(v.getUint16(at + 2 + i * 12, le))) return false; at = v.getUint32(at + 2 + k * 12, le) }
    return true
  } catch { return false }
}

/** A drawing may have photos in it, each one with its own data. */
async function svgOf(b: Uint8Array): Promise<Uint8Array | null> {
  const s = new TextDecoder().decode(b); let out = s.replace(/<((?:\w+:)?metadata)\b[^>]*?(?:\/>|>[\s\S]*?<\/\1\s*>)/gi, '')
  for (const [all, body] of [...out.matchAll(/data:image\/[\w.+-]+;base64,([\s\w+/=]+)/gi)]) {
    const was = bytesOfUrl(body.replace(/\s+/g, '')), x = await barePicture(was); if (!x || x.jpg) return null
    if (!alike(x.b, was)) out = out.replace(all, `${all.slice(0, all.indexOf(',') + 1)}${textOf(x.b)}`)
  }
  return out === s ? b : new TextEncoder().encode(out)
}

/** The same bytes when there was nothing to take out. */
export async function barePicture(b: Uint8Array): Promise<Bare | null> {
  const kind = kindOf(b); if (!kind || kind === 'plain') return { b }
  const f = new Blob([b as BlobPart]); let out: Uint8Array | null = null
  try {
    if (kind === 'jpeg' || kind === 'png' || kind === 'webp') { const x = await withoutData(f); out = x && await bytesOf(x) }
    else if (kind === 'gif') out = gifOf(b); else if (kind === 'svg') out = await svgOf(b); else if (kind === 'tiff') out = quiet(b) ? b : null
  } catch { out = null }
  if (out) return { b: alike(out, b) ? b : out }
  const again = kind === 'svg' ? null : await copyToGive(f, []), x = again && await withoutData(again); return x ? { b: await bytesOf(x), jpg: true } : null
}
/** A picture that is kept as an address with all of it inside. */
export const bytesOfUrl = (url: string): Uint8Array => Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), (c) => c.charCodeAt(0))
const textOf = (b: Uint8Array): string => { let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s) }
export const urlOf = (b: Uint8Array, type: string): string => `data:${type};base64,${textOf(b)}`
