// The logo on a ground: as every manual of a brand says it, with its black, its
// white, or a plate behind. Pure.

import { hexToOklch } from '../client-pages/config'
import { GREY } from './accent'
import { contrastRatio, luminance } from './contrast'
import type { Look } from './look'

/** As it is, all in black, all in white, or on a plate. */
export type LogoMode = 'as' | 'ink' | 'white' | 'plate'
type Of = Pick<Look, 'inks' | 'clear'>
const isGrey = (h: string): boolean => hexToOklch(h).c < GREY * 2

export function logoOn(look: Of | undefined, ground: string): LogoMode {
  if (!look || !look.clear || !look.inks.length) return 'as'
  const dark = luminance(ground) < 0.18, lost = look.inks.filter((i) => contrastRatio(i, ground) < (isGrey(i) ? 2.2 : 1.6))
  if (!lost.length) return 'as'
  // Two colours were chosen for white paper: a yellow beside a black is seen there as it was meant.
  if (luminance(ground) > 0.9 && lost.length < look.inks.length && !lost.some(isGrey)) return 'as'
  return look.inks.length === 1 || look.inks.every(isGrey) ? (dark ? 'white' : 'ink') : 'plate'
}
export const MODE_CSS: Record<LogoMode, string> = { as: '', ink: 'filter:brightness(0)', white: 'filter:brightness(0) invert(1)', plate: '' }
/** White for what was painted for paper, dark for what was painted for dark. */
export const plateOf = (look: Of): string => (look.inks.some((i) => contrastRatio(i, '#ffffff') < 1.6 && isGrey(i)) ? '#1b1b1d' : '#ffffff') // theme-allow-color: the plate of a logo is paper or ink
/** The style of the picture of the logo on that ground, for a page to print. */
export function logoCss(look: Of | undefined, ground: string): string { const m = logoOn(look, ground); return m === 'plate' ? `background:${plateOf(look!)};padding:2mm 2.6mm;border-radius:1.4mm` : MODE_CSS[m] }
