// Of a kept file: whether it is a version of something that has a later one. The
// file does not say it, and somebody can open a wall with an old drawing.

import { latestIn, streamOf, type Delivery, type Project } from './model'

export interface OldFile { project: Project; d: Delivery; last: Delivery }
/** Null when it is of no project, or it is the last one of any of its chains. */
export function newerFile(projects: readonly Project[], fileId: string): OldFile | null {
  let old: OldFile | null = null
  for (const project of projects) for (const d of project.deliveries) if (d.fileId === fileId) {
    const last = latestIn(project, streamOf(d)); if (!last || last.id === d.id || last.fileId === fileId) return null
    old = { project, d, last }
  }
  return old
}
/** In a list by name, the versions of one chain are together where the first of them was, with the last one on top. */
export function newestFirst<T extends { id: string }>(rows: readonly T[], projects: readonly Project[]): T[] {
  const of = new Map<string, { chain: string; k: number }>()
  for (const p of projects) p.deliveries.forEach((d, k) => { if (d.fileId) of.set(d.fileId, { chain: `${p.id}|${streamOf(d)}`, k }) })
  const chains = new Map<string, T[]>(); for (const r of rows) { const c = of.get(r.id)?.chain; if (c !== undefined) chains.set(c, [...chains.get(c) ?? [], r]) }
  const said = new Set<string>()
  return rows.flatMap((r) => { const c = of.get(r.id)?.chain; if (c === undefined) return [r]; if (said.has(c)) return []; said.add(c); return chains.get(c)!.sort((a, b) => of.get(b.id)!.k - of.get(a.id)!.k) })
}
