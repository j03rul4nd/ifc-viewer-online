// ─── The same project in several computers ───────────────────────────────────
// Two people work at the same time and nobody waits: each computer reads what
// the others left, joins it with its own and leaves the result. When two save at
// once the server takes the first (409) and the second reads again, so nothing is
// lost in silence. What is sent is only what is not there yet.

import { paidApi, type ApiMay, type ApiPart, type ApiSaid, type PaidErrorCode, type PaidResult } from '../../cloud/paid-client'
import { loadProjects } from '../projects/store'
import { bring, GONE_PART, goneBlob, goneIn, isGone, joinGone, keepTheirs, NONE, notOut, outSince, partsOf, takeOut, writtenSince, type Ids, type Mine } from './parts'
import { forgetShared, keepShared, sharedOf, type Shared } from './state'
import { agreedOn, differs, joinTwice, shortOf, stillTwice, twiceIn, valuesOf, type Agreed, type FieldName, type Twice, type Values } from './twice'
import type { Issue } from '../issues/model'
import { asLeft, joinOver, oversIn, takeBackOver, type Over } from './over'
import { isWords, keepGone, withBase } from './lost'
import { sayCame } from './came'
import { sayHappened } from './happened'
import { hearSaid, saidHere, type Has } from './said'
import { butOnItsWay, goneFrom, keepIds, lessThe, strayed, without } from './out-of'
import { putBackHere } from './moved'
import { hereAgain } from './taken'
import { notGone } from '../work/bin'
import { backIn, homesOf, sayBack } from './places'
import { wordsOf } from './waits'
import { gunzipSaid, heldIn, saidBlob, whatTheyHave } from './said-part'
import { storedIssues } from '../issues/store'
import { loadPerson } from '../projects/gate'
import type { WorkItem } from '../work/model'
import { loadWork } from '../work/store'

export type Ended = 'fine' | /** Nobody shares it any more. */ 'over' | /** May look and not write. */ 'looks' | /** This browser cannot read all of its own. */ 'unread' | 'no-room' | 'no-net' | 'failed'
export type Telling = (pct: number) => void

const hex = (b: ArrayBuffer): string => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('')
const sha = async (b: Blob): Promise<string> => hex(await crypto.subtle.digest('SHA-256', await b.arrayBuffer()))
/** Files and photos do not change under their name: they are read whole once, and not again on another day. */
const known = new Map<string, string>()
async function hashOf(id: string, name: string, b: Blob, before: Readonly<Record<string, string>> | undefined): Promise<string> {
  const still = /^(files|photos)\//.test(name) ? `${id}|${name}|${b.size}` : '', had = still && (known.get(still) ?? before?.[name])
  if (had) return had
  const h = await sha(b)
  if (still) known.set(still, h)
  return h
}
interface Hashed { name: string; ids: Ids; named: ReadonlySet<string>; blobs: Map<string, Blob>; list: ApiPart[]; mine: string; values: Values; words: Record<string, string>; homes: Record<string, string> }
async function hashed(id: string, m: Mine, before?: Readonly<Record<string, string>>): Promise<Hashed> {
  const list: ApiPart[] = []
  for (const [n, b] of m.parts) list.push({ n, h: await hashOf(id, n, b, before), s: b.size })
  list.sort((a, b) => (a.n < b.n ? -1 : 1))
  return { name: m.name, ids: m.ids, named: m.named, values: m.values, words: m.words, homes: m.homes, blobs: new Map(list.map((p) => [p.h, m.parts.get(p.n)!])), list, mine: await sha(new Blob([list.map((p) => `${p.n} ${p.h}`).join('\n')])) }
}
class Stop extends Error { constructor(readonly why: Ended) { super(why) } }
const why = (c: PaidErrorCode): Ended => (c === 'network' ? 'no-net' : c === 'not_found' ? 'over' : c === 'storage_full' || c === 'quota_exceeded' ? 'no-room' : c === 'forbidden' ? 'looks' : 'failed')
const need = <T>(r: PaidResult<T>): T => { if (!r.ok) throw new Stop(why(r.error.code)); return r.value }
const few = async <T>(l: readonly T[], n: number, f: (x: T) => Promise<void>): Promise<void> => { let k = 0; await Promise.all(Array.from({ length: Math.min(n, l.length) }, async () => { while (k < l.length) await f(l[k++]) })) }

