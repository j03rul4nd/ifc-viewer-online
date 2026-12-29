// What arrived is prepared when it arrives, not when it is opened: the light
// form of the last version of each model is made once, one at a time, and left
// where the viewer looks for it. Nobody waits for this: with no room, with
// little memory or with the page out of sight, it is not made, and the viewer
// makes it on opening as always.

import type { CacheEntry } from '../../../types'
import { cacheRepo } from '../../cache-repository'
import type { IfcConvertPool } from '../../loading/ifc-convert-pool'
import { isHeavyConvert } from '../../loading/device-profile'
import { fingerprintBlob } from '../../loading/fingerprint'
import { buildCacheKey } from '../../opfs-cache'
import { localCdeStore } from '../cde/store'
import { newest } from '../projects/lines'
import type { Delivery } from '../projects/model'
import { keptFile, loadProjects } from '../projects/store'

/** The very file that the viewer is given: its name, its size and its day are how it finds what was made of it. */
export const fileOf = (b: Blob, d: Pick<Delivery, 'fileName' | 'at'>): File => new File([b], d.fileName, { lastModified: Date.parse(d.at) || 0 })

export interface ReadyParts {
  /** Somebody waits for something else: that goes first. */
  busy: () => boolean
  convert: (file: File, signal: AbortSignal) => Promise<{ fragments: ArrayBuffer; undrawn?: Awaited<ReturnType<IfcConvertPool['convert']>>['undrawn'] }>
}
type Made = 'made' | 'taken' | 'there' | 'no-file' | 'no-room' | 'too-big'

type Shapes = Awaited<ReturnType<ReadyParts['convert']>>
const blobOf = async (d: Delivery): Promise<Blob | null> => { const kept = await keptFile(d.fileId); return kept ? localCdeStore.getBlob(kept.id) : null }
/** It takes the place of nothing: what somebody opened before is worth more than what nobody has opened yet. */
async function keep(file: File, x: Shapes, all: readonly CacheEntry[], less = 0): Promise<boolean> {
  const n = x.fragments.byteLength, budget = await cacheRepo.getBudget(), used = all.reduce((m, e) => m + (e.fragmentsSize || 0), 0) - less
  if (!budget.ok || used + n > budget.value) return false
  return (await cacheRepo.saveEntry(buildCacheKey(file), { fragments: x.fragments, ifc: null, meta: { fileName: file.name, fileSize: file.size, fragmentsSize: n, cachedAt: Date.now(), contentHash: await fingerprintBlob(file), ...(x.undrawn ? { undrawn: x.undrawn } : {}) } })).ok
}
const entries = async (): Promise<CacheEntry[]> => { const l = await cacheRepo.listEntries(); return l.ok ? l.value : [] }

export async function prepareOne(d: Delivery, convert: ReadyParts['convert'], signal: AbortSignal): Promise<Made> {
  const b = await blobOf(d); if (!b) return 'no-file'
  const file = fileOf(b, d), all = await entries(); if (all.some((e) => e.key === buildCacheKey(file))) return 'there'
  // The picture of its cover was drawn from the very same bytes: what was made for it is good for this.
  const key0 = buildCacheKey({ name: d.fileName, size: b.size, lastModified: 0 }), full = `f2:${b.size}:${d.sha256}`, drawn = all.find((e) => e.key === key0 && e.contentHash === full), got = drawn ? await cacheRepo.findEntry(key0, full) : null
  const was = got?.ok && got.value ? new Uint8Array(got.value.fragments).buffer as ArrayBuffer : null
  if (!was && isHeavyConvert(b.size)) return 'too-big'
  const x: Shapes = was ? { fragments: was, ...(drawn?.undrawn ? { undrawn: drawn.undrawn } : {}) } : await convert(file, signal)
  if (signal.aborted) throw new DOMException('aborted', 'AbortError')
  if (!(await keep(file, x, all, was?.byteLength))) return 'no-room'
  if (was) await cacheRepo.deleteEntry(key0)
  return was ? 'taken' : 'made'
}
/** What was made of a version, for whoever draws it in another place: comparing draws the same ones. */
export async function readyOf(d: Delivery): Promise<Uint8Array | null> {
  const b = cacheRepo.isAvailable() ? await blobOf(d) : null; if (!b) return null
  const file = fileOf(b, d), r = await cacheRepo.findEntry(buildCacheKey(file), await fingerprintBlob(file))
  return r.ok && r.value ? new Uint8Array(r.value.fragments) : null
}
/** Somebody waited for it: the next time nobody does. */
export async function keepMade(d: Delivery, x: Shapes): Promise<void> {
  const b = cacheRepo.isAvailable() ? await blobOf(d) : null; if (!b) return
  const file = fileOf(b, d), all = await entries(); if (!all.some((e) => e.key === buildCacheKey(file))) await keep(file, x, all)
}

const LOCK = 'ifc-workspace-ready', wait = (ms: number): Promise<void> => new Promise((r) => { setTimeout(r, ms) }), queue: string[] = [], tried = new Set<string>()
let going = false, parts: ReadyParts | null = null
const seen = (): boolean => typeof document === 'undefined' || document.visibilityState === 'visible'

/** The models of a project, when nothing else is going on. Asking again costs nothing. */
export function readySoon(projectId: string, p: ReadyParts): void {
  parts = p; if (!cacheRepo.isAvailable()) return
  if (!queue.includes(projectId)) queue.unshift(projectId)
  if (going) return
  going = true
  const run = async (): Promise<void> => { while (queue.length) { const id = queue.shift()!; await one(id).catch(() => undefined) } }
  // One tab at a time.
  void (navigator.locks ? navigator.locks.request(LOCK, { ifAvailable: true }, (l) => (l ? run() : undefined)) : run()).catch(() => undefined).finally(() => { going = false })
}
async function one(projectId: string): Promise<void> {
  const p = loadProjects().find((x) => x.id === projectId); if (!p || p.example) return
  // The small ones first: soon there is something to see.
  for (const d of newest(p).filter((x) => x.fileId && !tried.has(x.id)).sort((a, b) => a.size - b.size)) {
    do await wait(1500); while (parts!.busy() || !seen())
    const stop = new AbortController(), look = setInterval(() => { if (!seen() || parts!.busy()) stop.abort() }, 400)
    try { await prepareOne(d, parts!.convert, stop.signal); tried.add(d.id) } catch { if (!stop.signal.aborted) tried.add(d.id); else if (!queue.includes(projectId)) queue.push(projectId) } finally { clearInterval(look) }
  }
}
