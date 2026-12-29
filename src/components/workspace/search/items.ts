// ─── What the workspace palette can find ──────────────────────────────────────
// One flat list built from what the workspace already knows: sections
// (registry), paid features, projects, files, people, help (tours) and
// actions. Labels are translated here, so matching runs on what the user reads.

import { NAMES_OF } from './names'
import { tagOf } from '../../../lib/workspace/share/number'
import { official } from '../../../lib/workspace/projects/lines'
import { SECTIONS, TOOLS, type SectionId } from '../registry'
import { PAID_FEATURE_DEFS } from '../../../lib/plans/features'
import { TOURS } from '../../../lib/workspace-tours/tours'
import type { WorkspaceData } from '../sample-data'
import type { Tx } from '../i18n'
import { ME } from '../sections/team/sample'
import { personOf } from '../work/roster'
import { bestScore, nearScore } from './fuzzy'
import type { CdeState } from '../../../lib/workspace/cde/model'
import type { Piece } from './pieces'
import { asOurs, hasTurn } from '../../../lib/workspace/theirs/words'

export type SearchKind = /** Something to do, said in a sentence (../acts). */ 'act' | 'building' | 'action' | 'section' | 'project' | 'task' | 'issue' | 'file' | 'document' | 'scene' | 'page' | 'person' | 'version' | /** Said in a conversation or inside a paper. */ 'talk' | 'piece' | 'feature' | 'help'

/** What choosing a result does; run by the palette with the workspace actions. */
export type SearchTarget =
  | { type: 'section'; id: SectionId }
  | { type: 'project'; id: string }
  | { type: 'file'; project: string | null }
  | { type: 'issue'; n: number }
  /** Anything with its own address inside the workspace: a task, a file, a scene, a client page. */
  | { type: 'path'; path: string }
  | { type: 'tour'; id: string }
  /** A piece of a model, shown over the page (./PieceFound). */
  | { type: 'piece'; piece: Piece }
  | { type: 'action'; id: ActionId }
  /** What was said, done. */
  | { type: 'do'; run: () => void }
  /** The answer to what was asked: the box stays open. */
  | { type: 'pick'; id: string }
  /** Begins a sentence: the hand goes on at `at`. */
  | { type: 'fill'; text: string; at: number }

export type ActionId = 'addFiles' | 'newTask' | 'newPage' | 'newScene' | 'newJob' | 'topUp' | 'delivery' | 'contact' | 'question' | 'tour' | 'invite'

export interface SearchItem {
  /** Same key scheme as quick access (`section:jobs`, `project:hospital`), so stars line up. */
  key: string
  kind: SearchKind
  label: string
  hint?: string
  keywords?: string[]
  target: SearchTarget
  /** Sections, projects and files can be starred. */
  starrable?: boolean
  /** What it is of, when the row is an answer about one thing. */
  sign?: 'task' | 'issue'
  /** A person: their face goes in the place of the icon. */
  face?: string
  /** To come: found by its name, and not listed before anybody asks. */
  later?: boolean
  /** With La Ronda on: only for who writes its name, and after what there is. */
  waits?: boolean
  /** There is a newer one: it goes after it. */
  older?: boolean
}

/** Group order in the result list. */
export const KIND_ORDER: SearchKind[] = ['act', 'building', 'action', 'section', 'project', 'task', 'issue', 'file', 'document', 'scene', 'page', 'person', 'version', 'talk', 'piece', 'feature', 'help']

export function kindLabel(kind: SearchKind, tx: Tx): string {
  switch (kind) {
    // Its own words are in ./building-strings: with the switch off nobody asks for them.
    case 'act': case 'building': case 'version': case 'talk': return ''
    case 'action': return tx('Actions')
    case 'section': return tx('Sections')
    case 'project': return tx('Projects')
    case 'task': return tx('Tasks')
    case 'issue': return tx('Issues')
    case 'file': return tx('Files')
    case 'document': return tx('Documents')
    case 'scene': return tx('Scenes')
    case 'page': return tx('Client pages')
    case 'person': return tx('People')
    case 'piece': return tx('Pieces')
    case 'feature': return tx('Features')
    case 'help': return tx('Help')
  }
}