/** The addresses to read last a quarter of an hour; they are asked for many at a time. */
function reader(id: string, all: ReadonlyArray<ApiPart & { url?: string }>, told: Telling): (p: ApiPart) => Promise<Blob> {
  const urls = new Map<string, { url: string; at: number }>(), order = all.map((p) => p.h), total = all.reduce((n, p) => n + p.s, 0) || 1
  let got = 0
  /** The texts that every change touches are looked at more than once. */
  const texts = new Map<string, Blob>()
  for (const p of all) if (p.url) urls.set(p.h, { url: p.url, at: Date.now() })
  return async (p) => {
    const kept = texts.get(p.h); if (kept) return kept
    const u = urls.get(p.h)
    if (!u || Date.now() - u.at > 10 * 60_000) {
      const at = Date.now(), ask = [p.h, ...order.filter((h) => h !== p.h && !urls.has(h)).slice(0, 99)]
      for (const x of need(await paidApi.readParts(id, ask)).parts) urls.set(x.h, { url: x.url, at })
    }
    const url = urls.get(p.h)?.url
    if (!url) throw new Stop('failed')
    const res = await fetch(url).catch(() => null)
    if (!res) throw new Stop('no-net')
    if (!res.ok) throw new Stop('failed')
    const b = await res.blob()
    // What came down is what was sent, or it does not go in.
    if (b.size !== p.s || (await sha(b)) !== p.h) throw new Stop('failed')
    got += p.s; told(Math.min(99, Math.floor((got / total) * 100)))
    if (/^(projects|workspace|site\/.*)\.gz$|^gone\.json$/.test(p.n)) texts.set(p.h, b)
    return b
  }
}

async function send(id: string, parts: readonly ApiPart[], blobs: ReadonlyMap<string, Blob>, told: Telling): Promise<string[]> {
  const unsaid: string[] = [], own = [...new Map(parts.filter((p) => blobs.has(p.h)).map((p) => [p.h, p])).values()], total = own.reduce((n, p) => n + p.s, 0) || 1
  let done = 0
  for (let i = 0; i < own.length; i += 100) {
    const some = own.slice(i, i + 100), put = need(await paidApi.sendParts(id, some)).parts, wanted = new Set(put.map((p) => p.h))
    done += some.reduce((n, p) => n + (wanted.has(p.h) ? 0 : p.s), 0)
    await few(put, 4, async ({ h, url }) => {
      const b = blobs.get(h)!, once = (): Promise<boolean> => fetch(url, { method: 'PUT', body: b }).then((r) => r.ok, () => false)
      if (!(await once()) && !(await once())) throw new Stop('no-net')
      done += b.size; told(Math.min(99, Math.floor((done / total) * 100)))
    })
    // A few are looked for by the save itself: a question less for each change.
    if (own.length <= UNSAID) unsaid.push(...put.map((p) => p.h)); else await said(id, put.map((p) => p.h))
  }
  return unsaid
}
const UNSAID = 20
async function said(id: string, l: readonly string[]): Promise<void> { for (let k = 0; k < l.length; k += 40) { const some = l.slice(k, k + 40); if (need(await paidApi.sentParts(id, some)).there.length < some.length) throw new Stop('failed') } }
async function save(id: string, unsaid: readonly string[], v: Parameters<typeof paidApi.putShared>[1]): Promise<PaidResult<{ rev: number }>> {
  const r = await paidApi.putShared(id, v); if (r.ok || r.error.code !== 'parts_missing' || !unsaid.length) return r
  await said(id, unsaid); return paidApi.putShared(id, v)
}

