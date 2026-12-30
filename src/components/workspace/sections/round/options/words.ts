// How an option is said: its letter, how it is and where it comes from.

import type { Project } from '../../../../../lib/workspace/projects/model'
import { lineParts, type End } from '../../../../../lib/workspace/projects/lines'
import { insteadOf } from '../../../../../lib/workspace/round/instead'
import { shortMoment } from '../../../dates'
import type { Rt } from '../strings'
import { linesText } from '../words'
import type { Lane } from './lanes'
import type { Ot } from './strings'

/** "Option B «stairs»". */
export const nameText = (r: Rt, p: Project, stream: string): string => linesText(r, p, stream).slice(-1)[0] ?? ''
/** "Option B": where what it tries is said beside it. */
export const letterText = (r: Rt, l: Pick<Lane, 'tag'>): string => r('Option {{letter}}', { letter: l.tag })
/** As it was called the day of a decision: a name that came later is not put in the mouth of who decided. Without the ones of that day, the one of now. */
export function thenText(r: Rt, p: Project, end: End | undefined, stream: string): string {
  const was = end?.there?.names?.find((n) => n.id === stream), tag = lineParts(stream)?.tag
  return was && tag ? [r('Option {{letter}}', { letter: tag }), was.name && `«${was.name}»`].filter(Boolean).join(' ') : nameText(r, p, stream)
}
export const cap = (s: string): string => s.charAt(0).toLocaleUpperCase() + s.slice(1)
export const stateText = (o: Ot, l: Lane): string => (l.state === 'open' ? o('being studied') : l.state === 'kept' ? o('put away') : l.as ? o('chosen: it is {{label}}', { label: l.as.label }) : o('chosen'))
/** Never silent: what it is measured against depends on it. */
export const fromText = (o: Ot, l: Lane): string => (l.from && l.doubt ? o('compared with {{label}}; its file name says an older one', { label: l.from.label }) : l.from ? (l.line?.told ? o('made from {{label}}', { label: l.from.label }) : o('it came when {{label}} was the current one', { label: l.from.label })) : l.gone && l.line?.told ? o('made from a version that is not here any more') : o('it is not known which version it was made from'))
/** "Put away by Ana on 6 Dec: «dear»". */
export function endText(o: Ot, l: Lane, p: Pick<Project, 'lines'>, r: Rt): string {
  const e = l.line?.end; if (!e) return ''
  const day = shortMoment(e.at), who = e.by.trim(), said = e.what === 'kept' ? (who ? o('Put away by {{who}} on {{date}}', { who, date: day }) : o('Put away on {{date}}', { date: day })) : who ? o('Chosen by {{who}} on {{date}}', { who, date: day }) : o('Chosen on {{date}}', { date: day })
  const took = insteadOf(p, l.stream, e)
  const again = e.of ? ` ${o('Made to stand again: it was decided by {{who}} on {{date}}.', { who: e.of.by, date: shortMoment(e.of.at) })}` : ''
  if (took) return `${said}: ${o('{{option}} was chosen', { option: letterText(r, { tag: lineParts(took.id)!.tag }) })}.${again}`
  return (e.why ? `${said}: «${e.why}»${again && '.'}` : `${said}. ${o('Nobody wrote why.')}`) + again
}
