// ─── Lightweight CDE: the file tree as pure data ─────────────────────────────
// Folders and files of a studio's workspace, with what a small team needs to
// keep order: coloured folders with icons, pins, important flags, ISO 19650
// status and assignments with a comment and due date. Every operation is a
// pure function `(state, …) → state`, so the screen, the tests and a future
// server store share one set of rules. Nothing here touches the DOM or storage.

export type CdeStatus = 'wip' | 'shared' | 'published' | 'archived'
export const STATUSES: CdeStatus[] = ['wip', 'shared', 'published', 'archived']

/** Folder colours are theme tokens, never literal colours. */
export const FOLDER_COLORS = ['accent', 'info', 'ok', 'warn', 'danger', 'muted'] as const
export type FolderColor = typeof FOLDER_COLORS[number]
export const colorVar = (c: FolderColor) => (c === 'muted' ? 'var(--text-dim)' : `var(--${c})`)

export const FOLDER_ICONS = ['folder', 'building', 'layers', 'ruler', 'file-text', 'sheet', 'camera', 'archive', 'star', 'wrench'] as const
export type FolderIcon = typeof FOLDER_ICONS[number]

export interface Assignment { to: string; by: string; comment: string; due?: string; at: string; done?: boolean }

export interface CdeFolder {
  id: string; kind: 'folder'; name: string; parent: string | null
  color?: FolderColor; icon?: FolderIcon; pinned?: boolean; created: string
}
export interface CdeFile {
  id: string; kind: 'file'; name: string; parent: string | null
  size: number; type: FileType; status: CdeStatus; pinned?: boolean; important?: boolean
  assignment?: Assignment; added: string; addedBy: string
  /** A web service kept as a file-like entry (type 'service'): a service is a URL, not bytes. */
  service?: ServiceLink
}

/** What kind of web map service a link points at; see geo-files.ts `detectService`. */
export type ServiceKind = 'wfs' | 'wms' | 'wmts' | 'xyz' | 'tiles3d' | 'geojson'
export interface ServiceLink { kind: ServiceKind; url: string; /** WFS feature type / WMS layer picked, when known. */ layer?: string }
export type CdeNode = CdeFolder | CdeFile

export interface CdeState { nodes: Record<string, CdeNode> }
export const emptyState = (): CdeState => ({ nodes: {} })

export type FileType = 'ifc' | 'sheet' | 'pdf' | 'drawing' | 'image' | 'doc' | 'archive'
  | 'pointcloud' | 'vector' | 'raster' | 'tiles' | 'service' | 'other'
const EXT: Record<string, FileType> = {
  ifc: 'ifc', ifczip: 'ifc', ifcxml: 'ifc', frag: 'ifc',
  xlsx: 'sheet', xls: 'sheet', csv: 'sheet', ods: 'sheet',
  pdf: 'pdf', dwg: 'drawing', dxf: 'drawing', dgn: 'drawing',
  png: 'image', jpg: 'image', jpeg: 'image', webp: 'image', gif: 'image', svg: 'image',
  doc: 'doc', docx: 'doc', txt: 'doc', md: 'doc', odt: 'doc', bcf: 'doc', bcfzip: 'doc', ids: 'doc', xml: 'doc',
  zip: 'archive', rar: 'archive', '7z': 'archive',
  las: 'pointcloud', laz: 'pointcloud', e57: 'pointcloud', ply: 'pointcloud', xyz: 'pointcloud', pts: 'pointcloud', pcd: 'pointcloud',
  geojson: 'vector', kml: 'vector', gpx: 'vector',
  tif: 'raster', tiff: 'raster', dem: 'raster', hgt: 'raster',
  '3tz': 'tiles',
}
export const fileType = (name: string): FileType => {
  const lower = name.toLowerCase()
  if (lower.endsWith('.geo.json')) return 'vector'
  if (lower === 'tileset.json' || lower.endsWith('.tileset.json')) return 'tiles'
  return EXT[lower.split('.').pop() ?? ''] ?? 'other'
}