/** `more.was`: what the company has, when it is not what is here. */
const remember = async (id: string, org: string, rev: number, withFiles: boolean, parts: readonly ApiPart[], h: Hashed, from: { at: string; by: string | null; byMe: boolean }, more: Pick<Shared, 'said' | 'held'> & { was?: Values } = {}): Promise<boolean> => {
  const last = await sharedOf(id), twice = more.held ? [] : stillTwice(last?.twice ?? [], h.values), over = last?.over?.filter((x) => h.values.has(x.thing)) ?? []
  return keepShared({ id, org, rev, withFiles, parts: Object.fromEntries(parts.map((p) => [p.n, p.h])), mine: h.mine, ids: h.ids, homes: h.homes, was: shortOf(more.was ?? h.values), words: h.words, ...(twice.length ? { twice } : {}), ...(over.length ? { over } : {}), ...(more.held ? { held: more.held } : {}), ...(more.said && Object.keys(more.said).length ? { said: more.said } : {}), ...from })
}
/** Said before anything is joined: a tab closed in the middle still knows what to ask. */
async function keepTwice(id: string, l: readonly Twice[]): Promise<void> {
  const s = l.length ? await sharedOf(id) : null
  if (s) await keepShared({ ...s, twice: joinTwice(s.twice ?? [], l) })
}
/**
 * What came is what both agree on from now on, also before this browser has sent its own: with the one of before, the
 * next that comes would look like changed by two. `mine`: only some of it went in; it counts where both say the same.
 */
async function keepWas(id: string, theirs: Values, mine?: Values): Promise<void> {
  const s = await sharedOf(id); if (!s) return
  const now = shortOf(theirs)
  if (mine) for (const [k, t] of Object.entries(now)) { const old = s.was?.[k]?.split('.'), m = shortOf(new Map([[k, mine.get(k) ?? {}]]))[k].split('.'); now[k] = t.split('.').map((h, n) => (h === m[n] ? h : old?.[n] ?? '')).join('.') }
  const { sent: _, ...rest } = s
  await keepShared({ ...rest, was: now, ...(mine && s.sent ? { sent: s.sent } : {}) })
}
/** Moved here from another project before this one was read: it is known, and nobody has brought it back. */
const owed: Array<[string, readonly string[]]> = []
async function keepOwed(): Promise<void> {
  for (let x = owed.shift(); x; x = owed.shift()) { const [id, keys] = x; await alone(id, () => keepIds(id, {}, new Set(keys))) }
}
async function keepOver(id: string, l: readonly Over[]): Promise<void> { const s = await sharedOf(id); if (s) await keepShared({ ...s, over: joinOver(s.over ?? [], l) }) }
export const settleOver = (id: string, thing: string): Promise<void> => alone(id, async () => {
  const s = await sharedOf(id); if (!s?.over) return
  const { over, ...rest } = s, left = over.filter((x) => x.thing !== thing)
  await keepShared({ ...rest, ...(left.length ? { over: left } : {}) })
})
/** Answered, here or in the thing itself. */
export const settleTwice = (id: string, x: Pick<Twice, 'thing' | 'field'>): Promise<void> => alone(id, async () => {
  const s = await sharedOf(id); if (!s?.twice) return
  const { twice, ...rest } = s, left = twice.filter((y) => y.thing !== x.thing || y.field !== x.field)
  await keepShared({ ...rest, ...(left.length ? { twice: left } : {}) })
})
/** Who changed it last there, by its history; what has none is of whoever saved it, when only one did since. */
function changedBy(issues: readonly Issue[], work: readonly WorkItem[], person: string, saved: string) {
  const i = new Map(issues.map((x) => [`i|${x.guid}`, x])), t = new Map(work.map((x) => [`t|${x.created}`, x]))
  return (thing: string, field: FieldName): string => {
    const e = i.get(thing)?.events.filter((x) => x.what === (field === 'state' ? 'status' : field === 'who' ? 'assignee' : field === 'text' ? 'description' : field)).pop()?.by ?? t.get(thing)?.events.filter((x) => x.what === field).pop()?.who
    return e === 'm1' ? person : e ?? saved
  }
}

