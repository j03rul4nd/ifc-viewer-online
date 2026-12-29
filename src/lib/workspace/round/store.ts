// ─── Where rounds live ───────────────────────────────────────────────────────
// IndexedDB on this device, apart from projects and issues: everything here can
// be made again from the two files, so losing it loses no work and it never
// takes the room of what cannot be. Three stores: the rounds, one compressed
// snapshot per delivery (what the next version is compared with, without reading
// the old file again), and the pictures of before and after.

import { useCallback, useSyncExternalStore } from 'react'
import { gunzipJson, gzipJson } from '../../compare/baseline-store'
import type { ModelSnapshot } from '../../compare/types'
import { checkKey, type ProjectCheck } from '../projects/model'
import { ROUND_VERSION, type IssueProposal, type Round, type UnknownWhy } from './types'

const DB = 'ifc-workspace-rounds', ROUNDS = 'rounds', SNAPS = 'snapshots', SHOTS = 'shots', RULES = '#rules:'
/** Next to the snapshot of a delivery, the GlobalIds in it as one string: read at every drop, and the snapshot is a hundred times bigger to open. */
const idsKey = (deliveryId: string): string => `${deliveryId}#ids`
const ID = 22

function open(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null)
  return new Promise((res) => {
    try {
      const r = indexedDB.open(DB, 1)
      r.onupgradeneeded = () => { for (const s of [ROUNDS, SNAPS, SHOTS]) r.result.createObjectStore(s) }
      r.onsuccess = () => res(r.result)
      r.onerror = r.onblocked = () => res(null)
    } catch { res(null) }
  })
}

/** One transaction. `ok` is false when nothing was written: no storage, no room, or `f` gave up. */
async function run<T>(stores: string[], mode: IDBTransactionMode, f: (os: (name: string) => IDBObjectStore, out: (v: T) => void, stop: () => void) => void): Promise<{ ok: boolean; value: T | null }> {
  const d = await open()
  if (!d) return { ok: false, value: null }
  return new Promise((res) => {
    let value: T | null = null
    try {
      const t = d.transaction(stores, mode)
      t.oncomplete = () => { d.close(); res({ ok: true, value }) }
      t.onerror = t.onabort = () => { d.close(); res({ ok: false, value: null }) }
      f((n) => t.objectStore(n), (v) => { value = v }, () => t.abort())
    } catch { d.close(); res({ ok: false, value: null }) }
  })
}

// ── Rounds ────────────────────────────────────────────────────────────────────

/** One from another version of the app is made again, not half understood. */
const isRound = (v: unknown): v is Round => { const r = v as Round; return !!r && typeof r === 'object' && r.v === ROUND_VERSION && Array.isArray(r.items) && Array.isArray(r.proposals) && !!r.model && !!r.counts }

const cache = new Map<string, Round | null>(), subs = new Map<string, Set<() => void>>()
let channel: BroadcastChannel | null = null
const tell = (id: string): void => subs.get(id)?.forEach((f) => f())
function changed(id: string, r: Round | null): void {
  if (subs.has(id)) cache.set(id, r); else cache.delete(id)
  channel?.postMessage(id)
  tell(id)
}

export async function getRound(id: string): Promise<Round | null> {
  const { value } = await run<unknown>([ROUNDS], 'readonly', (os, out) => { const r = os(ROUNDS).get(id); r.onsuccess = () => out(r.result) })
  return isRound(value) ? value : null
}

/** The round of a version as it was before it changed project (./separate), next to the one it has now. */
const wasKey = (id: string): string => `${id}#was`
export async function getRoundBefore(id: string): Promise<Round | null> { return getRound(wasKey(id)) }
export const putRoundBefore = async (r: Round): Promise<boolean> => (await run([ROUNDS], 'readwrite', (os) => { os(ROUNDS).put(r, wasKey(r.id)) })).ok
export const dropRoundBefore = async (id: string): Promise<void> => { await run([ROUNDS], 'readwrite', (os) => { os(ROUNDS).delete(wasKey(id)) }) }
/** The round alone: what the file was read into stays, to make it again. */
export async function forgetRound(id: string): Promise<boolean> {
  const { ok } = await run([ROUNDS], 'readwrite', (os) => { os(ROUNDS).delete(id) })
  if (ok) changed(id, null)
  return ok
}

