// ─── Handing out a round ─────────────────────────────────────────────────────
// Pure. Which new problems nobody has, who could take them, and what each
// person ends up with. Suggestions only: a click of a person makes the issue.

import { byUrgency, fromRule, isOpen, localDay, originStream, type Draft, type Issue } from '../issues/model'
import { emptyProperty, inStream, isRequirement, ownName, streamOf, type Delivery, type Project, type StoredIssue } from '../projects/model'
import type { Round, RoundItem } from '../round/types'
import { personKey } from './person'
import { givenAt, replyAt, saidBy } from './talk'
import type { Parcel, ToAssign } from './types'

export { personKey }
const mask = (m: string): string => m.replace(/#?\d+/g, '#')
const RANK = { error: 0, warning: 1, info: 2 }

// ── What nobody has ───────────────────────────────────────────────────────────

/** Issues of this project, chain and check made from this rule. */
const about = (issues: readonly Issue[], p: Project, d: Delivery | undefined, stream: string, rule: string): Issue[] =>
  issues.filter((i) => i.projectId === p.id && i.origin?.rule === rule && originStream(i.origin, p) === stream && (!d || i.origin.checkKey === d.checkKey))

/** Is this problem in the issue already? By the property, by the element, or by the text when it is of the file. */
function covers(i: Issue, x: RoundItem, renamed: Readonly<Record<string, string>>): boolean {
  const keys = i.origin?.keys ?? [], prop = emptyProperty(x)
  if (prop) return keys.includes(`${x.rule}|${prop}`)
  if (x.el?.g) return i.elements.some((e) => e.g === x.el!.g || e.g === x.el!.was || renamed[e.g] === x.el!.g)
  return keys.some((k) => k.endsWith(`|${mask(x.m)}`) && (!x.el?.n || k.includes(`|${x.el.n}|`)))
}

/** The new problems of a rule that are in no open issue, nor in one this round proposes to open again. */
function loose(r: Round, mine: readonly Issue[], items: readonly RoundItem[]): RoundItem[] {
  const back = new Set(r.proposals.filter((p) => p.suggest === 'reopen' && p.done?.what !== 'kept').map((p) => p.guid)), held = mine.filter((i) => isOpen(i) || back.has(i.guid))
  return items.filter((x) => !held.some((i) => covers(i, x, r.renamed ?? {})))
}

const newOf = (r: Round, rule?: string): RoundItem[] => r.items.filter((x) => x.state === 'new' && (rule === undefined || x.rule === rule))

export function toAssign(o: { project: Project; round: Round; issues: readonly Issue[] }): ToAssign[] {
  const { project: p, round: r, issues } = o, d = p.deliveries.find((x) => x.id === r.id), by = new Map<string, RoundItem[]>()
  for (const x of newOf(r)) { const a = by.get(x.rule); if (a) a.push(x); else by.set(x.rule, [x]) }
  return [...by].flatMap(([rule, all]): ToAssign[] => {
    const mine = about(issues, p, d, r.stream, rule), items = loose(r, mine, all)
    if (!items.length) return []
    const also = mine.length ? 0 : r.items.filter((x) => x.rule === rule && x.state === 'same').length
    return [{ rule, severity: items.reduce((s, x) => (RANK[x.severity] < RANK[s] ? x.severity : s), items[0].severity), items, suggest: suggest(issues, p, r.stream, rule), ...(also ? { also } : {}) }]
  }).sort((a, b) => RANK[a.severity] - RANK[b.severity] || b.items.length - a.items.length || (a.rule < b.rule ? -1 : 1))
}

/** Who had this rule last in this project; else who has had the most in this discipline. A tie is nobody. */
function suggest(issues: readonly Issue[], p: Project, stream: string, rule: string): ToAssign['suggest'] {
  const here = issues.filter((i) => i.projectId === p.id && i.assignee && i.origin), mine = (i: Issue): boolean => originStream(i.origin!, p) === stream
  // An IDS of another discipline can have the same name and be of other people.
  const last = here.filter((i) => i.origin!.rule === rule && (mine(i) || !isRequirement(rule))).sort((a, b) => Number(mine(b)) - Number(mine(a)) || b.created.localeCompare(a.created) || b.n - a.n)[0]
  if (last) return { who: last.assignee, why: 'same-rule' }
  const [first, second] = people(here.filter(mine))
  return first && first.list.length > (second?.list.length ?? 0) ? { who: first.who, why: 'same-discipline' } : null
}

/** One entry per person, whatever the case of the name: the spelling used the most, and the last one in a tie. */
export function people(issues: readonly Issue[]): Array<{ who: string; list: Issue[] }> {
  const by = new Map<string, Issue[]>()
  for (const i of issues) { const k = personKey(i.assignee), a = by.get(k); if (a) a.push(i); else by.set(k, [i]) }
  const spelling = (l: readonly Issue[]): string => {
    const n = new Map<string, { n: number; at: string }>()
    for (const i of l) { const w = i.assignee.trim().replace(/\s+/g, ' '), x = n.get(w); n.set(w, { n: (x?.n ?? 0) + 1, at: x && x.at > i.updated ? x.at : i.updated }) }
    return [...n].sort(([, a], [, b]) => b.n - a.n || b.at.localeCompare(a.at))[0][0]
  }
  return [...by.values()].map((list) => ({ who: spelling(list), list })).sort((a, b) => b.list.length - a.list.length || a.who.localeCompare(b.who))
}

/**
 * The issue for a rule: what is new and nobody has. When no issue was ever made
 * of it, all that fails goes in: half a problem would look like the whole one.
 * It remembers this delivery, so the next round follows it by itself.
 */
export function assign(o: { project: Project; delivery: Delivery; findings: readonly StoredIssue[]; round: Round; issues: readonly Issue[]; rule: string; who: string; title: string; due?: string | null; /** Accepted or left for later: it is nobody's job. */ settled?: (f: StoredIssue) => boolean }): Draft {
  const { project: p, delivery: d, round: r, rule } = o, mine = about(o.issues, p, d, streamOf(d), rule), failing = o.findings.filter((f) => f.r === rule && !o.settled?.(f))
  const items = loose(r, mine, newOf(r, rule)), ids = new Set(items.flatMap((x) => (emptyProperty(x) ? [] : x.el?.g || []))), props = new Set(items.map((x) => emptyProperty(x)).filter(Boolean)), texts = items.filter((x) => !emptyProperty(x))
  const isNew = (f: StoredIssue): boolean => { const prop = emptyProperty(f); return prop ? props.has(prop) : f.g ? ids.has(f.g) : texts.some((x) => mask(x.m) === mask(f.m) && (!x.el?.n || x.el.n === ownName(f))) }
  const chosen = mine.length ? failing.filter(isNew) : failing
  return { title: o.title, assignee: o.who, ...(o.due ? { due: o.due } : {}), ...fromRule(p, d, rule, chosen) }
}

// ── What each person gets ─────────────────────────────────────────────────────

/**
 * Which ones are new to this person, and which failed again. New is made in this
 * round, or given to them since this version came; one made from clashes or by
 * hand is of no version, so its date says it. What was in their list when they
 * answered is not new when they are told again. A phone writes its hour without
 * seconds: both are compared by the minute.
 */
export function newsOf(issues: readonly Issue[], p: Project, r: Round, who = ''): Map<string, 'new' | 'back'> {
  const again = new Set(r.proposals.filter((x) => x.done?.what === 'reopened').map((x) => x.guid)), since = p.deliveries.find((d) => d.id === r.id)?.at, minute = (at: string): string => at.slice(0, 16)
  const heard = minute(issues.reduce((m, i) => { const at = saidBy(i, who)?.at ?? ''; return at > m ? at : m }, ''))
  const isNew = (i: Issue): boolean => { const given = givenAt(i); return ((i.origin ? i.origin.deliveryId === r.id : !!since && i.created >= since) || (!!since && given >= since)) && !saidBy(i, who) && minute(given || i.created) > heard }
  return new Map(issues.flatMap((i): Array<[string, 'new' | 'back']> => (again.has(i.guid) ? [[i.guid, 'back']] : isNew(i) ? [[i.guid, 'new']] : [])))
}

/** Every open issue of the project, in all its disciplines: people do not work by file. What was answered to them goes first; the ones nobody has, last. */
export function parcels(o: { project: Project; round: Round; issues: readonly Issue[]; today?: string }): Parcel[] {
  const { project: p, round: r } = o
  return people(o.issues.filter((i) => i.projectId === p.id && isOpen(i))).map(({ who, list }): Parcel => {
    const news = newsOf(list, p, r, who), n = (s: 'new' | 'back'): number => [...news.values()].filter((x) => x === s).length, urgent = byUrgency(o.today ?? localDay()), replied = new Set(list.filter((i) => replyAt(i, who)))
    return { who, issues: [...list].sort((a, b) => Number(replied.has(b)) - Number(replied.has(a)) || urgent(a, b)), fresh: n('new'), back: n('back'), waiting: list.length - news.size, news }
  }).sort((a, b) => Number(!a.who) - Number(!b.who) || a.who.localeCompare(b.who))
}

/** The issue with the GlobalIds of the newest version: the ones it was made with may not be in the file any more. */
export const withNewIds = (i: Issue, renamed: Readonly<Record<string, string>> | undefined): Issue => {
  if (!renamed || !i.elements.some((e) => renamed[e.g])) return i
  const now = (g: string): string => renamed[g] ?? g, seen = new Set<string>()
  return { ...i, elements: i.elements.map((e) => ({ ...e, g: now(e.g) })).filter((e) => !seen.has(e.g) && !!seen.add(e.g)), viewpoints: i.viewpoints.map((v) => (v.componentGuids ? { ...v, componentGuids: [...new Set(v.componentGuids.map(now))] } : v)) }
}

/**
 * What a person gets of an issue: with the identifiers of today and, when this
 * round knows it for sure, only the elements that still fail. Nobody is asked
 * again for the wall they already named.
 */
export function asSent(i: Issue, round: Round | null | undefined): Issue {
  const now = withNewIds(i, round?.renamed), rule = i.origin?.rule
  if (!round || !rule || round.cut) return now
  const mine = round.items.filter((x) => x.rule === rule)
  if (mine.some((x) => x.state === 'unknown')) return now
  const fail = new Set(mine.flatMap((x) => ((x.state === 'new' || x.state === 'same') && x.el?.g ? [x.el.g] : []))), left = now.elements.filter((e) => fail.has(e.g))
  // None of them: it is of the whole file, or it looks fixed and nobody has decided.
  if (!left.length || left.length === now.elements.length) return now
  const out = new Set(now.elements.filter((e) => !fail.has(e.g)).map((e) => e.g))
  return { ...now, elements: left, viewpoints: now.viewpoints.map((v) => (v.componentGuids ? { ...v, componentGuids: v.componentGuids.filter((g) => !out.has(g)) } : v)) }
}

/** Issues of one chain, and the ones written by hand, which are of none. */
export const ofChain = (issues: readonly Issue[], p: Project, stream: string): Issue[] => issues.filter((i) => i.projectId === p.id && (!i.origin || originStream(i.origin, p) === stream))
/** When the version after this one arrived, or null when this is the newest. */
export const until = (p: Project, d: Delivery): string | null => { const c = inStream(p, streamOf(d)); return c[c.findIndex((x) => x.id === d.id) + 1]?.at ?? null }
