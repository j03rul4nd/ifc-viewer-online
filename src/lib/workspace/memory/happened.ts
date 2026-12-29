// ─── Everything that happened, by its day ────────────────────────────────────
// Pure. One reader for each kind. The day of a thing is the one it is about, and
// not the one it was saved; when it came later, that is said too. What somebody
// took back since is not here.

import { whenOf } from '../../evidence/facts'
import { chainsOf } from '../../evidence/revisions'
import { routesOf, type Walked } from '../../evidence/route'
import { isScanFile } from '../../evidence/scan'
import { isDay } from '../../evidence/sets'
import { spotsOf } from '../../evidence/spots'
import type { Over, Proof } from '../../evidence/types'
import { liveOf } from '../decide/line'
import type { Decision } from '../decide/types'
import { asideOf, isOpen, type Issue } from '../issues/model'
import { decidedBy, isOption, official } from '../projects/lines'
import { streamOf, type Delivery } from '../projects/model'
import { builtLines, type BuiltLine } from '../round-built/said'
import { dayOfIn, EVERY, type Kind, type Memory } from './data'

export type Turn = 'opened' | 'closed' | 'reopened'
interface Base { id: string; day: string; /** To put in order the ones of the same kind in one day. */ at: string; /** The day it was brought or written, when it was later. */ brought?: string }
export type Thing = Base & (
  | { kind: 'version'; stream: string; d: Delivery }
  | { kind: 'removed'; was: 'version' | 'issue'; label: string; by: string }
  | { kind: 'built'; line: BuiltLine }
  | { kind: 'walk'; walk: Walked }
  | { kind: 'photo'; p: Proof }
  | { kind: 'document'; p: Proof }
  | { kind: 'scan'; p: Pick<Proof, 'id' | 'name'>; o?: Over }
  | { kind: 'plan'; o: Over; /** Nobody said since when it counts: its day is the one it was brought. */ guess: boolean }
  | { kind: 'issue'; i: Issue; was: Turn; by: string; /** Of an option that does not count: it is not work of the project. */ aside?: true }
  | { kind: 'decision'; line: Decision })
export interface Loose { kind: Kind; id: string; name: string; /** The one it says, when it has not come yet. */ day?: string }

export interface Happened {
  /** The oldest day first; in one day, by kind and then by hour. */
  things: Thing[]
  /** With no date: they are on no day. */
  undated: Loose[]
  /** Dated after today: a clock that is wrong. */
  ahead: Loose[]
  /** What could not be read. */
  unread: Kind[]
}

/** Open and closed, one after another, as its log says. */
export function turnsOf(i: Issue): Array<{ was: Turn; at: string; by: string }> {
  const out: Array<{ was: Turn; at: string; by: string }> = [{ was: 'opened', at: i.created, by: i.author }]
  let open = true
  for (const e of i.events) {
    if (e.what !== 'status' || !e.to) continue
    const now = e.to === 'open' || e.to === 'in_progress'
    if (now !== open) out.push({ was: now ? 'reopened' : 'closed', at: e.at, by: e.by })
    open = now
  }
  return out
}
export const issuesIn = (m: Memory): Issue[] => (m.issues ?? []).filter((i) => i.projectId === m.project.id)

/** The days a file was attached to (../../evidence/spots.ts). */
const daysSaid = (p: Proof): string[] => spotsOf(p).flatMap((x) => (x.to === 'day' ? [x.id] : []))

/** The sheets that are laid, each one with its versions. A scan is not a plan. */
export function sheetsOf(m: Memory): { plans: Over[][]; scans: Over[] } {
  const names = new Map((m.papers ?? []).map((p) => [p.id, p])), isScan = (o: Over): boolean => names.get(o.proof)?.kind === 'scan' || isScanFile({ name: names.get(o.proof)?.name ?? o.name }), over = m.map?.over ?? []
  return { plans: chainsOf(over.filter((o) => !isScan(o))), scans: over.filter(isScan) }
}

