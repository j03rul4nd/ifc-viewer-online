// How a day and what happened on it are said.

import type { Kind } from '../../../../lib/workspace/memory/data'
import type { Thing } from '../../../../lib/workspace/memory/happened'
import type { ModelOn } from '../../../../lib/workspace/memory/day'
import type { Project } from '../../../../lib/workspace/projects/model'
import { fmtInt } from '../../ui'
import type { Rt } from '../round/strings'
import { chainText } from '../round/words'
import type { DayWords } from './strings'

/** "12 March", with its year when it is not this one. Never in the middle of a sentence that would have to agree with it. */
export const dateText = (day: string, lang: string): string => new Date(`${day}T12:00:00Z`).toLocaleDateString(lang, { day: 'numeric', month: 'long', ...(day.slice(0, 4) === String(new Date().getFullYear()) ? {} : { year: 'numeric' }), timeZone: 'UTC' })
export const weekdayText = (day: string, lang: string): string => new Date(`${day}T12:00:00Z`).toLocaleDateString(lang, { weekday: 'long', timeZone: 'UTC' })

/** What is turned on and off in the line. */
export const GROUPS = ['versions', 'photos', 'papers', 'built', 'issues', 'decisions', 'removed'] as const
export type Group = (typeof GROUPS)[number]
export const KINDS_OF: Record<Group, readonly Kind[]> = { versions: ['version'], photos: ['photo', 'walk', 'scan'], papers: ['plan', 'document'], built: ['built'], issues: ['issue'], decisions: ['decision'], removed: ['removed'] }
export const groupOf = (k: Kind): Group => GROUPS.find((g) => KINDS_OF[g].includes(k))!
export function groupText({ t }: DayWords, g: Group): string {
  switch (g) {
    case 'versions': return t('Versions')
    case 'photos': return t('Photos, walks and scans')
    case 'papers': return t('Plans and documents')
    case 'built': return t('What is built')
    case 'issues': return t('Issues')
    case 'removed': return t('Deleted')
    default: return t('Decisions')
  }
}

/** A day in one line. */
export function sumText(w: DayWords, things: readonly Thing[]): string {
  const n = (k: Kind, was?: string): number => things.filter((x) => x.kind === k && (!was || (x.kind === 'issue' && x.was === was && !x.aside))).length, aside = new Set(things.flatMap((x) => (x.kind === 'issue' && x.aside ? [x.i.guid] : []))).size
  const { many } = w
  return [
    n('version') && many('{{n}} version/{{n}} versions', n('version')), n('built') && w.t('What is built'), n('walk') && many('{{n}} walk/{{n}} walks', n('walk')), n('photo') && many('{{n}} photo/{{n}} photos', n('photo')),
    n('scan') && many('{{n}} scan/{{n}} scans', n('scan')), n('plan') && many('{{n}} plan/{{n}} plans', n('plan')), n('document') && many('{{n}} document/{{n}} documents', n('document')),
    n('issue', 'opened') && many('{{n}} issue opened/{{n}} issues opened', n('issue', 'opened')), n('issue', 'closed') && many('{{n}} issue closed/{{n}} issues closed', n('issue', 'closed')), n('issue', 'reopened') && many('{{n}} issue opened again/{{n}} issues opened again', n('issue', 'reopened')),
    aside > 0 && w.t('Issues of options that do not count: {{n}}', { n: fmtInt(aside) }),
    n('decision') && many('{{n}} decision/{{n}} decisions', n('decision')), n('removed') && many('{{n}} deleted/{{n}} deleted', n('removed')),
  ].filter(Boolean).join(' · ')
}

/** Each model that counted, by its name: one that was deleted since is the one that counted. */
export const inForce = ({ t }: DayWords, r: Rt, project: Project, models: readonly ModelOn[]): string[] => models.flatMap((x) => {
  const name = chainText(r, project, x), last = x.gone[x.gone.length - 1], label = last ? last.label ? t('{{label}}, deleted since', { label: last.label }) : t('a version deleted since') : x.d?.label
  return label ? [[name, label].filter(Boolean).join(' ')] : []
})
export const agoText = ({ t, many }: DayWords, ago: number): string => (ago ? many('{{n}} day before/{{n}} days before', ago) : t('that very day'))
