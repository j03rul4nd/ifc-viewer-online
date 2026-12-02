/// <reference lib="webworker" />
// ─── site-report.worker ───────────────────────────────────────────────────────
// The terrain part of the site report off the main thread: fetch one height
// grid over footprint + profile line, run cut/fill, slope, profile, contours,
// and reply with the small results only. The grid is dropped before replying
// (iPhone memory). One short-lived worker per request (site-report/client.ts).

import { providerById, selectProvider, UserRasterProvider } from '../lib/geo/elevation/providers'
import type { ElevIO, ProviderRef } from '../lib/geo/elevation/types'
import { profileLine, runTerrain, terrainWindow, windowCellM } from '../lib/site-report/terrain-run'
import type { TerrainResult } from '../lib/site-report/model'

export interface SiteTerrainJob {
  type: 'site-terrain'
  id: number
  rings4326: Array<Array<[number, number]>>
  provider: ProviderRef | null
  platformZ: number | null
  bearingDeg: number
  lengthM: number
}

export type SiteTerrainReply =
  | { type: 'site-terrain'; id: number; ok: true; result: TerrainResult }
  | { type: 'site-terrain'; id: number; ok: false; error: string }

const io: ElevIO = {
  fetch: (input, init) => fetch(input, init),
  decodeImage: async (url, signal) => {
    const res = await fetch(url, { signal })
    if (!res.ok) throw new Error(`terrain tile HTTP ${res.status} (${url})`)
    const bitmap = await createImageBitmap(await res.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
    try {
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('2d context unavailable in worker')
      ctx.drawImage(bitmap, 0, 0)
      return { data: ctx.getImageData(0, 0, bitmap.width, bitmap.height).data, width: bitmap.width, height: bitmap.height }
    } finally {
      bitmap.close()
    }
  },
}

async function run(job: SiteTerrainJob): Promise<TerrainResult> {
  const line = profileLine(job.rings4326, job.bearingDeg, job.lengthM)
  const bbox = terrainWindow(job.rings4326, line)
  const lat = (bbox[1] + bbox[3]) / 2, lon = (bbox[0] + bbox[2]) / 2
  const params = job.provider?.params ?? {}
  const file = typeof Blob !== 'undefined' && params.file instanceof Blob ? params.file : null
  const user = file ? new UserRasterProvider(file, (params.meta ?? {}) as Record<string, never>) : null
  const provider = (job.provider ? providerById(job.provider.id, { user }) : null) ?? selectProvider(lat, lon, { user })
  const grid = await provider.fetchGrid({ bbox4326: bbox, targetCellM: windowCellM(bbox) }, io)
  return runTerrain(grid, job.rings4326, { platformZ: job.platformZ, bearingDeg: job.bearingDeg, lengthM: job.lengthM })
}

self.onmessage = async (ev: MessageEvent<SiteTerrainJob>) => {
  const job = ev.data
  if (job?.type !== 'site-terrain') return
  try {
    const result = await run(job)
    const reply: SiteTerrainReply = { type: 'site-terrain', id: job.id, ok: true, result }
    ;(self as unknown as Worker).postMessage(reply)
  } catch (e) {
    const reply: SiteTerrainReply = { type: 'site-terrain', id: job.id, ok: false, error: e instanceof Error ? e.message : String(e) }
    ;(self as unknown as Worker).postMessage(reply)
  }
}
