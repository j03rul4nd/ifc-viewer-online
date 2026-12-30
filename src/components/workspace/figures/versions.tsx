// What happened to a project, on the axis of a graph by days: the versions that
// came, the decisions that were taken and the day it was agreed to end. Small
// marks under it, and their names in the label. Only for one project: of
// several, nobody could tell whose they are.

import type { ReactNode } from 'react'
import { localDayOf } from '../../../lib/site/local-date'
import type { Decision } from '../../../lib/workspace/decide/types'
import { marksOf } from '../../../lib/workspace/figures/from/of'
import { dayNumber } from '../../../lib/workspace/figures/steps'
import { isTime, type Ask, type Step } from '../../../lib/workspace/figures/types'
import { xOf, type Plan } from './draw'
import type { Asked, Figures } from './facts'

const MOST = 4
/** The project whose story goes on the axis, if there is only one. */
export const storyOf = (q: Ask): string => (isTime(q.by) && q.where.project?.length === 1 ? q.where.project[0] : '')
/** The day of each decision that holds. A long one is kept in several lines with the same instant: it is one. */
export function decidedDays(l: readonly Decision[]): string[] {
  const back = new Set(l.flatMap((d) => (d.what === 'undo' && d.of ? [d.of] : [])))
  return [...new Set(l.filter((d) => d.what !== 'undo' && !back.has(d.id)).map((d) => d.at))].map(localDayOf).filter(Boolean)
}
export function storyOn(x: Figures, q: Ask, first: Asked, decided: readonly Decision[] | 'loading'): { marks?: (p: Plan) => ReactNode; said: (s: Step | undefined) => string } {
  const pid = storyOf(q), p = pid ? x.all.projects.find((y) => y.id === pid) : undefined
  if (!p) return { said: () => '' }
  const { t, many } = x.f, wanted = q.where.discipline, came = q.of === 'versions' ? [] : marksOf([p]).map((m) => ({ ...m, day: localDayOf(m.at) })).filter((m) => m.day && (!wanted || wanted.length !== 1 || x.setOf({ of: 'versions', what: 'came' }).facts.some((f) => f.key === m.id && f.of.discipline === wanted[0]))), several = new Set(came.map((m) => m.stream)).size > 1
  // A decision is of the project: beside one discipline alone it would seem to be of it.
  const taken = decided === 'loading' || wanted ? [] : decidedDays(decided), goal = x.all.extras.goal.get(pid) ?? '', steps = first.a.steps, within = (s: Step) => (day: string): boolean => day >= s.from && day <= s.to
  const name = (m: (typeof came)[number]): string => [m.label, several && x.name('stream', m.stream)].filter(Boolean).join(' ')
  return {
    said: (s) => {
      if (!s) return ''
      const here = came.filter((m) => within(s)(m.day)), n = taken.filter(within(s)).length
      return [here.length && t('Came: {{list}}.', { list: `${here.slice(0, MOST).map(name).join(', ')}${here.length > MOST ? ` +${here.length - MOST}` : ''}` }), n && many(t('{{n}} decision was taken./{{n}} decisions were taken.'), n), goal && within(s)(goal) && t('It was agreed to end on this date.')].filter(Boolean).join(' ')
    },
    marks: (plan) => {
      // In its day, and not in the middle of its week.
      const at = (day: string): number | null => { const i = steps.findIndex((s) => within(s)(day)); if (i < 0) return null; const s = steps[i], n = dayNumber(s.to) - dayNumber(s.from) + 1, part = (dayNumber(day) - dayNumber(s.from) + 0.5) / n - 0.5; return Math.max(plan.plot.left, Math.min(plan.plot.right, xOf(plan, i) + part * plan.slot)) }
      const y = plan.plot.bottom, end = goal ? at(goal) : null
      return <g data-testid="fig-story">
        {end !== null && <line data-story="goal" x1={end} x2={end} y1={plan.plot.top} y2={y} stroke="var(--text-dim)" strokeDasharray="2 4" />}
        {came.map((m) => { const c = at(m.day); return c !== null && <path key={m.id} data-story="version" d={`M${c - 4},${y + 6}L${c},${y + 1}L${c + 4},${y + 6}Z`} fill="var(--text-dim)" /> })}
        {[...new Set(taken)].map((d) => { const c = at(d); return c !== null && <circle key={d} data-story="decision" cx={c} cy={y + 4} r="3" fill="var(--fig-ground)" stroke="var(--text)" strokeWidth="1.5" /> })}
      </g>
    },
  }
}
