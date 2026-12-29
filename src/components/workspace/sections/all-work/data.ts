// The one list as a hook: what the stores have now, who is looking, and one way
// to write (lib/workspace/work/{work-all,write}).

import { useTogether } from '../../../../lib/workspace/live/together'
import { dueText as dayText, namedDay } from '../../dates'
import { settle } from './make'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { usePaidLive } from '../../../../hooks/usePaidQuery'
import { mayChange } from '../../../../lib/workspace/live/together'
import { mayText } from '../../together/may'
import { stopsText } from '../../together/Moved'
import { farOf } from '../../together/ShareAsk'
import { useG } from '../../together/strings'
import { paidApi } from '../../../../lib/cloud/paid-client'
import { checksNow } from '../issues/shared'
import { onTold, takeTold } from './tell-work'
import { ANY_PLACE, placesOf, usePlacesTurn } from '../../../../lib/evidence/rows'
import type { Issue } from '../../../../lib/workspace/issues/model'
import { useIssues } from '../../../../lib/workspace/issues/store'
import { loadPerson, personAt, PERSON_EVENT, savePerson } from '../../../../lib/workspace/projects/gate'
import type { Project } from '../../../../lib/workspace/projects/model'
import { loadProjects, useProjects } from '../../../../lib/workspace/projects/store'
import { personKey } from '../../../../lib/workspace/round-send/person'
import { extrasOf, noExtras, NO_PROJECT, type Extras } from '../../../../lib/workspace/work/extra'
import type { Person, WorkItem } from '../../../../lib/workspace/work/model'
import { loadWork } from '../../../../lib/workspace/work/store'
import { counts, deliveryKey, entriesOf, isOpen, issueIn, issueKeyOf, ME, today, tooSoon, workIn, workKeys, type Entry } from '../../../../lib/workspace/work/work-all'
import { erase as eraseAll, erasable } from '../../../../lib/workspace/work/erase'
import { withBehind, type Change, type Undo } from '../../../../lib/workspace/work/write'
import { initials, personOf } from '../../work/roster'
import { wsLocale } from '../../i18n'
import { useWork, type Work } from '../../work/useWork'
import { many, useR } from '../round/strings'
import { chainText } from '../round/words'
import { happenedText } from '../../together/Happened'
import { isOver, lately } from '../../../../lib/workspace/share/happened'
import { homeAt, homeBy } from '../../../../lib/workspace/share/home'
import { sayTaken } from '../../../../lib/workspace/share/taken'
import { useA, type At } from './strings'

const thingOf = (e: Entry): string => { const i = issueIn(e), w = workIn(e); return i ? `i|${i.guid}` : w ? `t|${w.created}` : '' }
export interface Said { text: string; undo?: Undo; /** One more thing that can be done with what was just written. */ next?: { text: string; run: () => void }; bad?: boolean; /** The key of the one thing that was just finished: how long it took is asked beside it. */ took?: string; n: number }
export interface All {
  entries: Entry[]
  /** False until the problems and the rows were read: before that nothing is empty. */
  ready: boolean
  by: ReadonlyMap<string, Entry>
  issues: readonly Issue[]
  projects: Project[]
  extras: Extras
  work: Work
  /** The name of this person, or ''. */
  me: string
  setMe: (s: string) => void
  today: string
  name: (id: string) => string
  /** Who did something at that moment. On one computer "me" has been more than one person. */
  nameAt: (id: string, at: string) => string
  people: Person[]
  /** How many open things each one has, by id. */
  open: ReadonlyMap<string, number>
  /** Writes, and says it with a way back when there is something to say. False: it was not saved, and it is said. */
  act: (list: ReadonlyArray<readonly [Entry, Change]>, text?: string) => Promise<boolean>
  /** Out of the list, with the way back. False: it was not done, and it is said. */
  erase: (list: readonly Entry[]) => Promise<boolean>
  said: Said | null
  say: (text: string, undo?: Undo | null, bad?: boolean, next?: Said['next']) => void
  /** The last thing done here and not undone yet. False: there is nothing. */
  undo: () => boolean
  /** The last thing undone, once more. False: there is nothing. */
  again: () => boolean
  quiet: () => void
  /** What there is now, for what was drawn before the last change. */
  now: { readonly current: All | null }
}