/** Adds a web service as a file-like entry. Its "size" is 0: nothing is stored but the link. */
export function addService(s: CdeState, parent: string | null, f: { name: string; service: ServiceLink; by: string; id?: string; now?: string }): [CdeState, string] {
  const id = f.id ?? newId('f')
  const n: CdeFile = { id, kind: 'file', name: uniqueName(s, parent, cleanName(f.name) || 'Service'), parent, size: 0, type: 'service', status: 'wip', added: f.now ?? new Date().toISOString(), addedBy: f.by, service: f.service }
  return [put(s, n), id]
}

let seq = 0
export const newId = (p: string) => `${p}_${Date.now().toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 6)}`

const put = (s: CdeState, n: CdeNode): CdeState => ({ nodes: { ...s.nodes, [n.id]: n } })
const patch = <T extends CdeNode>(s: CdeState, id: string, p: Partial<T>): CdeState => {
  const n = s.nodes[id]
  return n ? put(s, { ...n, ...p } as CdeNode) : s
}

export const children = (s: CdeState, parent: string | null): CdeNode[] => Object.values(s.nodes).filter((n) => n.parent === parent)

/** Folders from the root down to `id` (inclusive), for breadcrumbs. */
export function pathTo(s: CdeState, id: string | null): CdeFolder[] {
  const out: CdeFolder[] = []
  let cur = id ? s.nodes[id] : undefined
  while (cur && cur.kind === 'folder' && out.length < 64) { out.unshift(cur); cur = cur.parent ? s.nodes[cur.parent] : undefined }
  return out
}

/** A name not yet used among `parent`'s children: "Plan.pdf" → "Plan (2).pdf". */
export function uniqueName(s: CdeState, parent: string | null, name: string, except?: string): string {
  const taken = new Set(children(s, parent).filter((n) => n.id !== except).map((n) => n.name.toLowerCase()))
  if (!taken.has(name.toLowerCase())) return name
  const dot = name.lastIndexOf('.'), stem = dot > 0 ? name.slice(0, dot) : name, ext = dot > 0 ? name.slice(dot) : ''
  for (let i = 2; ; i++) { const c = `${stem} (${i})${ext}`; if (!taken.has(c.toLowerCase())) return c }
}

const cleanName = (name: string) => name.replace(/[/\\]/g, '-').trim()

export function addFolder(s: CdeState, parent: string | null, name: string, opts: { id?: string; now?: string; color?: FolderColor; icon?: FolderIcon } = {}): [CdeState, string] {
  const id = opts.id ?? newId('d')
  const n: CdeFolder = { id, kind: 'folder', name: uniqueName(s, parent, cleanName(name) || 'Folder'), parent, created: opts.now ?? new Date().toISOString(), color: opts.color, icon: opts.icon }
  return [put(s, n), id]
}

export function addFile(s: CdeState, parent: string | null, f: { name: string; size: number; by: string; id?: string; now?: string; status?: CdeStatus }): [CdeState, string] {
  const id = f.id ?? newId('f')
  const name = uniqueName(s, parent, cleanName(f.name) || 'file')
  const n: CdeFile = { id, kind: 'file', name, parent, size: f.size, type: fileType(name), status: f.status ?? 'wip', added: f.now ?? new Date().toISOString(), addedBy: f.by }
  return [put(s, n), id]
}

/** Finds or creates the folder chain `a/b/c` under `parent`; returns the last folder's id. */
export function ensurePath(s: CdeState, parent: string | null, segments: string[], now?: string): [CdeState, string | null] {
  let cur = parent
  for (const seg of segments) {
    if (!seg) continue
    const hit = children(s, cur).find((n) => n.kind === 'folder' && n.name === seg)
    if (hit) { cur = hit.id; continue }
    const [ns, id] = addFolder(s, cur, seg, { now })
    s = ns; cur = id
  }
  return [s, cur]
}

