// ─── What somebody says of a project that they cannot change ─────────────────
// Whoever looks and comments does not save the project: the server does not let
// them, because the versions and the decisions of everybody are in it. What they
// say (a comment, a new issue) goes in one part of theirs, that the server names
// with their account. Here it is made, and here it is read: from the part of
// another person only that goes in, whatever else it brings, and signed by them.

import type { ApiSaid } from '../../cloud/paid-client'
import { placesOf } from '../../evidence/rows'
import { talkOf, sayTalk } from '../live/talk'
import { readMessages, type Message } from '../threads/model'
import { MAX_ISSUES, readIssue, type Comment, type Issue } from '../issues/model'
import { changeIssues, getPictures, storedIssues } from '../issues/store'
import { loadPerson } from '../projects/gate'
import { personKey } from '../round-send/person'
import type { WorkEvent, WorkItem } from '../work/model'
import { loadWork, saveWork, WORK_CAME } from '../work/store'

const ME = 'm1', MOST = 5000
/** By what it is about: an issue (its guid), a task (when it was written), or the project. */
export interface SaidPart { v: 1; issues: Issue[]; pictures: Record<string, string>; onIssues: Record<string, Comment[]>; onTasks: Record<string, WorkEvent[]>; talk: Message[] }
/** What the company already has. */
export interface Has { issues: readonly Issue[]; work: readonly WorkItem[]; talk: readonly Message[] }
const is = (a: string, b: string): boolean => personKey(a) === personKey(b)
const some = <T,>(m: Record<string, T[]>): Record<string, T[]> => Object.fromEntries(Object.entries(m).filter(([, l]) => l.length))

/** What this person has said here and the company does not have. Null: nothing. */
export async function saidHere(id: string, has: Has): Promise<SaidPart | null> {
  const me = loadPerson(), all = ((await storedIssues()) ?? []).filter((i) => i.projectId === id), work = (loadWork() ?? []).filter((w) => w.projectId === id), there = new Map(has.issues.map((i) => [i.guid, i])), tasks = new Map(has.work.map((w) => [w.created, w])), told = new Set(has.talk.map((m) => m.id))
  if (!me) return null
  const issues = all.filter((i) => !there.has(i.guid) && is(i.author, me))
  const onIssues = some(Object.fromEntries(all.flatMap((i) => { const t = there.get(i.guid), had = new Set(t?.comments.map((c) => c.guid)); return t ? [[i.guid, i.comments.filter((c) => is(c.by, me) && !had.has(c.guid))]] : [] })))
  const onTasks = some(Object.fromEntries(work.flatMap((w) => { const t = tasks.get(w.created), had = new Set(t?.events.flatMap((e) => (e.what === 'comment' && e.id ? [e.id] : []))); return t ? [[w.created, w.events.filter((e) => e.what === 'comment' && e.who === ME && !!e.id && !had.has(e.id))]] : [] })))
  const talk = talkOf((await placesOf(id)).rows).filter((m) => is(m.by, me) && !told.has(m.id))
  if (!issues.length && !Object.keys(onIssues).length && !Object.keys(onTasks).length && !talk.length) return null
  return { v: 1, issues, pictures: await getPictures(issues.flatMap((i) => i.viewpoints.map((v) => v.guid))), onIssues, onTasks, talk }
}

const str = (x: unknown): x is string => typeof x === 'string'
const list = (x: unknown): unknown[] => (Array.isArray(x) ? x.slice(0, MOST) : [])
const byThing = (x: unknown): Array<[string, unknown[]]> => (x && typeof x === 'object' && !Array.isArray(x) ? Object.entries(x).slice(0, MOST).map(([k, l]) => [k, list(l)]) : [])
/** Their own name when they wrote it another way ("Guille" for Guille Prats), and never the one of somebody else. */
const signed = (by: unknown, name: string): string => (!name ? `${str(by) ? by.trim() : ''} (?)`.trim() : str(by) && by.trim() && (is(by, name) || personKey(name).startsWith(`${personKey(by)} `)) ? by : name)

/**
 * Joined with what is here. Only what their role allowed when they left it: a new issue as it is born (open, without
 * an answer of anybody), and words. Nothing that is here changes, and what was deleted does not come back.
 * True: something of it was not here.
 */
