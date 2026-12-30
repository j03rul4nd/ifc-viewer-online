// ─── Who could take it ───────────────────────────────────────────────────────
// Pure, and the only place that says so: the review and Send propose the same
// person. In this order, and a tie in one of them is nobody:
// 1. who was given the same kind of thing last: the same rule in the same
//    discipline, or the same kinds of element of the same two disciplines;
// 2. of a clash, who has more of the clashes of those same two disciplines;
// 3. who has more of the problems of this discipline.
// Clashes do not count in the third: whoever takes the structure against the
// façade is not for that the one of the façade.

import { originStream, type Issue } from '../issues/model'
import { officialOf } from '../projects/lines'
import type { Project } from '../projects/model'
import { endsOf } from '../round-clash/pairs'
import { people, personKey } from '../round-send/person'
import { givenAt } from '../round-send/talk'
import type { Print } from './types'

export type Who = { who: string; why: 'same' } | { who: string; why: 'pair'; /** The two disciplines. */ of: [string, string] } | { who: string; why: 'discipline' }
export type What = { rule: string } | { prints: readonly Print[] }

/** One problem of the façade says little of who takes a clash of it with the ground. */
const ENOUGH = 3

interface Kind { /** Two disciplines, or one twice. */ of: [string, string]; /** With the kinds of element of each one. */ key: string }
function kindOf(ends: ReadonlyArray<readonly [stream: string, cls: string]>, twice: boolean): Kind | null {
  const by = new Map<string, Set<string>>()
  for (const [s, c] of ends) { const k = officialOf(s); by.set(k, (by.get(k) ?? new Set()).add(c.toUpperCase())) }
  const all = [...by.keys()].sort()
  return all.length === 1 || all.length === 2 ? { of: [all[0], all[all.length - 1]], key: `${twice}|${all.map((s) => `${s}|${[...by.get(s)!].sort().join()}`).join('~')}` } : null
}
const ofPrints = (l: readonly Print[]): Kind | null => kindOf(l.flatMap((p) => (p.k === 'clash' ? ([[p.a.s, p.a.c], [p.b.s, p.b.c]] as const) : [])), l.some((p) => p.k === 'clash' && p.kind === 'duplicate'))
function ofIssue(i: Issue): Kind | null {
  const cls = new Map(i.elements.map((e) => [e.g, e.c ?? '']))
  return i.clash ? kindOf(i.clash.pairs.flatMap((p) => (endsOf(p) ?? []).map((e) => [e.stream, cls.get(e.g) ?? ''] as const)), i.clash.cause.startsWith('duplicates')) : null
}
const given = (i: Issue): string => givenAt(i) || i.created
const last = (l: readonly Issue[]): Issue | undefined => [...l].sort((a, b) => given(b).localeCompare(given(a)) || b.n - a.n)[0]
/** Null: nobody, or two with as many. */
function most(l: readonly Issue[], least = 1): string | null {
  const [a, b] = people(l)
  return a && a.list.length >= least && a.list.length > (b?.list.length ?? 0) ? a.who : null
}

export function whoFor(o: { issues: readonly Issue[]; project: Project; /** Of the version that is being looked at. */ stream: string; what: What }): Who | null {
  const { project: p, what } = o
  // One who says it is not theirs is not proposed for another like it.
  const has = o.issues.filter((i) => i.projectId === p.id && i.assignee.trim() && !(i.said ?? []).some((s, k, l) => k === l.length - 1 && s.what === 'not-mine' && personKey(s.by) === personKey(i.assignee)))
  const mine = has.filter((i) => i.origin && originStream(i.origin, p) === o.stream), clash = 'prints' in what ? ofPrints(what.prints) : null
  const same = 'rule' in what ? mine.filter((i) => i.origin!.rule === what.rule) : clash ? has.filter((i) => ofIssue(i)?.key === clash.key) : [], before = last(same)
  if (before) return { who: before.assignee, why: 'same' }
  if (clash && clash.of[0] !== clash.of[1]) {
    const theirs = has.filter((i) => ofIssue(i)?.of.join('~') === clash.of.join('~')), who = most(theirs)
    if (who) return { who, why: 'pair', of: clash.of }
    if (theirs.length) return null
  }
  const who = most(mine, clash ? ENOUGH : 1)
  return who ? { who, why: 'discipline' } : null
}
