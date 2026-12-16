/// <reference lib="webworker" />
// ─── horizon.worker ───────────────────────────────────────────────────────────
// The far-horizon mask off the main thread. The worker fetches the elevation
// grids itself (a wide coarse one and a fine one close in), computes the 360
// angles and returns ONLY those (1.4 KB) plus provenance: the grids — a few MB
// while decoding — never cross to the page and are dropped before replying,
// which is what keeps it inside an iPhone's memory budget. One job at a time.

import { computeHorizon, type HorizonMask } from '../lib/solar-analysis/horizon'
import { selectProvider } from '../lib/geo/elevation/providers'
import type { Bbox4326, ElevIO, HeightGrid } from '../lib/geo/elevation/types'

export interface HorizonJob {
  type: 'horizon'
  id: number
  lat: number
  lon: number
  /** Elevation model; default = the automatic choice (IGN in Spain, else Terrarium). */
  providerId?: string | null
  observerHeightM?: number
  observerElevationM?: number
  /** Wide grid: half side and cell, metres. Default 20 km at 150 m. */
  farHalfM?: number
  farCellM?: number
  /** Fine grid: default 3 km at 30 m. 0 = none. */
  nearHalfM?: number
  nearCellM?: number
  /** Grids already in hand (tests, a user DEM): skips the fetch. */
  grids?: { far: HeightGrid; near?: HeightGrid }
}

export type HorizonReply =
  | { type: 'horizon'; id: number; ok: true; mask: HorizonMask }
  | { type: 'horizon'; id: number; ok: false; error: string }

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

function bboxAround(lat: number, lon: number, halfM: number): Bbox4326 {
  const dLat = halfM / 111320, dLon = halfM / (111320 * Math.cos((lat * Math.PI) / 180))
  return [lon - dLon, lat - dLat, lon + dLon, lat + dLat]
}

async function run(job: HorizonJob): Promise<HorizonMask> {
  let far = job.grids?.far, near = job.grids?.near
  if (!far) {
    const provider = selectProvider(job.lat, job.lon, { explicitId: job.providerId ?? null })
    far = await provider.fetchGrid({ bbox4326: bboxAround(job.lat, job.lon, job.farHalfM ?? 20000), targetCellM: job.farCellM ?? 150 }, io)
    const nearHalf = job.nearHalfM ?? 3000
    if (nearHalf > 0) {
      // Without the fine grid the far one still gives a horizon: not fatal.
      near = await provider.fetchGrid({ bbox4326: bboxAround(job.lat, job.lon, nearHalf), targetCellM: job.nearCellM ?? 30 }, io).catch(() => undefined)
    }
  }
  return computeHorizon(far, {
    lat: job.lat, lon: job.lon, near,
    observerHeightM: job.observerHeightM, observerElevationM: job.observerElevationM,
  })
}

self.onmessage = async (ev: MessageEvent<HorizonJob>) => {
  const job = ev.data
  if (job?.type !== 'horizon') return
  try {
    const mask = await run(job)
    const reply: HorizonReply = { type: 'horizon', id: job.id, ok: true, mask }
    ;(self as unknown as Worker).postMessage(reply, [mask.elevDeg.buffer])
  } catch (e) {
    const reply: HorizonReply = { type: 'horizon', id: job.id, ok: false, error: e instanceof Error ? e.message : String(e) }
    ;(self as unknown as Worker).postMessage(reply)
  }
}
