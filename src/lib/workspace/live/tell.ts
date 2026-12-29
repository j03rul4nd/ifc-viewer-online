// ─── What this person did that is for somebody else ──────────────────────────
// Read from what they wrote, once it is in the company: who was given something,
// named, answered or asked to look. With no connection nothing is said before it
// is there. The same thing said twice is one (its key), in any computer of theirs.

import { paidApi } from '../../cloud/paid-client'
import type { ApiColleague, ApiNotice, ApiTell } from '../../cloud/together-api'
import type { Issue } from '../issues/model'
import { allIssues } from '../issues/store'
import { loadPerson } from '../projects/gate'
import { onSharing, sharingNow } from '../share/live'
import { loadProjects } from '../projects/store'
import { named, type Message } from '../threads/model'
import type { Thing } from '../links/link'
import type { WorkItem } from '../work/model'
import { loadWork } from '../work/store'
import { placesOf } from '../../evidence/rows'
import { bookingsOf, type Booking } from '../hours/book'
import { NO_PROJECT } from '../work/extra'
import { ME } from '../work/work-all'
import { TALK, talkIn } from './talk'
import { markDone, memberOf, onTogether, togetherNow } from './together'

type People = readonly ApiColleague[]
const called = (people: People): string[] => people.flatMap((p) => p.name?.trim() || [])
const cut = (s: string): string => (s.length > 300 ? `${s.slice(0, 299)}…` : s)
export const issueThing = (i: Issue): Thing => ({ kind: 'issue', project: i.projectId ?? '', id: i.guid })
export const workThing = (w: WorkItem): Thing => ({ kind: w.ask ? 'question' : 'task', project: w.projectId ?? '', id: `t-${w.created}` })

/** Without words, that are of the language of whoever reads it (../../../components/workspace/together/says). */
const hoursSaid = (day: string, was: number, now: number): string => `${day}|${was}|${now}`
export function hoursOf(body: string): { day: string; was: number; now: number } | null { const m = /^(\d{4}-\d{2}-\d{2})\|([\d.]+)\|([\d.]+)$/.exec(body); return m && { day: m[1], was: Number(m[2]), now: Number(m[3]) } }

type Word = Omit<Message, 'does'> & { does?: string }
/** `name`: how this browser calls whoever has the work ('' is nobody of the company). Pure. */
export function tellOf(issues: readonly Issue[], work: readonly WorkItem[], since: string, people: People, me: string, mine: string, all?: { project: string; name: string; said: readonly Message[] }, hours: readonly Booking[] = []): ApiTell[] {
  const out: ApiTell[] = [], own = (s: string): boolean => memberOf(s, people)?.id === me || (!!mine && s.trim().toLowerCase() === mine.trim().toLowerCase())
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
  for (const i of issues) {
    const thing = issueThing(i), title = i.title.slice(0, 200), given = [...i.events].reverse().find((e) => e.what === 'assignee')
    const at = given ? (own(given.by) && !given.file ? given.at : '') : own(i.author) && !i.origin ? i.created : ''
    if (i.assignee && at > since && i.status !== 'closed') say(i.assignee, { kind: 'given', key: `given|${i.guid}|${at}`, thing, title })
    // Whoever gave it hears that it is finished, by the last time that it was.
    const end = [...i.events].reverse().find((e) => e.what === 'status')
    if (end && end.at > since && !end.file && own(end.by) && (i.status === 'resolved' || i.status === 'closed')) for (const p of new Set([given?.by ?? '', i.author])) say(p, { kind: 'done', key: `done|${i.guid}|${end.at}`, thing, title })
    talk(thing, title, i.comments.map((c) => ({ id: c.guid, by: c.by, at: c.at, text: c.text, re: c.in, does: c.does })), [i.assignee, i.author].filter(Boolean), own)
  }
  for (const w of work) {
    const thing = workThing(w), title = w.title.slice(0, 200), isMe = (by: string): boolean => by === ME
    if (w.state !== 'done' && w.author === ME && w.created > since) for (const p of w.assignees) say(p, { kind: 'given', key: `given|${w.created}|${w.created}`, thing, title })
    for (const e of w.events) {
      if (e.at <= since || e.who !== ME) continue
      if (e.what === 'assigned' && e.to && w.assignees.includes(e.to) && w.state !== 'done' && !out.some((o) => o.kind === 'given' && o.thing.id === thing.id && o.to === memberOf(e.to!, people)?.id)) say(e.to, { kind: 'given', key: `given|${w.created}|${e.at}`, thing, title })
      else if (e.what === 'requested' && e.to) say(e.to, { kind: 'look', key: `look|${w.created}|${e.at}`, thing, title })
      else if (e.what === 'state' && e.to === 'review' && w.state === 'review') say(w.author, { kind: 'look', key: `look|${w.created}|${e.at}`, thing, title })
    }
    const end = [...w.events].reverse().find((e) => e.what === 'state')
    if (end && w.state === 'done' && end.at > since && end.who === ME) for (const p of new Set([[...w.events].reverse().find((e) => e.what === 'assigned' && e.to === ME)?.who ?? '', w.author])) say(p, { kind: 'done', key: `done|${w.created}|${end.at}`, thing, title })
    talk(thing, title, w.events.filter((e) => e.what === 'comment').map((e) => ({ id: e.id ?? `${w.created}|${e.at}`, by: e.who, at: e.at, text: e.body ?? '', re: e.re, does: e.does })), [...w.assignees, w.author], isMe)
  }
  if (all?.said.length) talk({ kind: 'project', project: all.project, id: TALK }, all.name.slice(0, 200), all.said, [], own)
  for (const b of hours) {
    const last = b.turns[b.turns.length - 1], was = b.turns.filter((t) => t.at <= since).pop()?.hours ?? 0, home = b.home === NO_PROJECT ? '' : b.home
    if (!last || last.at <= since || !home || own(b.who) || !own(b.by) || last.hours === was) continue
    say(b.who, { kind: 'hours', key: `hours|${last.at}|${b.day}|${b.thing}`.slice(0, 150), thing: b.thing.startsWith('i-') ? { kind: 'issue', project: home, id: b.thing.slice(2) } : b.thing ? { kind: 'task', project: home, id: b.thing } : { kind: 'project', project: home }, title: (b.title || all?.name || '').slice(0, 200), body: hoursSaid(b.day, was, last.hours) })
  }
  return out.filter((t) => t.title.trim())
}

