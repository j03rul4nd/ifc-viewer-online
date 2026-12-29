// ─── The same project in several computers ───────────────────────────────────
// Two people work at the same time and nobody waits: each computer reads what
// the others left, joins it with its own and leaves the result. When two save at
// once the server takes the first (409) and the second reads again, so nothing is
// lost in silence. What is sent is only what is not there yet.

import { paidApi, type ApiPart, type PaidErrorCode, type PaidResult } from '../../cloud/paid-client'
import { loadProjects } from '../projects/store'
import { bring, GONE_PART, goneBlob, goneIn, isGone, joinGone, keepTheirs, NONE, partsOf, takeOut, writtenSince, type Gone, type Ids, type Mine } from './parts'
import { forgetShared, keepShared, sharedOf, type Shared } from './state'
import { agreedOn, differs, joinTwice, shortOf, stillTwice, twiceIn, valuesOf, type FieldName, type Twice, type Values } from './twice'
import type { Issue } from '../issues/model'
import { sayCame } from './came'
import type { WorkItem } from '../work/model'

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
interface Hashed { name: string; ids: Ids; named: ReadonlySet<string>; blobs: Map<string, Blob>; list: ApiPart[]; mine: string; values: Values }
async function hashed(id: string, m: Mine, before?: Readonly<Record<string, string>>): Promise<Hashed> {
  const list: ApiPart[] = []
  for (const [n, b] of m.parts) list.push({ n, h: await hashOf(id, n, b, before), s: b.size })
  list.sort((a, b) => (a.n < b.n ? -1 : 1))
  return { name: m.name, ids: m.ids, named: m.named, values: m.values, blobs: new Map(list.map((p) => [p.h, m.parts.get(p.n)!])), list, mine: await sha(new Blob([list.map((p) => `${p.n} ${p.h}`).join('\n')])) }
}
/** What was there the last time and is not now. */
const goneSince = (was: Ids | undefined, now: Ids): Gone => { const of = (k: keyof Gone): string[] => { const n = new Set(now[k]); return (was?.[k] ?? []).filter((x) => !n.has(x)) }; return was ? { d: of('d'), i: of('i'), p: of('p'), t: of('t') } : NONE }
/** Here now and not the last time: somebody took it out and brought it back, and what was said of it before is not true any more. */
const without = (g: Gone, was: Ids | undefined, now: Ids | undefined): Gone => { if (!was || !now) return g; const of = (k: keyof Gone): string[] => { const had = new Set(was[k] ?? []), here = new Set(now[k]); return g[k].filter((x) => had.has(x) || !here.has(x)) }; return { d: of('d'), i: of('i'), p: of('p'), t: of('t') } }

const lessThe = (ids: Ids, g: Gone): Ids => { const of = (k: keyof Gone): string[] => { const out = new Set(g[k]); return (ids[k] ?? []).filter((x) => !out.has(x)) }; return { ...ids, d: of('d'), i: of('i'), p: of('p'), t: of('t') } }

class Stop extends Error { constructor(readonly why: Ended) { super(why) } }
const why = (c: PaidErrorCode): Ended => (c === 'network' ? 'no-net' : c === 'not_found' ? 'over' : c === 'storage_full' || c === 'quota_exceeded' ? 'no-room' : c === 'forbidden' ? 'looks' : 'failed')
const need = <T>(r: PaidResult<T>): T => { if (!r.ok) throw new Stop(why(r.error.code)); return r.value }
const few = async <T>(l: readonly T[], n: number, f: (x: T) => Promise<void>): Promise<void> => { let k = 0; await Promise.all(Array.from({ length: Math.min(n, l.length) }, async () => { while (k < l.length) await f(l[k++]) })) }

