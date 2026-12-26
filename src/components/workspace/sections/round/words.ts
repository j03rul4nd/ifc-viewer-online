// Words that come from data: disciplines, reasons, steps, dates.

import { streamOf, type Delivery, type Project } from '../../../../lib/workspace/projects/model'
import { lineOf, lineParts, partName, tradeOf } from '../../../../lib/workspace/projects/lines'
import type { PlanRow } from '../../../../lib/workspace/round/plan'
import { chainDiscipline, strangerName } from '../../../../lib/workspace/round/intake'
import type { IntakeCandidate, UnknownWhy } from '../../../../lib/workspace/round/types'
import { wsLocale } from '../../i18n'
import { fmtInt } from '../../ui'
import type { Line } from './session'
import type { Rt } from './strings'

const DISCIPLINE: Record<string, string> = { A: 'Architecture', S: 'Structure', M: 'Air conditioning', E: 'Electrical', P: 'Plumbing', F: 'Fire protection', C: 'Civil works', L: 'Landscape' }
export const DISCIPLINES: readonly string[] = Object.keys(DISCIPLINE)
/** '' when it is not known: better nothing than "Other". */
export const disciplineText = (r: Rt, code: string): string => (DISCIPLINE[code] ? r(DISCIPLINE[code]) : '')
/** The chain of a delivery: its code, or what its own chain is in the project. */
export const chainText = (r: Rt, p: Project, d: Pick<Delivery, 'stream'>): string => {
  const s = streamOf(d), trade = tradeOf(s), stranger = strangerName(p, s)
  if (stranger) return stranger
  const what = disciplineText(r, trade || chainDiscipline(p)) || (trade || p.discipline === 'X' ? '' : p.discipline)
  return [what, ...linesText(r, p, s)].filter(Boolean).join(' · ')
}
/** The same for a file that is not in yet. */
export const rowText = (r: Rt, x: Pick<PlanRow, 'stream' | 'discipline' | 'part'>, p: Project | undefined): string => [disciplineText(r, x.discipline), ...(x.part ? [x.part] : linesText(r, p, x.stream))].filter(Boolean).join(' · ')
/** "Option B", or a part by its name; the outermost first. */
export function linesText(r: Rt, p: Project | undefined, stream: string): string[] {
  const l = lineParts(stream)
  if (!l) { const own = p && partName(p, stream); return own ? [own] : [] }
  const name = p && (l.kind === 'part' ? partName(p, stream) : lineOf(p, stream)?.name)
  // A part stands next to the first one of its discipline, not inside it: INT is not "FAC · INT".
  if (l.kind === 'part') return [name || r('Part {{n}}', { n: l.tag })]
  return [...linesText(r, p, l.base), [r('Option {{letter}}', { letter: l.tag }), name && `«${name}»`].filter(Boolean).join(' ')]
}

export const dayText = (iso: string): string => new Date(iso).toLocaleDateString(wsLocale(), { day: 'numeric', month: 'short', year: 'numeric' })
/** The strongest reason, in plain words. */
export function reasonText(r: Rt, c: IntakeCandidate, p: Project | undefined): string {
  const last = p?.deliveries.find((d) => d.id === c.afterId)?.label ?? ''
  if (c.reasons.includes('copied')) return r('It has the elements of {{project}}, and its name and its project are others: it may be another building made from it.', { project: p?.name ?? '' })
  if (c.reasons.includes('same-elements')) return r('It has the same elements as {{label}}.', { label: last || p?.name || '—' })
  if (c.reasons.includes('same-code')) return r('The file has the same code as the version before.')
  if (c.reasons.includes('same-project-id')) return r('The file says it is from the same project.')
  if (c.reasons.includes('similar-name')) return r('The names are alike.')
  if (c.reasons.includes('nothing-shared')) return r('Nothing in this file says that it belongs to this project.')
  return r('It is the only project you have.')
}

export function whyText(r: Rt, why: UnknownWhy): string {
  switch (why) {
    case 'other-check': return r('The two versions were checked against different requirements.')
    case 'not-run': return r('This check could not finish in one of the versions.')
    case 'list-cut': return r('There are too many problems of this kind to follow them one by one.')
    case 'no-findings': return r('The problems of the version before are no longer in this browser.')
    case 'no-snapshot': return r('The elements of the two versions could not be compared.')
    case 'not-recognised': return r('The identifiers changed and this element could not be recognised.')
    case 'not-asked': return r('The element is still here, but this check does not look at it any more.')
    case 'field-gone': return r('The empty data was not filled in: the field is not there any more.')
    case 'says-nothing': return r('It was filled in with something that says nothing, like “-”.')
    case 'other-model': return r('It does not look like the same model')
    case 'repeated-id': return r('Several elements have the same identifier.')
  }
}

/** "1,000 times smaller". */
export const scaleText = (r: Rt, times: number): string => (times < 1 ? r('The model is {{n}} times smaller than the version before', { n: fmtInt(Math.round(1 / times)) }) : r('The model is {{n}} times bigger than the version before', { n: fmtInt(Math.round(times)) }))

export function stepText(r: Rt, l: Line): string {
  if (l.state === 'waiting') return r('Waiting for its turn')
  if (l.state === 'opening') return r('Reading the file…')
  if (l.state === 'asking') return r('Waiting for your answer')
  switch (l.step) {
    case 'ids': return r('Checking the requirements…')
    case 'model': return r('Measuring the elements…')
    case 'before': return r('Reading the version before…')
    case 'compare': return r('Preparing the list…')
    case 'read': return r('Reading the file…')
    default: return r('Checking the model…')
  }
}

export function troubleText(r: Rt, l: Line): string {
  switch (l.trouble) {
    case 'not-ifc': return r('It is not an IFC file.')
    case 'cut': return r('The file is incomplete: its end is missing. Export it or copy it again.')
    case 'twin': return r('It is the same file as {{label}}.', { label: l.label ?? '' })
    case 'gone': return r('The project was deleted. Nothing was saved.')
    case 'no-room': return r('Not saved: this browser has no space left.')
    case 'no-round': return r('The version was added, but what was compared could not be kept: this browser has no space left.')
    case 'no-file': return r('Its file is not in this browser. Drop the same file again and it will be compared.')
    case 'closed': return r('The browser closed while it was being read. Nothing was saved: drop it again.')
    case 'other-file': return r('It is not the file of that version.')
    default: return r('It could not be checked. Nothing was saved.')
  }
}
