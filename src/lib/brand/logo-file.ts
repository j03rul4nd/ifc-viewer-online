// ─── From the file that was dropped to a logo ────────────────────────────────
// All in this browser. Whatever came is drawn again as a picture (PNG), so no
// code, no link out and nothing of the camera can be in what is kept.

import { readLogo, type Ink, type LogoRead, type Points } from './logo-read'
import { cleanSvg } from './svg-clean'

/** The longest side of what is kept: enough for 80 mm on paper. */
export const KEEP_PX = 900
export const MAX_FILE = 30 * 1024 * 1024
/** Of the picture, as it is written in the browser. */
const MAX_KEPT = 200 * 1024
export type Wrong = 'type' | 'size' | 'broken' | 'empty' | 'password' | 'none'
export interface Logo {
  url: string; w: number; h: number; inks: Ink[]; clear: boolean; ground: LogoRead['ground']
  /** What an SVG had besides its drawing, and was taken out. */
  took?: { code: number; out: number }
  title?: string
}
export type Got = { is: 'logo'; logo: Logo } | { is: 'several'; logos: Logo[] } | { is: 'wrong'; why: Wrong }

export function canvasOf(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h))
  const g = c.getContext('2d', { willReadFrequently: true }); if (!g) throw new Error('no 2d'); return [c, g]
}
const pointsOf = (g: CanvasRenderingContext2D, x = 0, y = 0, w = g.canvas.width, h = g.canvas.height): Points => ({ data: g.getImageData(x, y, w, h).data, w, h })

function urlOf(p: Points, photo: boolean): { url: string; w: number; h: number } {
  const [c, g] = canvasOf(p.w, p.h); const d = g.createImageData(p.w, p.h); d.data.set(p.data); g.putImageData(d, 0, 0)
  let of = c, url = c.toDataURL('image/png')
  // Without anything to see through, a photo is better kept as a photo than small.
  if (photo && url.length > MAX_KEPT) for (const q of [0.88, 0.75, 0.6]) { url = c.toDataURL('image/jpeg', q); if (url.length <= MAX_KEPT) return { url, w: c.width, h: c.height } }
  for (let k = 0.75; url.length > MAX_KEPT && k > 0.2; k *= 0.75) { const [s, x] = canvasOf(p.w * k, p.h * k); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, s.width, s.height); of = s; url = s.toDataURL('image/png') }
  return { url, w: of.width, h: of.height }
}
export function logoFrom(p: Points): Logo | null {
  const r = readLogo(p); if (!r) return null
  return { ...urlOf(r.picture, !r.clear), inks: r.inks, clear: r.clear, ground: r.ground }
}

async function drawn(blob: Blob, w?: number, h?: number): Promise<Points> {
  const url = URL.createObjectURL(blob)
  try {
    const i = new Image(); i.src = url; await i.decode()
    const W = w || i.naturalWidth, H = h || i.naturalHeight; if (!W || !H) throw new Error('no size')
    // Lines can be drawn as big as one likes; points cannot be made up.
    const k = w ? KEEP_PX / Math.max(W, H) : Math.min(1, KEEP_PX / Math.max(W, H)), [, g] = canvasOf(W * k, H * k)
    g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, g.canvas.width, g.canvas.height); return pointsOf(g)
  } finally { URL.revokeObjectURL(url) }
}

/** By what it is, and not by what its name says. */
async function kindOf(f: Blob): Promise<'svg' | 'pdf' | 'picture' | null> {
  const b = new Uint8Array(await f.slice(0, 1024).arrayBuffer()), t = new TextDecoder().decode(b)
  if (t.includes('%PDF-')) return 'pdf'
  if ((b[0] === 0x89 && b[1] === 0x50) || (b[0] === 0xff && b[1] === 0xd8) || t.startsWith('GIF8') || (t.startsWith('RIFF') && t.slice(8, 12) === 'WEBP')) return 'picture'
  return /<svg[\s>]/i.test(t) || (/^\s*(<\?xml|<!--|<!DOCTYPE)/i.test(t) && /<svg[\s>]/i.test(await f.slice(0, 200_000).text())) ? 'svg' : null
}

export async function logoOfFile(f: Blob): Promise<Got> {
  if (!f.size) return { is: 'wrong', why: 'empty' }
  if (f.size > MAX_FILE) return { is: 'wrong', why: 'size' }
  const kind = await kindOf(f); if (!kind) return { is: 'wrong', why: 'type' }
  if (kind === 'pdf') return (await import('./logo-pdf')).logosOfPdf(f)
  try {
    if (kind === 'picture') { const l = logoFrom(await drawn(f)); return l ? { is: 'logo', logo: l } : { is: 'wrong', why: 'empty' } }
    const c = cleanSvg(await f.text()); if (!c) return { is: 'wrong', why: 'broken' }
    const l = logoFrom(await drawn(new Blob([c.svg], { type: 'image/svg+xml' }), c.w, c.h)); if (!l) return { is: 'wrong', why: 'empty' }
    return { is: 'logo', logo: { ...l, ...(c.code || c.out ? { took: { code: c.code, out: c.out } } : {}), ...(c.title ? { title: c.title } : {}) } }
  } catch { return { is: 'wrong', why: 'broken' } }
}
