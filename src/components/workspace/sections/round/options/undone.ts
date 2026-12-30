// A decision that was taken back, in one sentence.

import { shortMoment } from '../../../dates'
import type { Undone } from '../../../../../lib/workspace/projects/lines'
import type { Delivery } from '../../../../../lib/workspace/projects/model'
import type { Lane } from './lanes'
import type { Ot } from './strings'
import { stateText } from './words'

/** `took`: it was put away because that one was chosen. */
export function undoneText(o: Ot, w: Undone, took = ''): string {
  const v = { who: w.by.trim(), date: shortMoment(w.at), label: w.label ?? '' }
  const did = w.what === 'kept' ? (v.who ? o('Put away by {{who}} on {{date}}', v) : o('Put away on {{date}}', v)) : `${v.who ? o('Chosen by {{who}} on {{date}}', v) : o('Chosen on {{date}}', v)}${v.label ? ` (${v.label})` : ''}`
  const over = w.over, back = over ? (over.undo ? o('Decided in another copy. It does not stand: on {{date}} the choice before it was undone.', { date: shortMoment(over.at) }) : over.by.trim() ? o('Decided in another copy, and replaced by the one of {{date}} ({{who}}).', { date: shortMoment(over.at), who: over.by.trim() }) : o('Decided in another copy, and replaced by the one of {{date}}.', { date: shortMoment(over.at) })) : w.undoneBy ? o('Undone by {{who}} on {{date}}.', { who: w.undoneBy, date: shortMoment(w.undone) }) : o('Undone on {{date}}.', { date: shortMoment(w.undone) })
  return `${did}${took ? `: ${o('{{option}} was chosen', { option: took })}.` : w.why ? `: «${w.why}»` : '.'} ${back}`
}
/** The version of the option that was chosen: the ones before it only led to it. */
export const isChosen = (l: Lane, d: Pick<Delivery, 'id'>): boolean => l.state === 'chosen' && (l.as?.from ?? l.last?.id) === d.id
/** How one version of an option is. */
export function versionState(o: Ot, l: Lane, d: Pick<Delivery, 'id'>): string {
  const next = l.state === 'chosen' && !isChosen(l, d) ? l.versions[l.versions.findIndex((x) => x.id === d.id) + 1] : undefined
  return next ? o('{{label}} came after it', { label: next.label }) : stateText(o, l)
}