// ── What a round cannot work out again ────────────────────────────────────────

/** What people answered in it, and the way of the elements they decided about: it goes in the weekly copy, which has no rounds. */
export interface RoundMemory { fromId: string | null; proposals: IssueProposal[]; renamed?: Record<string, string>; gone?: string[]; lost?: Record<string, UnknownWhy>; sameProject?: true }
const memoryKey = (id: string): string => `${id}#memory`

/** `about`: the ids of the issues and of the decisions, with whatever version they had. Null when there is nothing worth keeping. */
export function memoryOf(r: Round, about: ReadonlySet<string>): RoundMemory | null {
  const some = <T,>(m: Record<string, T> | undefined): Record<string, T> | undefined => { const l = Object.entries(m ?? {}).filter(([g]) => about.has(g)); return l.length ? Object.fromEntries(l) : undefined }
  const renamed = some(r.renamed), lost = some(r.lost), last = new Set(Object.values(renamed ?? {})), gone = r.gone?.filter((g) => about.has(g) || last.has(g))
  // Not the pictures: they are of the full copy.
  const proposals = r.proposals.filter((p) => p.done).map(({ shots: _, ...p }) => p)
  if (!renamed && !lost && !gone?.length && !proposals.length && !r.sameProject) return null
  return { fromId: r.fromId, proposals, ...(renamed ? { renamed } : {}), ...(gone?.length ? { gone } : {}), ...(lost ? { lost } : {}), ...(r.sameProject ? { sameProject: true as const } : {}) }
}

/** All that a round remembers. */
export const recalled = (r: Round): RoundMemory => ({ fromId: r.fromId, proposals: r.proposals.filter((p) => p.done), ...(r.renamed ? { renamed: r.renamed } : {}), ...(r.gone ? { gone: r.gone } : {}), ...(r.lost ? { lost: r.lost } : {}), ...(r.sameProject ? { sameProject: true as const } : {}) })

const rec = (v: unknown, ok: (x: unknown) => boolean = (x) => typeof x === 'string'): boolean => v === undefined || (!!v && typeof v === 'object' && !Array.isArray(v) && Object.values(v).every(ok))
const DONE = ['resolved', 'reopened', 'kept']
const isProposal = (v: unknown): v is IssueProposal => { const p = v as IssueProposal; return !!p && typeof p === 'object' && [p.guid, p.title, p.assignee, p.suggest].every((x) => typeof x === 'string') && [p.n, p.left, p.of, p.gone, p.unknown].every((x) => typeof x === 'number') && [p.now, p.before].every(Array.isArray) && (!p.done || (DONE.includes(p.done.what) && typeof p.done.at === 'string' && typeof p.done.by === 'string')) && (!p.clash || rec(p.clash.with)) }
/** From a copy: field by field, and only what it is. */
export function readMemory(v: unknown): RoundMemory | null {
  const m = v as RoundMemory
  if (!m || typeof m !== 'object' || !(m.fromId === null || typeof m.fromId === 'string') || !Array.isArray(m.proposals) || !rec(m.renamed) || !rec(m.lost)) return null
  const gone = Array.isArray(m.gone) ? m.gone.filter((g) => typeof g === 'string') : []
  return { fromId: m.fromId, proposals: m.proposals.filter((p) => isProposal(p) && !!p.done), ...(m.renamed ? { renamed: m.renamed } : {}), ...(gone.length ? { gone } : {}), ...(m.lost ? { lost: m.lost } : {}), ...(m.sameProject === true ? { sameProject: true as const } : {}) }
}

export async function getMemory(id: string): Promise<RoundMemory | null> {
  const { value } = await run<unknown>([ROUNDS], 'readonly', (os, out) => { const r = os(ROUNDS).get(memoryKey(id)); r.onsuccess = () => out(r.result) })
  return readMemory(value)
}

