// ─── What this person did that is for somebody else ──────────────────────────
// Read from what they wrote, once it is in the company: who was given something,
// named, answered or asked to look. With no connection nothing is said before it
// is there. The same thing said twice is one (its key), in any computer of theirs.

import { paidApi } from '../../cloud/paid-client'
import type { ApiColleague, ApiNotice, ApiTell } from '../../cloud/together-api'
import { isOpen, type Issue } from '../issues/model'
import { allIssues } from '../issues/store'
import { loadPerson } from '../projects/gate'
import { onSharing, sharingNow } from '../share/live'
import { holds } from '../share/lost'
import { loadProjects } from '../projects/store'
import { named, type Message } from '../threads/model'
import type { Thing } from '../links/link'
import type { WorkItem } from '../work/model'
import { loadWork } from '../work/store'
import { placesOf } from '../../evidence/rows'
import { bookingsOf, type Booking } from '../hours/book'
import { NO_PROJECT } from '../work/extra'
import { ME } from '../work/work-all'
import { BROUGHT, keep, read, type Brought } from './brought'
import { TALK, talkIn } from './talk'
import { markDone, memberOf, onTogether, togetherNow } from './together'

type People = readonly ApiColleague[]
const called = (people: People): string[] => people.flatMap((p) => p.name?.trim() || [])
/** Written longer ago than this and told now: it was done without net. */
const LATE_MS = 60_000
/**
 * The title that is there is of this person, who wrote it without net over the one of somebody else: the line where that
 * one went, and of whom it was. Null when what is there is of another, or says the same.
 */
function overTitle<E extends { at: string; what: string; was?: string; of?: string }>(l: readonly E[], now: string, own: (x: E) => boolean, by: (x: E) => string, author: string): { e: E; of: string } | null {
  const t = l.filter((x) => x.what === 'title'); let k = t.length
  while (k > 0 && own(t[k - 1])) k--
  const e = t[k]; return e && !e.of && e.was && now.trim() !== e.was.trim() ? { e, of: k ? by(t[k - 1]) : author } : null
}
const cut = (s: string): string => (s.length > 300 ? `${s.slice(0, 299)}…` : s)
export const issueThing = (i: Issue): Thing => ({ kind: 'issue', project: i.projectId ?? '', id: i.guid })
export const workThing = (w: WorkItem): Thing => ({ kind: w.ask ? 'question' : 'task', project: w.projectId ?? '', id: `t-${w.created}` })

/** Without words, that are of the language of whoever reads it (../../../components/workspace/together/says). */
const hoursSaid = (day: string, was: number, now: number): string => `${day}|${was}|${now}`
export function hoursOf(body: string): { day: string; was: number; now: number } | null { const m = /^(\d{4}-\d{2}-\d{2})\|([\d.]+)\|([\d.]+)$/.exec(body); return m && { day: m[1], was: Number(m[2]), now: Number(m[3]) } }

/**
 * All that this person has given and is still to be done, with the moment of the last time that it was given. Read
 * from what there is and not from what is new: a task written before its project was shared, or that got its project
 * later, was given all the same.
 */
