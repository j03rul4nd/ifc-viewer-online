// ─── Paid tier: server-side cropped official tiles (DESIGN, OFF) ──────────────
// Free tier = browser only, zero server cost (AGENTS.md). For paying workspaces
// a Worker route could fetch the official tile server-side, crop it around the
// model and cache the result, so the cloud appears with one click.
//
// Status per provider (2026-12-22):
//   • ICGC (CC BY 4.0, open folder, no captcha): ALLOWED. Licence permits
//     redistribution and derived products with attribution. The server fetch is
//     plain HTTP (CORS does not apply server-side).
//   • PNOA / CNIG: NOT POSSIBLE AS-IS. The licence (CC BY 4.0-compatible) would
//     allow serving derived crops, but the only download path is the CNIG
//     centre behind a reCAPTCHA; a backend would hit the same captcha and must
//     not solve or bypass it. Viable only via (a) a bulk-data agreement / FTP
//     delivery requested from CNIG in writing, or (b) the user's own downloaded
//     file uploaded to their workspace.
//
// Proposed route (not deployed, not implemented server-side):
//   POST /api/lidar/crop  { provider, tileIds[], epsg, centreE, centreN, radiusM, maxPoints }
//     → 200 { url: signed R2 URL of the cropped LAS/COPC, points, attribution }
//   Cache key: provider + tileId + round(centre, 10 m) + radius + budget; R2,
//   30-day TTL; one in-flight job per key; workspace credit charged per miss.
//
// The client only calls it when the build flag is on AND the workspace is paid.

import type { LidarProvider } from './lidar-providers'

export interface PaidCropRequest {
  provider: LidarProvider['id']
  tileIds: string[]
  epsg: string
  centreE: number
  centreN: number
  radiusM: number
  maxPoints: number
}

export interface PaidCropResponse {
  url: string
  points: number
  attribution: string
}

export interface PaidTileBackend {
  crop(req: PaidCropRequest, signal?: AbortSignal): Promise<PaidCropResponse>
}

/** Build-time flag, OFF by default (`VITE_FEATURE_PAID_LIDAR=true|1`). */
export function isPaidLidarEnabled(): boolean {
  const v = import.meta.env.VITE_FEATURE_PAID_LIDAR as string | undefined
  return v === 'true' || v === '1'
}

/** Providers a server may legitimately fetch on the user's behalf. */
export function serverFetchAllowed(provider: LidarProvider['id']): boolean {
  return provider === 'icgc-lidar-territorial'
}

/** Null unless the flag is on and the workspace is paid. No network otherwise. */
export function getPaidTileBackend(opts: { paidWorkspace: boolean; apiBase: string }): PaidTileBackend | null {
  if (!isPaidLidarEnabled() || !opts.paidWorkspace) return null
  return {
    async crop(req, signal) {
      if (!serverFetchAllowed(req.provider)) throw new Error('providerNotServerFetchable')
      const res = await fetch(`${opts.apiBase}/api/lidar/crop`, {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(req), signal, credentials: 'include',
      })
      if (!res.ok) throw new Error(`lidarCrop ${res.status}`)
      return await res.json() as PaidCropResponse
    },
  }
}
