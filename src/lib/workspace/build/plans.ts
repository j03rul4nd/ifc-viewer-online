// ─── Versions of the plan, and what each one does ─────────────────────────────
// Each time that somebody brings the days of some models, that is a version of
// the plan of the job: what was said until then is not lost (evidence/rows), so
// it can be read again. Beside them, the plan as the files bring it. Its facts
// are counted here, each one in one way that is written on the page. Which one is
// the best is never said: a person says which one counts. Pure.
// docs/JOB_IN_TIME.md, truth 2.

import { valueOf, type Row } from '../../evidence/rows'
import { against, daysOf, type Against } from './against'
import { dateOf, weekOf, type Day } from './days'
import { joined, type Job, type One, type Part } from './join'
import { OPEN_END, type Piece } from './pieces'
import { daysId, shownOf, type DaysSaid } from './said'
import { weeksOf } from './state'

/** Said by a person: which one, how it was called then, and why. One row for each project. */
export interface PlanSaid { plan: string; name: string; why: string; gone: boolean }
export const PLAN_ROW = 'plan:counts'
export interface Counts { plan: string; name: string; why: string; at: string; by: string }
export function countsIn(rows: readonly Row[]): Counts | null {
  const r = rows.find((x) => x.kind === 'plan' && x.id === PLAN_ROW), l = r?.said.filter((s) => !s.undone) ?? [], s = l[l.length - 1]; if (!r || !s) return null
  const v = valueOf(r as unknown as Row<'plan'>); return v?.plan && !v.gone ? { plan: v.plan, name: v.name ?? '', why: v.why ?? '', at: s.at, by: s.by } : null
}

/** `file`: as the files say; else the line of the project that brought it. */
export interface PlanOf { key: string; at: string; by: string; /** The table or the property; '' when somebody went back to the days of the file. */ label: string; said: ReadonlyMap<string, Partial<DaysSaid> | null> }
export const AS_FILES = 'file'
/** From the oldest. Of the same moment is all that was said in one go: a table may bring the days of three models. */
export function plansIn(rows: readonly Row[], streams: readonly string[]): PlanOf[] {
  const mine = streams.flatMap((s) => { const r = rows.find((x) => x.kind === 'days' && x.id === daysId(s)) as unknown as Row<'days'> | undefined; return r ? [{ s, r, lines: r.said.filter((l) => !l.undone) }] : [] }), turns = new Map<string, { at: string; by: string; label: string }>()
  for (const { lines } of mine) for (const l of lines) { const had = turns.get(l.id), label = l.set.from === 'table' ? l.set.file ?? '' : l.set.from === 'property' ? l.set.name ?? '' : ''; if (!had) turns.set(l.id, { at: l.at, by: l.by, label }); else if (label && !had.label) had.label = label }
  const upTo = (at: string): Map<string, Partial<DaysSaid> | null> => new Map(streams.map((s) => { const m = mine.find((x) => x.s === s); return [s, m ? valueOf({ ...m.r, said: m.lines.filter((l) => l.at <= at) }) : null] }))
  return [{ key: AS_FILES, at: '', by: '', label: '', said: new Map(streams.map((s) => [s, null])) }, ...[...turns].sort(([, a], [, b]) => (a.at < b.at ? -1 : 1)).map(([key, t]) => ({ key, ...t, said: upTo(t.at) }))]
}
/** The same models with the days that the plan gives them. */
export const jobOf = (p: Pick<PlanOf, 'said'>, ones: readonly One[]): Job => joined(ones.map((x) => { const s = shownOf(x.f, p.said.get(x.stream) ?? null); return { ...x, shown: s && s !== 'ask' && !s.names ? s : null } }))

// ── What each one does ────────────────────────────────────────────────────────