export interface BuildOptions {
  /** With La Ronda on, the guides of its pages are not offered. */
  round?: boolean
  /** The hours, that are a page of the team and not a section. */
  hours?: string
  /** Sections this person may open (role filter); others are left out. */
  visible: ReadonlyArray<{ id: SectionId; /** What the menu calls it. */ label?: string; soon?: boolean }>
  /** The user's own: what they tracked and what they delivered. */
  issues?: ReadonlyArray<{ n: number; title: string; assignee: string; description?: string; projectId?: string }>
  projects?: ReadonlyArray<{ id: string; name: string; archived?: boolean; deliveries: ReadonlyArray<{ fileName: string; fileId?: string; stream?: string }> }>
  work?: ReadonlyArray<{ n: number; title: string; state: string; labels: readonly string[]; projectId?: string; assignees?: readonly string[] }>
  /** Other names of what a task is, by its number: a stage is an epic for some. */
  called?: ReadonlyMap<number, readonly string[]>
  /** What is written in the fields of the company, by the key of its line here. */
  own?: ReadonlyMap<string, readonly string[]>
  /** Whoever has something of the work, and how many open things. */
  people?: ReadonlyArray<{ name: string; open: number }>
  /** Of a kept file, that there is a later version of it: '' when it is the last one. */
  newer?: (fileId: string) => string
  /** Everything in Files. */
  cde?: CdeState | null
  scenes?: ReadonlyArray<{ id: string; name: string; projectId?: string; removed?: boolean }>
  pages?: ReadonlyArray<{ id: string; name: string; slug: string }>
}

/** Their pages have a help of their own since La Ronda, and these guides teach how they were before. */
const TOLD_BEFORE: ReadonlySet<string> = new Set(['projects', 'project', 'delivery', 'work', 'team', 'files', 'support'])

