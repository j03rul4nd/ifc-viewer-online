// The rounds that still wait for somebody, one line each, for Today.

import type { Delivery, Project } from '../../../../lib/workspace/projects/model'
import { upToDate } from '../../../../lib/workspace/round-clash/follow'
import { getRound } from '../../../../lib/workspace/round/store'
import { isOtherModel, isStale } from '../../../../lib/workspace/round/stale'
import { newest, isFirst, roundPath, undecided } from './view'
import { chainText } from './words'
import { roundT, type Rt } from './strings'

export interface RoundLine { id: string; title: string; why: string; action: string; to: string; projectId: string }
/** `said`: the issues a round speaks about, decided or not. Nobody else has to say them again. */
export interface Rounds { lines: RoundLine[]; said: string[] }
/** Rounds read, and lines given, at most. */
const LOOK = 8, SHOW = 3

const titleOf = (r: Rt, p: Project, d: Delivery): string => [p.name, chainText(r, p, d), d.label].filter(Boolean).join(' · ')

export async function roundLines(projects: readonly Project[], lang: string, gone: ReadonlySet<string>): Promise<Rounds> {
  const r: Rt = (t, v) => roundT(lang, t, v), out: RoundLine[] = [], said: string[] = []
  const last = projects.filter((p) => !p.archived).flatMap((p) => newest(p).map((d) => ({ p, d }))).sort((a, b) => b.d.at.localeCompare(a.d.at)).slice(0, LOOK)
  for (const { p, d } of last) {
    const kept = await getRound(d.id), x = kept && upToDate(kept, p)
    if (!x) continue
    // Its numbers are of another comparison, or of another building: what it needs is said, not them.
    const wrong = isStale(p, x) ? r('It has to be compared again') : isOtherModel(x) ? r('One of its versions looks like another building') : ''
    if (wrong) {
      if (!gone.has(d.id) && out.length < SHOW) out.push({ id: `round-${d.id}`, projectId: p.id, to: roundPath(p.id, d.id), action: r('See the round'), title: titleOf(r, p, d), why: wrong })
      continue
    }
    said.push(...x.proposals.map((q) => q.guid))
    if (gone.has(d.id) || out.length === SHOW) continue
    // Everything is new in a first version: that is not news.
    const ask = undecided(x), fresh = isFirst(x) ? 0 : x.counts.new
    if (!ask && !fresh) continue
    out.push({
      id: `round-${d.id}`, projectId: p.id, to: roundPath(p.id, d.id), action: r('See the round'),
      title: titleOf(r, p, d),
      why: [ask && (ask === 1 ? r('1 issue to decide') : r('{{n}} issues to decide', { n: ask })), fresh && (fresh === 1 ? r('1 new problem') : r('{{n}} new problems', { n: fresh }))].filter(Boolean).join(' · '),
    })
  }
  return { lines: out, said }
}