/** One tab at a time for each project: two would send the same twice. */
async function alone<T>(id: string, f: () => Promise<T>): Promise<T> {
  return typeof navigator !== 'undefined' && navigator.locks ? navigator.locks.request(`ifc-workspace-share-${id}`, f) as Promise<T> : f()
}
const caught = async (f: () => Promise<Ended>): Promise<Ended> => { try { return await f() } catch (e) { if (e instanceof Stop) return e.why; console.error('share', e); return 'failed' } }

/** From this browser to the company for the first time. */
export const share = (id: string, org: string, withFiles: boolean, told: Telling = () => undefined): Promise<Ended> => caught(() => alone(id, async () => {
  const m = await partsOf(id, withFiles)
  if (!m) return 'unread'
  const h = await hashed(id, m)
  const unsaid = await send(id, h.list, h.blobs, told)
  const r = await save(id, unsaid, { base: 0, name: h.name, with_files: withFiles, parts: h.list })
  // Somebody with a copy of the same project shared it a moment ago: this one is joined to it.
  if (!r.ok && r.error.code === 'conflict') { await forgetShared(id); return round(id, org, told, true) }
  await remember(id, org, need(r).rev, withFiles, h.list, h, { at: new Date().toISOString(), by: null, byMe: true })
  return 'fine'
}))

/** A project of the company that is not here, or one that is: read, joined and, when there is work of this browser, left. */
export const sync = (id: string, org: string, told: Telling = () => undefined, /** False: only what the others left, without looking for own work. 'own': only own work, when what the others leave is heard. */ look: boolean | 'own' = true): Promise<Ended> => caught(async () => {
  try { return await alone(id, () => round(id, org, told, look)).finally(keepOwed) } catch (e) {
    // It is not in the company any more: what is here stays, and nothing else is asked about it.
    if (e instanceof Stop && e.why === 'over') await forgetShared(id)
    throw e
  }
})