export async function hearSaid(id: string, raw: unknown, from: Pick<ApiSaid, 'name' | 'may' | 'by_me'>, gone: { i: readonly string[]; t: readonly string[] }): Promise<boolean> {
  const p = raw as Partial<SaidPart> | null, name = (from.name ?? '').trim(); if (!p || typeof p !== 'object') return false
  const talks = from.may.includes('comment'), raises = from.may.includes('issue.create'), out = new Set(gone.i), late = new Set(gone.t), who = from.by_me ? loadPerson() || name : name
  const comment = (x: unknown): Comment[] => { const c = x as Comment; return talks && c && [c.guid, c.at, c.by, c.text].every(str) && c.guid ? [{ guid: c.guid, at: c.at, by: signed(c.by, who), text: c.text.slice(0, 5000), ...(str(c.in) ? { in: c.in } : {}), ...(c.does && ['resolve', 'reopen', 'edit', 'withdraw'].includes(c.does) ? { does: c.does } : {}), ...(str(c.viewpointGuid) ? { viewpointGuid: c.viewpointGuid } : {}) }] : [] }
  const born = raises ? list(p.issues).flatMap((x): Issue[] => {
    const i = readIssue(x); if (!i || out.has(i.guid)) return []
    const { said: _, wrote: __, ...rest } = i, by = signed(i.author, who)
    return [{ ...rest, projectId: id, author: by, status: 'open', events: [{ at: i.created, by, what: 'created' }, ...(i.assignee ? [{ at: i.created, by, what: 'assignee' as const, to: i.assignee }] : [])], comments: i.comments.flatMap(comment) }]
  }) : []
  const words = new Map(byThing(p.onIssues).map(([g, l]) => [g, l.flatMap(comment)])), here = new Set(((await storedIssues()) ?? []).map((i) => i.guid)); let fresh = false
  const seen = born.length ? Object.fromEntries(Object.entries((p.pictures ?? {}) as Record<string, unknown>).filter((e): e is [string, string] => str(e[1]) && /^data:image\/(jpeg|png|webp);base64,[\w+/=]+$/.test(e[1]))) : {}
  if (born.some((i) => !here.has(i.guid)) || [...words].some(([g, l]) => l.length && here.has(g)) || born.length) await changeIssues((l, next) => {
    const have = new Map(l.map((i) => [i.guid, i])), used = new Set(l.map((i) => i.n)), more: Issue[] = []
    // Born here already, by another browser that heard it first: what was said in it since then still goes in.
    for (const i of born) if (have.has(i.guid)) words.set(i.guid, [...(words.get(i.guid) ?? []), ...i.comments]); else if (l.length + more.length < MAX_ISSUES) { const n = used.has(i.n) ? next() : i.n; used.add(n); more.push({ ...i, n }) }
    const issues = l.map((i) => { const had = new Set(i.comments.map((c) => c.guid)), add = i.projectId === id ? (words.get(i.guid) ?? []).filter((c) => !had.has(c.guid)) : []; if (!add.length) return i; fresh = true; return { ...i, comments: [...i.comments, ...add], updated: add.reduce((a, c) => (c.at > a ? c.at : a), i.updated) } })
    if (more.length) fresh = true
    return { issues: more.length || fresh ? [...issues, ...more] : l, ...(more.length ? { pictures: seen } : {}) }
  })
  if (!talks) return fresh
  const work = loadWork() ?? [], tasks = new Map(byThing(p.onTasks)); let moved = false
  const next = work.map((w) => {
    const l = w.projectId === id && !late.has(w.created) ? tasks.get(w.created) : undefined; if (!l) return w
    const had = new Set(w.events.map((e) => e.id)), add = l.flatMap((x): WorkEvent[] => { const e = x as WorkEvent; return e && e.what === 'comment' && [e.at, e.id, e.who].every(str) && e.id && !had.has(e.id) ? [{ at: e.at, who: from.by_me ? ME : signed(e.who === ME ? who : e.who, who), what: 'comment', body: str(e.body) ? e.body.slice(0, 5000) : '', id: e.id, ...(str(e.re) ? { re: e.re } : {}), ...(e.does && ['resolve', 'reopen', 'edit', 'withdraw'].includes(e.does) ? { does: e.does } : {}) }] : [] })
    if (!add.length) return w
    moved = true; return { ...w, events: [...w.events, ...add], updated: add.reduce((a, e) => (e.at > a ? e.at : a), w.updated) }
  })
  if (moved && saveWork(next)) { fresh = true; if (typeof dispatchEvent === 'function') dispatchEvent(new Event(WORK_CAME)) }
  const told = new Set(talkOf((await placesOf(id)).rows).map((m) => m.id)), more = readMessages(list(p.talk)).filter((m) => !told.has(m.id)).map((m) => ({ ...m, by: signed(m.by, who) }))
  if (more.length && await sayTalk(id, more)) fresh = true
  return fresh
}