/**
 * A round with what another copy of it remembers and it does not: only when both
 * compared the same two versions. An id one of them followed is followed, also
 * when the other lost it (a file that is not here any more). `fresh`: this one
 * has just been made and looked at every id, so what the other lost says nothing.
 */
export function withMemory(r: Round, m: RoundMemory, fresh = false): Round {
  if (m.fromId !== r.fromId) return r
  const have = new Set(r.proposals.map((p) => p.guid)), theirs = new Map(m.proposals.map((p) => [p.guid, p]))
  const found = Object.entries(m.renamed ?? {}).filter(([g]) => !m.lost?.[g] && (r.lost?.[g] || !r.renamed?.[g])), known = new Set(found.map(([g]) => g))
  const lost = Object.entries({ ...(fresh ? {} : m.lost), ...r.lost }).filter(([g]) => !known.has(g) && (r.lost?.[g] || !r.renamed?.[g]))
  const added = m.proposals.filter((p) => !have.has(p.guid)), gone = (m.gone ?? []).filter((g) => !fresh && !r.gone?.includes(g)), answered = r.proposals.some((p) => !p.done && theirs.get(p.guid)?.done)
  if (!found.length && !added.length && !gone.length && !answered && lost.length === Object.keys(r.lost ?? {}).length && (!m.sameProject || r.sameProject)) return r
  const { lost: _, ...rest } = r
  return {
    ...rest, proposals: [...r.proposals.map((p) => { const t = theirs.get(p.guid); return !p.done && t?.done ? { ...p, done: t.done } : p }), ...added],
    ...(found.length || r.renamed ? { renamed: { ...r.renamed, ...Object.fromEntries(found) } } : {}), ...(gone.length || r.gone ? { gone: [...(r.gone ?? []), ...gone] } : {}),
    ...(lost.length ? { lost: Object.fromEntries(lost) } : {}), ...(m.sameProject ? { sameProject: true as const } : {}),
  }
}

/** What a copy remembers of these rounds: joined to the ones that are here, and kept for when the others are made. False = some could not be saved. */
export async function joinMemory(all: ReadonlyMap<string, RoundMemory>): Promise<boolean> {
  if (!all.size) return true
  const now: Round[] = []
  const { ok } = await run([ROUNDS], 'readwrite', (os) => {
    for (const [id, m] of all) {
      const r = os(ROUNDS).get(id)
      r.onsuccess = () => {
        if (isRound(r.result)) { const next = withMemory(r.result, m); if (next !== r.result) { os(ROUNDS).put(next, id); now.push(next) } return }
        const k = os(ROUNDS).get(memoryKey(id))
        k.onsuccess = () => { if (!readMemory(k.result)) os(ROUNDS).put(m, memoryKey(id)) }
      }
    }
  })
  if (ok) for (const r of now) changed(r.id, r)
  return ok
}

