// ─── What was already taken to each person ───────────────────────────────────
// A person copies or opens a draft; whether it was sent, and whether it arrived,
// nobody here knows. Kept in this browser only: it is a reminder, not a record.

import { useSyncExternalStore } from 'react'
import { personKey } from './person'

export type How = 'message' | 'mail' | 'bcf'
export interface Taken { at: string; how: How }
type All = Record<string, Record<string, Taken>>

/** Versions remembered: the oldest go first. */
const KEY = 'ifc-ws-round-copied', MAX = 60
const read = (): All => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? '{}') as unknown; return v && typeof v === 'object' && !Array.isArray(v) ? (v as All) : {} } catch { return {} } }
const newest = (l: Record<string, Taken>): string => Object.values(l).reduce((m, x) => (typeof x?.at === 'string' && x.at > m ? x.at : m), '')

let mem: All | null = null
const waiting = new Set<() => void>()
const tell = (): void => { for (const f of waiting) f() }
if (typeof addEventListener === 'function') addEventListener('storage', (e) => { if ((e as StorageEvent).key === KEY) { mem = null; tell() } })

export function took(deliveryId: string, who: string, how: How, at = new Date().toISOString()): void {
  const all = read(), next: All = { ...all, [deliveryId]: { ...all[deliveryId], [personKey(who)]: { at, how } } }
  mem = Object.fromEntries(Object.entries(next).sort(([, a], [, b]) => newest(b).localeCompare(newest(a))).slice(0, MAX))
  try { localStorage.setItem(KEY, JSON.stringify(mem)) } catch { /* remembered until the page closes */ }
  tell()
}
const NONE: Record<string, Taken> = {}
export const takenIn = (deliveryId: string): Record<string, Taken> => (mem ??= read())[deliveryId] ?? NONE
/** The last time anything was taken to this person, from any version of the project: '' when it was not, or not in this browser. */
export const lastTaken = (deliveryIds: readonly string[], who: string): string => deliveryIds.reduce((m, id) => { const at = takenIn(id)[personKey(who)]?.at ?? ''; return at > m ? at : m }, '')
/** Draws again when something is taken. */
export const useCopies = (): unknown => useSyncExternalStore((f) => { waiting.add(f); return () => { waiting.delete(f) } }, () => (mem ??= read()), () => null)
/** By personKey(). */
export const useTaken = (deliveryId: string): Record<string, Taken> => useSyncExternalStore((f) => { waiting.add(f); return () => { waiting.delete(f) } }, () => takenIn(deliveryId), () => NONE)
