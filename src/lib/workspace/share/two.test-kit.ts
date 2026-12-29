// ─── For the tests only: several computers, one server and a made-up clock ───
// Each computer is a whole copy of the real program (its projects, its tasks, its
// issues, ./live and ./sync) with its own storage, its own hour and its own net.
// Nothing of joining is imitated: what is made up is the time that things take.

import { AsyncLocalStorage } from 'node:async_hooks'
import { createHash } from 'node:crypto'
import { vi } from 'vitest'
import { makeIdb, MemoryStorage, type Stores } from '../round/test-idb'
import type { ApiPart } from '../../cloud/paid-client'

const wait = globalThis.setImmediate
export interface Computer {
  name: string; storage: MemoryStorage; idb: ReturnType<typeof makeIdb>; events: EventTarget; channels: Map<string, Set<Channel>>
  /** Its clock less the one of the server. */ skew: number
  online: boolean; /** One that is slower than the others: how much its net takes. */ lag?: [number, number]; /** The room is open. */ room: boolean; heard: Set<(m: unknown, lead: boolean) => void>
  m: Program
}
const here = new AsyncLocalStorage<Computer>()
export const me = (): Computer => { const c = here.getStore(); if (!c) throw new Error('outside of any computer'); return c }

// ── The clock ─────────────────────────────────────────────────────────────────

const RealDate = globalThis.Date
export const clock = { now: RealDate.parse('2026-12-27T08:00:00.000Z') }
let ids = 0
const timers = new Map<number, { at: number; f: () => void; every?: number; c: Computer | undefined }>()
const later = (f: () => void, ms = 0, every?: number): number => { timers.set(++ids, { at: clock.now + Math.max(0, ms), f, every, c: here.getStore() }); return ids }
const flush = async (): Promise<void> => { for (let i = 0; i < 2; i++) await new Promise<void>((r) => { wait(() => r()) }) }
/** What has to happen in that time, in its order. */
export async function pass(ms: number): Promise<void> {
  const end = clock.now + ms
  await flush()
  for (;;) {
    let next: [number, { at: number }] | null = null
    for (const x of timers) if (x[1].at <= end && (!next || x[1].at < next[1].at)) next = x
    if (!next) break
    const t = timers.get(next[0])!
    clock.now = Math.max(clock.now, t.at)
    if (t.every) t.at = clock.now + t.every; else timers.delete(next[0])
    if (t.c) here.run(t.c, t.f); else t.f()
    await flush()
  }
  clock.now = end
}
const sleep = (ms: number): Promise<void> => new Promise((r) => { later(r, ms) })
export let random = (): number => 0.5
/** The same numbers for the same seed: one that fails can be repeated. */
export function seed(n: number): void { let a = n >>> 0; random = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }

// ── The browser ───────────────────────────────────────────────────────────────

class FakeBlob {
  readonly bytes: Uint8Array
  readonly type: string
  constructor(parts: unknown[] = [], o: { type?: string } = {}) { this.type = o.type ?? ''; this.bytes = new Uint8Array(Buffer.concat(parts.map((p) => (typeof p === 'string' ? Buffer.from(p) : p instanceof FakeBlob ? Buffer.from(p.bytes) : p instanceof ArrayBuffer ? Buffer.from(new Uint8Array(p)) : Buffer.from(p as Uint8Array))))) }
  get size(): number { return this.bytes.length }
  arrayBuffer = async (): Promise<ArrayBuffer> => this.bytes.slice().buffer
  text = async (): Promise<string> => Buffer.from(this.bytes).toString()
  slice = (a?: number, b?: number): FakeBlob => new FakeBlob([this.bytes.slice(a, b)])
}
class Channel {
  onmessage: ((e: { data: unknown }) => void) | null = null
  private readonly of = me()
  constructor(readonly name: string) { const s = this.of.channels.get(name) ?? new Set(); s.add(this); this.of.channels.set(name, s) }
  postMessage(data: unknown): void { for (const c of this.of.channels.get(this.name) ?? []) if (c !== this) later(() => c.onmessage?.({ data }), 1) }
  close(): void { this.of.channels.get(this.name)?.delete(this) }
}
function install(): void {
  class FakeDate extends RealDate { constructor(...a: unknown[]) { if (a.length) super(...(a as [number])); else super(FakeDate.now()) } static now(): number { return clock.now + (here.getStore()?.skew ?? 0) } }
  const g: Record<string, unknown> = {
    Date: FakeDate, Blob: FakeBlob, BroadcastChannel: Channel, setTimeout: (f: () => void, ms?: number) => later(f, ms), clearTimeout: (n: number) => timers.delete(n), setInterval: (f: () => void, ms: number) => later(f, ms, ms), clearInterval: (n: number) => timers.delete(n),
    navigator: { language: 'en', onLine: true }, location: { search: '?preview=pricing&round=1&site=1', pathname: '/workspace', href: 'http://x/workspace', origin: 'http://x' }, sessionStorage: new MemoryStorage(),
    document: { visibilityState: 'visible', documentElement: { dataset: {} }, addEventListener: () => undefined, removeEventListener: () => undefined },
    addEventListener: (n: string, f: EventListener) => me().events.addEventListener(n, f), removeEventListener: (n: string, f: EventListener) => me().events.removeEventListener(n, f), dispatchEvent: (e: Event) => me().events.dispatchEvent(e),
    crypto: { randomUUID: () => globalThis.process.getBuiltinModule('node:crypto').randomUUID(), getRandomValues: (a: Uint8Array) => a.map(() => Math.floor(Math.random() * 256)), subtle: { digest: async (_: string, b: ArrayBuffer) => { const d = createHash('sha256').update(new Uint8Array(b)).digest(); return d.buffer.slice(d.byteOffset, d.byteOffset + 32) } } },
    fetch: async (url: string, init?: { body?: Blob }) => {
      await net(); const h = url.slice(4)
      if (url.startsWith('put:')) { server.store.set(h, init!.body!); await net(); return { ok: true } }
      const b = server.store.get(h); await net(); return { ok: !!b, blob: async () => b }
    },
  }
  for (const [k, value] of Object.entries(g)) Object.defineProperty(globalThis, k, { value, configurable: true, writable: true })
  for (const [k, of] of [['localStorage', (c: Computer) => c.storage], ['indexedDB', (c: Computer) => c.idb]] as const) Object.defineProperty(globalThis, k, { get: () => of(me()), configurable: true })
}

