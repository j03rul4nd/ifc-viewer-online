// ─── Photos and documents that were deleted, for thirty days ─────────────────
// The notice with its Undo goes away when the page is left. The record and its
// files wait here, in the same place as the tasks that were deleted (../workspace/
// work/bin), and come back whole. Only in this browser. What is very big is not
// kept, and that is said before it is deleted: who deletes a film wants its room.

import { BIN_DAYS, BIN_EVENT, binRun } from '../workspace/work/bin'
import type { Size } from './store'
import type { Proof } from './types'

const PRE = 'file|', MB = 1024 ** 2
/** One file, all of them together, and what is always left free. */
export const MOST_KEPT = 200 * MB, MOST_ALL = 1024 * MB, FREE = 200 * MB
export interface GoneFile {
  id: string; at: string; by: string; projectId: string; proof: Proof; bytes: number; files: Partial<Record<Size, Blob>>
  /** The versions that came after it, with what each one had said: they were of the one before it. */
  next: Array<{ id: string; said: string[] }>
  /** Since when it is over its days. */ over?: string
}
const is = (v: unknown): v is GoneFile => { const g = v as GoneFile; return typeof g?.id === 'string' && g.id.startsWith(PRE) && typeof g.at === 'string' && !!g.proof && !!g.files }
const tell = (): void => { if (typeof dispatchEvent === 'function') dispatchEvent(new Event(BIN_EVENT)) }
const all = async (): Promise<GoneFile[]> => { const l = await binRun<unknown[]>('readonly', (s, out) => { const r = s.getAll(); r.onsuccess = () => out(r.result) }); return Array.isArray(l) ? l.filter(is) : [] }

/** False: there is no room for a copy, or it is too big for one. */
export async function keepGone(g: Omit<GoneFile, 'id' | 'at' | 'bytes'>, now = new Date()): Promise<boolean> {
  const bytes = Object.values(g.files).reduce((n, b) => n + (b?.size ?? 0), 0); if (bytes > MOST_KEPT) return false
  if ((await all()).reduce((n, x) => n + x.bytes, 0) + bytes > MOST_ALL) return false
  const room = await navigator.storage?.estimate?.().catch(() => null); if (room?.quota && room.quota - (room.usage ?? 0) < bytes + FREE) return false
  const ok = !!(await binRun('readwrite', (s) => { s.put({ ...g, id: PRE + g.proof.id, at: now.toISOString(), bytes }) })); if (ok) tell(); return ok
}
/** The last one first. A clock that is wrong for a while throws nothing away: it goes when a day later it still is over its days. */
export async function goneFiles(now = new Date()): Promise<GoneFile[]> {
  const from = new Date(now.getTime() - BIN_DAYS * 864e5).toISOString(), day = new Date(now.getTime() - 864e5).toISOString(), l = await all(), old = l.filter((g) => g.at < from)
  if (old.length) await binRun('readwrite', (s) => { for (const g of old) if (g.over && g.over < day) s.delete(g.id); else if (!g.over || g.over > now.toISOString()) s.put({ ...g, over: now.toISOString() }) })
  return l.filter((g) => g.at >= from).sort((a, b) => b.at.localeCompare(a.at))
}
export async function eraseGone(ids: readonly string[]): Promise<boolean> { const ok = !!(await binRun('readwrite', (s) => { for (const id of ids) s.delete(id.startsWith(PRE) ? id : PRE + id) })); tell(); return ok }
