// ─── What is proposed from a logo ────────────────────────────────────────────
// The colours are the ones of the logo; which of them is for the buttons is a
// proposal, the most likely first, and "Another" goes to the next one. Pure.

import { hexToOklch } from '../client-pages/config'
import { GREY } from './accent'
import { WORKS, type Work } from './look'
import type { Ink } from './logo-read'

const MOST = 4
/** The colours that may lead, the best first. Always one: a logo of black letters has ink for its buttons. */
export function accentsFrom(inks: readonly Ink[], /** Over a photo its colours are the ones of the photo. */ busy = false): string[] {
  if (busy) return [INK]
  const of = inks.map((i) => ({ hex: i.hex, share: i.share, ...hexToOklch(i.hex) })), colours = of.filter((x) => x.c >= 0.035), quiet = of.filter((x) => x.c >= GREY && x.c < 0.035)
  const worth = (x: (typeof of)[number]): number => Math.sqrt(x.share) * Math.min(0.2, x.c)
  const list = [...colours].sort((a, b) => worth(b) - worth(a)).map((x) => x.hex)
  // Two steps of the same blue are one choice.
  const apart = list.filter((h, i) => !list.slice(0, i).some((o) => { const a = hexToOklch(h), b = hexToOklch(o); return Math.abs(((a.h - b.h + 540) % 360) - 180) < 14 && Math.abs(a.l - b.l) < 0.12 }))
  return [...apart, ...quiet.map((x) => x.hex), INK].slice(0, MOST)
}
export const INK = '#1b1b1d' // theme-allow-color: a brand without colour

const FIRMS: Array<[RegExp, Work]> = [
  [/arquitect|architekt|architect|archite|設計|建築|建筑|สถาปน/i, 'architect'], [/facilit|mantenim|manteniment|maintenance|instandhalt|manuten|gebäudetech|hausverwalt/i, 'facilities'],
  [/direcci[oó]n (de |facultativa)|direcci[oó] d.obra|project manage|bauleit|ma[iî]trise d.[oœ]uvre|direzione lavori|site manage/i, 'site'], [/promo|developer|inmobil|immobili|bautr[aä]ger|real estate|desarroll/i, 'developer'],
  [/construc|constru[cç]|obras|reformas|builder|contractor|bau\b|baugesell|imprese|impresa|empreit|b[aâ]timent|施工|工務|建設|建设/i, 'builder'], [/ingenier|enginyer|engineer|ing[eé]nier|ingenieur|ingegner|engenh|estruct|structur|instala|工程/i, 'engineering'],
]
/** What it does, when its own name says so. A guess: it is asked beside. */
export const workFrom = (name: string): Work | null => FIRMS.find(([r]) => r.test(name))?.[1] ?? null
export const isWork = (v: string): v is Work => (WORKS as readonly string[]).includes(v)

const NOISE = /^(logo\w*|logotip\w*|marca|brand|final|def|definitiv\w*|ok|new|nuevo|copy|copia|print|web|rgb|cmyk|hd|hq|color|colou?r|negro|black|white|blanco|dark|light|small|big|grande|horizontal|vertical|vector|transparen\w*|png|jpe?g|svg|pdf|v?\d+(x\d+)?(px)?|img|image|imagen|scan\w*|document\w*|carta|letter|informe|report|untitled|sin|t[ií]tulo)$/i
/** The name of the company from the name of its file ("logo_taller-brezo.svg"). Empty when it says nothing. */
export function nameFrom(file: string): string {
  const parts = file.replace(/\.[a-z0-9]{1,5}$/i, '').replace(/([a-záéíóúñç])([A-ZÁÉÍÓÚÑÇ])/g, '$1 $2').split(/[\s_\-.()+]+/).filter((x) => x && !NOISE.test(x))
  const said = parts.join(' ').trim(); return said.length >= 3 && /\p{L}{3}/u.test(said) ? said.replace(/(^|\s)(\p{Ll})/gu, (_, a: string, b: string) => a + b.toLocaleUpperCase()).slice(0, 80) : ''
}
