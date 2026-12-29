// ─── What was passed to this person and is taken back ────────────────────────
// Its notice goes away with it. Whoever had seen it there would not know why:
// here its line stays and says who took it back and when, and the copy that was
// kept in a project says it too.

import { useSyncExternalStore } from 'react'
import { paidApi } from '../../cloud/paid-client'
import type { ApiNotice } from '../../cloud/together-api'
import { evidenceOf } from '../../evidence/store'
import { doneHere, onTogether, togetherNow } from '../live/together'
import { loadProjects } from '../projects/store'
import { backOf, copyBack } from './came'

const SEEN = 'ifc:workspace-passed-seen:v1', LINES = 'ifc:workspace-passed-back:v1', MOST = 100, WATCHED_MS = 150_000
interface Seen { id: string; notice: string; from: string; title: string; hashes: string[]; at: string }
/** `at`: when it was taken back, or '' if this browser was not looking then. */
export interface Back { id: string; from: string; title: string; at: string; read?: true }
const load = <T extends object>(key: string): T[] => { try { const v: unknown = JSON.parse(localStorage.getItem(key) ?? '[]'); return Array.isArray(v) ? v.filter((x): x is T => !!x && typeof (x as Seen).id === 'string') : [] } catch { return [] } }
const save = (key: string, l: readonly object[]): void => { try { localStorage.setItem(key, JSON.stringify(l.slice(-MOST))) } catch { /* no room: it is known while this page is open */ } }

let lines: readonly Back[] | null = null
const subs = new Set<() => void>(), now = (): readonly Back[] => (lines ??= load<Back>(LINES)), put = (l: readonly Back[]): void => { lines = l.slice(-MOST); save(LINES, lines); subs.forEach((f) => f()) }
export const takenBack = now
export const useTakenBack = (): readonly Back[] => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, now, now)
export const readBack = (id: string): void => put(now().map((x) => (x.id === id ? { ...x, read: true as const } : x)))

const seenOf = (n: ApiNotice): Seen[] => (n.kind === 'passed' && n.passed ? [{ id: n.passed.id, notice: n.id, from: n.from, title: n.title || n.passed.files[0]?.n || n.passed.note.slice(0, 120), hashes: n.passed.files.map((f) => f.h), at: n.at }] : [])
/** Kept in a project by another way than its own button: whoever passed it has to know that there is a copy. */
async function hasCopy(hashes: readonly string[]): Promise<boolean> {
  if (!hashes.length) return false
  for (const p of loadProjects()) { const e = await evidenceOf(p.id).catch(() => null); if (e && [...e.papers, ...e.proofs].some((x) => hashes.includes(x.id))) return true }
  return false
}
let last: Seen[] | null = null, looked = 0
/** After each reading of what waits. */
export async function lookBack(waits: readonly ApiNotice[]): Promise<void> {
  const had = last ?? load<Seen>(SEEN), here = waits.flatMap(seenOf), ids = new Set(here.map((x) => x.id)), watched = Date.now() - looked < WATCHED_MS, at = new Date().toISOString()
  last = here; looked = Date.now(); if (JSON.stringify(had) !== JSON.stringify(here)) save(SEEN, here)
  for (const n of waits) if (n.kind === 'taken' && n.key.startsWith('taken:')) backOf(n.key.slice(6), n.at)
  const out = had.filter((x) => !ids.has(x.id) && !doneHere.has(x.notice) && !now().some((y) => y.id === x.id))
  for (const from of new Set(out.map((x) => x.from))) {
    const r = await paidApi.passedWith(from)
    // It is asked again the next time.
    if (!r.ok) { last = [...last, ...out.filter((x) => x.from === from)]; save(SEEN, last); continue }
    for (const x of out) if (x.from === from && r.value.passed.some((p) => p.id === x.id && p.taken_back)) {
      const when = watched ? at : '', kept = waits.some((n) => n.key === `taken:${x.id}`), copy = kept || await hasCopy(x.hashes)
      if (copy) copyBack(x.hashes, { id: x.id, at: x.at, from, back: when || at })
      // Told by the server, or by it from now on: one line is enough.
      if (kept) continue
      if (copy) { const k = await paidApi.passKept(x.id); if (k.ok) continue }
      put([...now().filter((y) => y.id !== x.id), { id: x.id, from, title: x.title, at: when }])
    }
  }
}
export function startBack(): () => void {
  let turn = -1
  const look = (): void => { const t = togetherNow(); if (t.on && t.turn !== turn) { turn = t.turn; void lookBack(t.waits).catch((e: unknown) => { console.error('back', e) }) } }
  look(); return onTogether(look)
}
