// ─── Passing something to somebody ───────────────────────────────────────────
// It is kept in this browser first and goes from there: with no network it
// waits, it goes by itself when there is, and closing the tab loses nothing.
// Its id is made here, so one that was cut in the middle is sent again whole
// and is the same one.

import { useSyncExternalStore } from 'react'
import { paidApi, type PaidErrorCode } from '../../cloud/paid-client'
import type { ApiPassFile } from '../../cloud/together-api'
import type { Thing } from '../links/link'
import { outOf } from '../share/confirmed'
import { sharingNow } from '../share/live'
import { readTogether, togetherNow } from '../live/together'
import { startBack } from './back'

export interface Passed { thing: Thing; title: string }
export interface Pass { id: string; /** Company. */ org: string; to: string[]; note: string; things: Passed[]; files: Array<{ n: string; h: string; blob: Blob }>; at: number }
export type State = { is: 'going'; pct: number } | /** No network. */ { is: 'waits' } | { is: 'gone' } | { is: 'failed'; why: 'no-room' | 'too-big' | 'away' | 'refused' } | { is: 'taken'; opened: boolean; /** Who has a copy that stays. */ kept?: string[] } | { is: 'not-taken' } | /** In a few seconds, and it can still be left as it was. */ { is: 'taking' }
export interface Going extends Omit<Pass, 'files'> { files: string[]; state: State; /** False: this browser has no room for it, and it goes only while this tab is open. */ kept: boolean }

const DB = 'ifc-workspace-outbox', OS = 'passes', EVERY_MS = 20_000, STAY_MS = 9000
async function run<T>(mode: IDBTransactionMode, f: (os: IDBObjectStore) => IDBRequest): Promise<{ ok: boolean; value: T | null }> {
  if (typeof indexedDB === 'undefined') return { ok: false, value: null }
  return new Promise((res) => {
    try {
      const r = indexedDB.open(DB, 1)
      r.onupgradeneeded = () => { r.result.createObjectStore(OS, { keyPath: 'id' }) }
      r.onerror = r.onblocked = () => res({ ok: false, value: null })
      r.onsuccess = () => {
        const d = r.result, t = d.transaction(OS, mode), q = f(t.objectStore(OS))
        t.oncomplete = () => { d.close(); res({ ok: true, value: (q.result as T) ?? null }) }
        t.onerror = t.onabort = () => { d.close(); res({ ok: false, value: null }) }
      }
    } catch { res({ ok: false, value: null }) }
  })
}
const kept = async (): Promise<Pass[]> => ((await run<Pass[]>('readonly', (os) => os.getAll())).value ?? []).sort((a, b) => a.at - b.at)
const forget = async (id: string): Promise<void> => { memory.delete(id); await run('readwrite', (os) => os.delete(id)) }
/** What did not fit in this browser. */
const memory = new Map<string, Pass>()

let list: readonly Going[] = []
const subs = new Set<() => void>()
const put = (l: readonly Going[]): void => { list = l; subs.forEach((f) => f()) }
const sub = (f: () => void): (() => void) => { subs.add(f); return () => { subs.delete(f) } }
export const useOutbox = (): readonly Going[] => useSyncExternalStore(sub, () => list, () => list)
const say = (id: string, state: State): void => put(list.map((g) => (g.id === id ? { ...g, state } : g)))
export const close = (id: string): void => put(list.filter((g) => g.id !== id))
const show = (p: Pass, state: State, isKept = true): void => { const g: Going = { ...p, files: p.files.map((f) => f.n), state, kept: isKept }; put(list.some((x) => x.id === p.id) ? list.map((x) => (x.id === p.id ? { ...g, kept: x.kept } : x)) : [...list, g]) }
/** Said for a while and out of the way; while what was passed has not gone out from here, it stays. */
const leave = (id: string): void => { setTimeout(() => { const g = list.find((x) => x.id === id); if (!g || (g.state.is !== 'gone' && g.state.is !== 'taken')) return; if (g.state.is === 'gone' && g.things.some((t) => outOf(t.thing, sharingNow().mine) !== 'yes')) leave(id); else close(id) }, STAY_MS) }