async function round(id: string, org: string, told: Telling, look: boolean | 'own'): Promise<Ended> {
  for (let turn = 0; turn < 8; turn++) {
    // Several who save at once and try again at once would meet for ever.
    if (turn) await new Promise((r) => setTimeout(r, Math.random() * 150 * 2 ** Math.min(turn, 4)))
    const last = await sharedOf(id), had = last?.org === org ? last : null, here = loadProjects().some((p) => p.id === id), calm: Ended = had?.held?.length ? 'looks' : 'fine'
    // It was here and is not: it was deleted in this browser, and that does not bring it back.
    if (had && !here) { await forgetShared(id); return 'fine' }
    const since = new Date().toISOString()
    // Own work is looked for first: with some, their list is needed whole, and it is asked for once.
    let first = had && here && look ? await partsOf(id, had.withFiles) : null, h = first ? await hashed(id, first, had?.parts) : null
    if (had && here && look && !first) return 'unread'
    const own = !!h && h.mine !== had?.mine
    // Written here again before answering: the question goes on, with these words.
    if (own && had?.twice) {
      const now = await sharedOf(id), l = now?.twice && stillTwice(now.twice, h!.values, 'mine')
      if (now && l && JSON.stringify(l) !== JSON.stringify(now.twice)) {
        await keepShared({ ...now, twice: l })
        // And what they had written first is kept before it goes from the question.
        if (await keepGone(id, l)) { first = await partsOf(id, had.withFiles); if (!first) return 'unread'; h = await hashed(id, first, had.parts) }
      }
    }
    if (look === 'own' && had && !own) return calm
    let now = need(await paidApi.sharedNow(id, own ? 0 : had?.rev ?? 0))
    /** The server says it each time: they may have changed it a moment ago. */
    const may: ApiMay = now.may ?? 'all', same = !!had && now.rev === had.rev, raised = may === 'all' && !!had?.held
    if (same && !look && !raised) return calm
    const withFiles = now.same ? had!.withFiles : now.with_files
    if (here && (!first || withFiles !== had?.withFiles)) { first = await partsOf(id, withFiles); if (!first) return 'unread'; h = await hashed(id, first, had?.parts) }
    // May save it all again: what waited here goes.
    let dirty = raised || (!!h && h.mine !== had?.mine)
    if (same && !dirty) return calm
    if (now.same) { const rev = now.rev; now = need(await paidApi.sharedNow(id, 0)); if (now.same || now.rev !== rev) continue }
    const theirs: ApiPart[] = now.parts, says = now.said ?? [], read = reader(id, [...theirs, ...says.map((x) => ({ n: 'said', h: x.h, s: x.s, url: x.url }))], same ? () => undefined : told)
    const theirGone = await goneIn(theirs, read)
    if (had && h && had.parts[GONE_PART] === theirs.find((p) => p.n === GONE_PART)?.h && await sayBack(id, theirGone, had.ids, loadPerson())) { first = await partsOf(id, withFiles); if (!first) return 'unread'; h = await hashed(id, first, had.parts); dirty = true }
    // Whoever cannot delete does not say that something was deleted.
    const mineGone = h && may === 'all' ? await goneFrom(id, had, h.ids, theirGone) : NONE; if (!mineGone) continue
    let all = joinGone(mineGone, without(theirGone, had?.ids, h?.ids))
    const since2 = outSince(all), mineNow = new Set([...(await storedIssues() ?? []).map((x) => `i|${x.guid}`), ...(loadWork() ?? []).map((x) => `t|${x.created}`)]), skip = (k: string, at: string): boolean => !mineNow.has(k) && at < (since2.get(k) ?? '')
    /** What is out, out of here; and what it takes to other projects. False: nothing of it was here. */
    const leave = async (touched?: ReadonlySet<string>): Promise<void> => {
      for (const x of await takeOut(id, all, touched)) owed.push(x)
      // It is out, and known from now on: somebody who brings it back before this ends does not see it go again.
      const s = await sharedOf(id); if (s?.ids) await keepShared({ ...s, ids: lessThe(s.ids, all) })
    }
    let brought: Values = new Map(), homes: Record<string, string> = {}
    const meta = same ? { at: had!.at, by: had!.by, byMe: had!.byMe } : { at: now.updated_at, by: now.updated_by, byMe: now.by_me }
    // The same one that is joined here already has nothing to bring; of whoever cannot save it, what is here is put again beside what the company has.
    if (!same || may !== 'all') {
      const { by_me, rev, updated_by } = now
      let over: Over[] = [], there = { issues: [] as readonly Issue[], work: [] as readonly WorkItem[], me: '' }
      const before = had?.was && may === 'all' ? { issues: await storedIssues() ?? [], work: loadWork() ?? [], me: loadPerson() } : null
      let both: Twice[] = [], came: ReadonlySet<string> = new Set(), who = (_: string, __: FieldName): string => ''
      // Asked with what is written at that very moment, and not when this began: somebody may be writing now.
      const known = agreedOn(had?.was, (thing, field, mine, theirs) => { both = joinTwice(both, [{ thing, field, mine, theirs, by: who(thing, field), at: since }]) }, had?.sent)
      // Nobody is asked which one stays when only one of the two can.
      const agreed: Agreed | undefined = known && may !== 'all' ? (...x) => { const of = known(...x); return (f) => { const r = of(f); return r === 'both' ? 'theirs' : r } } : known
      const mine = h && new Map(h.list.map((p) => [p.n, p.h]))
      const r = await bring(theirs, had?.parts ?? {}, read, (issues, work, person, stamps, projects) => {
        came = stamps; brought = valuesOf(issues, work, person, projects); homes = homesOf(issues, work)
        who = changedBy(issues, work, person, had && !by_me && rev === had.rev + 1 ? updated_by ?? '' : '')
        there = { issues, work, me: person }; if (before && h) over = oversIn(had!.was, before, there, since)
        if (h && had) both = twiceIn(had.was, h.values, brought, who, since, had.sent)
      }, agreed, (n) => !!had && !!mine?.get(n) && mine.get(n) === had.parts[n], skip).catch(async (e: unknown) => { const m = brought.size ? await partsOf(id, withFiles) : null; if (m) await keepWas(id, brought, m.values); throw e })
      const finished = new Set(over.map((x) => x.thing))
      const asked = may === 'all' ? await withBase(both.filter((x) => !finished.has(x.thing) || isWords(x))) : []
      await keepTwice(id, asked)
      // Now, and not once it is answered: whoever wrote the words that are not there has them, and is told (../live/tell).
      if (r.ok && asked.some(isWords)) { const all = (await sharedOf(id))?.twice ?? asked; await keepGone(id, asked.map((x) => all.find((y) => y.thing === x.thing && y.field === x.field) ?? x)) }
      // Before it is sent, and before what they left counts as agreed: a tab closed here finds it again.
      if (r.ok && over.length) { await keepOver(id, over); if (!await takeBackOver(over, there)) return 'no-room' }
      if (r.ok) await keepWas(id, brought)
      if (!r.ok) return r.why === 'no-room' ? 'no-room' : 'unread'
      // It came to be here after it went out: it is not out. And what is here in another project since later is out of this one.
      const cameNow = new Set([...brought.keys()].filter((k) => k[0] === 'i' || k[0] === 't'))
      all = await butOnItsWay(id, notOut(all, await backIn(id, all)), theirGone)
      if (may === 'all') { const more = await strayed(id, all, homes, cameNow); if (more) { all = more; dirty = true } }
      await keepIds(id, homes, cameNow)
      if (isGone(all)) { const mine = shortOf(h?.values ?? new Map()); await leave(had?.was && new Set(Object.keys(mine).filter((k) => had.was![k] !== undefined && had.was![k] !== mine[k]))) }
      const fresh = [...cameNow].filter((k) => !had?.ids[k[0] as 'i' | 't']?.includes(k.slice(2)) && !all[k[0] as 'i' | 't'].includes(k.slice(2)))
      // Out of the project in this browser, and there again: somebody has put it back, and it is of everybody once more.
      if (had && may === 'all') await putBackHere(id, h?.name ?? '', fresh, now.by_me ? '' : now.updated_by ?? '', before)
      await hereAgain(id, h?.name ?? '', cameNow).catch((e: unknown) => { console.error('back', e) })
      await notGone(cameNow)
      let heard = false
      for (const x of says) if (had?.said?.[x.user] !== x.h) heard = await hearSaid(id, await gunzipSaid(await read({ n: 'said', h: x.h, s: x.s })), x, all) || heard
      const after = await partsOf(id, withFiles)
      if (!after) return 'unread'
      if (h && had) { const seen = asLeft(h.values, after.values, over); sayCame(seen, after.values); sayHappened(seen, after.values, who, loadPerson()) }
      h = await hashed(id, after, had?.parts)
      if (may !== 'all') return await onlySays(id, org, may, now, theirs, says, read, h, brought, withFiles, meta, told)
      // Written while the rest came in: it is sent now, or nobody would know it is pending.
      // Taken out here, written in, and put back by somebody else: what was written meanwhile is not there yet.
      if (here && !dirty && fresh.length) { const has = wordsOf(id, there.issues, there.work, []); dirty = fresh.some((k) => after.words[k] !== has[k]) }
      if (heard || (here && !dirty)) dirty = dirty || heard || differs(after.values, brought) || await writtenSince(after, theirs, since, came, read)
    }
    else {
      all = notOut(all, await backIn(id, all))
      // Nothing new there, and here something that is not in it any more: it came by another project, late.
      const out = outSince(all); if (h && h.ids.i.some((x) => out.has(`i|${x}`)) || h?.ids.t.some((x) => out.has(`t|${x}`))) { await leave(); const after = await partsOf(id, withFiles); if (!after) return 'unread'; h = await hashed(id, after, had?.parts); dirty = h.mine !== had?.mine }
    }
    const said = Object.fromEntries(says.map((x) => [x.user, x.h]))
    if (!dirty) { await remember(id, org, now.rev, withFiles, theirs, h!, meta, { said }); return 'fine' }
    const out = isGone(all) ? { h: await sha(goneBlob(all)), b: goneBlob(all) } : null
    const list = [...h!.list, ...keepTheirs(new Map(h!.list.map((p) => [p.n, p])), theirs, all, h!.named), ...(out ? [{ n: GONE_PART, h: out.h, s: out.b.size }] : [])]
    let unsaid: string[]
    // They changed what this person may do just now: it is looked at again, as what they are.
    try { unsaid = await send(id, list, new Map([...h!.blobs, ...(out ? [[out.h, out.b] as const] : [])]), told) } catch (e) { if (e instanceof Stop && e.why === 'looks') continue; throw e }
    const before = await sharedOf(id); if (before) await keepShared({ ...before, sent: shortOf(h!.values) })
    const r = await save(id, unsaid, { base: now.rev, name: h!.name, parts: list })
    if (r.ok) { await remember(id, org, r.value.rev, withFiles, list, h!, { at: new Date().toISOString(), by: null, byMe: true }, { said }); return 'fine' }
    if (!['conflict', 'parts_missing', 'forbidden'].includes(r.error.code)) throw new Stop(why(r.error.code))
  }
  return 'failed'
}

