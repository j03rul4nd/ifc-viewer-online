// The look that goes inside a link: a few letters for its colours, already
// measured by who sends it, and the logo as small as a stamp. Whoever opens a
// link may have been sent anything: only colours and one picture are read.
// It brings nothing with it: the page of a link is some kilobytes.

/** `c`: for light and for dark, what is filled, its letters, what is written and the line round it. `m`: how the logo goes on each ground. */
export interface LinkLook { c: string; l?: string; m?: string }
/** Letters of a logo in a link. */
export const MAX_STAMP = 1800
const COLOURS = /^[0-9a-f]{48}$/, STAMP = /^(png|webp),([A-Za-z0-9+/_-]+={0,2})$/, WAYS = /^[aiwpk]{2}$/

export function readLinkLook(v: unknown): LinkLook | undefined {
  const o = (v ?? {}) as Record<string, unknown>
  if (typeof o.c !== 'string' || !COLOURS.test(o.c)) return undefined
  const l = typeof o.l === 'string' && o.l.length <= MAX_STAMP && STAMP.test(o.l) ? o.l : '', m = typeof o.m === 'string' && WAYS.test(o.m) ? o.m : 'aa'
  return { c: o.c, ...(l ? { l, m } : {}) }
}
export const stampUrl = (l: string): string => { const [kind, data] = l.split(','); return `data:image/${kind};base64,${data.replace(/-/g, '+').replace(/_/g, '/')}` }
/** As a sheet, with the names that page has for its colours. */
export function lookSheet(k: LinkLook, names: { fill: string; on: string; text: string; edge: string }): string {
  const at = (n: number): string => `#${k.c.slice(n * 6, n * 6 + 6)}`, one = (t: string, n: number): string => `:root[data-theme="${t}"]{${names.fill}:${at(n)}!important;${names.on}:${at(n + 1)}!important;${names.text}:${at(n + 2)}!important;${names.edge}:${at(n + 3)}!important}`
  return one('light', 0) + one('dark', 4)
}
const WAY: Record<string, string> = { a: '', i: 'filter:brightness(0)', w: 'filter:brightness(0) invert(1)', p: 'background:#ffffff;padding:4px 6px;border-radius:4px', k: 'background:#1b1b1d;padding:4px 6px;border-radius:4px' } // theme-allow-color: the plate of a logo is paper or ink
export const stampCss = (k: LinkLook, theme: 'light' | 'dark'): string => WAY[(k.m ?? 'aa')[theme === 'light' ? 0 : 1]] ?? ''