/** What the sample studio left in this browser is not next to real work. A real task has the thousandths of when it was written. */
const SAMPLE_PROJECTS = new Set(['school', 'hospital', 'warehouse'])
export const withoutSamples = (l: readonly WorkItem[], projects: readonly Pick<Project, 'id'>[]): WorkItem[] => {
  const own = new Set(projects.map((p) => p.id))
  return l.filter((i) => !(SAMPLE_PROJECTS.has(i.projectId ?? '') && !own.has(i.projectId!) && /:00\.000Z$/.test(i.created)))
}

/** Null: nothing is read, with the round off. */
export function useExtras(ids: string | null): Extras | null {
  const turn = usePlacesTurn(ANY_PLACE), [x, setX] = useState<Extras | null>(null)
  useEffect(() => {
    if (ids === null) return
    let live = true
    void Promise.all(ids.split('|').map((id) => placesOf(id))).then((l) => { if (live) setX(extrasOf(l.flatMap((p) => p.rows))) }).catch(() => { if (live) setX(noExtras()) })
    return () => { live = false }
  }, [ids, turn])
  return x
}

/** The names of the company, when there is one. */
function useMembers(): string[] {
  const live = usePaidLive(), [names, setNames] = useState<string[]>([])
  useEffect(() => { if (!live) { setNames([]); return } let on = true; void paidApi.members().then((r) => { if (on && r.ok) setNames(r.value.members.flatMap((m) => (m.name?.trim() ? [m.name.trim()] : []))) }); return () => { on = false } }, [live])
  // With no answer, the company as it was the last time: who is a colleague does not depend on the net.
  const { on, people } = useTogether()
  return useMemo(() => [...new Set([...names, ...(on ? people.flatMap((p) => p.name?.trim() || []) : [])])], [names, on, people])
}

export function usePersonName(): [string, (s: string) => void] {
  const [me, setMe] = useState(loadPerson)
  useEffect(() => { const on = (): void => setMe(loadPerson()); addEventListener(PERSON_EVENT, on); addEventListener('storage', on); return () => { removeEventListener(PERSON_EVENT, on); removeEventListener('storage', on) } }, [])
  return [me, savePerson]
}

/** What is asked for by its address: a project, or one thing by its key or its number. */
export interface Asked { project?: string; open?: string | null; n?: number | null }
/** The example is in the lists only while there is nothing else, or when it is what somebody came to see. */
export function exampleAway(projects: readonly Project[], asked: Asked, issues: readonly Issue[], work: readonly WorkItem[]): ReadonlySet<string> {
  const ex = new Set(projects.filter((p) => p.example).map((p) => p.id)), of = (id: string | null | undefined): boolean => !!id && ex.has(id)
  if (!ex.size || ex.size === projects.length || of(asked.project)) return NOBODY
  if (asked.open) { const key = asked.open, d = projects.filter((p) => ex.has(p.id)).some((p) => p.deliveries.some((x) => deliveryKey(x.id) === key)); if (d || issues.some((i) => of(i.projectId) && issueKeyOf(i) === key) || [...workKeys(work)].some(([n, k]) => k === key && of(work.find((w) => w.n === n)?.projectId))) return NOBODY }
  if (asked.n && work.some((w) => w.n === asked.n && of(w.projectId))) return NOBODY
  return ex
}
const NOBODY: ReadonlySet<string> = new Set()

interface Did { list: ReadonlyArray<readonly [Entry, Change]>; text?: string; /** Just before it was written. */ at: string }
/** What was done since this was opened. It is not of one page: whoever goes to a project and comes back can still undo. */
const kept: { past: Undo[]; next: Did[]; did: WeakMap<Undo, Did>; /** The notice that is up: it goes with the person to the next page. */ up?: { said: Said; until: number } } = { past: [], next: [], did: new WeakMap() }
const UP_MS = 12_000
/** Done where it is seen, without a notice: Ctrl+Z still takes it back. */
export const canUndo = (u: Undo): void => { kept.past = [...kept.past, u].slice(-30) }
export const isLast = (u: Undo): boolean => kept.past[kept.past.length - 1] === u
/** It was taken back from its own notice: it is not taken back twice. */
export const wasUndone = (u: Undo): void => { kept.past = kept.past.filter((x) => x !== u) }
/** “Doors” · “Stairs” +3 */
const namesOf = (a: At, list: Did['list']): string => `${list.slice(0, 2).map(([e]) => a('“{{name}}”', { name: e.title })).join(' · ')}${list.length > 2 ? ` +${list.length - 2}` : ''}`

