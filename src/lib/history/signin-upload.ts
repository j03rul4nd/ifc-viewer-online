// ─── Sign-in upload of local history ─────────────────────────────────────────
// When a user signs in, push the runs this device already recorded locally
// that the server does not have yet. Once per user per device (localStorage
// marker), idempotent (dedupe by run timestamp, the same key mergeHistories
// uses), sequential, capped well under the API's 60 writes/hour. Silent on
// failure: the marker is only set after a clean pass, so a later sign-in
// retries and the dedupe keeps it from double-posting.

import type { AccountHistoryClient, HistoryBackend } from './history-store'
import type { HealthSnapshot } from './snapshot'

/** Stay under the Worker's 60 writes/hour, leaving room for live runs. */
export const SIGNIN_UPLOAD_CAP = 40
const MARKER_PREFIX = 'ifcv-history-uploaded:'

export const uploadMarkerKey = (userId: string) => MARKER_PREFIX + userId

type KV = Pick<Storage, 'getItem' | 'setItem'>

function safeStorage(): KV | null {
  try { return typeof localStorage === 'undefined' ? null : localStorage } catch { return null }
}

export interface SigninUploadDeps {
  userId: string
  local: HistoryBackend
  client: AccountHistoryClient
  storage?: KV | null
  cap?: number
}

/** @returns how many snapshots were posted. Never throws. */
export async function uploadLocalHistoryOnSignIn(deps: SigninUploadDeps): Promise<number> {
  const storage = deps.storage === undefined ? safeStorage() : deps.storage
  let posted = 0
  try {
    if (!deps.userId || !deps.local.listAll) return 0
    const key = uploadMarkerKey(deps.userId)
    if (storage?.getItem(key)) return 0
    const all = (await deps.local.listAll()).filter((s) => Number.isFinite(s.ts))
    all.sort((a, b) => b.ts - a.ts) // newest first: the cap keeps recent runs
    const byProject = new Map<string, HealthSnapshot[]>()
    for (const s of all) {
      const list = byProject.get(s.projectKey) ?? []
      list.push(s)
      byProject.set(s.projectKey, list)
    }
    const cap = deps.cap ?? SIGNIN_UPLOAD_CAP
    const todo: HealthSnapshot[] = []
    for (const [projectKey, snaps] of byProject) {
      if (todo.length >= cap) break
      const known = new Set((await deps.client.listHistory(projectKey)).map((r) => r.ts))
      for (const s of snaps) if (!known.has(s.ts)) todo.push(s)
    }
    // Oldest first on the wire so server-side eviction keeps the newest.
    const batch = todo.sort((a, b) => b.ts - a.ts).slice(0, cap).sort((a, b) => a.ts - b.ts)
    for (const s of batch) {
      await deps.client.postSnapshot(s)
      posted++
    }
    try { storage?.setItem(key, String(Date.now())) } catch { /* private mode */ }
  } catch { /* offline / rate limited / quota: retry on a later sign-in */ }
  return posted
}
