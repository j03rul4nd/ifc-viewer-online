// ─── What to do next ──────────────────────────────────────────────────────────
// The workspace already knows enough to say what is waiting: a model and a scan
// with no scene comparing them, an approved file nobody published, a certificate
// the client cannot see. These are plain rules over the user's own data, run in
// the browser. Each suggestion carries its reason, and one the user waves away
// twice stops coming. Pure.

import type { CdeFile, CdeState } from '../cde/model'
import { pathTo } from '../cde/model'
import { sceneRole, type FileScene } from '../cde/file-scenes'
import { byUrgency, decision, isLate, isOpen, needsMyReview, type WorkItem } from '../work/model'

export type StepKind = 'review' | 'publish' | 'late' | 'today' | 'fix' | 'compare-scan' | 'first-scene' | 'views' | 'client-page' | 'unassigned' | 'score-drop'

export interface NextStep {
  /** Stable for the same situation, so a dismissal sticks to it. */
  id: string
  kind: StepKind
  score: number
  /** Names to put in the sentence. */
  name: string
  other?: string
  count?: number
  /** How many more of the same kind wait behind this one. */
  more?: number
  workN?: number
  /** When nobody has it: the day it was due. */
  due?: string
  sceneId?: string
  fileIds?: string[]
  projectId?: string
}

export interface StepContext {
  me: string
  today: string
  cde: CdeState | null
  scenes: FileScene[]
  work: WorkItem[]
  /** Projects that already have a client page ('' = a page for all of them). */
  pageProjects: string[]
  projects: Array<{ id: string; name: string; scores: number[]; certified: boolean }>
  /** Visits per section, from quick access: what this person uses comes first. */
  visits?: Record<string, number>
  dismissed?: Record<string, number>
  can?: { pages: boolean; scenes: boolean }
}

const BASE: Record<StepKind, number> = { review: 100, publish: 92, late: 88, today: 86, fix: 84, 'score-drop': 74, 'compare-scan': 66, unassigned: 52, 'client-page': 48, views: 40, 'first-scene': 38 }
const SECTION: Partial<Record<StepKind, string>> = { 'compare-scan': 'scenes', 'first-scene': 'scenes', views: 'scenes', 'client-page': 'pages', 'score-drop': 'projects' }

const nobodys = (i: WorkItem): boolean => i.kind === 'task' && !i.assignees.length