/** What was changed where it is seen. It is said too: a phone has no Ctrl+Z. Only the order of a column goes without words. */
function changeText(a: At, [e, c]: readonly [Entry, Change], project: (id: string) => string): string | undefined {
  const name = c.title ?? e.title
  if (c.title !== undefined) return a('It was called “{{name}}”.', { name: e.title })
  if (c.due !== undefined) return c.due ? a('“{{name}}” is for {{day}}.', { name, day: namedDay(c.due) }) : a('“{{name}}” has no day now.', { name })
  if (c.projectId !== undefined) return a('“{{name}}” is now in {{where}}.', { name, where: project(c.projectId) || a('No project') })
  return Object.keys(c).some((k) => k !== 'rank') ? a('“{{name}}” is changed.', { name }) : undefined
}

/** One that was put before the end of what it waits for: where somebody puts it, it stays, and it is said. */
function soon(by: ReadonlyMap<string, Entry> | undefined, given: Did['list']): Entry | null {
  const [e, c] = given.length === 1 ? given[0] : []
  if (!by || !e || !c || (c.due === undefined && c.start === undefined && !c.after)) return null
  const next: Entry = { ...e, start: c.start ?? e.start, due: c.due ?? e.due, after: c.after ?? e.after }
  return tooSoon(by, next)
}