export function givenOf(issues: readonly Issue[], work: readonly WorkItem[], people: People, me: string, mine: string): Array<ApiTell & { at: string }> {
  const out: Array<ApiTell & { at: string }> = [], own = (s: string): boolean => memberOf(s, people)?.id === me || (!!mine && s.trim().toLowerCase() === mine.trim().toLowerCase())
  const say = (who: string, x: Omit<ApiTell, 'to' | 'kind'> & { at: string }): void => { const to = memberOf(who, people)?.id; if (to && to !== me && x.title.trim() && !out.some((o) => o.to === to && o.thing.id === x.thing.id)) out.push({ to, kind: 'given', ...x }) }
  for (const i of issues) {
    const given = [...i.events].reverse().find((e) => e.what === 'assignee'), at = given ? (own(given.by) && !given.file ? given.at : '') : own(i.author) && !i.origin ? i.created : ''
    if (i.assignee && at && isOpen(i)) say(i.assignee, { key: `given|${i.guid}|${at}`, thing: issueThing(i), title: i.title.slice(0, 200), at })
  }
  for (const w of work) if (w.state !== 'done') for (const p of w.assignees) {
    const last = [...w.events].reverse().find((e) => e.what === 'assigned' && e.to === p), at = last ? (last.who === ME ? last.at : '') : w.author === ME ? w.created : ''
    if (at) say(p, { key: `given|${w.created}|${at}`, thing: workThing(w), title: w.title.slice(0, 200), at })
  }
  return out
}
/** The hours that were there when this person changed them: the last that somebody else said, however lately, or what this person had already told. */
export const wasBefore = (b: Pick<Booking, 'turns'>, since: string, own: (s: string) => boolean): number => b.turns.filter((t, i) => i < b.turns.length - 1 && (t.at <= since || (!!t.by && !own(t.by)))).pop()?.hours ?? 0
type Word = Omit<Message, 'does'> & { does?: string }
/** `name`: how this browser calls whoever has the work ('' is nobody of the company). Pure. */
export function tellOf(issues: readonly Issue[], work: readonly WorkItem[], since: string, people: People, me: string, mine: string, all?: { project: string; name: string; said: readonly Message[] }, hours: readonly Booking[] = [], /** The last time that this was looked at with everything sent: what was written before it did not wait for any net. */ ran = ''): ApiTell[] {
  const out: ApiTell[] = [], own = (s: string): boolean => memberOf(s, people)?.id === me || (!!mine && s.trim().toLowerCase() === mine.trim().toLowerCase())
  const late = (at: string): boolean => at > since && at > ran && Date.now() - Date.parse(at) > LATE_MS
  const say = (who: string, x: Omit<ApiTell, 'to'>): void => { const to = memberOf(who, people)?.id; if (to && to !== me && !out.some((o) => o.to === to && o.key === x.key)) out.push({ to, ...x }) }
  const talk = (thing: Thing, title: string, l: readonly Word[], has: readonly string[], isMe: (by: string) => boolean): void => {
    for (const m of l) {
      if (m.at <= since || m.does || !m.text.trim() || !isMe(m.by)) continue
      const x = { thing, title, body: cut(m.text) }, at = named(m.text, called(people))
      for (const p of at) say(p, { kind: 'named', key: `named|${m.id}`, ...x })
      // Whoever is in the conversation, or has the thing. Named already is not told twice.
      const thread = m.re ? l.filter((o) => o.id === m.re || o.re === m.re) : l
      for (const p of new Set([...thread.filter((o) => o.at < m.at && !isMe(o.by)).map((o) => o.by), ...has])) if (!at.some((c) => memberOf(c, people)?.id === memberOf(p, people)?.id)) say(p, { kind: 'answer', key: `answer|${m.id}`, ...x })
    }
  }
  for (const { at, ...x } of givenOf(issues, work, people, me, mine)) if (at > since) out.push(x)
  for (const i of issues) {
    const thing = issueThing(i), title = i.title.slice(0, 200), given = [...i.events].reverse().find((e) => e.what === 'assignee')
    // Whoever gave it hears that it is finished, by the last time that it was.
    const end = [...i.events].reverse().find((e) => e.what === 'status')
    if (end && end.at > since && !end.file && own(end.by) && (i.status === 'resolved' || i.status === 'closed')) for (const p of new Set([given?.by ?? '', i.author])) say(p, { kind: 'done', key: `done|${i.guid}|${end.at}`, thing, title })
    // Two wrote at once and one text stayed: whoever wrote the other knows where theirs is.
    for (const e of i.events) if (e.of && !e.seen && e.was && e.at > since && own(e.by) && !holds(e.what === 'title' ? i.title : i.description, e.was)) say(e.of, { kind: 'kept', key: `kept|${i.guid}|${e.at}`, thing, title, body: cut(e.was) })
    const over = overTitle(i.events, i.title, (x) => own(x.by), (x) => x.by, i.author); if (over && late(over.e.at)) say(over.of, { kind: 'kept', key: `kept|${i.guid}|${over.e.at}`, thing, title, body: cut(over.e.was ?? '') })
    talk(thing, title, i.comments.map((c) => ({ id: c.guid, by: c.by, at: c.at, text: c.text, re: c.in, does: c.does })), [i.assignee, i.author].filter(Boolean), own)
  }
  for (const w of work) {
    const thing = workThing(w), title = w.title.slice(0, 200), isMe = (by: string): boolean => by === ME
    for (const e of w.events) {
      if (e.at <= since || e.who !== ME) continue
      if (e.of) { if (!e.seen && e.was && !holds(e.what === 'title' ? w.title : w.body, e.was)) say(e.of, { kind: 'kept', key: `kept|${w.created}|${e.at}`, thing, title, body: cut(e.was) }) }
      else if (e.what === 'requested' && e.to) say(e.to, { kind: 'look', key: `look|${w.created}|${e.at}`, thing, title })
      else if (e.what === 'state' && e.to === 'review' && w.state === 'review') say(w.author, { kind: 'look', key: `look|${w.created}|${e.at}`, thing, title })
    }
    const over = overTitle(w.events, w.title, (x) => isMe(x.who), (x) => x.who, w.author); if (over && late(over.e.at)) say(over.of, { kind: 'kept', key: `kept|${w.created}|${over.e.at}`, thing, title, body: cut(over.e.was ?? '') })
    const end = [...w.events].reverse().find((e) => e.what === 'state')
    if (end && w.state === 'done' && end.at > since && end.who === ME) for (const p of new Set([[...w.events].reverse().find((e) => e.what === 'assigned' && e.to === ME)?.who ?? '', w.author])) say(p, { kind: 'done', key: `done|${w.created}|${end.at}`, thing, title })
    talk(thing, title, w.events.filter((e) => e.what === 'comment').map((e) => ({ id: e.id ?? `${w.created}|${e.at}`, by: e.who, at: e.at, text: e.body ?? '', re: e.re, does: e.does })), [...w.assignees, w.author], isMe)
  }
  if (all?.said.length) talk({ kind: 'project', project: all.project, id: TALK }, all.name.slice(0, 200), all.said, [], own)
  for (const b of hours) {
    const last = b.turns[b.turns.length - 1], was = wasBefore(b, since, own), home = b.home === NO_PROJECT ? '' : b.home
    if (!last || last.at <= since || !home || own(b.who) || !own(b.by) || last.hours === was) continue
    say(b.who, { kind: 'hours', key: `hours|${last.at}|${b.day}|${b.thing}`.slice(0, 150), thing: b.thing.startsWith('i-') ? { kind: 'issue', project: home, id: b.thing.slice(2) } : b.thing ? { kind: 'task', project: home, id: b.thing } : { kind: 'project', project: home }, title: (b.title || all?.name || '').slice(0, 200), body: hoursSaid(b.day, was, last.hours) })
  }
  return out.filter((t) => t.title.trim())
}