export function happened(m: Memory): Happened {
  const dayOf = dayOfIn(m), things: Thing[] = [], undated: Loose[] = [], ahead: Loose[] = [], unread = new Set<Kind>()
  /** `day`: null when nobody knows it. `came`: the instant it was brought or written. */
  const put = (t: Thing extends infer T ? (T extends Thing ? Omit<T, 'day' | 'brought'> : never) : never, name: string, day: string | null | undefined, came?: string): void => {
    if (!isDay(day)) { undated.push({ kind: t.kind, id: t.id, name }); return }
    if (day > m.today) { ahead.push({ kind: t.kind, id: t.id, name, day }); return }
    const brought = came ? dayOf(came) : ''
    things.push({ ...t, day, ...(brought > day ? { brought } : {}) } as Thing)
  }

  for (const d of official(m.project)) put({ kind: 'version', id: d.id, at: d.at, stream: streamOf(d), d }, d.label, dayOf(d.at))

  for (const x of m.removed ?? []) if (x.projectId === m.project.id && (x.type === 'version_deleted' || x.type === 'issue_deleted')) put({ kind: 'removed', id: `${x.at}|${x.label ?? ''}`, at: x.at, was: x.type === 'issue_deleted' ? 'issue' : 'version', label: x.label ?? '', by: x.by }, x.label ?? '', dayOf(x.at))

  const walks = m.rows ? routesOf(m.rows) : [], walked = new Set(walks.flatMap((w) => w.shots.map((s) => s.proof))), added = new Map((m.proofs ?? []).map((p) => [p.id, p.addedAt]))
  if (m.rows) {
    for (const line of builtLines(m.rows)) put({ kind: 'built', id: line.row, at: line.at, line }, line.row, line.day, line.at)
    for (const walk of walks) put({ kind: 'walk', id: walk.id, at: walk.id, walk }, walk.name, walk.day, walk.shots.map((s) => added.get(s.proof) ?? '').sort()[0])
  } else for (const k of ['built', 'walk'] as const) unread.add(k)

  if (m.proofs) {
    // The pictures of a walk are the walk.
    for (const p of m.proofs) if (!walked.has(p.id)) { const w = whenOf(p)?.value; put({ kind: 'photo', id: p.id, at: w ?? '', p }, p.name, w?.slice(0, 10) ?? daysSaid(p)[0], p.addedAt) }
  } else unread.add('photo')

  if (m.papers) {
    const { plans, scans } = sheetsOf(m), laid = new Set([...plans.flat(), ...scans].map((o) => o.proof)), papers = new Map(m.papers.map((p) => [p.id, p]))
    for (const o of scans) { const p = papers.get(o.proof), w = o.since ?? (p && whenOf(p)?.value.slice(0, 10)); put({ kind: 'scan', id: o.id, at: o.at, p: p ?? { id: o.proof, name: o.name }, o }, o.name, w, o.at) }
    for (const o of plans.flat()) put({ kind: 'plan', id: o.id, at: o.at, o, guess: !o.since }, o.name, o.since ?? dayOf(o.at), o.at)
    for (const p of m.papers) if (!laid.has(p.id)) { const w = whenOf(p)?.value, days = daysSaid(p)
      // Attached to a day it is of that day; attached to a wall and to no day, it has its place, and nobody is told that it is missing one.
      if (p.kind === 'document' && !isScanFile(p) && spotsOf(p).length) { for (const d of days) put({ kind: 'document', id: p.id, at: '', p }, p.name, d, p.addedAt); if (days.length || !w) continue }
      /* A scan that somebody took off the plan has nowhere to be given its day. */ if (!w && (p.kind === 'scan' || isScanFile(p))) continue; put({ kind: p.kind === 'scan' || isScanFile(p) ? 'scan' as const : 'document' as const, id: p.id, at: w ?? '', p } as Parameters<typeof put>[0], p.name, w?.slice(0, 10), p.addedAt) }
  } else for (const k of ['scan', 'plan', 'document'] as const) unread.add(k)

  if (m.issues) {
    for (const i of issuesIn(m)) for (const [k, t] of turnsOf(i).entries()) put({ kind: 'issue', id: `${i.guid}|${k}`, at: t.at, i, was: t.was, by: t.by, ...(asideOf(i, decidedBy(m.project, dayOf(t.at), dayOf)) ? { aside: true as const } : {}) }, i.title, dayOf(t.at), k ? undefined : i.events.find((e) => e.what === 'imported')?.at)
  } else unread.add('issue')

  // What is tried in an option, and decided about it, is of the option: a day shows the project.
  if (m.log) for (const line of liveOf(m.log).filter((l) => !isOption(l.stream))) put({ kind: 'decision', id: line.id, at: line.at, line }, line.label, dayOf(line.at))
  else unread.add('decision')

  const place = new Map(EVERY.map((k, n) => [k, n]))
  things.sort((a, b) => (a.day !== b.day ? (a.day < b.day ? -1 : 1) : place.get(a.kind)! - place.get(b.kind)! || (a.at !== b.at ? (a.at < b.at ? -1 : 1) : a.id < b.id ? -1 : 1)))
  return { things, undated, ahead, unread: EVERY.filter((k) => unread.has(k)) }
}

/** The days with something of those kinds, the newest first. */
export function daysOf(h: Happened, kinds: readonly Kind[] = EVERY): Array<{ day: string; things: Thing[] }> {
  const by = new Map<string, Thing[]>(), on = new Set(kinds)
  for (const t of h.things) if (on.has(t.kind)) { const l = by.get(t.day); if (l) l.push(t); else by.set(t.day, [t]) }
  return [...by].map(([day, things]) => ({ day, things })).reverse()
}
/** The last day on which something happened. */
export const lastDay = (h: Happened): string | null => h.things[h.things.length - 1]?.day ?? null
/** The days with something before and after that one. */
export function stepFrom(h: Happened, day: string, kinds: readonly Kind[] = EVERY): { before: string | null; after: string | null } {
  const on = new Set(kinds); let before: string | null = null
  for (const t of h.things) { if (!on.has(t.kind)) continue; if (t.day < day) before = t.day; else if (t.day > day) return { before, after: t.day } }
  return { before, after: null }
}
