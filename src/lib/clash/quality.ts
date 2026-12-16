// ─── clash quality: tolerances, ignore rules, issues, stable ids ──────────────
// Pure functions between the raw engine output and what a coordinator reads.
//
//   tolerance per discipline pair  a duct touching a wall by 3 mm is not a
//                                  problem; a pipe 3 mm into a beam is;
//   ignore rules                   same system, insulation and coverings on
//                                  their host, openings and voids, parts of
//                                  one assembly (the engine skips those);
//   issues                         raw clashes merged into what one person
//                                  fixes: one element pair, or one element
//                                  running through neighbours a hand apart;
//   stable ids                     a short code from the GlobalIds, so "C-7F2A"
//                                  is the same clash after the next upload.

import type { ClashElement, ClashResult, ClashStatus, ClashRecord } from './model'

// ── tolerance per discipline pair ──────────────────────────────────────────────

/** Hard-clash tolerance (m) per discipline pair, order-free. */
const PAIR_TOLERANCE: Record<string, number> = {
  'A|A': 0.02, 'A|S': 0.025, 'A|M': 0.01, 'A|E': 0.01, 'A|P': 0.01,
  'S|S': 0.01, 'M|S': 0.005, 'E|S': 0.005, 'P|S': 0.005,
  'M|M': 0.005, 'E|M': 0.005, 'M|P': 0.005, 'E|E': 0.005, 'E|P': 0.005, 'P|P': 0.005,
}

/** Clearance (soft clash) per pair: the gap a trade needs around the other. */
const PAIR_CLEARANCE: Record<string, number> = {
  'M|S': 0.05, 'P|S': 0.05, 'E|S': 0.03, 'E|M': 0.1, 'M|P': 0.05, 'E|P': 0.1,
}

const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`)

export function pairTolerance(a: string, b: string): number {
  return PAIR_TOLERANCE[pairKey(a.toUpperCase(), b.toUpperCase())] ?? 0.01
}

export function pairClearance(a: string, b: string): number | null {
  return PAIR_CLEARANCE[pairKey(a.toUpperCase(), b.toUpperCase())] ?? null
}

// ── ignore rules ───────────────────────────────────────────────────────────────

export type IgnoreReason = 'same_system' | 'insulation' | 'opening' | 'duplicate_of_self'

export interface IgnoreOptions {
  sameSystem: boolean
  insulation: boolean
  openings: boolean
}

export const DEFAULT_IGNORE: IgnoreOptions = { sameSystem: true, insulation: true, openings: true }

const COVERING = /^IFC(COVERING|DUCTFITTING_INSULATION|INSULATION)/
const INSULATION_NAME = /insul|aislam|isol|d[äa]mm|lagging|coquill|izol|保温|断熱|绝热/i
const OPENING = /^IFC(OPENINGELEMENT|OPENINGSTANDARDCASE|VOIDINGFEATURE|SURFACEFEATURE|PROJECTIONELEMENT)$/
const OPENING_NAME = /\b(opening|void|hueco|ouverture|aussparung|durchbruch|apertura|abertura|sleeve|pasamuros)\b/i
const isCovering = (e: ClashElement) => COVERING.test(e.category) || INSULATION_NAME.test(e.name ?? '')
const isOpening = (e: ClashElement) => OPENING.test(e.category) || OPENING_NAME.test(e.name ?? '')

/** Why a clash is noise, or null when it should be reviewed. */
export function ignoreReason(r: ClashResult, o: IgnoreOptions = DEFAULT_IGNORE): IgnoreReason | null {
  if (r.a.modelId === r.b.modelId && r.a.localId === r.b.localId) return 'duplicate_of_self'
  if (o.openings && (isOpening(r.a) || isOpening(r.b))) return 'opening'
  // Insulation or a lining on whatever it wraps: only when the other side is
  // not itself a covering (two clashing coverings are a real problem).
  if (o.insulation && isCovering(r.a) !== isCovering(r.b)) return 'insulation'
  if (o.sameSystem && r.kind === 'hard' && r.a.modelId === r.b.modelId && r.a.system && r.a.system !== '—' && r.a.system === r.b.system) return 'same_system'
  return null
}

export function applyIgnore(results: ClashResult[], o: IgnoreOptions = DEFAULT_IGNORE): { kept: ClashResult[]; ignored: Record<IgnoreReason, number> } {
  const ignored: Record<IgnoreReason, number> = { same_system: 0, insulation: 0, opening: 0, duplicate_of_self: 0 }
  const kept: ClashResult[] = []
  for (const r of results) {
    const why = ignoreReason(r, o)
    if (why) ignored[why]++
    else kept.push(r)
  }
  return { kept, ignored }
}

// ── stable ids ─────────────────────────────────────────────────────────────────

/** FNV-1a, 32 bit: tiny, stable across runs and machines. */
export function hash32(s: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) }
  return h >>> 0
}

/** The pair without the test: the same two elements are one problem whichever test found them. */
export function pairOf(key: string): string {
  return key.slice(key.indexOf('|') + 1)
}

/** Short human id ("C-7F2A1C") from the pair of GlobalIds. */
export function shortId(key: string): string {
  return `C-${hash32(pairOf(key)).toString(16).toUpperCase().padStart(8, '0').slice(0, 6)}`
}

/** A UUID shape derived from a key, so a re-export updates BCF topics instead of duplicating them. */
export function stableUuid(key: string): string {
  const h = [hash32(key), hash32(`b${key}`), hash32(`c${key}`), hash32(`d${key}`)].map((n) => n.toString(16).padStart(8, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-${((parseInt(h[16], 16) & 3) | 8).toString(16)}${h.slice(17, 20)}-${h.slice(20, 32)}`
}

