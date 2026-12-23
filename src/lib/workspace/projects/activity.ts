// What happened lately in this browser's own projects, read from what is
// already kept: deliveries, the publication log, issues and tasks. Nothing is
// recorded for it, so it can never disagree with the screens it points to.

import type { Issue } from '../issues/model'
import type { WorkItem } from '../work/model'
import type { GateEvent } from './gate'
import { previous, type Project } from './model'

export type ActivityKind = 'delivery' | 'published' | 'withdrawn' | 'issue' | 'issue-resolved' | 'task' | 'task-done' | 'approved' | 'changes'
export interface Activity {
  kind: ActivityKind
  at: string
  /** Who, when it is known: a delivery does not say. */
  by: string
  project?: string
  /** A delivery's label, or the title of one issue or task. */
  label: string
  /** How many things of the same kind happened at once; their titles are then left out. */
  count: number
  n?: number
  score?: number
  /** Points against the delivery before, only when both ran the same check. */
  change?: number
  /** Where it is, inside the workspace. */
  to: string
}

/** A delivery opens or closes many issues in one go: that is one line, not forty. */
const SAME_MS = 60_000

export function recentActivity(src: { projects: readonly Project[]; log: readonly GateEvent[]; issues: readonly Issue[]; work: readonly WorkItem[] }, max = 8): Activity[] {
  const name = new Map(src.projects.map((p) => [p.id, p.name])), out: Activity[] = []
  const one = { by: '', count: 1 }
  for (const p of src.projects) p.deliveries.forEach((d) => {
    const before = previous(p, d.id)
    out.push({ ...one, kind: 'delivery', at: d.at, project: p.name, label: d.label, score: d.score, to: `projects/${p.id}`, ...(before && before.checkKey === d.checkKey ? { change: d.score - before.score } : {}) })
  })
  for (const e of src.log) if ((e.type === 'published' || e.type === 'withdrawn') && e.projectId && name.has(e.projectId)) {
    out.push({ ...one, kind: e.type, at: e.at, by: e.by, project: name.get(e.projectId), label: e.label ?? '', to: `projects/${e.projectId}` })
  }
  for (const i of src.issues) for (const e of i.events) {
    const kind = e.what === 'created' || e.what === 'imported' ? 'issue' : e.what === 'status' && e.to === 'resolved' ? 'issue-resolved' : null
    if (kind) out.push({ ...one, kind, at: e.at, by: e.by, project: i.projectId && name.get(i.projectId), label: i.title, n: i.n, to: `issues/${i.n}` })
  }
  for (const w of src.work) for (const e of w.events) {
    const kind = e.what === 'created' ? 'task' : e.what === 'state' && e.to === 'done' ? 'task-done' : e.what === 'approved' || e.what === 'changes' ? e.what : null
    if (kind) out.push({ ...one, kind, at: e.at, by: e.who, project: w.projectId && name.get(w.projectId), label: w.title, n: w.n, to: `work/${w.n}` })
  }
  const when = (a: Activity): number => Date.parse(a.at) || 0
  out.sort((a, b) => when(b) - when(a))
  const rows: Activity[] = []
  for (const a of out) {
    const same = (a.kind === 'issue' || a.kind === 'issue-resolved') && rows.find((r) => r.kind === a.kind && r.project === a.project && r.by === a.by && when(r) - when(a) < SAME_MS)
    if (same) { same.count++; same.to = 'issues'; continue }
    if (rows.length === max) break
    rows.push({ ...a })
  }
  return rows
}
