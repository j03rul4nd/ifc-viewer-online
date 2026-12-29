// What happened lately in this browser's own projects, read from what is
// already kept: deliveries, the publication log, issues and tasks. Nothing is
// recorded for it, so it can never disagree with the screens it points to.

import type { Issue } from '../issues/model'
import type { WorkItem } from '../work/model'
import type { GateEvent } from './gate'
import { lineParts, nameOn, official, officialOf, type End, type Undone } from './lines'
import { previous, type Project } from './model'
import { endedAsked } from '../work/silent'

export type ActivityKind = 'delivery' | 'published' | 'withdrawn' | 'issue' | 'issue-resolved' | 'task' | 'task-done' | /** A question, and how it ended: nobody who was asked did a task by keeping quiet. */ 'asked' | 'asked-answered' | 'asked-silent' | 'asked-part' | 'approved' | 'changes' | 'issue-closed' | 'issue-back' | 'task-back' | 'reply' | 'version-deleted' | 'issue-deleted' | 'task-deleted' | /** Deleted, and there again. */ 'issue-returned' | 'task-returned' | 'heap' | 'documents' | 'built' | 'photos' | 'scan' | 'option-chosen' | 'option-kept' | /** What was decided about it was taken back. */ 'option-again' | /** It was decided in another copy, and what was decided later stands. */ 'option-replaced' | /** It is called something else: `label` is its name now, and `option.name` the one it had. */ 'option-named'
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
  /** The letter of an option and what it tries. `label` is the version it became. */
  option?: { tag: string; name: string }
  /** Where it is, inside the workspace. */
  to: string
}

const WENT: Partial<Record<GateEvent['type'], ActivityKind>> = { version_deleted: 'version-deleted', issue_deleted: 'issue-deleted', task_deleted: 'task-deleted', issue_back: 'issue-returned', task_back: 'task-returned' }
/** A delivery opens or closes many issues in one go: that is one line, not forty. */
const SAME_MS = 60_000

/** Finished and opened again at once by the same person did not happen: it was an "Undo". */
const SLIP_MS = 10 * 60_000
interface Moved { at: string; by: string; to: string; /** It is finished there. */ end: boolean }
/** The ends that stood and the ones that did not, in their order. */
function ends(l: readonly Moved[]): Moved[] {
  const out: Moved[] = []
  for (const m of [...l].sort((a, b) => Date.parse(a.at) - Date.parse(b.at))) {
    if (!m.end) while (out[out.length - 1]?.end && out[out.length - 1].by === m.by && Date.parse(m.at) - Date.parse(out[out.length - 1].at) <= SLIP_MS) out.pop()
    // Opened again: only what was finished until then.
    if (m.end || out[out.length - 1]?.end) out.push(m)
  }
  return out
}