/** The end of ./round for whoever cannot save the project: their words go in their own part, and what cannot go is remembered by its name, to say it. */
async function onlySays(id: string, org: string, may: ApiMay, now: { rev: number }, theirs: readonly ApiPart[], says: readonly ApiSaid[], read: (p: ApiPart) => Promise<Blob>, h: Hashed, brought: Values, withFiles: boolean, meta: { at: string; by: string | null; byMe: boolean }, told: Telling): Promise<Ended> {
  const has: Has = await whatTheyHave(id, theirs, read), words = await saidHere(id, has), mine = may === 'say' ? words : null, was = says.find((x) => x.by_me)
  let rev = now.rev
  if (mine) {
    const b = saidBlob(mine), p = { n: 'said', h: await sha(b), s: b.size }
    if (p.h !== was?.h) {
      const unsaid = await send(id, [p], new Map([[p.h, b]]), told), put = await paidApi.putSaid(id, { h: p.h, s: p.s })
      rev = need(put.ok || put.error.code !== 'parts_missing' ? put : (await said(id, unsaid), await paidApi.putSaid(id, { h: p.h, s: p.s }))).rev
    }
  } else if (was && may === 'say') rev = need(await paidApi.putSaid(id, { none: true })).rev
  const issues = new Map(((await storedIssues()) ?? []).map((i) => [i.guid, i])), work = new Map((loadWork() ?? []).map((w) => [w.created, w])), project = loadProjects().find((x) => x.id === id), me = loadPerson().trim().toLowerCase()
  const goes = new Set(h.values.size ? [...h.values.keys()].filter((k) => k[0] === 'i' && !brought.has(k) && (mine?.issues.some((i) => `i|${i.guid}` === k) || issues.get(k.slice(2))?.author.trim().toLowerCase() !== me)) : [])
  const title = (k: string): string | null => { const x = k.slice(2); return k[0] === 'i' ? issues.get(x)?.title ?? null : k[0] === 't' ? work.get(x)?.title ?? null : k[0] === 'd' ? project?.deliveries.find((d) => d.id === x)?.label ?? null : project?.name ?? null }, held = heldIn(h.values, brought, goes, title)
  // Words of whoever may only look now: they were written when they still could.
  if (words && !mine) for (const k of [...words.issues.map((i) => `i|${i.guid}`), ...Object.keys(words.onIssues).map((g) => `i|${g}`), ...Object.keys(words.onTasks).map((c) => `t|${c}`), ...(words.talk.length ? [`p|${id}`] : [])]) if (!held.some((x) => x.thing === k)) held.push({ thing: k, title: title(k) ?? '' })
  // Somebody saved between the two: that one is still to be read.
  await remember(id, org, rev === now.rev + 1 ? rev : now.rev, withFiles, theirs, h, meta, { was: brought, held, said: Object.fromEntries(says.map((x) => [x.user, x.h])) })
  return held.length ? 'looks' : 'fine'
}

/** Nobody shares it any more; what is in this browser stays. */
export async function stopSharing(id: string): Promise<Ended> {
  const r = await paidApi.unshare(id)
  if (!r.ok && r.error.code !== 'not_found') return why(r.error.code)
  await forgetShared(id)
  return 'fine'
}