/** Every round and picture there is, one by one: a copy of all of them is never in memory at once. `was`: the ones put aside by ./separate. */
export async function roundRows(): Promise<{ rounds: string[]; shots: string[] }> {
  const out = { rounds: [] as string[], shots: [] as string[] }
  await run([ROUNDS, SHOTS], 'readonly', (os) => {
    const a = os(ROUNDS).getAllKeys(), b = os(SHOTS).getAllKeys()
    a.onsuccess = () => { out.rounds = a.result.map(String).filter((k) => !k.endsWith('#memory')) }
    b.onsuccess = () => { out.shots = b.result.map(String) }
  })
  return out
}
/** Puts a round from a copy under its key (the id of its delivery, or the one put aside), when there is none; when there is, one of the two stays and what the other remembers is joined. False = no room. */
export async function restoreRound(key: string, r: Round, /** Whether it takes the place of the one of here; 'whole' is that nothing was answered here since. */ takes?: (mine: Round, theirs: Round) => boolean | 'whole'): Promise<boolean> {
  let now: Round | null = null
  const { ok } = await run([ROUNDS], 'readwrite', (os) => {
    const have = os(ROUNDS).get(key)
    have.onsuccess = () => {
      if (!isRound(have.result)) { now = r; os(ROUNDS).put(r, key); if (key === r.id) os(ROUNDS).delete(memoryKey(key)) }
      else { const how = takes?.(have.result, r), next = how === 'whole' ? r : how ? withMemory(r, recalled(have.result), true) : withMemory(have.result, recalled(r)); if (next !== have.result) { now = next; os(ROUNDS).put(next, key) } }
    }
  })
  if (ok && now && key === r.id) changed(key, now)
  return ok
}
/** From a copy: whole enough to be shown, or null. */
export function readRound(v: unknown): Round | null {
  if (!isRound(v)) return null
  const item = (x: unknown): boolean => { const i = x as Round['items'][number]; return !!i && typeof i === 'object' && [i.id, i.state, i.rule, i.severity, i.m].every((y) => typeof y === 'string') && (i.el === null || (typeof i.el === 'object' && [i.el.g, i.el.n, i.el.c].every((y) => typeof y === 'string'))) }
  const ok = typeof v.id === 'string' && typeof v.projectId === 'string' && typeof v.stream === 'string' && typeof v.at === 'string' && (v.fromId === null || typeof v.fromId === 'string') && v.items.every(item) && v.proposals.every(isProposal) && Array.isArray(v.model.changes) && !!v.model.notCompared && !!v.model.elements && !!v.timings && rec(v.renamed) && rec(v.lost) && (v.gone === undefined || Array.isArray(v.gone))
  return ok ? v : null
}

/** The deliveries that have one, without reading them. */
export async function roundIds(): Promise<ReadonlySet<string>> {
  const { value } = await run<IDBValidKey[]>([ROUNDS], 'readonly', (os, out) => { const r = os(ROUNDS).getAllKeys(); r.onsuccess = () => out(r.result) })
  return new Set((value ?? []).map(String))
}

export async function putRound(r: Round): Promise<boolean> {
  // What was only remembered of it is in it now (round/prepare).
  const { ok } = await run([ROUNDS], 'readwrite', (os) => { os(ROUNDS).put(r, r.id); os(ROUNDS).delete(memoryKey(r.id)) })
  if (ok) changed(r.id, r)
  return ok
}

/** Changes a round as it is stored now, not as a screen loaded it. False when it is not there or could not be saved. */
export async function changeRound(id: string, f: (r: Round) => Round): Promise<boolean> {
  const { ok, value } = await run<Round>([ROUNDS], 'readwrite', (os, out, stop) => {
    const r = os(ROUNDS).get(id)
    r.onsuccess = () => {
      if (!isRound(r.result)) { stop(); return }
      try { const next = f(r.result); os(ROUNDS).put(next, id); out(next) } catch { stop() }
    }
  })
  if (ok && value) changed(id, value)
  return ok
}

/** 'loading' until it is read: say so, never "there is no round". */
export function useRound(id: string | null | undefined): Round | null | 'loading' {
  // The same function in every render: a new one would subscribe again, which forgets the round and reads it, for ever.
  const sub = useCallback((cb: () => void) => subscribe(id, cb), [id])
  return useSyncExternalStore(sub, () => (!id ? null : cache.has(id) ? cache.get(id)! : 'loading'), () => 'loading')
}

function subscribe(id: string | null | undefined, cb: () => void): () => void {
  if (!id) return () => undefined
  const mine = subs.get(id) ?? new Set()
  mine.add(cb); subs.set(id, mine)
  const load = (x: string): void => { void getRound(x).then((r) => { if (subs.has(x)) { cache.set(x, r); tell(x) } }) }
  if (!channel && typeof BroadcastChannel !== 'undefined') { channel = new BroadcastChannel(DB); channel.onmessage = (e) => { if (typeof e.data === 'string' && subs.has(e.data)) load(e.data) } }
  if (!cache.has(id)) load(id)
  return () => {
    mine.delete(cb)
    // A round can be some megabytes: only the ones on screen stay in memory.
    if (!mine.size) { subs.delete(id); cache.delete(id) }
    if (!subs.size) { channel?.close(); channel = null }
  }
}