/** Adds files given by relative paths ("a/b/model.ifc"), building the folders. Returns the new file ids in order. */
export function addPaths(s: CdeState, parent: string | null, entries: Array<{ path: string; size: number }>, by: string, now?: string): [CdeState, string[]] {
  const ids: string[] = []
  for (const e of entries) {
    const parts = e.path.replace(/\\/g, '/').split('/').filter((p) => p && p !== '.' && p !== '..')
    const name = parts.pop()
    if (!name) continue
    const [s1, folder] = ensurePath(s, parent, parts, now)
    const [s2, id] = addFile(s1, folder, { name, size: e.size, by, now })
    s = s2; ids.push(id)
  }
  return [s, ids]
}

export const rename = (s: CdeState, id: string, name: string): CdeState => {
  const n = s.nodes[id], clean = cleanName(name)
  if (!n || !clean) return s
  const next = uniqueName(s, n.parent, clean, id)
  return n.kind === 'file' ? patch<CdeFile>(s, id, { name: next, type: n.service ? 'service' : fileType(next) }) : patch(s, id, { name: next })
}

export const isInside = (s: CdeState, id: string, ancestor: string): boolean => {
  let cur: string | null = id
  for (let i = 0; cur && i < 64; i++) { if (cur === ancestor) return true; cur = s.nodes[cur]?.parent ?? null }
  return false
}

/** Moves nodes into `target`; a folder never moves into itself or its own subfolders. */
export function move(s: CdeState, ids: string[], target: string | null): CdeState {
  if (target && s.nodes[target]?.kind !== 'folder') return s
  for (const id of ids) {
    const n = s.nodes[id]
    if (!n || n.parent === target) continue
    if (target && isInside(s, target, id)) continue
    s = put(s, { ...n, parent: target, name: uniqueName(s, target, n.name, id) })
  }
  return s
}

/** Removes nodes and everything inside them. Returns the file ids removed (to drop stored contents). */
export function remove(s: CdeState, ids: string[]): [CdeState, string[]] {
  const gone = new Set<string>()
  const walk = (id: string) => { gone.add(id); for (const c of children(s, id)) walk(c.id) }
  ids.forEach((id) => s.nodes[id] && walk(id))
  const nodes: Record<string, CdeNode> = {}
  for (const [k, v] of Object.entries(s.nodes)) if (!gone.has(k)) nodes[k] = v
  return [{ nodes }, [...gone].filter((id) => s.nodes[id].kind === 'file')]
}

export const setPinned = (s: CdeState, ids: string[], pinned: boolean) => ids.reduce((a, id) => patch(a, id, { pinned }), s)
export const setImportant = (s: CdeState, ids: string[], important: boolean) => ids.reduce((a, id) => (a.nodes[id]?.kind === 'file' ? patch<CdeFile>(a, id, { important }) : a), s)
export const setStatus = (s: CdeState, ids: string[], status: CdeStatus) => ids.reduce((a, id) => (a.nodes[id]?.kind === 'file' ? patch<CdeFile>(a, id, { status }) : a), s)
export const styleFolder = (s: CdeState, id: string, style: { color?: FolderColor; icon?: FolderIcon }) => (s.nodes[id]?.kind === 'folder' ? patch<CdeFolder>(s, id, style) : s)

export function assign(s: CdeState, ids: string[], a: Omit<Assignment, 'at'> & { at?: string }): CdeState {
  const full: Assignment = { ...a, comment: a.comment.trim(), at: a.at ?? new Date().toISOString() }
  if (!full.due) delete full.due
  return ids.reduce((acc, id) => (acc.nodes[id]?.kind === 'file' ? patch<CdeFile>(acc, id, { assignment: full }) : acc), s)
}
export const unassign = (s: CdeState, ids: string[]) => ids.reduce((a, id) => (a.nodes[id]?.kind === 'file' ? patch<CdeFile>(a, id, { assignment: undefined }) : a), s)
export const completeAssignment = (s: CdeState, id: string, done = true): CdeState => {
  const n = s.nodes[id]
  return n?.kind === 'file' && n.assignment ? patch<CdeFile>(s, id, { assignment: { ...n.assignment, done } }) : s
}