// ── The server ────────────────────────────────────────────────────────────────

interface Kept { said: Record<string, { h: string; s: number; may: string[] }>; rev: number; name: string; parts: ApiPart[]; by: string; at: string; files: boolean }
export const server = { projects: new Map<string, Kept>(), store: new Map<string, Blob>(), saves: 0, conflicts: 0, /** Milliseconds of each half of a call: the least and the most. */ lag: [15, 180] as [number, number], down: false, /** What each person may do. */ may: new Map<string, 'all' | 'say' | 'look'>(), /** Who has been taken out of the company. */ out: new Set<string>() }
const may = (): 'all' | 'say' | 'look' => server.may.get(me().name) ?? 'all'
class Away extends Error {}
async function net(): Promise<void> { const c = me(), [a, b] = c.lag ?? server.lag; if (!c.online) throw new Away('no network'); await sleep(a + random() * (b - a)); if (!c.online) throw new Away('no network') }
const ok = <T,>(value: T) => ({ ok: true as const, value }), no = (code: string) => ({ ok: false as const, error: { code, message: '' } })
const call = async <T,>(f: () => ReturnType<typeof ok<T>> | ReturnType<typeof no>): Promise<ReturnType<typeof ok<T>> | ReturnType<typeof no>> => { try { await net(); if (server.down) { await net(); return no('internal') } if (server.out.has(me().name)) { await net(); return no('not_a_member') } const r = f(); await net(); return r } catch (e) { if (e instanceof Away) return no('network'); throw e } }
const computers: Computer[] = []
const say = (m: unknown): void => { for (const c of computers) here.run(c, () => { later(() => { if (c.online && c.room) for (const f of c.heard) f(m, true) }, (c.lag ?? server.lag)[0] + random() * ((c.lag ?? server.lag)[1] - (c.lag ?? server.lag)[0])) }) }
export const paidApi = {
  shared: () => call(() => ok({ company: 'org', may: may(), projects: [...server.projects].map(([id, p]) => ({ id, name: p.name, rev: p.rev, with_files: p.files, mine: false, updated_by: p.by, by_me: p.by === me().name, updated_at: p.at })) })),
  sharedNow: (id: string, have = 0) => call(() => { const p = server.projects.get(id); return !p ? no('not_found') : have === p.rev ? ok({ rev: have, same: true, may: may() }) : ok({ rev: p.rev, same: false, may: may(), said: Object.entries(p.said).map(([name, x]) => ({ ...x, user: `user_${name}`, name, by_me: name === me().name, url: `get:${x.h}` })), name: p.name, with_files: p.files, parts: p.parts.map((x) => ({ ...x, url: `get:${x.h}` })), updated_by: p.by, by_me: p.by === me().name, updated_at: p.at }) }),
  sendParts: (_: string, l: ApiPart[]) => call(() => may() === 'look' || (may() === 'say' && l.length > 1) ? no('forbidden') : ok({ parts: l.filter((p) => !server.store.has(p.h)).map((p) => ({ h: p.h, url: `put:${p.h}` })) })),
  sentParts: (_: string, l: string[]) => call(() => ok({ there: l.filter((h) => server.store.has(h)) })),
  readParts: (_: string, l: string[]) => call(() => ok({ parts: l.map((h) => ({ h, url: `get:${h}` })) })),
  putShared: (id: string, b: { base: number; name: string; with_files?: boolean; parts: ApiPart[] }) => call(() => {
    if (may() !== 'all') return no('forbidden')
    const p = server.projects.get(id); if (b.base !== (p?.rev ?? 0)) { server.conflicts++; return no('conflict') }
    if (b.parts.some((x) => !server.store.has(x.h))) return no('parts_missing')
    const rev = b.base + 1; server.saves++
    server.projects.set(id, { said: p?.said ?? {}, rev, name: b.name, parts: b.parts, by: me().name, at: new RealDate(clock.now).toISOString(), files: b.with_files ?? p?.files ?? false }); say({ t: 'rev', project: id, rev })
    return ok({ rev })
  }),
  putSaid: (id: string, b: { h: string; s: number } | { none: true }) => call(() => {
    const p = server.projects.get(id); if (may() === 'look') return no('forbidden'); if (!p) return no('not_found')
    if ('h' in b ? p.said[me().name]?.h === b.h : !p.said[me().name]) return ok({ rev: p.rev })
    if ('h' in b && !server.store.has(b.h)) return no('parts_missing')
    const said = { ...p.said }; delete said[me().name]; if ('h' in b) said[me().name] = { ...b, may: ['comment', 'issue.create'] }
    const rev = p.rev + 1; server.projects.set(id, { ...p, said, rev, by: me().name, at: new RealDate(clock.now).toISOString() }); say({ t: 'rev', project: id, rev }); return ok({ rev })
  }),
  unshare: (id: string) => call(() => { server.projects.delete(id); return ok({}) }),
}
export const socket = { startSocket: () => () => undefined, hurrySocket: () => undefined, sayPlace: () => undefined, isOpen: () => me().room && me().online, onHeard: (f: (m: unknown, lead: boolean) => void) => { const c = me(); c.heard.add(f); return () => { c.heard.delete(f) } } }