// ── issues ─────────────────────────────────────────────────────────────────────

export interface ClashIssue {
  /** Stable: the short id of the smallest member pair. */
  id: string
  /** Element that ties the members together (the duct through twelve beams), if any. */
  lead: ClashElement
  clashes: ClashResult[]
  storey: string
  /** Grid cell label, "C3" style, on the plan (x, -z in scene axes). */
  cell: string
  worst: ClashResult
  kind: 'hard' | 'clearance' | 'duplicate'
}

export interface IssueOptions {
  /** Clashes on one element closer than this (m) merge. */
  radius: number
  /** Plan grid cell size (m) for the cell label. */
  cell: number
}

export const DEFAULT_ISSUE: IssueOptions = { radius: 1.5, cell: 8 }

const elKey = (e: ClashElement) => `${e.modelId}#${e.localId}`

export function gridCell(point: readonly number[], size: number): string {
  const col = Math.floor(point[0] / size)
  const row = Math.floor(-point[2] / size)
  const letters = (n: number): string => {
    let s = ''
    let k = Math.abs(n)
    do { s = String.fromCharCode(65 + (k % 26)) + s; k = Math.floor(k / 26) - 1 } while (k >= 0)
    return n < 0 ? `-${s}` : s
  }
  return `${letters(col)}${row + 1}`
}

const severity = (r: ClashResult) => (r.kind === 'hard' ? 1 + r.depth : 1 - Math.min(1, r.distance))

/**
 * Raw clashes → issues. Two clashes join when they are the same element pair
 * (from different tests), or share one element and lie within `radius` of
 * each other. Union-find over a spatial hash: O(n) for real models.
 */
