// ─── Project memory: health snapshots (pure) ─────────────────────────────────
// One validation run → one small JSON summary. Only numbers, rule ids and the
// file name; never geometry, properties, GUIDs or any other IFC content. The
// same shape is stored locally (IndexedDB) and, once the account sync ships,
// on the user's account (D-372, T-392).

import type { ValidationResult } from '../../types'

export interface HealthSnapshot {
  /** Stable project identity derived from the file name (see projectIdentity). */
  projectKey: string
  /** Human-readable project label (file stem without version tokens). */
  projectLabel: string
  /** Version token found in the file name ("v5", "revc", "p02"), if any. */
  versionLabel: string | null
  /** File name as opened (no path). */
  fileName: string
  schema: string | null
  score: number
  errors: number
  warnings: number
  info: number
  total: number
  elementCount: number
  /** Top 20 rule ids by issue count. */
  rules: Record<string, number>
  ts: number
}

export const MAX_RULES_PER_SNAPSHOT = 20

const VERSION_RE = /(?:^|[\s._-])(v(?:er(?:sion)?)?[\s._-]?\d+(?:\.\d+)*|r(?:ev)?[\s._-]?(?:\d+|[a-z])|p\d{2,}|c\d{2,})$/i
const DATE_RE = /(?:^|[\s._-])(\d{4}[-_.]?\d{2}[-_.]?\d{2})$/

function baseName(fileName: string): string {
  return fileName.split(/[\\/]/).pop() ?? fileName
}

function stemOf(fileName: string): string {
  return baseName(fileName).replace(/\.(ifc|ifczip|ifcxml|frag)$/i, '').trim()
}

/**
 * Project identity from a file name: "ACME-ARC-M3_v5.ifc" and "acme-arc-m3 v4.ifc"
 * are the same project. Trailing version / revision / date tokens and "(1)"
 * browser-download copies are stripped; the rest is lower-cased with
 * separators collapsed.
 */
export function projectIdentity(fileName: string): { key: string; label: string; version: string | null } {
  let stem = stemOf(fileName).replace(/\s*\(\d+\)$/, '')
  let version: string | null = null
  for (let i = 0; i < 3; i++) {
    const d = DATE_RE.exec(stem)
    if (d && d.index > 0) { stem = stem.slice(0, d.index).trim(); continue }
    const m = VERSION_RE.exec(stem)
    if (m && m.index > 0) {
      version ??= m[1].replace(/[\s._-]+/g, '').toLowerCase()
      stem = stem.slice(0, m.index).trim()
      continue
    }
    break
  }
  const label = stem.replace(/[\s._-]+$/, '') || stemOf(fileName)
  const key = label.toLowerCase().replace(/[\s._-]+/g, '-').replace(/[^\p{L}\p{N}-]/gu, '').slice(0, 80) || 'model'
  return { key, label: label.slice(0, 80), version }
}

/** Schema from the first bytes of a STEP file (FILE_SCHEMA(('IFC4'))). */
export function schemaFromHeader(head: string): string | null {
  const m = /FILE_SCHEMA\s*\(\s*\(\s*'([A-Z0-9_]+)'/i.exec(head)
  return m ? m[1].toUpperCase() : null
}

export function buildSnapshot(
  result: ValidationResult,
  model: { fileName: string; elementCount: number; schema?: string | null },
  ts: number = Date.now(),
): HealthSnapshot {
  const id = projectIdentity(model.fileName)
  const rules: Record<string, number> = {}
  Object.entries(result.stats.byRule ?? {})
    .filter(([, n]) => n > 0)
    .sort(([a, x], [b, y]) => y - x || a.localeCompare(b))
    .slice(0, MAX_RULES_PER_SNAPSHOT)
    .forEach(([r, n]) => { rules[r.slice(0, 64)] = n })
  return {
    projectKey: id.key,
    projectLabel: id.label,
    versionLabel: id.version,
    fileName: baseName(model.fileName).slice(0, 120),
    schema: model.schema ?? null,
    score: Math.round(result.qualityScore ?? 0),
    errors: result.stats.errors,
    warnings: result.stats.warnings,
    info: result.stats.info,
    total: result.stats.total,
    elementCount: model.elementCount,
    rules,
    ts,
  }
}

export interface SnapshotTrend {
  /** Score of the oldest snapshot kept for this project. */
  firstScore: number
  previous: HealthSnapshot
  current: HealthSnapshot
  /** Issues that went away / appeared vs the previous run (by rule counts). */
  fixed: number
  added: number
  /** True when previous and current come from different files (a new version). */
  newVersion: boolean
  runs: number
}

/** Same run twice (re-validation of the same file with the same numbers)? */
export function sameRun(a: HealthSnapshot, b: HealthSnapshot): boolean {
  return a.fileName === b.fileName && a.score === b.score && a.total === b.total && a.errors === b.errors
}

/** Trend for the newest snapshot vs the one before it; null without history. */
export function trendOf(history: readonly HealthSnapshot[]): SnapshotTrend | null {
  if (history.length < 2) return null
  const sorted = [...history].sort((a, b) => a.ts - b.ts)
  const current = sorted[sorted.length - 1]
  const previous = sorted[sorted.length - 2]
  let fixed = 0
  let added = 0
  const ids = new Set([...Object.keys(previous.rules), ...Object.keys(current.rules)])
  for (const r of ids) {
    const d = (current.rules[r] ?? 0) - (previous.rules[r] ?? 0)
    if (d > 0) added += d
    else fixed -= d
  }
  return {
    firstScore: sorted[0].score,
    previous,
    current,
    fixed,
    added,
    newVersion: previous.fileName !== current.fileName,
    runs: sorted.length,
  }
}