// ── Snapshots ─────────────────────────────────────────────────────────────────

const idsIn = (s: ModelSnapshot): string => s.elements.map((e) => (e.globalId?.length === ID ? e.globalId : '')).join('')
export async function putSnapshot(deliveryId: string, s: ModelSnapshot): Promise<boolean> {
  try {
    const blob = await gzipJson(s), ids = idsIn(s)
    return (await run([SNAPS], 'readwrite', (os) => { os(SNAPS).put(blob, deliveryId); os(SNAPS).put(ids, idsKey(deliveryId)) })).ok
  } catch { return false }
}

/** As it is kept, for whoever opens it in another thread. */
export async function getSnapshotBlob(deliveryId: string): Promise<Blob | null> {
  const { value } = await run<unknown>([SNAPS], 'readonly', (os, out) => { const r = os(SNAPS).get(deliveryId); r.onsuccess = () => out(r.result) })
  return value instanceof Blob ? value : null
}
export async function getSnapshot(deliveryId: string): Promise<ModelSnapshot | null> {
  const value = await getSnapshotBlob(deliveryId)
  if (!value) return null
  try { const s = await gunzipJson<ModelSnapshot>(value); return Array.isArray(s?.elements) ? s : null } catch { return null }
}

/** Is there one, without opening it. */
export async function hasSnapshot(deliveryId: string): Promise<boolean> {
  const { value } = await run<IDBValidKey[]>([SNAPS], 'readonly', (os, out) => { const r = os(SNAPS).getAllKeys(); r.onsuccess = () => out(r.result) })
  return !!value?.includes(deliveryId)
}

/** The GlobalIds of some deliveries, for the ones that have them: is a dropped file one of these? */
export async function getKnownIds(deliveryIds: readonly string[]): Promise<Map<string, ReadonlySet<string>>> {
  const out = new Map<string, ReadonlySet<string>>()
  if (!deliveryIds.length) return out
  await run([SNAPS], 'readonly', (os) => {
    for (const id of deliveryIds) {
      const r = os(SNAPS).get(idsKey(id))
      r.onsuccess = () => {
        if (typeof r.result !== 'string') return
        const set = new Set<string>()
        for (let i = 0; i + ID <= r.result.length; i += ID) set.add(r.result.slice(i, i + ID))
        out.set(id, set)
      }
    }
  })
  return out
}
/** Again, for a version that is the last of its chain once more. */
export async function keepKnownIds(deliveryId: string): Promise<void> {
  if ((await getKnownIds([deliveryId])).size) return
  const s = await getSnapshot(deliveryId)
  if (s) await run([SNAPS], 'readwrite', (os) => { os(SNAPS).put(idsIn(s), idsKey(deliveryId)) })
}
/**
 * The requirements a version was checked with, once by set: the project only
 * keeps the ones of now, and without the others nobody could say what changed.
 */