/** With words of the company, each thing is found by them and by ours. */
export function buildItems(data: WorkspaceData, tx: Tx, opts: BuildOptions): SearchItem[] {
  const l = build(data, tx, opts); if (!hasTurn()) return l
  const ours = new Map(asOurs(() => build(data, tx, opts)).map((i) => [i.key, i]))
  return l.map((i) => { const o = ours.get(i.key), more = o ? [o.label, ...(o.keywords ?? [])].filter((k) => k !== i.label && !i.keywords?.includes(k)) : []; return more.length ? { ...i, keywords: [...(i.keywords ?? []), ...more] } : i })
}
function build(data: WorkspaceData, tx: Tx, opts: BuildOptions): SearchItem[] {
  const open = new Set(opts.visible.map((s) => s.id)), named = new Map(opts.visible.map((s) => [s.id, s.label])), later = new Map(opts.visible.map((s) => [s.id, s.soon]))
  const items: SearchItem[] = []
  const can = (id: SectionId) => open.has(id)

  // Actions: the verbs people come to the palette for.
  const actions: Array<{ id: ActionId; label: string; hint: string; keywords: string[]; needs?: SectionId }> = [
    { id: 'addFiles', label: tx('Add files'), hint: tx('Files'), keywords: [tx('Upload files'), 'IFC', 'ZIP'], needs: 'files' },
    { id: 'newTask', label: tx('New task'), hint: tx('Tasks'), keywords: [tx('Assign to')], needs: 'work' },
    { id: 'newScene', label: tx('New scene'), hint: tx('Scenes'), keywords: ['3D', tx('Open in 3D')], needs: 'scenes' },
    { id: 'newPage', label: tx('New page'), hint: tx('Client pages'), keywords: [tx('Show the client')], needs: 'pages' },
    { id: 'delivery', label: tx('Open delivery control'), hint: tx('Delivery & QA'), keywords: [tx('Check a submission'), 'QA', 'IDS'], needs: 'delivery' },
    ...(data.own ? [] : [{ id: 'newJob' as const, label: tx('Run a cloud job'), hint: tx('Cloud jobs'), keywords: [tx('Validate a large file'), tx('Auto-fix')], needs: 'jobs' as const }]),
    ...(data.own ? [] : [{ id: 'topUp' as const, label: tx('Buy credits'), hint: tx('Credits & billing'), keywords: [tx('Top up')], needs: 'billing' as const }]),
    { id: 'invite', label: tx('Invite someone'), hint: tx('Team'), keywords: [tx('Add a person')], needs: 'team' },
    { id: 'tour', label: tx('Tour this page'), hint: tx('Help'), keywords: [tx('Guided tour')] },
    { id: 'contact', label: tx('Report a problem'), hint: tx('Help & support'), keywords: [tx('Contact support'), tx('Bug')] },
  ]
  for (const a of actions) {
    // An action of a page that is to come does nothing yet.
    if (a.needs && (!can(a.needs) || (opts.round && later.get(a.needs)))) continue
    items.push({ key: `action:${a.id}`, kind: 'action', label: a.label, hint: a.hint, keywords: a.keywords, target: { type: 'action', id: a.id } })
  }

  for (const s of [...SECTIONS, TOOLS]) {
    if (!can(s.id)) continue
    items.push({
      key: `section:${s.id}`, kind: 'section', label: tx(named.get(s.id) ?? s.label), hint: later.get(s.id) ?? s.soon ? tx('Coming soon') : undefined,
      keywords: [s.label, ...(named.get(s.id) && named.get(s.id) !== s.label ? [tx(s.label)] : []), ...(s.short ? [tx(s.short)] : []), ...(s.pitch ? [tx(s.pitch)] : []), ...(s.id === 'settings' ? ['Language', tx('Language')] : []), ...(opts.round ? NAMES_OF.get(s.id) ?? [] : [])],
      target: { type: 'section', id: s.id }, starrable: true, ...(later.get(s.id) ? { later: true, ...(opts.round ? { waits: true } : {}) } : {}),
    })
  }

  if (opts.hours && can('team')) items.push({ key: 'page:hours', kind: 'section', label: opts.hours, hint: tx('Team'), target: { type: 'path', path: 'team/hours' } })

  const projectName = new Map<string, string>()
  for (const p of data.projects) {
    projectName.set(p.id, p.name)
    projectName.set(p.name, p.name)
    items.push({ key: `project:${p.id}`, kind: 'project', label: p.name, hint: p.client, keywords: [p.client, p.discipline], target: { type: 'project', id: p.id }, starrable: true })
  }

  // Files appear in jobs and certificates; one entry per file name.
  const files = new Map<string, string | null>()
  for (const j of data.jobs) for (const f of j.file.split(' + ')) if (!files.has(f)) files.set(f, j.project)
  for (const c of data.certificates) if (!files.has(c.file)) files.set(c.file, data.projects.find((p) => p.name === c.project)?.id ?? null)
  for (const [f, project] of files) {
    items.push({ key: `file:${f}`, kind: 'file', label: f, hint: project ? projectName.get(project) : undefined, target: { type: 'file', project }, starrable: true })
  }

  // Same key as a starred file, so the star shows. The newest delivery of a name wins.
  for (const p of opts.projects ?? []) for (const d of p.archived ? [] : [...official(p)].reverse()) {
    const key = `file:${d.fileName}`
    if (!files.has(d.fileName) && files.set(d.fileName, p.id)) items.push({ key, kind: 'file', label: d.fileName, hint: [p.name, d.fileId && opts.newer?.(d.fileId)].filter(Boolean).join(' · '), target: { type: 'file', project: p.id } })
  }
  const nameOf = (id?: string) => (id && (opts.projects?.find((p) => p.id === id)?.name ?? projectName.get(id))) || undefined
  if (can('files') && opts.cde) {
    // A delivered file is already listed, with its project.
    const listed = new Set((opts.projects ?? []).flatMap((p) => (p.archived ? [] : official(p).flatMap((d) => d.fileId ?? []))))
    for (const n of Object.values(opts.cde.nodes)) if (!listed.has(n.id)) {
      items.push({ key: `node:${n.id}`, kind: 'file', label: n.name, hint: n.parent ? opts.cde.nodes[n.parent]?.name : undefined, target: { type: 'path', path: `files/${encodeURIComponent(n.id)}` } })
    }
  }
  // Open tasks first: equal matches keep this order.
  if (can('work')) for (const w of [...(opts.work ?? [])].sort((a, b) => Number(a.state === 'done') - Number(b.state === 'done') || b.n - a.n)) {
    items.push({ key: `task:${w.n}`, kind: 'task', label: `${tagOf(w)}${w.title}`, hint: [w.state === 'done' && tx('Done'), nameOf(w.projectId)].filter(Boolean).join(' · ') || undefined, keywords: [...w.labels, ...(opts.called?.get(w.n) ?? []), ...(opts.own?.get(`task:${w.n}`) ?? []), ...(w.assignees ?? []).filter((a) => a !== ME).map((a) => personOf(a).name)], target: { type: 'path', path: `work/${w.n}` } })
  }
  if (can('scenes')) for (const s of opts.scenes ?? []) if (!s.removed) {
    items.push({ key: `scene:${s.id}`, kind: 'scene', label: s.name, hint: nameOf(s.projectId), target: { type: 'path', path: `scenes/${s.id}` } })
  }
  if (can('pages')) for (const p of opts.pages ?? []) {
    items.push({ key: `page:${p.id}`, kind: 'page', label: p.name, target: { type: 'path', path: `pages/view/${p.slug}` } })
  }
  if (can('issues')) for (const i of opts.issues ?? []) {
    items.push({ key: `issue:${i.n}`, kind: 'issue', label: `${tagOf(i)}${i.title}`, hint: [opts.projects?.find((p) => p.id === i.projectId)?.name, i.assignee].filter(Boolean).join(' · ') || undefined, keywords: [...(i.description ? [i.description.slice(0, 300)] : []), ...(opts.own?.get(`issue:${i.n}`) ?? [])], target: { type: 'issue', n: i.n } })
  }

  // A person is looked for because of what they have: it opens their work.
  if (can('work')) for (const p of opts.people ?? []) {
    items.push({ key: `person:${p.name}`, kind: 'person', label: p.name, ...(opts.round ? { face: p.name } : {}), hint: p.open ? tx('{{count}} open', { count: p.open }) : undefined, target: { type: 'path', path: `work?who=${encodeURIComponent(p.name)}&mine=0` } })
  }
  if (can('team')) {
    const people = new Map<string, string>()
    people.set(data.account.name, data.own ? '' : data.account.email)
    for (const a of data.activity) if (a.who !== 'You' && !people.has(a.who)) people.set(a.who, '')
    for (const [name, email] of people) if (!opts.people?.some((p) => p.name === name)) {
      items.push({ key: `person:${name}`, kind: 'person', label: name, hint: email || undefined, keywords: email ? [email] : [], target: { type: 'section', id: 'team' } })
    }
  }

  for (const f of PAID_FEATURE_DEFS) {
    const section = f.section as SectionId | undefined
    // What is not on: whoever looks for it would be sent to a page that says so.
    if (!section || !can(section) || (opts.round && ((f.server && f.status !== 'live') || f.status === 'soon' || f.status === 'planned' || later.get(section)))) continue
    items.push({ key: `feature:${f.id}`, kind: 'feature', label: tx(f.title), hint: tx(SECTIONS.find((s) => s.id === section)!.label), keywords: [f.title, f.code], target: { type: 'section', id: section } })
  }

  for (const t of TOURS) {
    const section = t.section.split('/')[0] as SectionId
    if (!can(section) || (opts.round && TOLD_BEFORE.has(t.id))) continue
    items.push({ key: `help:${t.id}`, kind: 'help', label: tx(t.title), hint: tx(t.summary), keywords: [t.title], target: { type: 'tour', id: t.id } })
  }
  return items
}