// ─── Listing: filter + sort, pins and folders first ──────────────────────────

export type SortKey = 'name' | 'date' | 'size' | 'type' | 'status'
export interface ListQuery {
  /** Folder to list; ignored when `assignedTo` or `search` makes the view span the whole tree. */
  folder: string | null
  sort?: SortKey; desc?: boolean
  type?: FileType | 'all'
  assignee?: string | 'all' | 'none'
  importantOnly?: boolean
  /** "Assigned to me": open assignments to this person, across all folders. */
  assignedTo?: string
  search?: string
}

const dateOf = (n: CdeNode) => (n.kind === 'file' ? n.added : n.created)

export function list(s: CdeState, q: ListQuery): CdeNode[] {
  const term = q.search?.trim().toLowerCase()
  const flat = !!q.assignedTo || !!term
  let rows = flat ? Object.values(s.nodes) : children(s, q.folder)
  if (q.assignedTo) rows = rows.filter((n) => n.kind === 'file' && n.assignment?.to === q.assignedTo && !n.assignment?.done)
  if (term) rows = rows.filter((n) => n.name.toLowerCase().includes(term))
  const fileFilter = (q.type && q.type !== 'all') || (q.assignee && q.assignee !== 'all') || q.importantOnly
  if (fileFilter) {
    rows = rows.filter((n) => {
      if (n.kind === 'folder') return !flat && !q.importantOnly && (!q.assignee || q.assignee === 'all') && (!q.type || q.type === 'all')
      if (q.type && q.type !== 'all' && n.type !== q.type) return false
      if (q.assignee === 'none' && n.assignment) return false
      if (q.assignee && q.assignee !== 'all' && q.assignee !== 'none' && n.assignment?.to !== q.assignee) return false
      if (q.importantOnly && !n.important) return false
      return true
    })
  }
  const key = q.sort ?? 'name', dir = q.desc ? -1 : 1
  const cmp = (a: CdeNode, b: CdeNode): number => {
    switch (key) {
      case 'date': return dateOf(a).localeCompare(dateOf(b))
      case 'size': return (a.kind === 'file' ? a.size : 0) - (b.kind === 'file' ? b.size : 0)
      case 'type': return (a.kind === 'file' ? a.type : '').localeCompare(b.kind === 'file' ? b.type : '')
      case 'status': return STATUSES.indexOf(a.kind === 'file' ? a.status : 'wip') - STATUSES.indexOf(b.kind === 'file' ? b.status : 'wip')
      default: return 0
    }
  }
  return rows.sort((a, b) =>
    Number(!!b.pinned) - Number(!!a.pinned)
    || Number(b.kind === 'folder') - Number(a.kind === 'folder')
    || dir * cmp(a, b)
    || dir * a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }))
}

/** Files and total size inside a folder, recursively. */
export function folderStats(s: CdeState, id: string): { files: number; bytes: number } {
  let files = 0, bytes = 0
  const walk = (p: string) => { for (const c of children(s, p)) { if (c.kind === 'file') { files++; bytes += c.size } else walk(c.id) } }
  walk(id)
  return { files, bytes }
}

export const openAssignments = (s: CdeState, to: string) => Object.values(s.nodes).filter((n): n is CdeFile => n.kind === 'file' && n.assignment?.to === to && !n.assignment.done).length

export function fmtBytes(n: number, locale = 'en'): string {
  const u = ['B', 'KB', 'MB', 'GB']
  let i = 0, v = n
  while (v >= 1024 && i < u.length - 1) { v /= 1024; i++ }
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: i ? 1 : 0 }).format(v)} ${u[i]}`
}