export function groupIssues(results: ClashResult[], o: IssueOptions = DEFAULT_ISSUE): ClashIssue[] {
  const n = results.length
  const parent = new Int32Array(n).map((_, i) => i)
  const find = (i: number): number => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i] } return i }
  const union = (i: number, j: number) => { const a = find(i), b = find(j); if (a !== b) parent[Math.max(a, b)] = Math.min(a, b) }

  const byPair = new Map<string, number>()
  results.forEach((r, i) => {
    const p = pairOf(r.key)
    const j = byPair.get(p)
    if (j === undefined) byPair.set(p, i); else union(i, j)
  })
  // Per element, a spatial hash of its clash points at `radius`.
  const cs = Math.max(1e-3, o.radius)
  const perEl = new Map<string, Map<string, number[]>>()
  const r2 = o.radius * o.radius
  results.forEach((r, i) => {
    const [x, y, z] = r.point
    const cx = Math.floor(x / cs), cy = Math.floor(y / cs), cz = Math.floor(z / cs)
    for (const e of [r.a, r.b]) {
      const k = elKey(e)
      let grid = perEl.get(k)
      if (!grid) perEl.set(k, (grid = new Map()))
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
        const cell = grid.get(`${cx + dx},${cy + dy},${cz + dz}`)
        if (!cell) continue
        for (const j of cell) {
          const q = results[j].point
          if ((q[0] - x) ** 2 + (q[1] - y) ** 2 + (q[2] - z) ** 2 <= r2) union(i, j)
        }
      }
      const own = `${cx},${cy},${cz}`
      const list = grid.get(own)
      if (list) list.push(i); else grid.set(own, [i])
    }
  })

  const groups = new Map<number, ClashResult[]>()
  for (let i = 0; i < n; i++) {
    const root = find(i)
    const g = groups.get(root)
    if (g) g.push(results[i]); else groups.set(root, [results[i]])
  }
  // Cells count from the south-west corner of the clashes, so labels read A1, B3…
  let ox = Infinity, oz = -Infinity
  for (const r of results) { ox = Math.min(ox, r.point[0]); oz = Math.max(oz, r.point[2]) }
  const issues: ClashIssue[] = []
  for (const clashes of groups.values()) {
    const count = new Map<string, number>()
    for (const r of clashes) for (const e of [r.a, r.b]) count.set(elKey(e), (count.get(elKey(e)) ?? 0) + 1)
    let worst = clashes[0]
    for (const r of clashes) if (severity(r) > severity(worst)) worst = r
    const leadKey = [...count].sort((p, q) => q[1] - p[1] || (p[0] < q[0] ? -1 : 1))[0][0]
    const lead = elKey(worst.a) === leadKey ? worst.a : elKey(worst.b) === leadKey ? worst.b : (clashes.find((r) => elKey(r.a) === leadKey)?.a ?? clashes[0].a)
    const ids = clashes.map((r) => shortId(r.key)).sort()
    issues.push({
      id: ids[0],
      lead,
      clashes,
      storey: worst.a.storey || worst.b.storey || '',
      cell: gridCell([worst.point[0] - ox, 0, worst.point[2] - oz], o.cell),
      worst,
      kind: worst.test === DUPLICATE_TEST ? 'duplicate' : worst.kind,
    })
  }
  return issues.sort((p, q) => q.clashes.length - p.clashes.length || severity(q.worst) - severity(p.worst) || (p.id < q.id ? -1 : 1))
}

/** Engine test id used for duplicate-element hits. */
export const DUPLICATE_TEST = '__duplicate'

/** One status for an issue: the most urgent of its members. */
export function issueStatus(issue: ClashIssue, records: Record<string, ClashRecord>): ClashStatus {
  const order: ClashStatus[] = ['new', 'active', 'resolved', 'approved']
  let best = 3
  for (const r of issue.clashes) best = Math.min(best, order.indexOf(records[r.key]?.status ?? 'new'))
  return order[best]
}

// ── the free preview ───────────────────────────────────────────────────────────

/** Issues a free run shows in full; every count is still real. */
export const FREE_PREVIEW_ISSUES = 20

export function previewSlice<T>(items: T[], full: boolean, limit = FREE_PREVIEW_ISSUES): { shown: T[]; hidden: number } {
  if (full || items.length <= limit) return { shown: items, hidden: 0 }
  return { shown: items.slice(0, limit), hidden: items.length - limit }
}
