// What is needed of a version to put photos on it: its storeys, their plans and
// its place on the map. Made once, in workers that are closed when they end, and
// kept: the next time it opens at once.

import type { EvidencePlanOut } from '../../workers/evidence-plan.worker'
import type { GeoExtractOutMessage } from '../../workers/geo-extract.worker'
import type { GeorefExtraction } from '../geo/geo-types'
import { MAX_FILE } from '../workspace/round-clash/run'
import { keepSiteModel, siteModelKept, type SiteModel } from './store'

export type NoModel = 'no-file' | 'too-big' | 'unreadable' | 'no-network'
/** What reads a model comes from the web the first time: without network its failure says nothing of the file. */
const offline = (): boolean => typeof navigator !== 'undefined' && navigator.onLine === false
/** Opening a big file says nothing for minutes; longer than this it is not coming back. */
const SILENCE_MS = 300_000

const plansOf = (blob: Blob, signal: AbortSignal | undefined, tell: (f: number) => void): Promise<Pick<SiteModel, 'storeys' | 'plans' | 'rooms' | 'fit' | 'axes'> | 'too-big' | 'unreadable'> => new Promise((res, rej) => {
  const w = new Worker(new URL('../../workers/evidence-plan.worker.ts', import.meta.url), { type: 'module', name: 'evidence-plan' })
  let timer: ReturnType<typeof setTimeout>
  const end = (f: () => void): void => { clearTimeout(timer); signal?.removeEventListener('abort', stop); w.terminate(); f() }
  const stop = (): void => end(() => rej(new DOMException('aborted', 'AbortError'))), wait = (): void => { clearTimeout(timer); timer = setTimeout(() => end(() => res('too-big')), SILENCE_MS) }
  if (signal?.aborted) { stop(); return }
  signal?.addEventListener('abort', stop, { once: true })
  w.onmessage = (e: MessageEvent<EvidencePlanOut>) => { const m = e.data; wait(); if (m.type === 'done') end(() => res({ storeys: m.storeys, plans: m.plans, rooms: m.rooms, fit: m.fit, ...(m.axes ? { axes: m.axes } : {}) })); else if (m.type === 'error') end(() => res(m.why)); else tell(m.f) }
  w.onerror = (e) => { e.preventDefault(); end(() => res(/memory/i.test(e.message ?? '') ? 'too-big' : 'unreadable')) }
  wait(); w.postMessage({ blob })
})

/** Null when it could not be read: then the model has no place, and it is not said to be in one. */
async function placeOf(blob: Blob): Promise<GeorefExtraction | null> {
  const buffer = await blob.arrayBuffer(), id = 'site'
  return new Promise((res) => {
    const w = new Worker(new URL('../../workers/geo-extract.worker.ts', import.meta.url), { type: 'module', name: 'geo-extract' }), end = (v: GeorefExtraction | null): void => { clearTimeout(t); w.terminate(); res(v) }, t = setTimeout(() => end(null), 60_000)
    w.onmessage = (e: MessageEvent<GeoExtractOutMessage>) => end(e.data.type === 'done' ? e.data.extraction : null)
    w.onerror = (e) => { e.preventDefault(); end(null) }
    w.postMessage({ type: 'extract', id, buffer }, [buffer])
  })
}

export async function siteModelOf(deliveryId: string, blob: () => Promise<Blob | null>, o: { signal?: AbortSignal; tell?: (f: number) => void } = {}): Promise<SiteModel | NoModel> {
  const had = await siteModelKept(deliveryId)
  // One kept before the facts were read is made again, while its file is here. If it is not, what was kept is still good.
  // And so is one of a bridge or a road, kept when it had nothing to be put on.
  // And one of a bridge kept before its joints and its abutments were called so.
  if (had?.fit && (had.storeys.length || had.axes) && (had.kinds || !had.plans.some((p) => p.each))) return had
  const b = await blob()
  if (!b) return had ?? 'no-file'
  if (b.size > MAX_FILE) return had ?? 'too-big'
  const got = await plansOf(b, o.signal, (f) => o.tell?.(f))
  if (typeof got === 'string') return had ?? (got === 'unreadable' && offline() ? 'no-network' : got)
  const m: SiteModel = { v: 1, kinds: true, ...got, geo: await placeOf(b) }
  // Its place could not be looked for: kept so, it would never be on the map again.
  if (!m.geo && offline()) return m
  // No room for it: it is made again the next time.
  await keepSiteModel(deliveryId, m)
  return m
}