/** Given to me and done, or somebody else has it now: nothing waits any more. */
export function overOf(waits: readonly ApiNotice[], issues: readonly Issue[], work: readonly WorkItem[], me: string, people: People): string[] {
  const mine = (s: string): boolean => s === ME || memberOf(s, people)?.id === me
  return waits.flatMap((n) => {
    if (n.kind !== 'given' && n.kind !== 'look') return []
    const i = n.thing?.kind === 'issue' ? issues.find((x) => x.guid === n.thing!.id) : undefined, w = n.thing?.kind === 'task' || n.thing?.kind === 'question' ? work.find((x) => `t-${x.created}` === n.thing!.id) : undefined
    if (i) return i.status === 'resolved' || i.status === 'closed' || !mine(i.assignee) ? [n.id] : []
    if (w) return w.state === 'done' || (n.kind === 'given' && !w.assignees.some(mine)) ? [n.id] : []
    return []
  })
}

const KEY = 'ifc:workspace-told:v1'
type Told = Record<string, string>
const read = (): Told => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? '{}'); return v && typeof v === 'object' ? v as Told : {} } catch { return {} } }
/** By company: the same project may be in two. */
const keep = (k: string, at: string): void => { try { localStorage.setItem(KEY, JSON.stringify({ ...read(), [k]: at })) } catch { /* no room: it is told again, and told twice is once */ } }

let busy: Promise<void> = Promise.resolve()
async function tellNew(): Promise<void> {
  const t = togetherNow(), s = sharingNow(); if (!t.on) return
  const ids = Object.keys(s.mine).filter((id) => s.how[id]?.now === 'fine'); if (!ids.length) return
  const [all, work, told] = [await allIssues(), loadWork() ?? [], read()], items: ApiTell[] = [], names = new Map(loadProjects().map((p) => [p.id, p.name])), upTo: Array<[string, string]> = []
  for (const id of ids) {
    const k = `${t.company}|${id}`, now = new Date().toISOString()
    // What was there when it was shared is told to nobody.
    if (!told[k]) { keep(k, now); continue }
    const l = tellOf(all.filter((i) => i.projectId === id), work.filter((w) => w.projectId === id), told[k], t.people, t.me, loadPerson(), { project: id, name: names.get(id) ?? '', said: await talkIn(id) }, bookingsOf((await placesOf(id)).rows))
    if (l.length) { items.push(...l); upTo.push([k, now]) }
  }
  // Apart: a server of before does not know the last two, and what it knows is told all the same.
  const late = (x: ApiTell): boolean => x.kind === 'done' || x.kind === 'hours', known = items.filter((x) => !late(x)), more = items.filter(late)
  for (let k = 0; k < known.length; k += 100) if (!(await paidApi.tell(known.slice(k, k + 100))).ok) return
  for (let k = 0; k < more.length; k += 100) { const r = await paidApi.tell(more.slice(k, k + 100)); if (!r.ok && r.error.code !== 'invalid_payload') return }
  for (const [k, at] of upTo) keep(k, at)
  const over = overOf(t.waits, all, work, t.me, t.people); if (over.length) await markDone(over, true)
}
export function startTelling(): () => void {
  let was: unknown = null, waits: unknown = null
  const go = (): void => { busy = busy.then(tellNew).catch((e) => { console.error('tell', e) }) }
  const offs = [onSharing(() => { const { how } = sharingNow(); if (how !== was) { was = how; if (Object.values(how).some((h) => h.now === 'fine')) go() } }), onTogether(() => { const w = togetherNow().waits; if (w !== waits) { waits = w; go() } })]
  return () => offs.forEach((f) => f())
}