/** What waits is counted for `days` days from the day of the bar. */
export const SOON = 14
export interface IssueOn { id: string; open: boolean; /** Of the pieces it speaks of. */ guids: readonly string[] }
export interface Facts {
  first: Day; last: Day; /** From Monday to Friday, both ends in: nobody has told us which days are holidays. */ workdays: number
  dated: number; undated: number
  /** In one week, and the Monday of the first one that has so many. */ most: number; week: Day
  /** Between the first and the last one, with nothing being built. */ empty: number
  /** Things of the job that begin before what they wait for has ended. */ soon: number[]
  issues: string[]
}
const begins = (p: Piece): Day => (p.b0 >= 0 ? p.b0 : p.d0), ends = (p: Piece): Day => (p.b0 >= 0 ? p.b1 : p.d1)
export function factsOf(job: Job, issues: readonly IssueOn[], from: Day): Facts | null {
  const b = job.shown?.build; if (!b?.pieces.length) return null
  let first = Infinity, last = -Infinity; for (const p of b.pieces) { first = Math.min(first, begins(p)); last = Math.max(last, ends(p) < OPEN_END ? ends(p) : begins(p)) }
  let workdays = 0; for (let d = first; d <= last; d++) { const w = dateOf(d).getUTCDay(); if (w && w < 6) workdays++ }
  const weeks = weeksOf(b).filter((w) => w.at >= weekOf(first) && w.at <= last), top = weeks.reduce((a, w) => (w.going > a.going ? w : a), weeks[0]), soon = new Set<string>()
  for (const p of b.pieces) if (begins(p) >= from && begins(p) < from + SOON) soon.add(job.f.things[p.t].g)
  return { first, last, workdays, dated: b.pieces.length, undated: new Set([...b.bare, ...b.used, ...b.other, ...b.dayless]).size, most: top.going, week: top.at, empty: weeks.filter((w) => !w.going).length, soon: tooSoon(job), issues: issues.flatMap((i) => (i.open && i.guids.some((g) => soon.has(g)) ? [i.id] : [])) }
}

/**
 * Of what waits for another task to end (FINISH_START, which is nearly all of them; a file may say others, and those are
 * not judged). With the days of the file, its tasks are compared; with others, the pieces of each task.
 */
export function tooSoon(job: Job): number[] {
  const at = new Map((job.shown?.build.pieces ?? []).map((p) => [p.t, p])), out = new Set<number>()
  for (const x of job.parts) {
    if (!x.shown || !x.seen || !x.moves || !x.f.waits.length) continue
    const { f } = x, kids = new Map<number, number[]>(), its = new Map<number, number[]>()
    f.tasks.forEach((t, i) => { if (t.up >= 0) { const l = kids.get(t.up); if (l) l.push(i); else kids.set(t.up, [i]) } })
    for (const l of f.out.length ? [f.out] : [f.into]) for (let i = 0; i < l.length; i += 2) { const o = its.get(l[i]); if (o) o.push(l[i + 1] + x.t0); else its.set(l[i], [l[i + 1] + x.t0]) }
    const leaves = (t: number): number[] => { const k = kids.get(t); return k ? k.flatMap(leaves) : [t] }, which = x.shown.real ? 'real' : 'plan'
    for (const w of f.waits) if (w.kind === 'FINISH_START') for (const a of leaves(w.a)) for (const b of leaves(w.b)) {
      if (x.shown.from === 'file') { const e = f.tasks[a][which]?.e, s = f.tasks[b][which]?.s; if (e != null && s != null && s <= e) for (const t of its.get(b) ?? []) if (at.has(t)) out.add(t); continue }
      const before = (its.get(a) ?? []).flatMap((t) => { const p = at.get(t); return p ? [p] : [] })
      for (const t of its.get(b) ?? []) { const p = at.get(t); if (p && before.some((q) => q.t !== t && begins(p) <= ends(q))) out.add(t) }
    }
  }
  return [...out].sort((a, b) => a - b)
}

/** What moves from one to another: the pieces are the same ones, or the ones of another version by their GlobalId. */
export function movesOf(from: Job, to: Job): Against | null {
  if (!from.shown || !to.shown) return null
  return against(to.shown.build, from.shown.build, linkJobs(to, from))
}
export const mostOf = (a: Against): number => Math.max(0, ...[a.later[0], a.earlier[0]].map((s) => (s ? Math.abs(daysOf(s)) : 0)))
/** Of a thing of one job, the one of the other: in the model of its discipline, by its GlobalId. */
export function linkJobs(here: Job, there: Job): (t: number) => number {
  const at = new Map(there.parts.map((p) => [p.stream, { p, by: new Map(p.f.things.map((x, i) => [x.g, i])) }])), of = (t: number): Part => { let k = here.parts[0]; for (const p of here.parts) { if (p.t0 > t) break; k = p } return k }
  return (t) => { const p = of(t), o = at.get(p.stream); if (!o) return -1; if (o.p.f === p.f) return t - p.t0 + o.p.t0; const i = o.by.get(p.f.things[t - p.t0].g); return i === undefined ? -1 : i + o.p.t0 }
}
