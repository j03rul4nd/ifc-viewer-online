// Where tasks and reviews are kept: this browser, like Files in the preview.
// The paid backend implements the same load/save later. File assignments made
// in Files are the same work seen from the file, so they are kept in step here
// instead of living in two lists.

import { assign, setStatus, unassign, type CdeFile, type CdeState } from '../cde/model'
import { saveText } from '../keep/keep'
import { readHome } from '../share/home'
import { createWork, isOpen, JOB_DO, JOB_OF, setAssignees, setDue, setState, WORK_STATES, WROTE, type WorkItem } from './model'

export const WORK_KEY = 'ifc:workspace-work:v1'
export const WORK_EVENT = 'ifc:workspace-work'
/** Tasks of others came with a shared project or a copy: the screens read again, and nothing is sent back for it. */
export const WORK_CAME = 'ifc:workspace-work-came'

type Kv = Pick<Storage, 'getItem' | 'setItem'>
const kv = (s?: Kv): Kv | null => { if (s) return s; try { return typeof localStorage === 'undefined' ? null : localStorage } catch { return null } }
const strs = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])

const wroteOf = (v: unknown): Pick<WorkItem, 'wrote'> => { const l = v && typeof v === 'object' ? WROTE.flatMap((k) => { const at = (v as Record<string, unknown>)[k]; return typeof at === 'string' ? [[k, at] as const] : [] }) : []; return l.length ? { wrote: Object.fromEntries(l) } : {} }
/** Accepts whatever storage holds; an item that cannot be shown is dropped. */
export function cleanItem(v: unknown): WorkItem | null {
  if (!v || typeof v !== 'object') return null
  const o = v as Partial<WorkItem>
  if (typeof o.n !== 'number' || typeof o.title !== 'string' || typeof o.author !== 'string') return null
  return {
    n: o.n, kind: o.kind === 'review' ? 'review' : 'task', title: o.title, body: typeof o.body === 'string' ? o.body : '',
    state: WORK_STATES.includes(o.state as never) ? o.state! : 'open', priority: o.priority === 'high' || o.priority === 'low' ? o.priority : 'normal',
    assignees: strs(o.assignees), labels: strs(o.labels), author: o.author,
    reviewers: Array.isArray(o.reviewers) ? o.reviewers.filter((r) => r && typeof r.who === 'string') : [],
    checklist: Array.isArray(o.checklist) ? o.checklist.filter((c) => c && typeof c.text === 'string') : [],
    links: Array.isArray(o.links) ? o.links.filter((l) => l && typeof l.id === 'string' && typeof l.label === 'string') : [],
    events: Array.isArray(o.events) ? o.events.filter((e) => e && typeof e.at === 'string') : [],
    created: typeof o.created === 'string' ? o.created : '', updated: typeof o.updated === 'string' ? o.updated : '',
    ...(typeof o.due === 'string' && o.due ? { due: o.due } : {}), ...(typeof o.projectId === 'string' ? { projectId: o.projectId } : {}),
    ...(o.ask === true ? { ask: true as const } : {}), ...(o.job && JOB_DO.includes(o.job.do) && JOB_OF.includes(o.job.of) ? { job: { do: o.job.do, of: o.job.of, ...(Number.isInteger(o.job.from) ? { from: o.job.from } : {}) } } : {}), ...wroteOf(o.wrote), ...readHome(o.home),
  }
}

/** null when nothing was ever saved, so the caller can show the sample list. */
export function loadWork(s?: Kv): WorkItem[] | null {
  try {
    const raw = kv(s)?.getItem(WORK_KEY)
    if (!raw) return null
    const v = JSON.parse(raw)
    return Array.isArray(v) ? v.map(cleanItem).filter((x): x is WorkItem => !!x) : null
  } catch { return null }
}

export function saveWork(items: WorkItem[], s?: Kv): boolean {
  try {
    const store = kv(s)
    if (!store) return false
    if (s) store.setItem(WORK_KEY, JSON.stringify(items)); else saveText(WORK_KEY, JSON.stringify(items))
    if (!s && typeof dispatchEvent === 'function') dispatchEvent(new Event(WORK_EVENT))
    return true
  } catch { return false }
}

const aboutFile = (i: WorkItem, id: string) => i.kind === 'task' && i.links.some((l) => l.type === 'file' && l.id === id)

/** Brings assignments made in Files into the list. Returns the same array when nothing changed. */
export function pullFromFiles(items: WorkItem[], cde: CdeState): WorkItem[] {
  let out = items
  for (const f of Object.values(cde.nodes)) {
    if (f.kind !== 'file' || !f.assignment) continue
    const a = f.assignment
    const hit = out.find((i) => aboutFile(i, f.id) && (isOpen(i) || a.done || i.updated >= a.at))
    if (!hit) {
      if (a.done) continue
      ;[out] = createWork(out, { title: a.comment || f.name, author: a.by, assignees: [a.to], due: a.due, links: [{ type: 'file', id: f.id, label: f.name }] }, a.at)
      continue
    }
    // The newer side wins: an edit made in Tasks is not undone by an older assignment.
    if (a.done && isOpen(hit)) out = setState(out, hit.n, 'done', a.to)
    else if (a.at > hit.updated) { out = setAssignees(out, hit.n, [a.to], a.by, a.at); out = setDue(out, hit.n, a.due, a.by, a.at) }
  }
  return out
}

/** Writes one task's assignee, date and completion back on its files. */
export function pushToFiles(cde: CdeState, item: WorkItem): CdeState {
  if (item.kind !== 'task') return cde
  let out = cde
  for (const l of item.links) {
    const f = l.type === 'file' ? out.nodes[l.id] : undefined
    if (f?.kind !== 'file') continue
    const to = item.assignees[0]
    if (!to) { if (f.assignment) out = unassign(out, [l.id]); continue }
    const prev = (f as CdeFile).assignment
    out = assign(out, [l.id], { to, by: prev?.by ?? item.author, comment: prev?.comment || item.title, due: item.due, at: item.updated, ...(isOpen(item) ? {} : { done: true }) })
  }
  return out
}

/** Publishing an approved review moves its files to Published; asking for one moves them to Shared. */
export function reviewToFiles(cde: CdeState, item: WorkItem, status: 'shared' | 'published'): CdeState {
  return setStatus(cde, item.links.filter((l) => l.type === 'file' && !!cde.nodes[l.id]).map((l) => l.id), status)
}