/** Given to me and done, or somebody else has it now: nothing waits any more. */
export function overOf(waits: readonly ApiNotice[], issues: readonly Issue[], work: readonly WorkItem[], me: string, people: People): string[] {
  const mine = (s: string): boolean => s === ME || memberOf(s, people)?.id === me
  return waits.flatMap((n) => {
    // Their words are there again: that the other ones stayed is not true any more.
    if (n.kind === 'kept') {
      const at = n.key.split('|').pop(), i = issues.find((x) => x.guid === n.thing?.id), w = work.find((x) => `t-${x.created}` === n.thing?.id), e = (i?.events ?? w?.events ?? []).find((x) => x.at === at && (x.what === 'title' || x.what === 'text' || x.what === 'description') && x.was)
      return e?.was && holds(e.what === 'title' ? (i ?? w)!.title : i ? i.description : w!.body, e.was) ? [n.id] : []
    }
    if (n.kind !== 'given' && n.kind !== 'look') return []
    const i = n.thing?.kind === 'issue' ? issues.find((x) => x.guid === n.thing!.id) : undefined, w = n.thing?.kind === 'task' || n.thing?.kind === 'question' ? work.find((x) => `t-${x.created}` === n.thing!.id) : undefined
    if (i) return i.status === 'resolved' || i.status === 'closed' || !mine(i.assignee) ? [n.id] : []
    if (w) return w.state === 'done' || (n.kind === 'given' && !w.assignees.some(mine)) ? [n.id] : []
    return []
  })
}

const KEY = 'ifc:workspace-told:v1', GIVEN = 'ifc:workspace-given:v1', RAN = 'ifc:workspace-told-ran:v1'
/** Whoever has something in the project: it is in their hands, it is their work, or they talked in it. */
export function inIt(issues: readonly Issue[], work: readonly WorkItem[], people: People, me: string): string[] {
  const names = [...issues.flatMap((i) => [...(isOpen(i) ? [i.assignee] : []), i.author, ...i.comments.map((c) => c.by)]), ...work.flatMap((w) => [...(w.state === 'done' ? [] : w.assignees), w.author, ...w.reviewers.map((r) => r.who), ...w.events.flatMap((e) => (e.what === 'comment' ? [e.who] : []))])]
  return [...new Set([...new Set(names)].flatMap((n) => memberOf(n, people)?.id ?? []))].filter((id) => id !== me)
}