/** There is something to do with it, besides opening it. */
export const hasMenu = (i: SearchItem | undefined): boolean => !!i && (i.kind === 'task' || i.kind === 'issue' || (i.kind === 'project' && i.target.type === 'project') || (i.kind === 'person' && i.target.type === 'path'))

export interface ResultGroup { kind: SearchKind; items: SearchItem[] }

/** Matches, best first inside each kind; kinds in KIND_ORDER; at most `perKind` each. `near`: with mistakes of typing, when nothing else is found. */
export function searchItems(items: SearchItem[], query: string, perKind = 6, near = false): ResultGroup[] {
  // What is to come is for who looks for it by its name, and never before what there is.
  const asked = query.trim().length > 2, exact = items.filter((item) => asked || !item.waits)
    .map((item) => ({ item, score: bestScore(query, item.label, [...(item.keywords ?? []), ...(item.hint ? [item.hint] : [])]) }))
    .filter((x): x is { item: SearchItem; score: number } => x.score !== null)
  // Nothing is written like that: what is almost like it.
  const scored = exact.length || !near ? exact : items.map((item) => ({ item, score: nearScore(query, item.label, [...(item.keywords ?? []), ...(item.hint ? [item.hint] : [])]) })).filter((x): x is { item: SearchItem; score: number } => x.score !== null)
  const groups: ResultGroup[] = []
  for (const kind of KIND_ORDER) {
    const inKind = scored.filter((x) => x.item.kind === kind).sort((a, b) => Number(!!a.item.waits) - Number(!!b.item.waits) || Number(!!a.item.older) - Number(!!b.item.older) || b.score - a.score).slice(0, perKind).map((x) => x.item)
    if (inKind.length) groups.push({ kind, items: inKind })
  }
  // The kind holding the single best match goes first, so Enter takes it.
  if (query.trim() && groups.length > 1) {
    let bestKind: SearchKind | null = null, best = -Infinity
    for (const x of scored) if (!x.item.waits && x.score > best) { best = x.score; bestKind = x.item.kind }
    groups.sort((a, b) => (a.kind === bestKind ? -1 : b.kind === bestKind ? 1 : 0))
  }
  return groups
}