export function recentActivity(src: { projects: readonly Project[]; log: readonly GateEvent[]; issues: readonly Issue[]; work: readonly WorkItem[]; /** Already told as lines: what the building site says. */ more?: readonly Activity[] }, max = 8): Activity[] {
  const name = new Map(src.projects.map((p) => [p.id, p.name])), out: Activity[] = [...(src.more ?? [])]
  const one = { by: '', count: 1 }
  for (const p of src.projects) official(p).forEach((d) => {
    const before = previous(p, d.id)
    out.push({ ...one, kind: 'delivery', at: d.at, project: p.name, label: d.label, score: d.score, to: `projects/${p.id}`, ...(before && before.checkKey === d.checkKey ? { change: d.score - before.score } : {}) })
  })
  for (const p of src.projects) for (const l of p.lines ?? []) {
    const o = lineParts(l.id); if (o?.kind !== 'option') continue
    const base = { ...one, project: p.name, option: { tag: o.tag, name: l.name ?? '' }, to: `projects/${p.id}/options/${officialOf(l.id) ? encodeURIComponent(officialOf(l.id)) : '-'}` }
    for (const n of l.named ?? []) out.push({ ...base, option: { tag: o.tag, name: n.was }, kind: 'option-named', at: n.at, by: n.by, label: n.name })
    for (const e of [...(l.was ?? []), ...(l.end ? [l.end] : [])] as Array<End | Undone>) {
      // By the name of that day: one that was put later is not of what happened before.
      const was = { ...base, option: { tag: o.tag, name: nameOn(l, e.at) } }, undone = 'undone' in e ? e : undefined, label = undone?.label ?? p.deliveries.find((d) => d.id === e.as)?.label ?? e.there?.as ?? ''
      out.push({ ...was, kind: e.what === 'chosen' ? 'option-chosen' : 'option-kept', at: e.at, by: e.by, label })
      if (undone?.over) out.push({ ...was, kind: 'option-replaced', at: undone.undone, by: undone.over.by, label })
      else if (undone) out.push({ ...was, kind: 'option-again', at: undone.undone, by: undone.undoneBy ?? '', label })
    }
  }
  for (const e of src.log) if ((e.type === 'published' || e.type === 'withdrawn') && e.projectId && name.has(e.projectId)) {
    out.push({ ...one, kind: e.type, at: e.at, by: e.by, project: name.get(e.projectId), label: e.label ?? '', to: `projects/${e.projectId}` })
  }
  for (const e of src.log) if (WENT[e.type] && e.projectId && name.has(e.projectId)) out.push({ ...one, kind: WENT[e.type]!, at: e.at, by: e.by, project: name.get(e.projectId), label: e.label ?? '', to: `projects/${e.projectId}` })
  for (const i of src.issues) for (const s of i.said ?? []) out.push({ ...one, kind: 'reply', at: s.kept ?? s.at, by: s.by, project: i.projectId && name.get(i.projectId), label: i.title, n: i.n, to: `issues/${i.guid}` })
  for (const i of src.issues) {
    const tell = (kind: ActivityKind, e: { at: string; by: string }): void => { out.push({ ...one, kind, at: e.at, by: e.by, project: i.projectId && name.get(i.projectId), label: i.title, n: i.n, to: `issues/${i.guid}` }) }
    for (const e of i.events) if (e.what === 'created' || e.what === 'imported') tell('issue', e)
    for (const m of ends(i.events.flatMap((e) => (e.what === 'status' ? [{ at: e.at, by: e.by || (e.file ?? ''), to: String(e.to ?? ''), end: e.to === 'resolved' || e.to === 'closed' }] : [])))) tell(m.to === 'resolved' ? 'issue-resolved' : m.to === 'closed' ? 'issue-closed' : 'issue-back', m)
  }
  for (const w of src.work) {
    const tell = (kind: ActivityKind, at: string, by: string): void => { out.push({ ...one, kind, at, by, project: w.projectId && name.get(w.projectId), label: w.title, n: w.n, to: `work/${w.n}` }) }
    for (const e of w.events) if (e.what === 'created' || e.what === 'approved' || e.what === 'changes') tell(e.what === 'created' ? (w.ask ? 'asked' : 'task') : e.what, e.at, e.who)
    for (const m of ends(w.events.flatMap((e) => (e.what === 'state' ? [{ at: e.at, by: e.who, to: String(e.to ?? ''), end: e.to === 'done' }] : [])))) tell(!m.end ? 'task-back' : w.ask ? `asked-${endedAsked(w, m.at)}` : 'task-done', m.at, m.by)
  }
  const when = (a: Activity): number => Date.parse(a.at) || 0
  out.sort((a, b) => when(b) - when(a))
  const rows: Activity[] = []
  for (const a of out) {
    const same = (a.kind === 'issue' || a.kind === 'issue-resolved' || a.kind === 'issue-closed' || a.kind === 'issue-back') && rows.find((r) => r.kind === a.kind && r.project === a.project && r.by === a.by && when(r) - when(a) < SAME_MS)
    if (same) { same.count++; same.to = 'issues'; continue }
    if (rows.length === max) break
    rows.push({ ...a })
  }
  return rows
}
