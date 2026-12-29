// Making the look of a link, on the side of who sends it.

import { accentOf, GROUNDS, THEMES } from './accent'
import { loadCompanyBrand, type CompanyBrand } from './company-brand'
import { MAX_STAMP, type LinkLook } from './link-look'
import { logoOn, plateOf } from './logo-on'
import { brandFor, loadOwns } from './own'

const rgb = (h: string): number[] => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
/** Only its own inks, and four steps at its edges: the same logo in half of the letters. */
function flat(d: Uint8ClampedArray, inks: readonly string[]): void {
  const l = inks.map(rgb)
  for (let i = 0; i < d.length; i += 4) {
    d[i + 3] = Math.round(d[i + 3] / 85) * 85
    const c = !d[i + 3] ? [0, 0, 0] : l.reduce((a, b) => (Math.hypot(d[i] - a[0], d[i + 1] - a[1], d[i + 2] - a[2]) <= Math.hypot(d[i] - b[0], d[i + 1] - b[1], d[i + 2] - b[2]) ? a : b))
    d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]
  }
}
async function stamp(url: string, inks: readonly string[] | null): Promise<string> {
  try {
    const i = new Image(); i.src = url; await i.decode()
    for (const w of [200, 160, 130, 100]) {
      const k = Math.min(1, w / i.naturalWidth, 56 / i.naturalHeight), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(i.naturalWidth * k)); c.height = Math.max(1, Math.round(i.naturalHeight * k))
      const g = c.getContext('2d'); if (!g) return ''
      g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, c.width, c.height)
      if (inks?.length) { const d = g.getImageData(0, 0, c.width, c.height); flat(d.data, inks); g.putImageData(d, 0, 0) }
      for (const x of [c.toDataURL('image/webp', inks?.length ? 1 : 0.6), c.toDataURL('image/png')]) { const m = /^data:image\/(png|webp);base64,(.+)$/.exec(x), l = m ? `${m[1]},${m[2].replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_')}` : ''; if (l && l.length <= MAX_STAMP) return l }
    }
  } catch { /* its colours are enough */ }
  return ''
}
const made = new Map<string, Promise<string>>()
export async function lookOf(b: CompanyBrand | null): Promise<LinkLook | undefined> {
  if (!b?.look) return undefined
  const look = b.look, c = THEMES.map((t) => { const a = accentOf(b.accent ?? '#1b1b1d', t); return [a.fill, a.on, a.text, a.edge].map((x) => x.slice(1)).join('') }).join('') // theme-allow-color: a brand without colour
  if (!b.logo) return { c }
  if (!made.has(b.logo)) made.set(b.logo, stamp(b.logo, look.clear ? look.inks : null))
  const l = await made.get(b.logo)!, way = (t: 'light' | 'dark'): string => { const m = logoOn(look, GROUNDS[t].bg); return m === 'plate' ? (plateOf(look) === '#ffffff' ? 'p' : 'k') : { as: 'a', ink: 'i', white: 'w' }[m] } // theme-allow-color: which plate it is
  return l ? { c, l, m: way('light') + way('dark') } : { c }
}
/** Of the company, or of the project or the client that has its own. */
export const lookFor = (of?: { id?: string; client?: string } | null): Promise<LinkLook | undefined> => lookOf(brandFor(loadCompanyBrand(), loadOwns(), of).brand)