const rulesKey = (checkKey: string): string => `${RULES}${checkKey}`
export async function keepRules(c: ProjectCheck): Promise<void> { if (c.kind === 'ids') await run([SNAPS], 'readwrite', (os) => { os(SNAPS).put({ name: c.name, xml: c.xml }, rulesKey(checkKey(c))) }) }
export async function keptRules(key: string): Promise<{ name: string; xml: string } | null> {
  const { value } = await run<unknown>([SNAPS], 'readonly', (os, out) => { const r = os(SNAPS).get(rulesKey(key)); r.onsuccess = () => out(r.result) }), v = value as { name?: unknown; xml?: unknown } | undefined
  return typeof v?.xml === 'string' ? { name: typeof v.name === 'string' ? v.name : '', xml: v.xml } : null
}
/** What of this is in a full copy: the rules kept from before, by their key; and by version, what was read of its file and the ids in it. */
export async function keptRows(): Promise<{ rules: string[]; snapshots: string[]; ids: string[] }> {
  const { value } = await run<IDBValidKey[]>([SNAPS], 'readonly', (os, out) => { const r = os(SNAPS).getAllKeys(); r.onsuccess = () => out(r.result) }), all = (value ?? []).map(String)
  return { rules: all.flatMap((k) => (k.startsWith(RULES) ? [k.slice(RULES.length)] : [])), ids: all.flatMap((k) => (k.endsWith('#ids') ? [k.slice(0, -4)] : [])), snapshots: all.filter((k) => !k.startsWith(RULES) && !k.endsWith('#ids')) }
}
export const knownIdsText = async (deliveryId: string): Promise<string | null> => { const { value } = await run<unknown>([SNAPS], 'readonly', (os, out) => { const r = os(SNAPS).get(idsKey(deliveryId)); r.onsuccess = () => out(r.result) }); return typeof value === 'string' ? value : null }
const putOnce = async (key: string, v: unknown): Promise<boolean> => (await run([SNAPS], 'readwrite', (os) => { const r = os(SNAPS).get(key); r.onsuccess = () => { if (r.result === undefined) os(SNAPS).put(v, key) } })).ok
/** From a copy, when there is none here. False = no room, or it is not what it says. */
export async function restoreRules(key: string, v: unknown): Promise<boolean> { const x = v as { name?: unknown; xml?: unknown } | null; return typeof x?.xml === 'string' && putOnce(rulesKey(key), { name: typeof x.name === 'string' ? x.name : '', xml: x.xml }) }
export const restoreSnapshot = (deliveryId: string, b: Blob): Promise<boolean> => putOnce(deliveryId, b)
export const restoreKnownIds = async (deliveryId: string, v: unknown): Promise<boolean> => typeof v === 'string' && v.length % ID === 0 && putOnce(idsKey(deliveryId), v)
/** Only the last version of a chain is looked for among dropped files. */
export const dropKnownIds = async (deliveryId: string): Promise<void> => { await run([SNAPS], 'readwrite', (os) => { os(SNAPS).delete(idsKey(deliveryId)) }) }

// ── Pictures ──────────────────────────────────────────────────────────────────

/** `key` starts with the id of its round, so it goes when the round does. */
export const putShot = async (key: string, jpegDataUrl: string): Promise<boolean> => (await run([SHOTS], 'readwrite', (os) => { os(SHOTS).put(jpegDataUrl, key) })).ok

export async function getShots(keys: readonly string[]): Promise<Record<string, string>> {
  const out: Record<string, string> = {}
  if (keys.length) await run([SHOTS], 'readonly', (os) => { for (const k of keys) { const r = os(SHOTS).get(k); r.onsuccess = () => { if (typeof r.result === 'string') out[k] = r.result } } })
  return out
}

// ── Gone with their delivery ──────────────────────────────────────────────────

/** Call it when deliveries, or the project they are in, are deleted. */
export async function dropRounds(deliveryIds: readonly string[]): Promise<void> {
  if (!deliveryIds.length) return
  const { ok } = await run([ROUNDS, SNAPS, SHOTS], 'readwrite', (os) => {
    for (const id of deliveryIds) {
      const r = os(ROUNDS).get(id)
      r.onsuccess = () => { if (isRound(r.result)) for (const p of r.result.proposals) for (const k of [p.shots?.before, p.shots?.after]) if (k) os(SHOTS).delete(k) }
      os(ROUNDS).delete(id); os(ROUNDS).delete(wasKey(id)); os(ROUNDS).delete(memoryKey(id)); os(SNAPS).delete(id); os(SNAPS).delete(idsKey(id))
    }
    const keys = os(SHOTS).getAllKeys()
    keys.onsuccess = () => { for (const k of keys.result) if (typeof k === 'string' && deliveryIds.some((id) => k.startsWith(id))) os(SHOTS).delete(k) }
  })
  if (ok) for (const id of deliveryIds) changed(id, null)
}
