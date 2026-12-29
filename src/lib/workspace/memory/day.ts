// ─── How the whole project was on a day ──────────────────────────────────────
// Pure. What is known today of that day, which is not what the screen showed
// then: a photo of the 12th that was brought on the 20th is of the 12th.

import { validOn, type Valid } from '../../evidence/revisions'
import { readSets, setAt } from '../../evidence/sets'
import type { Over } from '../../evidence/types'
import { asOf, countedIn, isOpen, type Issue } from '../issues/model'
import { decidedBy, officialStreams } from '../projects/lines'
import type { Delivery } from '../projects/model'
import { builtLines, builtOf, type BuiltLine, type BuiltOne } from '../round-built/said'
import { dayOfIn, daysFrom, LAST_PHOTO_DAYS, floorOfPhoto, type FloorName, type Kind, type Memory } from './data'
import { happened, issuesIn, sheetsOf, turnsOf, type Happened, type Thing } from './happened'

/** A version that is not in the project any more. '' when nobody wrote its name. */
export interface Gone { id: string; label: string }
export interface ModelOn { stream: string; /** The last one that had arrived. Null: none yet. */ d: Delivery | null; /** Deleted since, and something of before that day still names them: they came after `d`. */ gone: Gone[] }
export interface FloorOn { key: string; name: string; /** Day of its last photo until then, and how many days ago it was. */ last: string; ago: number }

/** Null in a part: it could not be read. */
export interface DayState {
  day: string
  /** Of that day, by kind. */
  things: Thing[]
  models: ModelOn[]
  /** Of each sheet, the version that counted. `before`: none did yet. */
  plans: Valid[] | null
  /** What had been said to be built. `of` by the id of each piece in the version it was said on: whoever has the models follows them. */
  built: { lines: BuiltLine[]; of: Map<string, BuiltOne> } | null
  /** `unsure`: closed, and nobody knows since when. They are in `closed` too. */
  issues: { open: Issue[]; closed: Issue[]; unsure: Issue[]; /** Of an option that did not count that day, open or closed: they are in none of the others. */ aside: Issue[] } | null
  /** The floors that had had some photo. */
  floors: FloorOn[] | null
  /** Of them, the ones with work and without photos for days. */
  gaps: FloorOn[] | null
  unread: Kind[]
}

/** The versions that something names and are not in the project, with the day from which it is known that they were there. */
function goneOf(m: Memory): Array<Gone & { stream: string; since: string }> {
  const here = new Set(m.project.deliveries.map((d) => d.id)), dayOf = dayOfIn(m), by = new Map<string, Gone & { stream: string; since: string }>()
  const name = (id: string | null | undefined, stream: string, label: string, since: string): void => {
    if (!id || !since || here.has(id)) return
    const had = by.get(id); by.set(id, { id, stream, label: had?.label || label, since: had && had.since < since ? had.since : since })
  }
  for (const l of m.log ?? []) name(l.deliveryId, l.stream, l.label, dayOf(l.at))
  for (const i of issuesIn(m)) if (i.origin) name(i.origin.deliveryId, i.origin.stream ?? '', i.origin.label, dayOf(i.created))
  for (const l of builtLines(m.rows ?? [])) name(l.d, l.s, '', dayOf(l.at))
  for (const s of readSets(m.rows ?? [])) for (const x of s.sides) name(x.delivery, x.stream, '', s.day)
  return [...by.values()].sort((a, b) => (a.since < b.since ? -1 : a.since > b.since ? 1 : a.id < b.id ? -1 : 1))
}

function modelsOn(m: Memory, day: string): ModelOn[] {
  const dayOf = dayOfIn(m), gone = goneOf(m), out: ModelOn[] = setAt(m.project, day, dayOf).map((x) => ({ ...x, gone: [] })), official = new Set(officialStreams(m.project))
  for (const { stream, since, ...g } of gone) {
    if (since > day) continue
    const at = out.find((x) => x.stream === stream)
    // One that came after it took its place, though it is not known when it had come.
    if (at) { if (!at.d || dayOf(at.d.at) <= since) at.gone.push(g) } else if (!official.has(stream) && !stream.includes('~')) out.push({ stream, d: null, gone: [g] })
  }
  return out
}

/** As it was at the end of that day. Null: it did not exist yet. */
export function issueOn(i: Issue, day: string, dayOf: (iso: string) => string): Issue | null {
  if (dayOf(i.created) > day) return null
  const next = i.events.filter((e) => dayOf(e.at) > day).map((e) => e.at).sort()[0]
  return asOf(i, next && next > i.created ? next : '9999')
}

/** One that counts from a day that a person said does not count before it, though there are others without a date. */
function planOn(chain: readonly Over[], day: string, dayOf: (iso: string) => string): Valid {
  const mine = new Map(chain.map((o) => [o.id, o])), v = validOn(chain.map((o) => (o.since ? o : { ...o, at: dayOf(o.at) })), day), o = mine.get(v.o.id)!
  return { o, who: mine.get(v.who.id)!, doubt: o.since && o.since > day ? 'before' : v.doubt }
}

/** Of each floor, the last day with a photo or a walk. */
function floorsOn(m: Memory, h: Happened, day: string): FloorOn[] {
  const last = new Map<string, { name: string; day: string }>()
  const see = (f: FloorName | null, on: string): void => { if (f) last.set(f.key, { name: f.name, day: on }) }
  for (const t of h.things) {
    if (t.day > day) break
    if (t.kind === 'photo') see(floorOfPhoto(m, t.p), t.day)
    else if (t.kind === 'walk') for (const level of new Set(t.walk.legs.flatMap((l) => l.level ?? []))) see(m.floorOf(level, level), t.day)
  }
  return [...last].map(([key, x]) => ({ key, name: x.name, last: x.day, ago: daysFrom(x.day, day) })).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
}

export function onDay(m: Memory, day: string, h: Happened = happened(m)): DayState {
  const dayOf = dayOfIn(m), floors = m.proofs && m.rows ? floorsOn(m, h, day) : null, lines = m.rows ? builtLines(m.rows).filter((l) => l.day <= day) : []
  const all = m.issues && countedIn(issuesIn(m).flatMap((i) => issueOn(i, day, dayOf) ?? []), [decidedBy(m.project, day, dayOf)]), issues = all?.ours
  const closed = issues?.filter((i) => !isOpen(i)) ?? []
  return {
    day, unread: h.unread, things: h.things.filter((t) => t.day === day), models: modelsOn(m, day),
    plans: m.papers && sheetsOf(m).plans.map((c) => planOn(c, day, dayOf)),
    built: m.rows && { lines, of: builtOf(lines).of },
    issues: all && { open: all.ours.filter(isOpen), closed, unsure: closed.filter((i) => turnsOf(i).length < 2), aside: all.aside },
    floors, gaps: floors && floors.filter((f) => f.ago >= LAST_PHOTO_DAYS && (!!m.half?.has(f.key) || floors.some((x) => x.last > f.last))),
  }
}
