// Choosing one puts others away in the same moment, and the reason that is
// written is of the one that was chosen. Of the others nobody said anything:
// what is known is which one was taken instead. Pure.

import { lineParts, officialOf, type End, type Line } from '../projects/lines'
import type { Project } from '../projects/model'

/** The option that was chosen when this one was put away. Null: it was put away by itself, or somebody gave a reason that is its own. */
export function insteadOf(p: Pick<Project, 'lines'>, stream: string, end: Pick<End, 'what' | 'at' | 'why'>): Line | null {
  if (end.what !== 'kept') return null
  return p.lines?.find((l) => l.id !== stream && lineParts(l.id)?.kind === 'option' && officialOf(l.id) === officialOf(stream) && [l.end, ...(l.was ?? [])].some((e) => e?.what === 'chosen' && e.at === end.at && (!end.why || e.why === end.why))) ?? null
}
