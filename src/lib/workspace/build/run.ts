// ─── Asking for the days of a version ─────────────────────────────────────────
// Once for each file: two screens that ask at the same time wait for one reading.

import { keepBuild, keptBuild } from './store'
import type { BuildFile } from './types'

export type Got = { ok: true; f: BuildFile } | { ok: false; why: 'gone' | 'broken' }
type Told = (share: number) => void
const going = new Map<string, { said: Promise<Got>; told: Set<Told> }>()
/** The last ones, so that going from one page to another does not open the storage. */
const near = new Map<string, BuildFile>()
const NEAR = 4
const hold = (sha: string, f: BuildFile): void => { near.delete(sha); near.set(sha, f); for (const k of near.keys()) { if (near.size <= NEAR) break; near.delete(k) } }

async function read(blob: Blob, told: Told): Promise<BuildFile | null> {
  if (typeof Worker !== 'undefined') {
    let w: Worker | null = null
    try { w = new Worker(new URL('../../../workers/build-dates.worker.ts', import.meta.url), { type: 'module', name: 'build-dates' }) } catch { /* it is read here */ }
    if (w) {
      const it = w, got = await new Promise<BuildFile | null | 'fell'>((res) => {
        it.onmessage = (e: MessageEvent<{ share: number } | { ok: true; f: BuildFile } | { ok: false }>) => { if ('share' in e.data) told(e.data.share); else res(e.data.ok ? e.data.f : null) }
        it.onerror = () => res('fell'); it.postMessage({ blob })
      })
      it.terminate(); if (got !== 'fell') return got
    }
  }
  const { readBuild } = await import('./read')
  return readBuild(async (at, n) => new Uint8Array(await blob.slice(at, at + n).arrayBuffer()), blob.size, told).catch(() => null)
}

/** `file`: only asked for when it was not read before. */
export function buildOf(sha: string, file: () => Promise<Blob | null>, told?: Told): Promise<Got> {
  const here = near.get(sha); if (here) { hold(sha, here); return Promise.resolve({ ok: true, f: here }) }
  const now = going.get(sha); if (now) { if (told) now.told.add(told); return now.said }
  const all = new Set<Told>(told ? [told] : []), said = (async (): Promise<Got> => {
    const kept = await keptBuild(sha); if (kept) { hold(sha, kept); return { ok: true, f: kept } }
    const blob = await file().catch(() => null); if (!blob) return { ok: false, why: 'gone' }
    const f = await read(blob, (s) => { for (const t of all) t(s) }); if (!f) return { ok: false, why: 'broken' }
    hold(sha, f); void keepBuild(sha, f); return { ok: true, f }
  })().finally(() => going.delete(sha))
  going.set(sha, { said, told: all }); return said
}
/** It was read before: what it says, without opening the file. */
export const buildKept = async (sha: string): Promise<BuildFile | null> => near.get(sha) ?? keptBuild(sha)
/** It says when its pieces are built. */
export const hasDays = (f: BuildFile): boolean => f.tasks.some((t) => !t.title && (t.plan || t.real)) && f.out.length + f.into.length > 0