let busy: Promise<void> = Promise.resolve()
async function tellNew(): Promise<void> {
  const t = togetherNow(), s = sharingNow(); if (!t.on) return
  const ids = Object.keys(s.mine).filter((id) => s.how[id]?.now === 'fine' || s.how[id]?.now === 'looks'); if (!ids.length) return
  // The hour is of before looking: what is written while it reads is of the next time.
  const now = new Date().toISOString(), [all, work, told, given, brought] = [await allIssues(), loadWork() ?? [], read<string>(KEY), read<string[]>(GIVEN), read<Brought[]>(BROUGHT)], ran = read<string>(RAN)
  const items: ApiTell[] = [], names = new Map(loadProjects().map((p) => [p.id, p])), then: Array<() => void> = []
  for (const id of ids) {
    const k = `${t.company}|${id}`, p = names.get(id), issues = all.filter((i) => i.projectId === id), tasks = work.filter((w) => w.projectId === id)
    // What was said there before it was shared is told to nobody; what is given and still to be done, always.
    if (!told[k]) keep(KEY, k, now)
    const l = !told[k] ? [] : tellOf(issues, tasks, told[k], t.people, t.me, loadPerson(), { project: id, name: p?.name ?? '', said: await talkIn(id) }, bookingsOf((await placesOf(id)).rows), ran[k]).filter((x) => x.kind !== 'given')
    const gives = givenOf(issues, tasks, t.people, t.me, loadPerson()), had = new Set(given[k] ?? /* Before it was kept by name, only the hour was. */ gives.filter((x) => told[k] && x.at <= told[k]).map((x) => x.key))
    // What could not go to the company is not said to anybody.
    const held = new Set((s.mine[id].held ?? []).map((x) => x.thing)), of = (x: ApiTell): string => (x.thing.kind === 'issue' ? `i|${x.thing.id}` : `t|${(x.thing.id ?? '').slice(2)}`), goes = (x: ApiTell): boolean => !held.has(of(x))
    const there = s.mine[id].was, fresh = gives.filter((x) => !had.has(x.key) && goes(x) && (!there || !!there[of(x)])), went = l.filter((x) => x.kind === 'named' || x.kind === 'answer' || goes(x)), news = (brought[id] ?? []).filter((b) => !there || there[`d|${b.id}`])
    if (went.length) then.push(() => keep(KEY, k, now))
    then.push(() => keep(RAN, k, now))
    if (fresh.length || !given[k]) then.push(() => keep(GIVEN, k, gives.filter((x) => had.has(x.key) || fresh.includes(x)).map((x) => x.key)))
    items.push(...went, ...fresh.map(({ at: _, ...x }) => x))
    if (news.length) {
      for (const to of inIt(issues, tasks, t.people, t.me)) for (const b of news) items.push({ to, kind: 'version', key: `version|${b.id}`, thing: { kind: 'version', project: id, id: b.id }, title: `${b.name} ${b.label}`, body: '' })
      then.push(() => { const rest = (read<Brought[]>(BROUGHT)[id] ?? []).filter((x) => !news.some((b) => b.id === x.id)); keep(BROUGHT, id, rest.length ? rest : undefined) })
    }
  }
  // Apart: a server of before does not know the last ones, and what it knows is told all the same.
  const late = (x: ApiTell): boolean => x.kind === 'done' || x.kind === 'hours' || x.kind === 'kept' || x.kind === 'version', known = items.filter((x) => !late(x)), more = items.filter(late)
  for (let k = 0; k < known.length; k += 100) if (!(await paidApi.tell(known.slice(k, k + 100))).ok) return
  for (let k = 0; k < more.length; k += 100) { const r = await paidApi.tell(more.slice(k, k + 100)); if (!r.ok && r.error.code !== 'invalid_payload') return }
  for (const f of then) f()
  const over = overOf(t.waits, all, work, t.me, t.people); if (over.length) await markDone(over, true)
}
export function startTelling(): () => void {
  let was: unknown = null, waits: unknown = null
  const go = (): void => { busy = busy.then(tellNew).catch((e) => { console.error('tell', e) }) }
  const offs = [onSharing(() => { const { how } = sharingNow(); if (how !== was) { was = how; if (Object.values(how).some((h) => h.now === 'fine' || h.now === 'looks')) go() } }), onTogether(() => { const w = togetherNow().waits; if (w !== waits) { waits = w; go() } })]
  return () => offs.forEach((f) => f())
}