export function nextSteps(c: StepContext, limit = 3): NextStep[] {
  const out: NextStep[] = []
  const add = (s: Omit<NextStep, 'score'>) => out.push({ ...s, score: BASE[s.kind] })
  const urgent = [...c.work].sort(byUrgency(c.today))

  for (const i of urgent) {
    if (needsMyReview(i, c.me)) add({ id: `review:${i.n}`, kind: 'review', name: i.title, workN: i.n })
    else if (i.kind === 'review' && isOpen(i) && i.author === c.me && decision(i) === 'approved') add({ id: `publish:${i.n}`, kind: 'publish', name: i.title, workN: i.n })
    else if (i.kind === 'review' && isOpen(i) && i.author === c.me && decision(i) === 'changes') add({ id: `fix:${i.n}`, kind: 'fix', name: i.title, workN: i.n })
    // Nobody's late task is everybody's: someone working alone never assigns one. Waved away, it is back tomorrow.
    else if (isLate(i, c.today) && (i.assignees.includes(c.me) || nobodys(i))) add({ id: `late:${i.n}:${c.today}`, kind: 'late', name: i.title, workN: i.n, ...(nobodys(i) ? { due: i.due } : {}) })
    else if (isOpen(i) && i.kind === 'task' && i.due === c.today && (i.assignees.includes(c.me) || nobodys(i))) add({ id: `today:${i.n}:${c.today}`, kind: 'today', name: i.title, workN: i.n })
  }
  const loose = urgent.filter((i) => isOpen(i) && nobodys(i) && !isLate(i, c.today) && i.due !== c.today)
  if (loose.length) add({ id: `unassigned:${loose.map((i) => i.n).join('.')}`, kind: 'unassigned', name: loose[0].title, count: loose.length, workN: loose[0].n })

  for (const p of c.projects) {
    const [prev, last] = p.scores.slice(-2)
    if (last !== undefined && last < prev) add({ id: `score-drop:${p.id}:${p.scores.length}`, kind: 'score-drop', name: p.name, count: prev - last, projectId: p.id })
    if (c.can?.pages !== false && p.certified && !c.pageProjects.includes(p.id) && !c.pageProjects.includes('')) add({ id: `client-page:${p.id}`, kind: 'client-page', name: p.name, projectId: p.id })
  }

  if (c.can?.scenes !== false && c.cde) {
    const files = Object.values(c.cde.nodes).filter((n): n is CdeFile => n.kind === 'file' && n.status !== 'archived')
    const used = new Set(c.scenes.flatMap((s) => s.fileIds))
    const clouds = files.filter((f) => sceneRole(f)?.role === 'cloud'), models = files.filter((f) => sceneRole(f)?.role === 'model')
    const top = (f: CdeFile) => pathTo(c.cde!, f.parent)[0]?.id ?? null
    for (const pc of clouds) {
      if (c.scenes.some((s) => s.fileIds.includes(pc.id))) continue
      // Same project folder; the closest folder wins.
      const m = models.filter((x) => top(x) === top(pc)).sort((a, b) => Number(b.parent === pc.parent) - Number(a.parent === pc.parent))[0]
      if (m) add({ id: `compare-scan:${pc.id}:${m.id}`, kind: 'compare-scan', name: pc.name, other: m.name, fileIds: [m.id, pc.id] })
    }
    const own = c.scenes.filter((s) => !s.sample)
    if (!own.length && models.length && !models.some((m) => used.has(m.id)) && !out.some((s) => s.kind === 'compare-scan')) add({ id: 'first-scene', kind: 'first-scene', name: models[0].name, fileIds: [models[0].id] })
    const bare = own.find((s) => !s.views?.length)
    if (bare) add({ id: `views:${bare.id}`, kind: 'views', name: bare.name, sceneId: bare.id })
  }

  const total = Object.values(c.visits ?? {}).reduce((a, b) => a + b, 0) || 1
  const seen = new Set<StepKind>()
  const live = out.filter((s) => (c.dismissed?.[s.id] ?? 0) < 1 && (c.dismissed?.[`kind:${s.kind}`] ?? 0) < 2)
  const others = (k: StepKind) => live.filter((x) => x.kind === k).length - 1
  return live
    .map((s) => ({ ...s, ...(others(s.kind) > 0 ? { more: others(s.kind) } : {}), score: s.score + 20 * ((c.visits?.[SECTION[s.kind] ?? 'work'] ?? 0) / total) }))
    .sort((a, b) => b.score - a.score)
    // One of each kind first: three overdue tasks say less than three different things.
    .filter((s) => (seen.has(s.kind) ? false : (seen.add(s.kind), true)))
    .slice(0, limit)
}

// ── What was waved away ───────────────────────────────────────────────────────

export const DISMISS_KEY = 'ifc:workspace-next-dismissed:v1'
type Kv = Pick<Storage, 'getItem' | 'setItem'>
const kv = (s?: Kv) => { if (s) return s; try { return typeof localStorage === 'undefined' ? null : localStorage } catch { return null } }

export function loadDismissed(s?: Kv): Record<string, number> {
  try { const v = JSON.parse(kv(s)?.getItem(DISMISS_KEY) ?? '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {} } catch { return {} }
}

export function dismiss(step: Pick<NextStep, 'id' | 'kind'>, s?: Kv): Record<string, number> {
  const d = loadDismissed(s)
  const next = { ...d, [step.id]: 1 }
  // Work that is really waiting keeps coming; only ideas can be silenced for good.
  if (!['review', 'publish', 'late', 'today', 'fix'].includes(step.kind)) next[`kind:${step.kind}`] = (d[`kind:${step.kind}`] ?? 0) + 1
  try { kv(s)?.setItem(DISMISS_KEY, JSON.stringify(next)) } catch { /* private mode */ }
  return next
}
