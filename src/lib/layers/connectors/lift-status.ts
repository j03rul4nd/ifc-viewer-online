// ─── lift-status ──────────────────────────────────────────────────────────────
// Live lift / run status for a ski-resort twin (PAID connector, built dark).
// The source is a feed URL the resort provides under contract; this module only
// defines the schema, normalises loose payloads into it and matches entries to
// the OSM aerialway / piste features drawn in the scene.

import { planIncludes } from '../../plans/plans'
import type { PlanKey } from '../../plans/types'

export type LiftRunState = 'open' | 'closed' | 'hold' | 'scheduled'

export interface StatusEntry {
  id: string
  osmRef?: string
  name: string
  status: LiftRunState
}

export interface LiftStatus {
  resortId: string
  /** ISO 8601 timestamp of the source snapshot. */
  updatedAt: string
  lifts: StatusEntry[]
  runs: StatusEntry[]
}

/** Paid connector config: the resort-provided feed. */
export interface LiftStatusConfig {
  resortId: string
  feedUrl: string
  headers?: Record<string, string>
}

/** The lift-status connector is sold on Pro and above. */
export function liftStatusEnabled(plan: PlanKey): boolean {
  return planIncludes(plan, 'pro')
}

const STATE_WORDS: Array<[RegExp, LiftRunState]> = [
  [/^(hold|paused?|stopped|stand ?by|aturat|en espera|wind ?hold)/, 'hold'],
  [/^(scheduled|planned|soon|programat|previst|previsio|previsió|prevu)/, 'scheduled'],
  [/^(parcialment|partial|partially|open|opened|obert|oberta|habilitat|habilitada|ouvert|abierto|abierta|true|1|yes|on)\b/, 'open'],
]

/** Map a free-form status label (EN/CA/ES/FR) to the schema state. Unknown → closed. */
export function normaliseState(raw: unknown): LiftRunState {
  if (raw === true) return 'open'
  if (raw === false || raw == null) return 'closed'
  const s = String(raw).trim().toLowerCase()
  for (const [re, st] of STATE_WORDS) if (re.test(s)) return st
  return 'closed'
}

function asEntries(raw: unknown): StatusEntry[] {
  if (!Array.isArray(raw)) return []
  const out: StatusEntry[] = []
  raw.forEach((r, i) => {
    if (!r || typeof r !== 'object') return
    const o = r as Record<string, unknown>
    const name = String(o.name ?? o.title ?? o.label ?? '').trim()
    if (!name) return
    const ref = o.osmRef ?? o.ref ?? o.osm_ref
    const e: StatusEntry = {
      id: String(o.id ?? o.code ?? `${slug(name)}-${i}`),
      name,
      status: normaliseState(o.status ?? o.state ?? o.open),
    }
    if (ref != null && String(ref).trim()) e.osmRef = String(ref).trim()
    out.push(e)
  })
  return out
}

/** Normalise a loosely-shaped feed payload into the schema. Throws on non-objects. */
export function normaliseLiftStatus(raw: unknown, resortId?: string): LiftStatus {
  if (!raw || typeof raw !== 'object') throw new Error('lift-status: payload is not an object')
  const o = raw as Record<string, unknown>
  const updated = o.updatedAt ?? o.updated ?? o.timestamp
  const d = updated != null ? new Date(updated as string | number) : new Date()
  return {
    resortId: String(o.resortId ?? o.resort ?? resortId ?? 'unknown'),
    updatedAt: (isNaN(d.getTime()) ? new Date() : d).toISOString(),
    lifts: asEntries(o.lifts ?? o.facilities),
    runs: asEntries(o.runs ?? o.slopes ?? o.pistes),
  }
}

/** Fetch the resort feed (paid). Caller provides the plan; free plans are refused. */
export async function fetchLiftStatus(
  cfg: LiftStatusConfig,
  plan: PlanKey,
  fetchImpl: typeof fetch = fetch,
): Promise<LiftStatus> {
  if (!liftStatusEnabled(plan)) throw new Error('lift-status: requires a paid plan')
  const res = await fetchImpl(cfg.feedUrl, { headers: cfg.headers })
  if (!res.ok) throw new Error(`lift-status: feed HTTP ${res.status}`)
  return normaliseLiftStatus(await res.json(), cfg.resortId)
}

// ── name matching ────────────────────────────────────────────────────────────

const STOP = new Set([
  'tsd', 'tsf', 'tc', 'tk', 'tq', 'tcd', 'tr', 'cb', 'tb', 'ts', 'cinta', 'telecadira', 'telesella', 'telesqui',
  'telecabina', 'teleferic', 'telef', 'telesilla', 'chairlift', 'gondola', 'draglift', 'platter', 'tbar',
  'de', 'del', 'dels', 'la', 'les', 'el', 'els', 'l', 'd', 'i', 'the', 'pista',
])

/** Lowercase, strip accents/punctuation/Catalan articles and lift-type prefixes. */
export function normaliseName(name: string): string {
  return name
    .replace(/l·l/gi, 'll')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[’'`]/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .filter((t) => t && !STOP.has(t))
    .join(' ')
}

function slug(s: string): string {
  return normaliseName(s).replace(/ /g, '-') || 'item'
}

function lev(a: string, b: string): number {
  const m = a.length, n = b.length
  if (!m) return n
  if (!n) return m
  let prev = Array.from({ length: n + 1 }, (_, j) => j)
  for (let i = 1; i <= m; i++) {
    const cur = [i]
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    prev = cur
  }
  return prev[n]
}

/** Similarity 0..1 between two names after normalisation. */
export function nameSimilarity(a: string, b: string): number {
  const x = normaliseName(a), y = normaliseName(b)
  if (!x || !y) return 0
  if (x === y) return 1
  return 1 - lev(x, y) / Math.max(x.length, y.length)
}

/** Minimal shape of an OSM aerialway / piste feature in the scene. */
export interface OsmSkiFeature {
  id: string | number
  properties?: Record<string, unknown> | null
}

export interface StatusMatch {
  entry: StatusEntry
  featureId: string | number
  by: 'ref' | 'name'
  score: number
}

/**
 * Match status entries to OSM features: exact `ref` first, then best fuzzy name
 * (≥ minScore). Each feature is used at most once.
 */
export function matchStatusToOsm(entries: StatusEntry[], features: OsmSkiFeature[], minScore = 0.8): StatusMatch[] {
  const used = new Set<string | number>()
  const out: StatusMatch[] = []
  const pending: StatusEntry[] = []
  for (const e of entries) {
    const ref = e.osmRef?.toLowerCase()
    const f = ref ? features.find((ft) => !used.has(ft.id) && String(ft.properties?.ref ?? '').toLowerCase() === ref) : undefined
    if (f) { used.add(f.id); out.push({ entry: e, featureId: f.id, by: 'ref', score: 1 }) }
    else pending.push(e)
  }
  for (const e of pending) {
    let best: OsmSkiFeature | undefined
    let bestS = 0
    for (const f of features) {
      if (used.has(f.id)) continue
      const n = f.properties?.name
      if (typeof n !== 'string') continue
      const s = nameSimilarity(e.name, n)
      if (s > bestS) { bestS = s; best = f }
    }
    if (best && bestS >= minScore) { used.add(best.id); out.push({ entry: e, featureId: best.id, by: 'name', score: bestS }) }
  }
  return out
}
