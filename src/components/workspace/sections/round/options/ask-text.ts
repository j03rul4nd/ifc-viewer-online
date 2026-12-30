// What somebody is asked, so that they can answer without opening anything: a
// link opens only what is already in their browser, and a question that has to be
// opened is a question that nobody answers. Pure.

import type { Figures } from '../../../../../lib/workspace/projects/lines'
import type { Ot } from './strings'
import { rowsOf } from './Then'

export interface Told { /** "Option B «stairs»". */ name: string; short: string; /** False: nobody said what it tries. */ tries: boolean; figures?: Figures; /** What it changes for the others. Absent: nobody has looked. */ touch?: readonly string[] }
export function askText(o: Ot, x: { solutions: readonly Told[]; base: string; common: number | null; commonText: string }, lang: string): string {
  const one = (s: Told): string => [
    s.name, ...(s.tries ? [] : [`- ${o('Nobody has said what it tries.')}`]),
    // The money goes only when it is known: that there are no prices is of no use to who answers.
    ...(s.figures ? rowsOf(o, s.figures, x.base, lang, { unknown: o('not known yet'), common: x.common }).filter((r) => s.figures!.cost !== undefined || !r.startsWith(`${o('Cost')}:`)) : []).map((r) => `- ${r}`),
    ...(s.touch ?? []).map((t) => `- ${t}`),
  ].join('\n')
  return [...x.solutions.map(one), ...(x.commonText ? [x.commonText] : []), o('To answer, it is enough to say which one: {{list}}. And why, if you want.', { list: x.solutions.map((s) => s.short).join(' / ') })].join('\n\n')
}