const hex = (b: ArrayBuffer): string => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('')
export async function pass(v: { to: string[]; note?: string; things?: readonly Passed[]; files?: readonly File[] }): Promise<string> {
  const id = crypto.randomUUID(), base = { id, org: togetherNow().company, to: v.to, note: (v.note ?? '').trim(), things: [...(v.things ?? [])], at: Date.now() }
  put([...list, { ...base, files: (v.files ?? []).map((f) => f.name), state: { is: 'going', pct: 0 }, kept: true }])
  const files: Pass['files'] = []
  for (const f of v.files ?? []) files.push({ n: f.name, h: hex(await crypto.subtle.digest('SHA-256', await f.arrayBuffer())), blob: f })
  const p: Pass = { ...base, files }, ok = (await run('readwrite', (os) => os.put(p))).ok
  if (!ok) { memory.set(id, p); put(list.map((g) => (g.id === id ? { ...g, kept: false } : g))) }
  void flush()
  return id
}

const WHY: Partial<Record<PaidErrorCode, 'no-room' | 'too-big' | 'away' | 'refused'>> = { storage_full: 'no-room', quota_exceeded: 'no-room', file_too_large: 'too-big', not_a_member: 'away', forbidden: 'refused', invalid_payload: 'refused', plan_required: 'refused' }
const NO_NET: readonly PaidErrorCode[] = ['network', 'internal', 'rate_limited', 'unauthorized', 'service_disabled']
/** With how much of it has gone: a model takes a while. */
const upload = (url: string, b: Blob, told: (n: number) => void): Promise<boolean> => new Promise((res) => {
  const x = new XMLHttpRequest(); x.open('PUT', url); x.upload.onprogress = (e) => told(e.loaded); x.onload = () => res(x.status >= 200 && x.status < 300); x.onerror = x.onabort = () => res(false); x.send(b)
})
async function send(p: Pass): Promise<State> {
  const files: ApiPassFile[] = p.files.map((f) => ({ h: f.h, n: f.n, s: f.blob.size })), total = files.reduce((n, f) => n + f.s, 0) || 1
  const no = (c: PaidErrorCode): State => (NO_NET.includes(c) ? { is: 'waits' } : { is: 'failed', why: WHY[c] ?? 'refused' })
  for (let turn = 0; turn < 2; turn++) {
    const r = await paidApi.pass({ id: p.id, to: p.to, ...(p.note ? { note: p.note } : {}), ...(p.things.length ? { things: p.things } : {}), ...(files.length ? { files } : {}) })
    // Taken back while it was on its way.
    if (!r.ok) return r.error.code === 'conflict' ? { is: 'taken', opened: false } : no(r.error.code)
    if (r.value.passed.sent) return { is: 'gone' }
    let done = 0
    for (const { h, url } of r.value.send) {
      const f = p.files.find((x) => x.h === h); if (!f) continue
      if (!await upload(url, f.blob, (n) => say(p.id, { is: 'going', pct: Math.min(99, Math.floor(((done + n) / total) * 100)) }))) return { is: 'waits' }
      done += f.blob.size
    }
    const s = await paidApi.passSent(p.id)
    if (!s.ok) return s.error.code === 'not_found' ? { is: 'taken', opened: false } : no(s.error.code)
    if (s.value.passed) return { is: 'gone' }
  }
  return { is: 'waits' }
}

let busy: Promise<void> | null = null, more = false
/** One after another, in the order they were passed, and only one tab at a time. */
export function flush(): Promise<void> {
  if (busy) { more = true; return busy }
  const turn = async (): Promise<void> => {
    for (const p of [...await kept(), ...memory.values()]) {
      // Of another company of this same person: it waits until they are in it.
      if (p.org !== togetherNow().company) continue
      if (list.find((g) => g.id === p.id)?.state.is === 'failed') continue
      show(p, { is: 'going', pct: 0 }); const s = await send(p)
      // Taken back here while it went.
      if (!list.some((g) => g.id === p.id)) continue
      if (s.is === 'gone' || s.is === 'taken') { await forget(p.id); say(p.id, s); leave(p.id); void readTogether() } else { say(p.id, s); if (s.is === 'waits') break }
    }
  }
  const one = async (): Promise<void> => { do { more = false; await (navigator.locks ? navigator.locks.request('ifc-outbox', { ifAvailable: true }, (l) => (l ? turn() : undefined)) : turn()) } while (more) }
  busy = one().catch((e) => { console.error('pass', e) }).finally(() => { busy = null })
  return busy
}
/** Again, after something that did not go. */
export function retry(id: string): void { say(id, { is: 'going', pct: 0 }); void flush() }

