// ─── Where rounds live ───────────────────────────────────────────────────────
// IndexedDB on this device, apart from projects and issues: everything here can
// be made again from the two files, so losing it loses no work and it never
// takes the room of what cannot be. Three stores: the rounds, one compressed
// snapshot per delivery (what the next version is compared with, without reading
// the old file again), and the pictures of before and after.

import { useCallback, useSyncExternalStore } from 'react'
import { gunzipJson, gzipJson } from '../../compare/baseline-store'
import type { ModelSnapshot } from '../../compare/types'
import { ROUND_VERSION, type Round } from './types'

const DB = 'ifc-workspace-rounds', ROUNDS = 'rounds', SNAPS = 'snapshots', SHOTS = 'shots'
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

/** The deliveries that have one, without reading them. */
export async function roundIds(): Promise<ReadonlySet<string>> {
  const { value } = await run<IDBValidKey[]>([ROUNDS], 'readonly', (os, out) => { const r = os(ROUNDS).getAllKeys(); r.onsuccess = () => out(r.result) })
  return new Set((value ?? []).map(String))
}

export async function putRound(r: Round): Promise<boolean> {
  const { ok } = await run([ROUNDS], 'readwrite', (os) => { os(ROUNDS).put(r, r.id) })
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

export async function getSnapshot(deliveryId: string): Promise<ModelSnapshot | null> {
  const { value } = await run<unknown>([SNAPS], 'readonly', (os, out) => { const r = os(SNAPS).get(deliveryId); r.onsuccess = () => out(r.result) })
  if (!(value instanceof Blob)) return null
  try { const s = await gunzipJson<ModelSnapshot>(value); return Array.isArray(s?.elements) ? s : null } catch { return null }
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
      os(ROUNDS).delete(id); os(ROUNDS).delete(wasKey(id)); os(SNAPS).delete(id); os(SNAPS).delete(idsKey(id))
    }
    const keys = os(SHOTS).getAllKeys()
    keys.onsuccess = () => { for (const k of keys.result) if (typeof k === 'string' && deliveryIds.some((id) => k.startsWith(id))) os(SHOTS).delete(k) }
  })
  if (ok) for (const id of deliveryIds) changed(id, null)
}
