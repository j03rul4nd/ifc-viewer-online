// A move told in words: turned, moved, raised.
import type { Placing } from '../../../../lib/evidence/fit'
import { listText } from '../round/clash/strings'
import { distance } from './words'

type T = (k: string, v?: Record<string, string | number>) => string
export const degrees = (v: number, lang: string): string => `${new Intl.NumberFormat(lang, { maximumFractionDigits: 1 }).format(Math.abs(v))}°`
export function howText(t: T, lang: string, p: Placing): string {
  const dist = (m: number): string => distance(m, lang)
  return listText(lang, [...(p.turnDeg ? [t('turned {{deg}}', { deg: `${p.turnDeg > 0 ? '↺' : '↻'} ${degrees(p.turnDeg, lang)}` })] : []), ...(Math.hypot(p.dx, p.dy) > 0.001 ? [t('moved {{by}}', { by: dist(Math.hypot(p.dx, p.dy)) })] : []), ...(p.dz ? [p.dz > 0 ? t('raised {{by}}', { by: dist(p.dz) }) : t('lowered {{by}}', { by: dist(-p.dz) })] : [])])
}