/** What the program is given instead of the net, whichever copy of it asks. */
;(globalThis as unknown as Record<string, unknown>).twoComputers = { paidApi, socket }

// ── The computers ─────────────────────────────────────────────────────────────

const program = async () => {
  const [live, state, work, model, write, all, extra, issues, issue, projects, project, gate, rows, answer, taken, erase, draft, rounds, clashes, decide, hours, together, tell, brought, out, happened, lost, moved, bin] = await Promise.all([import('./live'), import('./state'), import('../work/store'), import('../work/model'), import('../work/write'), import('../work/work-all'), import('../work/extra'), import('../issues/store'), import('../issues/model'), import('../projects/store'), import('../projects/model'), import('../projects/gate'), import('../../evidence/rows'), import('./twice-answer'), import('./taken'), import('../work/erase'), import('../keep/draft'), import('../round/store'), import('../round-clash/store'), import('../decide/log'), import('../hours/book'), import('../live/together'), import('../live/tell'), import('../live/brought'), import('../live/out'), import('./happened'), import('./lost'), import('./moved'), import('../work/bin')])
  return { live, state, work, model, write, all, extra, issues, issue, projects, project, gate, rows, answer, taken, erase, draft, rounds, clashes, decide, hours, together, tell, brought, out, happened, lost, moved, bin }
}
type Program = Awaited<ReturnType<typeof program>>
/** One more, with nothing in it but the name of its person. */
export async function computer(name: string): Promise<Computer> {
  if (!computers.length) install()
  vi.resetModules()
  const c = { name, storage: new MemoryStorage(), idb: makeIdb(new Map<string, Stores>()), events: new EventTarget(), channels: new Map(), skew: 0, online: true, room: true, heard: new Set() } as unknown as Computer
  c.m = await here.run(c, program)
  computers.push(c)
  here.run(c, () => c.m.gate.savePerson(name))
  return c
}
/** It is closed: nothing of it goes on, and what it shared is forgotten. */
export function retire(c: Computer): void { computers.splice(computers.indexOf(c), 1); for (const [k, t] of timers) if (t.c === c) timers.delete(k); server.projects.clear(); server.store.clear() }
/** Something that this person does, now. */
export const on = <T,>(c: Computer, f: (m: Program) => T): T => here.run(c, () => f(c.m))
export const connect = (c: Computer, online: boolean): void => { c.online = online; here.run(c, () => { for (const f of c.heard) f({ t: 'open', open: online }, true); if (online) globalThis.dispatchEvent(new Event('online')) }) }
/** A promise of a computer, with the time that it needs. */
export async function during<T>(p: Promise<T>, most = 60_000): Promise<T> {
  let done = false; const q = p.finally(() => { done = true }); q.catch(() => undefined)
  for (let t = 0; !done && t < most; t += 50) await pass(50)
  if (!done) throw new Error('it did not end')
  return q
}
