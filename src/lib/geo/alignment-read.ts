// ─── alignment-read ──────────────────────────────────────────────────────────
// The line a road or tunnel file SAYS it has: IfcAlignment, which the converter
// keeps as a curve of points, and its stationing, which stands on the IfcReferents
// (Pset_Stationing). Nothing is guessed: stations that do not fit the length of the
// line, or more than one line for the same stations, give a line without stationing.

import type { AxisPoint } from './tunnel-axis'

type Row = Record<string, unknown>
export interface AlignmentSource {
  getItemsOfCategories(categories: RegExp[]): Promise<Record<string, number[]>>
  getItemsData(ids: number[], config?: unknown): Promise<unknown[]>
}
/** In the axes of the model, y up, in the sense of the stationing. */
export interface ReadAlignment { points: AxisPoint[]; startPkM: number | null }

const REFERENTS_MAX = 2000
const value = (v: unknown): unknown => (v && typeof v === 'object' && 'value' in v ? (v as { value: unknown }).value : undefined)
const rows = (v: unknown): Row[] => (Array.isArray(v) ? (v as Row[]) : [])

function line(json: string): AxisPoint[] {
  const out: AxisPoint[] = [], curves = (JSON.parse(json) as { absolute?: Array<{ points: number[] | Record<string, number> }> }).absolute ?? []
  for (const c of curves) {
    const p = Array.isArray(c.points) ? c.points : Object.values(c.points)
    for (let i = 0; i + 2 < p.length; i += 3) {
      const last = out[out.length - 1], q = { x: p[i], y: p[i + 1], z: p[i + 2] }
      if (![q.x, q.y, q.z].every(Number.isFinite)) return []
      if (!last || Math.hypot(q.x - last.x, q.y - last.y, q.z - last.z) > 0.05) out.push(q)
    }
  }
  return out
}

/** Stations of the referents, and whether they grow along the line. */
export function stationing(referents: ReadonlyArray<unknown>): { stations: number[]; grows: boolean } {
  const stations: number[] = []
  let grows = true
  for (const r of referents as Row[]) for (const set of rows(r.IsDefinedBy)) {
    if (value(set.Name) !== 'Pset_Stationing') continue
    for (const p of rows(set.HasProperties)) {
      const v = value(p.NominalValue)
      if (value(p.Name) === 'Station' && typeof v === 'number' && Number.isFinite(v)) stations.push(v)
      if (value(p.Name) === 'HasIncreasingStation' && (v === false || v === 'F' || v === '.F.')) grows = false
    }
  }
  return { stations, grows }
}

/** The line in the sense of its stationing, with the station of its first point. */
export function stationed(points: AxisPoint[], { stations, grows }: { stations: number[]; grows: boolean }): ReadonlyArray<ReadAlignment>[number] {
  if (stations.length === 0) return { points, startPkM: null }
  let length = 0
  for (let i = 1; i < points.length; i++) length += Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z)
  const low = Math.min(...stations), high = Math.max(...stations)
  // Stations that run past the line belong to another one, or jump.
  if (high - low > length * 1.02 + 1) return { points, startPkM: null }
  // The first referent stands where the line starts: so the standard sets the stationing.
  return grows ? { points, startPkM: low } : { points: [...points].reverse(), startPkM: high - length }
}

export async function readAlignments(source: AlignmentSource): Promise<ReadAlignment[]> {
  const found = await source.getItemsOfCategories([/^THATOPENALIGNMENT$/i, /^IFCREFERENT$/i])
  const of = (re: RegExp): number[] => Object.entries(found).filter(([k]) => re.test(k)).flatMap(([, v]) => v)
  const ids = of(/ALIGNMENT/i), marks = of(/REFERENT/i)
  if (ids.length === 0) return []
  const lines = ((await source.getItemsData(ids, {})) as Row[]).map((r) => value(r.data)).filter((d): d is string => typeof d === 'string').map(line).filter((p) => p.length > 1)
  if (lines.length !== 1 || marks.length === 0) return lines.map((points) => ({ points, startPkM: null }))
  const said = await source.getItemsData(marks.slice(0, REFERENTS_MAX), { attributesDefault: true, relations: { IsDefinedBy: { attributes: true, relations: true } } })
  return [stationed(lines[0], stationing(said))]
}