export function useAll(asked: Asked = {}): All {
  const a = useA(), g = useG(), r = useR(), work = useWork({ sample: false }), every = useIssues(), stored = useProjects(), [me, setMe] = usePersonName(), members = useMembers()
  const away = exampleAway(stored, asked, every ?? NONE, work.items), hidden = [...away].join('|')
  const projects = useMemo(() => (hidden ? stored.filter((p) => !away.has(p.id)) : stored), [stored, hidden]), issues = useMemo(() => (hidden && every ? every.filter((i) => !away.has(i.projectId ?? '')) : every), [every, hidden]) // eslint-disable-line react-hooks/exhaustive-deps
  const extras = useExtras([NO_PROJECT, ...projects.map((p) => p.id)].join('|')), day = today(), [said, setSaid] = useState<Said | null>(() => (kept.up && kept.up.until > Date.now() ? kept.up.said : null)), n = useRef(kept.up?.said.n ?? 0)
  useEffect(() => { if (said?.undo && kept.up?.said !== said) kept.up = { said, until: Date.now() + UP_MS }; else if (!said) kept.up = undefined }, [said])
  const items = useMemo(() => withoutSamples(work.items, stored).filter((i) => !away.has(i.projectId ?? '')), [work.items, stored, hidden]) // eslint-disable-line react-hooks/exhaustive-deps
  const entries = useMemo(() => entriesOf({ issues: issues ?? [], work: items, projects, extras: extras ?? NO_EXTRAS, me, model: (p, d) => chainText(r, p, d) }), [issues, items, projects, extras, me, r])
  const by = useMemo(() => new Map(entries.map((e) => [e.key, e])), [entries])
  const open = useMemo(() => { const m = new Map<string, number>(); for (const e of entries) if (isOpen(e) && counts(e)) for (const w of e.who) m.set(w, (m.get(w) ?? 0) + 1); return m }, [entries])
  const name = useCallback((id: string): string => (id === ME ? me || a('Me') : personOf(id).name), [me, a])
  const nameAt = useCallback((id: string, at: string): string => (id === ME && me && personAt(at)) || name(id), [me, name])
  const people = useMemo(() => {
    const seen = new Map<string, Person>(), put = (id: string): void => { const s = name(id), k = id === ME ? ME : personKey(s); if (s && !seen.has(k) && !(id !== ME && me && k === personKey(me))) seen.set(k, { id, name: s, initials: initials(s) }) }
    for (const e of entries) { e.who.forEach(put); if (e.by && e.by !== ME && 'work' in e.of) put(e.by) }
    for (const r of extras?.room.values() ?? []) put(r.who)
    members.forEach(put); seen.delete(ME)
    return [{ id: ME, name: name(ME), initials: initials(name(ME)) }, ...[...seen.values()].sort((x, y) => x.name.localeCompare(y.name))]
  }, [entries, extras, members, name, me])
  // The notice goes away by itself; what was done can still be undone, one by one, the last one first.
  const say = useCallback((text: string, undo?: Undo | null, bad?: boolean, next?: Said['next']): void => { if (undo) kept.past = [...kept.past, undo].slice(-30); const x: Said = { text, ...(undo ? { undo } : {}), ...(bad ? { bad } : {}), ...(next ? { next } : {}), n: ++n.current }; if (undo) kept.up = { said: x, until: Date.now() + UP_MS }; setSaid(x) }, []), quiet = useCallback(() => setSaid(null), [])
  const undo = useCallback((): boolean => { const u = kept.past.pop(); if (!u) return false; quiet(); const what = kept.did.get(u); void u().then((ok) => { if (ok && what) kept.next.push(what); say(ok ? [a('Undone.'), what && namesOf(a, what.list)].filter(Boolean).join(' ') : a('It was not saved: this browser has no room left.'), null, !ok) }); return true }, [quiet, say, a])
  useEffect(() => { const hear = (): void => { const t = takeTold(); if (t) say(a('“{{name}}” is deleted.', { name: t.name }), t.undo) }; hear(); return onTold(hear) }, [say, a])
  // Two people moved the same thing at once, and the other one was the last: what the notice says is not so any more, and there is nothing to undo.
  useEffect(() => {
    const u = said?.undo, d = u && kept.did.get(u); if (!u || !d?.list.length) return
    if (d.list.every(([e, c]) => { const x = by.get(e.key), own = x && (issueIn(x) ?? workIn(x)), who = own ? homeBy(own) : ''; return !!own && c.projectId !== undefined && Object.keys(c).length === 1 && (own.projectId ?? '') !== c.projectId && homeAt(own) > d.at && !!who && who !== ME && who.trim().toLowerCase() !== me.trim().toLowerCase() })) { wasUndone(u); quiet() }
  }, [said, by, me, quiet])
  /** How each thing that was done is done again, once it was undone. */
  const doing = useRef<((list: Did['list'], text?: string, second?: boolean) => Promise<boolean>) | null>(null), again = useCallback((): boolean => { const d = doing.current && kept.next.pop(); if (!d) return false; void doing.current!(d.list, d.text, true); return true }, [])
  const now = useRef<All | null>(null), commit = work.commit, seen = useRef<{ issues: readonly Issue[]; projects: Project[] }>({ issues: NONE, projects }); seen.current = { issues: issues ?? NONE, projects }
  /** Called done, and the last version still has it: it is said at once, while it can be undone. */
  const doubt = useCallback(async (list: ReadonlyArray<readonly [Entry, Change]>): Promise<string> => {
    const ids = new Set(list.flatMap(([e, c]) => (c.col === 'done' && isOpen(e) ? issueIn(e)?.guid ?? [] : []))), l = ids.size ? seen.current.issues.filter((i) => ids.has(i.guid)) : []
    if (!l.length) return ''
    const checks = await checksNow(l, seen.current.projects).catch(() => null), still = l.flatMap((i) => { const c = checks?.get(i.guid); return c?.state === 'still' ? [c] : [] })
    return !still.length ? '' : l.length === 1 ? a('Careful: {{label}} still has it, {{left}} of {{of}}.', { label: still[0].label, left: still[0].left, of: still[0].of }) : a('Careful: the last version still has {{n}} of them.', { n: still.length })
  }, [a])
  const act = useCallback(async (given: ReadonlyArray<readonly [Entry, Change]>, asSaid?: string, second = false): Promise<boolean> => {
    const free = given.filter(([e]) => mayChange(e.projectId))
    if (free.length < given.length) { if (!free.length) { say(mayText(g, given[0][0].projectId), null, true); return false } given = free; asSaid = undefined }
    // Somebody deleted it while its menu was open here: nothing was changed, and that is what is said.
    const lost = given.filter(([e]) => !now.current?.by.has(e.key) && Date.now() - Date.parse(e.created) > 5000 && !(workIn(e) ? (loadWork() ?? []).some((w) => w.created === workIn(e)!.created) : seen.current.issues.some((i) => i.guid === issueIn(e)?.guid))); if (lost.length === given.length && lost.length) { quiet(); if (!(await sayTaken(lost[0][0].key))) say(a('“{{name}}” is deleted.', { name: lost[0][0].title }), null, true); return false }
    const words = asSaid ?? (given.length === 1 ? changeText(a, given[0], (id) => (seen.current.projects.find((p) => p.id === id) ?? /* made a moment ago */ loadProjects().find((p) => p.id === id))?.name ?? '') : undefined)
    // Finished by somebody else a moment ago, and this is another thing: it says so.
    const it = given.length === 1 && !given[0][1].col ? lately(thingOf(given[0][0]), 'state') : undefined, ended = it && isOver(it.to) ? it : undefined
    // What waits for something that moves, moves too, and it is said by its name.
    const list = withBehind(now.current?.entries ?? [], given), behind = list.slice(given.length), early = soon(now.current?.by, given); let text = [words, behind.length > 0 && a('What waits for it moved too: {{names}}.', { names: `${behind.slice(0, 2).map(([e, c]) => `${a('“{{name}}”', { name: e.title })} (${dayText(c.due ?? e.due)})`).join(' · ')}${behind.length > 2 ? ` +${behind.length - 2}` : ''}` }), ended && happenedText(g, ended), early && a('Careful: it waits for “{{name}}”, which is for {{day}}.', { name: early.title, day: namedDay(early.due) })].filter(Boolean).join(' ') || undefined
    const at = new Date().toISOString(), wrote = await settle(now.current?.entries ?? [], given, { me, commit, work: () => loadWork() ?? [] }, day)
    if (!wrote) { say(a('It was not saved: this browser has no room left.'), null, true); return false }
    // What comes back every week: the next one is written now, and it goes with the same Undo. The notice does not wait for it.
    const { coming, undo } = wrote
    if (!second) kept.next = []
    kept.did.set(undo, { list, text, at })
    const took = !second && list.length === 1 && list[0][1].col === 'done' && isOpen(list[0][0]) ? { took: list[0][0].key } : {}
    // Given to somebody who cannot see it: said at once, with the way.
    const far = given.map(([e, c]) => (c.who?.length ? farOf(g, c.projectId ?? e.projectId, c.who.filter((x) => x !== ME).map((x) => now.current?.name(x) ?? x)) : null)).find(Boolean), more = far?.next ? { next: far.next } : {}; if (far && text) text += ` ${far.text}`
    if (text && !far && given.length === 1 && given[0][1].projectId !== undefined) text = [text, stopsText(g, issueIn(given[0][0]), workIn(given[0][0]), given[0][1].projectId, true)].filter(Boolean).join(' ')
    if (text) { kept.past = [...kept.past, undo].slice(-30); setSaid({ text, undo, ...took, ...more, n: ++n.current }) } else kept.past = [...kept.past, undo].slice(-30)
    // It reads what each version was found to have: the notice does not wait for it.
    const n0 = n.current; void Promise.all([coming, doubt(list)]).then(([next, still]) => {
      const d = [next.length === 1 ? a('The next one is for {{day}}.', { day: dayText(next[0].due) }) : next.length ? a('{{n}} come back: the next ones are written.', { n: next.length }) : '', still].filter(Boolean).join(' ')
      if (d && n.current === n0) setSaid({ text: [text, d].filter(Boolean).join(' '), undo, ...took, ...more, n: ++n.current })
    })
    return true
  }, [me, commit, say, a, g, doubt, day]); doing.current = act
  const erase = useCallback(async (list: readonly Entry[]): Promise<boolean> => {
    const locked = list.find((e) => !mayChange(e.projectId)); if (locked) { say(mayText(g, locked.projectId), null, true); return false }
    const l = list.filter(erasable), stay = list.length - l.length, rest = stay ? ` ${many(a('{{n}} stays as it is: a version is deleted in its project./{{n}} stay as they are: a version is deleted in its project.'), stay, wsLocale())}` : ''
    if (!l.length) { say(rest.trim()); return false }
    const undo = await eraseAll(l, { me, commit, work: () => loadWork() ?? [] })
    if (!undo) { say(a('It was not saved: this browser has no room left.'), null, true); return false }
    kept.next = []; say((l.length === 1 ? a('“{{name}}” is deleted.', { name: l[0].title }) : many(a('{{n}} is deleted./{{n}} are deleted.'), l.length, wsLocale())) + rest, undo); return true
  }, [me, commit, say, a, g])
  const all: All = { entries, ready: issues !== null && extras !== null, by, issues: issues ?? NONE, projects, extras: extras ?? NO_EXTRAS, work, me, setMe, today: day, name, nameAt, people, open, act, erase, said, say, quiet, undo, again, now }
  now.current = all
  return all
}
const NONE: Issue[] = [], NO_EXTRAS = noExtras()