/** The addresses to read last a quarter of an hour; they are asked for many at a time. */
function reader(id: string, all: ReadonlyArray<ApiPart & { url?: string }>, told: Telling): (p: ApiPart) => Promise<Blob> {
  const urls = new Map<string, { url: string; at: number }>(), order = all.map((p) => p.h), total = all.reduce((n, p) => n + p.s, 0) || 1
  let got = 0
  for (const p of all) if (p.url) urls.set(p.h, { url: p.url, at: Date.now() })
  return async (p) => {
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

const remember = async (id: string, org: string, rev: number, withFiles: boolean, parts: readonly ApiPart[], h: Hashed, from: { at: string; by: string | null; byMe: boolean }): Promise<boolean> => {
  const twice = stillTwice((await sharedOf(id))?.twice ?? [], h.values)
  return keepShared({ id, org, rev, withFiles, parts: Object.fromEntries(parts.map((p) => [p.n, p.h])), mine: h.mine, ids: h.ids, was: shortOf(h.values), ...(twice.length ? { twice } : {}), ...from })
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
    const e = i.get(thing)?.events.filter((x) => x.what === (field === 'state' ? 'status' : field === 'who' ? 'assignee' : field)).pop()?.by ?? t.get(thing)?.events.filter((x) => x.what === field).pop()?.who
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
  try { return await alone(id, () => round(id, org, told, look)) } catch (e) {
    // It is not in the company any more: what is here stays, and nothing else is asked about it.
    if (e instanceof Stop && e.why === 'over') await forgetShared(id)
    throw e
  }
})

async function round(id: string, org: string, told: Telling, look: boolean | 'own'): Promise<Ended> {
  for (let turn = 0; turn < 8; turn++) {
    // Several who save at once and try again at once would meet for ever.
    if (turn) await new Promise((r) => setTimeout(r, Math.random() * 150 * 2 ** Math.min(turn, 4)))
    const last = await sharedOf(id), had = last?.org === org ? last : null, here = loadProjects().some((p) => p.id === id)
    // It was here and is not: it was deleted in this browser, and that does not bring it back.
    if (had && !here) { await forgetShared(id); return 'fine' }
    const since = new Date().toISOString()
    // Own work is looked for first: with some, their list is needed whole, and it is asked for once.
    let first = had && here && look ? await partsOf(id, had.withFiles) : null, h = first ? await hashed(id, first, had?.parts) : null
    if (had && here && look && !first) return 'unread'
    const own = !!h && h.mine !== had?.mine
    if (look === 'own' && had && !own) return 'fine'
    const now = need(await paidApi.sharedNow(id, own ? 0 : had?.rev ?? 0)), same = !!had && now.rev === had.rev
    if (same && !look) return 'fine'
    const withFiles = now.same ? had!.withFiles : now.with_files
    if (here && (!first || withFiles !== had?.withFiles)) { first = await partsOf(id, withFiles); if (!first) return 'unread'; h = await hashed(id, first, had?.parts) }
    let dirty = !!h && h.mine !== had?.mine
    const gone = h ? goneSince(had?.ids, h.ids) : NONE
    if (same && !dirty) return 'fine'
    let theirs: ApiPart[] = now.same ? [] : now.parts, all = gone
    if (same) {
      // Sent by this browser or joined here already: their list is what is remembered, and their sizes are not needed to keep them.
      const full = now.same ? need(await paidApi.sharedNow(id, 0)) : now
      if (full.same || full.rev !== now.rev) continue
      theirs = full.parts; all = joinGone(gone, without(await goneIn(theirs, reader(id, theirs, () => undefined)), had?.ids, h!.ids))
    } else if (!now.same) {
      const read = reader(id, theirs, told)
      all = joinGone(gone, without(await goneIn(theirs, read), had?.ids, h?.ids))
      let both: Twice[] = [], came: ReadonlySet<string> = new Set(), brought: Values = new Map(), who = (_: string, __: FieldName): string => ''
      // Asked with what is written at that very moment, and not when this began: somebody may be writing now.
      const agreed = agreedOn(had?.was, (thing, field, mine, theirs) => { both = joinTwice(both, [{ thing, field, mine, theirs, by: who(thing, field), at: since }]) }, had?.sent)
      const r = await bring(theirs, had?.parts ?? {}, read, (issues, work, person, stamps, projects) => {
        came = stamps; brought = valuesOf(issues, work, person, projects)
        who = changedBy(issues, work, person, had && !now.by_me && now.rev === had.rev + 1 ? now.updated_by ?? '' : '')
        if (h && had) both = twiceIn(had.was, h.values, brought, who, since, had.sent)
      }, agreed).catch(async (e: unknown) => { const m = brought.size ? await partsOf(id, withFiles) : null; if (m) await keepWas(id, brought, m.values); throw e })
      await keepTwice(id, both)
      if (r.ok) await keepWas(id, brought)
      if (!r.ok) return r.why === 'no-room' ? 'no-room' : 'unread'
      if (isGone(all)) {
        await takeOut(id, all)
        // It is out, and known from now on: somebody who brings it back before this ends does not see it go again.
        const s = await sharedOf(id); if (s?.ids) await keepShared({ ...s, ids: lessThe(s.ids, all) })
      }
      const after = await partsOf(id, withFiles)
      if (!after) return 'unread'
      if (h && had) sayCame(h.values, after.values)
      h = await hashed(id, after, had?.parts)
      // Written while the rest came in: it is sent now, or nobody would know it is pending.
      if (here && !dirty) dirty = differs(after.values, brought) || await writtenSince(after, theirs, since, came, read)
    }
    const meta = now.same || same ? { at: had!.at, by: had!.by, byMe: had!.byMe } : { at: now.updated_at, by: now.updated_by, byMe: now.by_me }
    if (!dirty) { await remember(id, org, now.rev, withFiles, theirs, h!, meta); return 'fine' }
    const mine = isGone(all) ? { h: await sha(goneBlob(all)), b: goneBlob(all) } : null
    const list = [...h!.list, ...keepTheirs(new Map(h!.list.map((p) => [p.n, p])), theirs, all, h!.named), ...(mine ? [{ n: GONE_PART, h: mine.h, s: mine.b.size }] : [])]
    let unsaid: string[]
    try { unsaid = await send(id, list, new Map([...h!.blobs, ...(mine ? [[mine.h, mine.b] as const] : [])]), told) } catch (e) {
      // What the others left is in: only what is of here waits.
      if (e instanceof Stop && e.why === 'looks') { await remember(id, org, now.rev, withFiles, theirs, h!, meta); return 'looks' }
      throw e
    }
    const before = await sharedOf(id); if (before) await keepShared({ ...before, sent: shortOf(h!.values) })
    const r = await save(id, unsaid, { base: now.rev, name: h!.name, parts: list })
    if (r.ok) { await remember(id, org, r.value.rev, withFiles, list, h!, { at: new Date().toISOString(), by: null, byMe: true }); return 'fine' }
    if (r.error.code !== 'conflict' && r.error.code !== 'parts_missing') throw new Stop(why(r.error.code))
  }
  return 'failed'
}

/** Nobody shares it any more; what is in this browser stays. */
export async function stopSharing(id: string): Promise<Ended> {
  const r = await paidApi.unshare(id)
  if (!r.ok && r.error.code !== 'not_found') return why(r.error.code)
  await forgetShared(id)
  return 'fine'
}
