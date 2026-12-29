// Everything that a question is answered with, read once: the issues, the tasks,
// the hours and the versions of this browser. A question that was already
// answered with the same things is not answered again.

import { useMemo } from 'react'
import { answer } from '../../../lib/workspace/figures/answer'
import { textOf } from '../../../lib/workspace/figures/ask'
import { hourFacts } from '../../../lib/workspace/figures/from/hours'
import { issueFacts } from '../../../lib/workspace/figures/from/issues'
import type { Moved } from '../../../lib/workspace/figures/from/moves'
import { taskFacts } from '../../../lib/workspace/figures/from/tasks'
import { clashFacts, volumeFacts } from '../../../lib/workspace/figures/from/models'
import { builtFacts, paperFacts, photoFacts, pieceKey, plannedFacts } from '../../../lib/workspace/figures/from/site'
import { versionFacts, type OfVersion } from '../../../lib/workspace/figures/from/versions'
import { marksOf } from '../../../lib/workspace/figures/from/of'
import { order } from '../../../lib/workspace/figures/order'
import type { Answer, Ask, FactSet, Subject } from '../../../lib/workspace/figures/types'
import { ME } from '../../../lib/workspace/work/work-all'
import { useHours } from '../hours/data'
import { useAll, type All } from '../sections/all-work/data'
import type { RowOf } from './From'
import { spelled, useNames } from './name'
import { partsByKey, useRowsOf } from './rows'
import { itemsOf } from './rounds'
import { useSeeAll } from './see-all'
import { needOf, useSources } from './sources'
import { useFig, type Fig } from './strings'
import { sayOf, type NameOf, type Say } from './words'

/** One question with all that is needed to draw it, to say it and to open it. */
export interface Asked { q: Ask; a: Answer; say: Say; set: FactSet; row: RowOf }
export interface Figures {
  /** False until it was read: before that, nothing is empty. */
  ready: boolean
  /** The hours could not be read, which is not that there are none. */
  failed: boolean
  /** Nor what comes from the site. */
  lost: boolean
  /** There is something of it to draw, in one project or in any. */
  has: (of: Subject, what: string, project?: string) => boolean
  all: All; f: Fig; name: NameOf
  /** Null: what it needs is being read. */
  of: (q: Ask) => Asked | null
  answerOf: (q: Ask) => Answer
  setOf: (q: Pick<Ask, 'of' | 'what'>) => FactSet
  seeAll: ReturnType<typeof useSeeAll>
}

/** `asks`: what is on the screen, to read only what is asked about. `offer`: the page where another one can be chosen. */
export function useFigures(asks: readonly Ask[], project = '', offer = false): Figures {
  const f = useFig(), all = useAll({ project }), hours = useHours(all), { issues, entries, projects, today, me } = all, { firms, parts, bookings } = hours
  const src = useSources(asks, projects, project, offer), { rounds, runs, photos, papers, built, plans, crossed, read } = src
  const people = useMemo(() => spelled([...entries.flatMap((e) => e.who.map((w) => (w === ME ? me || ME : w))), ...issues.map((i) => i.assignee), ...bookings.map((b) => b.who)]), [entries, issues, bookings, me]), firmNames = useMemo(() => spelled([...firms.values()].map((x) => x.firm)), [firms])
  const name = useNames({ projects, people, firms: firmNames })
  const setOf = useMemo(() => {
    const kept = new Map<string, FactSet>()
    return ({ of, what }: Pick<Ask, 'of' | 'what'>): FactSet => {
      const k = `${of}.${what}`; let s = kept.get(k); if (s) return s
      s = of === 'issues' ? issueFacts(what as Moved, issues, projects, today, firms) : of === 'tasks' ? taskFacts(what as Moved, entries, projects, today, me, firms) : of === 'hours' ? hourFacts(parts, projects, firms)
        : of === 'clashes' ? clashFacts(projects, runs) : of === 'photos' ? photoFacts(photos) : of === 'papers' ? paperFacts(papers) : of === 'pieces' ? (what === 'volume' ? volumeFacts(projects, rounds) : what === 'built' ? builtFacts(built) : plannedFacts(plans)) : versionFacts(what as OfVersion, projects, rounds)
      kept.set(k, s); return s
    }
  }, [issues, entries, projects, today, me, firms, parts, rounds, runs, photos, papers, built, plans])
  const answerOf = useMemo(() => {
    const kept = new Map<string, Answer>(), inOrder = order({ project: (id) => projects.find((p) => p.id === id)?.name ?? id, person: (k) => people.get(k) ?? firmNames.get(k) ?? k, names: f.lang })
    return (q: Ask): Answer => { const k = textOf(q); let a = kept.get(k); if (!a) kept.set(k, a = answer(q, setOf(q), { today, order: inOrder })); return a }
  }, [setOf, projects, people, firmNames, f.lang, today])
  const byKey = useMemo(() => partsByKey(parts), [parts]), items = useMemo(() => itemsOf(rounds), [rounds]), files = useMemo(() => new Map([...photos, ...papers].map((p) => [p.id, p])), [photos, papers]), things = useMemo(() => new Map(plans.flatMap(({ project: p, f }) => f.things.map((x) => [pieceKey(p, x.g), x] as const))), [plans]), rowsOf = useRowsOf({ all, parts: byKey, items, runs, rounds, files, things }), seeAll = useSeeAll(all.by)
  const of = useMemo(() => { const kept = new Map<string, Asked>(); return (q: Ask): Asked | null => { if (needOf(q) && !read(q)) return null; const k = textOf(q); let x = kept.get(k); if (!x) { const a = answerOf(q); kept.set(k, x = { q, a, set: setOf(q), say: sayOf(a, f, name), row: rowsOf(q.of, q.what, projects.length < 2 || q.where.project?.length === 1) }) } return x } }, [answerOf, setOf, f, name, rowsOf, read, projects])
  // Of the versions it is only known that they are there: their lists are read when somebody asks about them.
  const has = useMemo(() => (o: Subject, what: string, pid?: string): boolean => {
    if (needOf({ of: o, what }) === 'rounds') return !!pid && projects.some((p) => p.id === pid && marksOf([p]).length > 0)
    if (o === 'clashes') return !!pid && projects.some((p) => p.id === pid && p.deliveries.some((d) => crossed.has(d.id)))
    return setOf({ of: o, what }).facts.some((f) => !pid || f.of.project === pid || (Array.isArray(f.of.project) && f.of.project.includes(pid)))
  }, [setOf, projects, crossed])
  return { ready: all.ready && hours.ready, failed: hours.failed, lost: src.failed, has, all, f, name, of, answerOf, setOf, seeAll }
}
