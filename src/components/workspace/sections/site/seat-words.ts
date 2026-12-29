// What is wrong with the place of the models of a search, one sentence for each
// that is out of it. The same on the page of the project and over its clashes.

import { isOut } from '../../../../lib/workspace/round-clash/place'
import type { ClashRun, ClashSide } from '../../../../lib/workspace/round-clash/types'
import { degrees } from './how'
import { distance } from './words'

type T = (k: string, v?: Record<string, string | number>) => string
export function outText(run: Pick<ClashRun, 'sides' | 'seats'>, name: (s: ClashSide) => string, t: T, lang: string): string[] {
  return (run.seats ?? []).flatMap((s, d) => {
    if (!isOut(s)) return []
    const b = name(run.sides[d]), a = s.with === undefined ? '' : name(run.sides[s.with]), by = distance(s.step ?? s.by ?? 0, lang)
    if (s.spare) return [t('The correction of {{b}} is not needed any more.', { b })]
    if (s.floors) return [s.floors > 0 ? t('In plan {{b}} agrees with {{a}}, but its floors are {{by}} higher.', { a, b, by: distance(s.floors, lang) }) : t('In plan {{b}} agrees with {{a}}, but its floors are {{by}} lower.', { a, b, by: distance(-s.floors, lang) })]
    return [s.say === 'units' ? t('{{b}} is not of its real size: its unit of length is wrong.', { b }) : s.say === 'turned' ? t('{{b}} is turned {{deg}} against {{a}}.', { a, b, deg: degrees(s.turn ?? 0, lang) }) : s.say === 'apart' && !s.step ? t('{{b}} is {{far}} away from {{a}}.', { a, b, far: by }) : t('{{b}} is {{by}} from where it fits with {{a}}.', { a, b, by })]
  })
}