/** Nobody reads it any more. Before it goes, it just does not go. */
export async function takeBack(id: string): Promise<State> {
  const waiting = [...await kept(), ...memory.values()].some((p) => p.id === id)
  await forget(id)
  const r = await paidApi.passBack(id)
  // One that never got there has nothing to be taken back.
  const s: State = r.ok ? { is: 'taken', opened: r.value.opened, ...(r.value.kept?.length ? { kept: r.value.kept } : {}) } : waiting && (r.error.code === 'not_found' || r.error.code === 'network') ? { is: 'taken', opened: false } : { is: 'not-taken' }
  say(id, s); leave(id); void readTogether()
  return s
}

// ── Taken back, with some seconds to think again ─────────────────────────────

export const UNDO_MS = 8000
const TAKING = 'ifc:workspace-taking:v1', waitingBack = new Map<string, ReturnType<typeof setTimeout>>()
interface Taking { id: string; at: number }
const taking = (): Taking[] => { try { const v: unknown = JSON.parse(localStorage.getItem(TAKING) ?? '[]'); return Array.isArray(v) ? v.filter((x): x is Taking => !!x && typeof (x as Taking).id === 'string' && typeof (x as Taking).at === 'number') : [] } catch { return [] } }
const setTaking = (f: (l: Taking[]) => Taking[]): void => { try { localStorage.setItem(TAKING, JSON.stringify(f(taking()))) } catch { /* no room: it is taken back while this page is open */ } }
const takeNow = (id: string): void => { clearTimeout(waitingBack.get(id)); waitingBack.delete(id); setTaking((l) => l.filter((x) => x.id !== id)); void takeBack(id) }
/** They still have it until then. Closing the page does not forget it: it goes when the page is opened again. */
export function takeBackSoon(p: { id: string; to: string[]; note: string; things: Passed[]; files: string[] }): void {
  if (waitingBack.has(p.id)) return
  const at = Date.now(); if (list.some((g) => g.id === p.id)) say(p.id, { is: 'taking' }); else put([...list, { ...p, org: togetherNow().company, at, state: { is: 'taking' }, kept: true }])
  setTaking((l) => [...l.filter((x) => x.id !== p.id), { id: p.id, at }]); waitingBack.set(p.id, setTimeout(() => takeNow(p.id), UNDO_MS))
}
export function leaveIt(id: string): void { clearTimeout(waitingBack.get(id)); waitingBack.delete(id); setTaking((l) => l.filter((x) => x.id !== id)); close(id) }
/** Of a page that was closed in those seconds. */
const takeRest = (): void => { for (const x of taking()) if (!waitingBack.has(x.id) && Date.now() - x.at > UNDO_MS + 4000) takeNow(x.id) }

export function startOutbox(): () => void {
  // What waited in this browser is seen again, and goes.
  void kept().then((l) => { for (const p of l) if (p.org === togetherNow().company && !list.some((g) => g.id === p.id)) show(p, { is: 'waits' }); if (l.length) void flush() })
  takeRest()
  const go = (): void => { void flush() }, hide = (): void => { for (const id of [...waitingBack.keys()]) takeNow(id) }, every = setInterval(() => { takeRest(); if (list.some((g) => g.state.is === 'waits')) go() }, EVERY_MS)
  addEventListener('online', go); addEventListener('pagehide', hide); const back = startBack()
  return () => { back(); removeEventListener('pagehide', hide); clearInterval(every); removeEventListener('online', go) }
}
