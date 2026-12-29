// Files: a lightweight common data environment for small studios. Drop files,
// folders or ZIP archives (unpacked here, in the browser), keep them in
// coloured folders, pin what matters, flag the important ones, set the
// ISO 19650 status and hand a file to a colleague with a comment and a date.
// The rules live in lib/workspace/cde (pure, tested); this screen only draws
// them. In the preview everything stays on this device (localStorage +
// IndexedDB) behind CdeStore, which the paid backend implements later.

import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react'
import {
  Folder, Building2, Layers, Ruler, FileText, Sheet, Camera, Archive, Star, Wrench, Pin, Flag, Upload, FolderPlus,
  List as ListIcon, LayoutGrid, ChevronRight, UserCheck, Trash2, Download,
  Check, X, Pencil, FolderInput, FolderUp, Link2, MoreHorizontal, SlidersHorizontal, type LucideIcon,
} from 'lucide-react'
import { showsSamples } from '../sample-data'
import type { SectionProps } from '../registry'
import { Panel, Head, Primary, Quiet, Danger, Dialog, Field, Empty, inputClass, notifyNav, NAV_EVENT } from '../ui'
import { MenuItem, Pop } from '../Pop'
import { page } from '../page'
import { useRoundOn } from './round/on'
import { isSiteOn } from '../../../lib/evidence/flag'
import { isRoundOn } from '../../../lib/workspace/round/flag'
import { useW } from '../clean/strings'
import { useTx, wsLocale, type Tx } from '../i18n'
import { MEMBERS, ME } from './team/sample'
import { personOf } from '../work/roster'
import Studio from '../studio/Studio'
import { useScenes } from '../studio/useScenes'
import { newFileScene, sceneRole, type FileScene } from '../../../lib/workspace/cde/file-scenes'
import { createWork } from '../../../lib/workspace/work/model'
import { pullFromFiles } from '../../../lib/workspace/work/store'
import { PeopleList } from '../work/People'
import { FILES_EVENT, useWork, type Work } from '../work/useWork'
import {
  addFolder, addPaths, addService, rename, move, remove, list, pathTo, setPinned, setImportant, setStatus, styleFolder, assign, unassign,
  completeAssignment, folderStats, openAssignments, fmtBytes, colorVar, FOLDER_COLORS, FOLDER_ICONS, STATUSES, emptyState,
  type CdeState, type CdeNode, type CdeFile, type CdeFolder, type CdeStatus, type FileType, type FolderColor, type FolderIcon, type SortKey,
} from '../../../lib/workspace/cde/model'
import { unzipEntries, isZip, zipFolderName } from '../../../lib/workspace/cde/unzip'
import { detectService, serviceName } from '../../../lib/workspace/cde/geo-files'
import { localCdeStore, type CdeStore } from '../../../lib/workspace/cde/store'
import { sampleCdeState } from '../../../lib/workspace/cde/sample'
import { FileCover, QuickLook, FullViewer, TYPE_ICON } from './FilePreview'
import { dropCovers } from '../../../lib/covers/store'
import { OldFiles } from '../together/Newer'
import { newestFirst } from '../../../lib/workspace/projects/newer'
import { useProjects } from '../../../lib/workspace/projects/store'
import { FunctionPicture } from '../../covers/WhatItDoes'
import { localDate } from '../../../lib/site/local-date'

const FromProjects = page(() => import('../attach/FromProjects'), true)
const CompareFileItem = page(() => import('./round/ask/CompareWith').then((m) => ({ default: m.CompareFileItem })), true)
const ICONS: Record<FolderIcon, LucideIcon> = {
  folder: Folder, building: Building2, layers: Layers, ruler: Ruler, 'file-text': FileText, sheet: Sheet,
  camera: Camera, archive: Archive, star: Star, wrench: Wrench,
}
const STATUS_TONE: Record<CdeStatus, string> = { wip: 'var(--text-faint)', shared: 'var(--info)', published: 'var(--ok)', archived: 'var(--text-dim)' }
const TYPES: FileType[] = ['ifc', 'pointcloud', 'vector', 'raster', 'tiles', 'service', 'sheet', 'pdf', 'drawing', 'image', 'doc', 'archive', 'other']

function statusLabel(tx: Tx, s: CdeStatus) {
  return { wip: isRoundOn() ? tx('In progress') : tx('WIP'), shared: tx('Shared'), published: tx('Published'), archived: tx('Archived') }[s]
}
/** A service link has no bytes: its "download" opens the link. */
const open_ = (url: string) => { window.open(url, '_blank', 'noopener,noreferrer') }

function typeLabel(tx: Tx, t: FileType) {
  return { ifc: tx('IFC models'), sheet: tx('Spreadsheets'), pdf: tx('PDF'), drawing: tx('Drawings'), image: tx('Images'), doc: tx('Documents'), archive: tx('Archives'),
    pointcloud: tx('Point clouds'), vector: tx('Map layers'), raster: tx('Rasters and elevation'), tiles: tx('3D Tiles'), service: tx('Service links'), other: tx('Other') }[t]
}
function colorLabel(tx: Tx, c: FolderColor) {
  return { accent: tx('Brand'), info: tx('Blue'), ok: tx('Green'), warn: tx('Amber'), danger: tx('Red'), muted: tx('Grey') }[c]
}

/** A dropped item: a File with the relative path it had inside a dropped folder. */
interface Incoming { file: File; path: string }

async function readEntry(entry: FileSystemEntry, prefix: string, out: Incoming[]): Promise<void> {
  if (entry.isFile) {
    const file = await new Promise<File>((res, rej) => (entry as FileSystemFileEntry).file(res, rej))
    out.push({ file, path: prefix + file.name })
  } else if (entry.isDirectory) {
    const reader = (entry as FileSystemDirectoryEntry).createReader()
    // readEntries returns batches; keep reading until it returns none.
    for (;;) {
      const batch = await new Promise<FileSystemEntry[]>((res, rej) => reader.readEntries(res, rej))
      if (!batch.length) break
      for (const e of batch) await readEntry(e, `${prefix}${entry.name}/`, out)
    }
  }
}

async function incomingFromDrop(dt: DataTransfer): Promise<Incoming[]> {
  const out: Incoming[] = []
  const entries = [...dt.items].map((i) => i.webkitGetAsEntry?.()).filter((e): e is FileSystemEntry => !!e)
  if (entries.length) { for (const e of entries) await readEntry(e, '', out); return out }
  return [...dt.files].map((file) => ({ file, path: file.name }))
}

const INTERNAL = 'application/x-ifc-cde-ids'

function StatusChip({ status }: { status: CdeStatus }) {
  const tx = useTx()
  return (
    <span className="inline-flex items-center h-[20px] px-1.5 rounded-[5px] border text-[12px] font-medium whitespace-nowrap" style={{ color: STATUS_TONE[status], borderColor: 'currentColor' }}>
      {statusLabel(tx, status)}
    </span>
  )
}

function NodeIcon({ node, size = 16 }: { node: CdeNode; size?: number }) {
  if (node.kind === 'folder') {
    const I = ICONS[node.icon ?? 'folder']
    return <I size={size} style={{ color: colorVar(node.color ?? 'muted') }} aria-hidden />
  }
  const I = TYPE_ICON[node.type]
  return <I size={size} className="text-[var(--text-dim)]" aria-hidden />
}

export default function Files({ data, actions }: SectionProps) {
  // A new account starts with empty Files, not the sample studio's folders.
  return <FilesView store={localCdeStore} empty={data.projects.length === 0} samples={showsSamples(data)} go={actions.go} />
}

type Dlg =
  | { kind: 'folder' } | { kind: 'link' } | { kind: 'rename'; id: string } | { kind: 'style'; id: string }
  | { kind: 'move'; ids: string[] } | { kind: 'assign'; ids: string[] } | { kind: 'delete'; ids: string[] }

export function FilesView({ store, empty = false, samples = !empty, go }: { store: CdeStore; empty?: boolean; samples?: boolean; go?: SectionProps['actions']['go'] }) {
  const tx = useTx(), round = useRoundOn(), w = useW()
  const [state, setState] = useState<CdeState | null>(null)
  const [folder, setFolder] = useState<string | null>(null)
  const [mine, setMine] = useState(false)
  const [view, setView] = useState<'list' | 'grid'>('list')
  const [sort, setSort] = useState<SortKey>('name')
  const [desc, setDesc] = useState(false)
  const [type, setType] = useState<FileType | 'all'>('all')
  const [assignee, setAssignee] = useState<string>('all')
  const [importantOnly, setImportantOnly] = useState(false)
  const [search, setSearch] = useState('')
  const [sel, setSel] = useState<Set<string>>(new Set())
  const [dlg, setDlg] = useState<Dlg | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [over, setOver] = useState(false)
  const [look, setLook] = useState<string | null>(null)
  const [viewing, setViewing] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const dirInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let live = true
    store.load().then((s) => { if (live) setState(s ?? (!samples ? emptyState() : sampleCdeState(ME, MEMBERS.filter((m) => m.id !== ME).map((m) => m.id)))) })
    return () => { live = false }
  }, [store, samples])

  // A review approved elsewhere changes a file's status: show it without a reload.
  useEffect(() => {
    const on = () => { void store.load().then((s) => { if (s) setState(s) }) }
    addEventListener(FILES_EVENT, on)
    return () => removeEventListener(FILES_EVENT, on)
  }, [store])

  // Made from what this screen shows: what somebody else kept meanwhile is joined to it, never written over.
  const commit = useCallback((next: CdeState) => { setState(next); void store.save(next, state ?? undefined).then((saved) => { if (saved !== next) setState((s) => (s === next ? saved : s)) }) }, [store, state])
  const work = useWork({ sample: samples })
  const { scenes, save: saveScene } = useScenes(samples)
  const [draft, setDraft] = useState<FileScene | null>(null)
  /** Models and scans open in the studio: the scene they are already in, or a new one kept only if it is worth it. */
  const inStudio = (f: CdeFile) => ['model', 'cloud'].includes(sceneRole(f)?.role ?? '')
  const studio = draft ?? undefined
  const s = state ?? emptyState(), kept = (id: string): boolean => s.nodes[id]?.kind === 'file'
  const openFile = (id: string): void => { const f = s.nodes[id] as CdeFile; if (inStudio(f)) { setViewing(null); setDraft({ ...newFileScene(f.name, [f.id], s), map: false, terrain: false }) } else { setDraft(null); setViewing(f.id) } }

  // /workspace/files/<id>: a task, the palette or a teammate points at one file.
  useEffect(() => {
    if (!state) return
    const at = () => {
      const n = state.nodes[decodeURIComponent(location.pathname.split('/workspace/files/')[1] ?? '')]
      if (!n) return
      setMine(false); setSearch('')
      if (n.kind === 'folder') setFolder(n.id)
      else { setFolder(n.parent); setLook(n.id) }
      history.replaceState(null, '', location.pathname.split('/workspace/files/')[0] + '/workspace/files' + location.search)
    }
    at()
    addEventListener('popstate', at); addEventListener(NAV_EVENT, at)
    return () => { removeEventListener('popstate', at); removeEventListener(NAV_EVENT, at) }
  }, [state])

  // A folder that was deleted (or never existed) falls back to the root.
  useEffect(() => { if (folder && state && !state.nodes[folder]) setFolder(null) }, [folder, state])

  const projects = useProjects(), rows = useMemo(() => {
    const l = list(s, { folder, sort, desc, type, assignee, importantOnly, search, assignedTo: mine ? ME : undefined })
    // Two drawings of the same thing: the last one is on top, and not the one whose name comes first.
    return round && sort === 'name' ? newestFirst(l, projects) : l
  }, [s, folder, sort, desc, type, assignee, importantOnly, search, mine, round, projects])
  const crumbs = pathTo(s, folder)
  /** Everything under the folder that is open, for the papers of its projects. */
  const inFolder = useMemo(() => { if (!folder) return null; const under = (id: string | null, left = 40): boolean => id === folder || (!!id && left > 0 && under(s.nodes[id]?.parent ?? null, left - 1)); return new Set(Object.values(s.nodes).filter((n) => under(n.parent)).map((n) => n.id)) }, [s, folder])
  const selected = [...sel].filter((id) => s.nodes[id])
  const selFiles = selected.filter((id) => s.nodes[id].kind === 'file')
  const myCount = openAssignments(s, ME)

  const clearSel = () => setSel(new Set())
  const toggle = (id: string) => setSel((prev) => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n })
  const open = (n: CdeNode) => {
    if (n.kind === 'folder') { setFolder(n.id); setMine(false); setSearch(''); clearSel() }
    else setLook(n.id)
  }
  const download = async (f: CdeFile) => {
    if (f.service) { open_(f.service.url); return }
    const blob = await store.getBlob(f.id)
    if (!blob) { setBusy(tx('This sample file has no contents on this device.')); return }
    const url = URL.createObjectURL(blob), a = document.createElement('a')
    a.href = url; a.download = f.name; a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  async function ingest(items: Incoming[], target: string | null) {
    if (!items.length || !state) return
    setBusy(tx('Adding {{count}} files…', { count: items.length }))
    let next = state, added = 0
    try {
      for (const it of items) {
        if (isZip(it.file.name)) {
          const entries = unzipEntries(new Uint8Array(await it.file.arrayBuffer()))
          const base = it.path.slice(0, it.path.length - it.file.name.length) + zipFolderName(it.file.name)
          let ids: string[]
          ;[next, ids] = addPaths(next, target, entries.map((e) => ({ path: `${base}/${e.path}`, size: e.data.length })), ME)
          await Promise.all(ids.map((id, i) => store.putBlob(id, new Blob([entries[i].data as BlobPart]))))
          added += ids.length
        } else {
          let ids: string[]
          ;[next, ids] = addPaths(next, target, [{ path: it.path, size: it.file.size }], ME)
          if (ids[0]) await store.putBlob(ids[0], it.file)
          added += ids.length
        }
      }
      commit(next)
      setBusy(tx('{{count}} files added.', { count: added }))
    } catch {
      commit(next)
      setBusy(tx('Some files could not be read. A damaged or password-protected ZIP cannot be unpacked.'))
    }
  }

  const unzipHere = async (f: CdeFile) => {
    const blob = await store.getBlob(f.id)
    if (!blob) return
    setLook(null)
    await ingest([{ file: new File([blob], f.name), path: f.name }], f.parent)
  }

  const onDrop = async (e: DragEvent, target: string | null) => {
    e.preventDefault(); e.stopPropagation(); setOver(false)
    const internal = e.dataTransfer.getData(INTERNAL)
    if (internal) { commit(move(s, JSON.parse(internal) as string[], target)); clearSel(); return }
    await ingest(await incomingFromDrop(e.dataTransfer), target)
  }
  const onPick = async (files: FileList | null) => {
    if (!files) return
    await ingest([...files].map((file) => ({ file, path: (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name })), mine ? null : folder)
  }
  const dragStart = (e: DragEvent, id: string) => {
    const ids = sel.has(id) ? selected : [id]
    e.dataTransfer.setData(INTERNAL, JSON.stringify(ids))
    e.dataTransfer.effectAllowed = 'move'
  }

  const filterCount = Number(type !== 'all') + Number(assignee !== 'all') + Number(importantOnly)
  const filtersOn = type !== 'all' || assignee !== 'all' || importantOnly || !!search
  // With nothing kept there is nothing to search or to filter, and the button is in the middle of the page.
  const none = round && state !== null && !Object.keys(s.nodes).length
  const here = mine ? tx('Assigned to me') : crumbs[crumbs.length - 1]?.name ?? tx('All files')

  return (
    <div className="space-y-4">
      <Head
        title={tx('Files')}
        help="files"
        sub={round ? undefined : tx('Your project files in one place: drop files, folders or ZIP archives, keep them tidy and hand them to the team. In this preview, files stay on this device.')}
        action={
          <div className="flex gap-2">
            {!none && <Primary onClick={() => fileInput.current?.click()}><Upload size={14} aria-hidden /> {tx('Upload files')}</Primary>}
            <Pop label={tx('More ways to add')} width={230} align="end" button={({ toggle, ref, open: o }) => <button ref={ref} type="button" onClick={toggle} aria-expanded={o} aria-label={tx('More ways to add')} title={tx('More ways to add')} className={`${round ? 'max-sm:!w-[44px] max-sm:!h-[44px] ' : ''}w-[38px] h-[38px] sm:w-[34px] sm:h-[34px] grid place-items-center rounded-[8px] border border-[var(--border)] text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]`}><MoreHorizontal aria-hidden size={17} /></button>}>
              {(close) => <div className="py-1.5">
                <MenuItem icon={<FolderPlus size={16} aria-hidden />} disabled={mine} onClick={() => { close(); setDlg({ kind: 'folder' }) }}>{tx('New folder')}</MenuItem>
                <MenuItem icon={<FolderUp size={16} aria-hidden />} disabled={mine} onClick={() => { close(); dirInput.current?.click() }}>{tx('Upload folder')}</MenuItem>
                <MenuItem icon={<Link2 size={16} aria-hidden />} disabled={mine} onClick={() => { close(); setDlg({ kind: 'link' }) }}>{tx('Add service link')}</MenuItem>
                {round && <p className="mt-1.5 border-t border-[var(--border)] px-4 pt-2.5 pb-1 text-[12.5px] text-[var(--text-dim)]">{w('Files stay on this device.')}</p>}
              </div>}
            </Pop>
          </div>
        }
      />
      <input ref={fileInput} type="file" multiple hidden onChange={(e) => { void onPick(e.target.files); e.target.value = '' }} />
      <input ref={dirInput} type="file" multiple hidden {...{ webkitdirectory: '' }} onChange={(e) => { void onPick(e.target.files); e.target.value = '' }} />

      {!none && <div className={`flex flex-wrap items-center gap-2${round ? ' max-sm:[&_button]:!h-[44px]' : ''}`}>
        {(!round || mine || myCount > 0) && <><button onClick={() => { setMine(false); clearSel() }} className={`h-[40px] sm:h-[34px] px-3 rounded-[8px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)] text-[12.5px] border ${!mine ? 'border-[var(--accent)] text-[var(--text)]' : 'border-[var(--border)] text-[var(--text-dim)]'}`}>{tx('All files')}</button>
        <button onClick={() => { setMine(true); clearSel() }} className={`h-[40px] sm:h-[34px] px-3 rounded-[8px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)] text-[12.5px] border inline-flex items-center gap-1.5 ${mine ? 'border-[var(--accent)] text-[var(--text)]' : 'border-[var(--border)] text-[var(--text-dim)]'}`}>
          <UserCheck size={13} aria-hidden /> {tx('Assigned to me')}
          {myCount > 0 && <span className="tabular-nums text-[12px] px-1.5 rounded-full bg-[var(--surface-2)]">{myCount}</span>}
        </button></>}
        {(!round || mine || myCount > 0) && <span className="flex-1" />}
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={tx('Search all files')} aria-label={tx('Search all files')} className={`${inputClass} min-w-[140px] flex-1 sm:flex-none sm:!w-[240px]`} data-tour="files-search" />
        <Pop label={tx('Filters')} width={290} align="end" button={({ toggle: flip, ref, open: o }) => (
          <button ref={ref} type="button" onClick={flip} aria-expanded={o} className="h-[40px] sm:h-[34px] px-3 inline-flex items-center gap-1.5 rounded-[8px] border border-[var(--border)] text-[13px] text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]">
            <SlidersHorizontal size={15} aria-hidden /> {tx('Filters')}{filterCount > 0 && <span className="tabular-nums font-medium text-[var(--text)]">{filterCount}</span>}
          </button>
        )}>
          {() => <div className="p-4 space-y-3">
            <label className="block text-[13px] text-[var(--text-dim)]">{tx('Type')}
              <select aria-label={tx('Type')} value={type} onChange={(e) => setType(e.target.value as FileType | 'all')} className={`${inputClass} mt-1`}>
              <option value="all">{tx('All types')}</option>
              {TYPES.map((t) => <option key={t} value={t}>{typeLabel(tx, t)}</option>)}
            </select>
            </label>
            <label className="block text-[13px] text-[var(--text-dim)]">{tx('Assigned to')}
              <select aria-label={tx('Assignee')} value={assignee} onChange={(e) => setAssignee(e.target.value)} className={`${inputClass} mt-1`}>
              <option value="all">{tx('Anyone')}</option>
              <option value="none">{tx('Not assigned')}</option>
              {work.people.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
            </label>
            <label className="block text-[13px] text-[var(--text-dim)]">{tx('Sort by')}
              <select aria-label={tx('Sort by')} value={`${sort}:${desc ? 'd' : 'a'}`} onChange={(e) => { const [k, d] = e.target.value.split(':'); setSort(k as SortKey); setDesc(d === 'd') }} className={`${inputClass} mt-1`}>
              <option value="name:a">{tx('Name A–Z')}</option>
              <option value="name:d">{tx('Name Z–A')}</option>
              <option value="date:d">{tx('Newest first')}</option>
              <option value="date:a">{tx('Oldest first')}</option>
              <option value="size:d">{tx('Largest first')}</option>
              <option value="type:a">{tx('Type')}</option>
              <option value="status:a">{tx('Status')}</option>
            </select>
            </label>
            <label className="flex items-center gap-2.5 min-h-[32px] text-[13px]">
              <input type="checkbox" className="w-4 h-4 accent-[var(--accent)]" checked={importantOnly} onChange={(e) => setImportantOnly(e.target.checked)} /> {tx('Important')}
            </label>
            {filterCount > 0 && <button type="button" onClick={() => { setType('all'); setAssignee('all'); setImportantOnly(false) }} className="min-h-[32px] text-[13px] text-[var(--accent-text)] hover:underline underline-offset-2">{tx('Clear filters')}</button>}
          </div>}
        </Pop>
        <div className="inline-flex rounded-[7px] border border-[var(--border)] overflow-hidden" role="group" aria-label={tx('View')}>
          <button aria-pressed={view === 'list'} aria-label={tx('List view')} onClick={() => setView('list')} className={`h-[40px] w-[40px] sm:h-[32px] sm:w-[34px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)] grid place-items-center ${view === 'list' ? 'bg-[var(--chosen,var(--surface-2))]' : ''}`}><ListIcon size={14} aria-hidden /></button>
          <button aria-pressed={view === 'grid'} aria-label={tx('Grid view')} onClick={() => setView('grid')} className={`h-[40px] w-[40px] sm:h-[32px] sm:w-[34px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)] grid place-items-center ${view === 'grid' ? 'bg-[var(--chosen,var(--surface-2))]' : ''}`}><LayoutGrid size={14} aria-hidden /></button>
        </div>
      </div>}

      {/* At the top level the tab above already says where you are. */}
      {(mine || crumbs.length > 0) && <nav aria-label={tx('Folder path')} className="flex items-center flex-wrap gap-1 text-[13px]">
        <button onDragOver={(e) => e.preventDefault()} onDrop={(e) => void onDrop(e, null)} onClick={() => { setFolder(null); setMine(false); clearSel() }} className="min-h-[28px] hover:underline text-[var(--text-dim)]">{tx('All files')}</button>
        {!mine && crumbs.map((c) => (
          <span key={c.id} className="inline-flex items-center gap-1">
            <ChevronRight size={13} className="text-[var(--text-faint)]" aria-hidden />
            <button onDragOver={(e) => e.preventDefault()} onDrop={(e) => void onDrop(e, c.id)} onClick={() => { setFolder(c.id); clearSel() }} className={`min-h-[28px] hover:underline inline-flex items-center gap-1 ${c.id === folder ? 'font-medium text-[var(--text)]' : 'text-[var(--text-dim)]'}`}>
              <NodeIcon node={c} size={13} /> {c.name}
            </button>
          </span>
        ))}
        {mine && <><ChevronRight size={13} className="text-[var(--text-faint)]" aria-hidden /><span className="font-medium">{here}</span></>}
      </nav>}

      {selected.length > 0 && (
        <div role="toolbar" aria-label={tx('Selection')} className="flex flex-wrap items-center gap-2 px-3 py-2 rounded-[10px] border border-[var(--accent)] bg-[var(--surface-2)] text-[12.5px]">
          <span className="font-medium">{tx('{{count}} selected', { count: selected.length })}</span>
          <Quiet onClick={() => commit(setPinned(s, selected, !selected.every((id) => s.nodes[id].pinned)))}><Pin size={13} aria-hidden /> {tx('Pin')}</Quiet>
          {selFiles.length > 0 && <Quiet onClick={() => commit(setImportant(s, selFiles, !selFiles.every((id) => (s.nodes[id] as CdeFile).important)))}><Flag size={13} aria-hidden /> {tx('Important')}</Quiet>}
          {selFiles.length > 0 && (
            <select aria-label={tx('Set status')} value="" onChange={(e) => { if (e.target.value) commit(setStatus(s, selFiles, e.target.value as CdeStatus)) }} className={`${inputClass} !w-auto sm:!h-[30px]`}>
              <option value="">{tx('Set status…')}</option>
              {STATUSES.map((st) => <option key={st} value={st}>{statusLabel(tx, st)}</option>)}
            </select>
          )}
          {selFiles.length > 0 && <Quiet onClick={() => setDlg({ kind: 'assign', ids: selFiles })}><UserCheck size={13} aria-hidden /> {tx('Assign')}</Quiet>}
          <Quiet onClick={() => setDlg({ kind: 'move', ids: selected })}><FolderInput size={13} aria-hidden /> {tx('Move')}</Quiet>
          <Danger onClick={() => setDlg({ kind: 'delete', ids: selected })}><Trash2 size={13} aria-hidden /> {tx('Delete')}</Danger>
          <span className="flex-1" />
          <button onClick={clearSel} aria-label={tx('Clear selection')} className="ml-auto text-[var(--text-dim)] grid place-items-center w-[40px] h-[40px] sm:w-[28px] sm:h-[28px] rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]"><X size={15} aria-hidden /></button>
        </div>
      )}

      {busy && (
        <div role="status" className="flex items-center gap-2 text-[12.5px] text-[var(--text-dim)]">
          <span>{busy}</span><button onClick={() => setBusy(null)} aria-label={tx('Dismiss')} className="grid place-items-center w-[40px] h-[40px] sm:w-[28px] sm:h-[28px] rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]"><X size={13} aria-hidden /></button>
        </div>
      )}

      <Panel className={`relative transition-colors ${over ? 'outline outline-2 outline-dashed outline-[var(--accent)]' : ''}`}>
        <div
          onDragOver={(e) => { e.preventDefault(); if (!e.dataTransfer.types.includes(INTERNAL)) setOver(true) }}
          onDragLeave={(e) => { if (e.currentTarget === e.target) setOver(false) }}
          onDrop={(e) => void onDrop(e, mine ? null : folder)}
          className="min-h-[240px]" data-tour="files-list"
          data-testid="cde-dropzone"
        >
          {state === null ? null : rows.length === 0 ? (
            <Empty
              picture={none && <FunctionPicture id="files" small className="rounded-[10px] border border-[var(--border-subtle)]" />}
              title={mine ? tx('Nothing assigned to you') : filtersOn ? tx('No files match these filters') : none ? w('No files yet') : tx('This folder is empty')}
              body={mine ? tx('When someone hands you a file it shows up here, with their comment and the due date.') : round && !filtersOn ? w('Drop files, folders or a ZIP here.') : tx('Drop files, folders or a ZIP here. ZIP archives are unpacked into a folder, on this device.')}
              action={!mine && !filtersOn ? <Primary onClick={() => fileInput.current?.click()}><Upload size={14} aria-hidden /> {tx('Upload files')}</Primary> : undefined}
            />
          ) : view === 'list' ? (
            <ListView store={store} rows={rows} s={s} sel={sel} toggle={toggle} setSel={setSel} open={open} onDrop={onDrop} dragStart={dragStart} mine={mine}
              actions={{ setDlg, commit, download }} />
          ) : (
            <GridView store={store} rows={rows} s={s} sel={sel} toggle={toggle} open={open} onDrop={onDrop} dragStart={dragStart} />
          )}
          {over && <div className="absolute inset-0 grid place-items-center pointer-events-none text-[14px] font-medium text-[var(--accent-text)]">{tx('Drop to add to {{folder}}', { folder: here })}</div>}
        </div>
      </Panel>
      {round && isSiteOn() && state && !mine && <Suspense fallback={null}><FromProjects files={inFolder} search={search} /></Suspense>}

      {look && s.nodes[look]?.kind === 'file' && (
        <QuickLook store={store} f={s.nodes[look] as CdeFile} onClose={() => setLook(null)} old={round && <OldFiles ids={[look]} has={kept} onFile={setLook} />}
          onOpen={() => { setLook(null); openFile(look) }} onDownload={() => void download(s.nodes[look] as CdeFile)} onUnzip={() => void unzipHere(s.nodes[look] as CdeFile)} />
      )}
      {viewing && s.nodes[viewing]?.kind === 'file' && <FullViewer store={store} f={s.nodes[viewing] as CdeFile} onClose={() => setViewing(null)} old={round && <OldFiles ids={[viewing]} has={kept} onFile={openFile} />} />}
      {studio && (
        <Studio key={studio.id} scene={scenes.find((x) => x.id === studio.id) ?? studio} draft={!scenes.some((x) => x.id === studio.id)} cde={s} store={store} work={work} onChange={saveScene} onClose={() => setDraft(null)} onFile={openFile}
          onOpenWork={(n) => { setDraft(null); go?.('work'); history.replaceState(null, '', `/workspace/work/${n}${location.search}`); notifyNav() }} onData={() => { setDraft(null); go?.('data') }} />
      )}
      {dlg?.kind === 'link' && state && <ServiceLinkDialog close={() => setDlg(null)} add={(name, service) => { commit(addService(s, folder, { name, service, by: ME })[0]); setDlg(null) }} />}
      {dlg && dlg.kind !== 'link' && state && <Dialogs dlg={dlg} s={s} folder={folder} work={work} close={() => setDlg(null)} commit={(n, gone) => { commit(n); if (gone?.length) { void store.deleteBlobs(gone); void dropCovers({ files: gone }) }; clearSel() }} />}
    </div>
  )
}

/** Hand files to someone, or ask someone to approve them. Both land in Tasks. */
function AssignDialog({ ids, s, work, close, save }: { ids: string[]; s: CdeState; work: Work; close: () => void; save: (n: CdeState) => void }) {
  const tx = useTx()
  const files = ids.map((id) => s.nodes[id]).filter((n): n is CdeFile => n?.kind === 'file')
  const current = files.length === 1 ? files[0].assignment : undefined
  const [mode, setMode] = useState<'task' | 'review'>('task')
  const [who, setWho] = useState<string[]>(current && !current.done ? [current.to] : [])
  const [comment, setComment] = useState(current && !current.done ? current.comment : '')
  const [due, setDue] = useState(current && !current.done ? current.due ?? '' : '')
  const about = { text: `${files.map((f) => f.name).join(' ')} ${comment}`, fileIds: ids }
  const send = () => {
    if (mode === 'task') {
      const next = assign(s, ids, { to: who[0], by: ME, comment, due: due || undefined })
      save(next)
      work.commit((items) => pullFromFiles(items, next))
    } else {
      save(setStatus(s, ids, 'shared'))
      const name = files.length === 1 ? files[0].name : tx('{{count}} files', { count: files.length })
      work.commit((items) => createWork(items, { kind: 'review', title: name, body: comment, author: ME, reviewers: who.map((w) => ({ who: w, state: 'pending' as const })), due: due || undefined, links: files.map((f) => ({ type: 'file' as const, id: f.id, label: f.name })) })[0])
    }
  }
  return (
    <Dialog title={files.length === 1 ? files[0].name : tx('Assign {{count}} files', { count: files.length })} onClose={close}
      footer={<>{current && mode === 'task' && <Quiet onClick={() => save(unassign(s, ids))}>{tx('Remove assignment')}</Quiet>}<Quiet onClick={close}>{tx('Cancel')}</Quiet>
        <Primary disabled={!who.length} onClick={send}>{mode === 'task' ? tx('Assign') : tx('Ask for review')}</Primary></>}>
      <div role="radiogroup" aria-label={tx('What you need')} className="grid grid-cols-2 gap-2 mb-4">
        {([['task', tx('Someone to work on it'), tx('They get it as a task.')], ['review', tx('Someone to approve it'), tx('It is published when they all approve.')]] as const).map(([m, t, d]) => (
          <button key={m} type="button" role="radio" aria-checked={mode === m} onClick={() => { setMode(m); setWho((w) => (m === 'task' ? w.slice(0, 1) : w.filter((x) => x !== ME))) }}
            className={`min-w-0 rounded-[9px] border px-3 py-2.5 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)] ${mode === m ? 'border-[var(--accent)]' : 'border-[var(--border)] hover:bg-[var(--surface-2)]'}`}><span className="block text-[13.5px] font-medium">{t}</span><span className="block text-[12px] text-[var(--text-dim)]">{d}</span></button>))}
      </div>
      <div className="max-h-[260px] overflow-y-auto rounded-[9px] border border-[var(--border)]">
        <PeopleList value={who} onChange={(v) => setWho(mode === 'task' ? v.slice(-1) : v)} items={work.items} people={work.people} me={work.me} about={about} exclude={mode === 'review' ? [ME] : []} />
      </div>
      <div className="mt-4 grid sm:grid-cols-[minmax(0,1fr)_150px] gap-3">
        <Field label={mode === 'task' ? tx('What should they do with it?') : tx('What to look at (optional)')}><input value={comment} onChange={(e) => setComment(e.target.value)} className={inputClass} /></Field>
        <Field label={tx('Due date (optional)')}><input type="date" value={due} onChange={(e) => setDue(e.target.value)} className={inputClass} /></Field>
      </div>
    </Dialog>
  )
}

interface RowActions { setDlg: (d: Dlg) => void; commit: (s: CdeState) => void; download: (f: CdeFile) => void }

function Assignee({ f }: { f: CdeFile }) {
  const tx = useTx()
  const a = f.assignment
  if (!a) return <span className="text-[var(--text-faint)]">—</span>
  const m = personOf(a.to)
  const late = a.due && !a.done && a.due < localDate()
  return (
    <span className="inline-flex items-center gap-1.5 min-w-0" title={a.comment}>
      <span className="grid place-items-center w-[24px] h-[24px] rounded-full bg-[var(--surface-2)] text-[12px] font-semibold shrink-0">{m.initials}</span>
      <span className="truncate">
        <span className={a.done ? 'line-through text-[var(--text-faint)]' : ''}>{m.name}</span>
        {a.due && <span className="block text-[12px]" style={late ? { color: 'var(--danger)' } : undefined}>{tx('Due {{date}}', { date: new Date(a.due).toLocaleDateString(wsLocale()) })}</span>}
      </span>
    </span>
  )
}

function ListView({ store, rows, s, sel, toggle, setSel, open, onDrop, dragStart, mine, actions }: {
  store: CdeStore; rows: CdeNode[]; s: CdeState; sel: Set<string>; toggle: (id: string) => void; setSel: (s: Set<string>) => void
  open: (n: CdeNode) => void; onDrop: (e: DragEvent, t: string | null) => void; dragStart: (e: DragEvent, id: string) => void
  mine: boolean; actions: RowActions
}) {
  const tx = useTx()
  const all = rows.length > 0 && rows.every((r) => sel.has(r.id)), round = useRoundOn()
  return (
    <table className="w-full table-fixed text-[13px]">
      <thead>
        <tr className="text-left text-[13px] text-[var(--text-faint)] border-b border-[var(--border)]">
          <th className="w-[40px] p-0"><PickBox label={tx('Select all')} checked={all} onChange={() => setSel(all ? new Set() : new Set(rows.map((r) => r.id)))} /></th>
          <th className="py-2 font-medium">{tx('Name')}</th>
          <th className="py-2 font-medium hidden md:table-cell w-[120px]">{tx('Status')}</th>
          <th className="py-2 font-medium hidden md:table-cell w-[160px]">{tx('Assigned to')}</th>
          <th className="py-2 font-medium hidden lg:table-cell text-right w-[80px]">{tx('Size')}</th>
          <th className="py-2 pr-3 w-[92px]"><span className="sr-only">{tx('Actions')}</span></th>
        </tr>
      </thead>
      <tbody>
        {rows.map((n) => {
          const stats = n.kind === 'folder' ? folderStats(s, n.id) : null
          const where = mine && n.parent ? pathTo(s, n.parent).map((f) => f.name).join(' / ') : null
          return (
            <tr key={n.id} draggable onDragStart={(e) => dragStart(e, n.id)}
              onDragOver={n.kind === 'folder' ? (e) => e.preventDefault() : undefined}
              onDrop={n.kind === 'folder' ? (e) => void onDrop(e, n.id) : undefined}
              className={`group border-b border-[var(--border-subtle)] hover:bg-[var(--bg-hover)] ${sel.has(n.id) ? 'bg-[var(--chosen,var(--surface-2))]' : ''}`}>
              <td className="p-0"><PickBox label={tx('Select {{name}}', { name: n.name })} checked={sel.has(n.id)} onChange={() => toggle(n.id)} /></td>
              <td className="py-2 pr-2 min-w-0">
                <button onClick={() => open(n)} className={`flex w-full min-h-[28px] items-center gap-2 text-left min-w-0${round ? ' max-sm:min-h-[44px]' : ''}`}>
                  {n.kind === 'file' ? <FileCover store={store} f={n} size="sm" /> : <NodeIcon node={n} />}
                  <span className="truncate font-medium">{n.name}</span>
                  {n.pinned && <Pin size={12} className="text-[var(--accent-text)] shrink-0" aria-label={tx('Pinned')} />}
                  {n.kind === 'file' && n.important && <Flag size={12} className="shrink-0" style={{ color: 'var(--danger)' }} aria-label={tx('Important')} />}
                </button>
                <span className={`block text-[13px] text-[var(--text-faint)] ${n.kind === 'file' ? 'pl-[48px]' : 'pl-6'}`}>
                  {stats ? tx('{{count}} files', { count: stats.files }) : where ?? null}
                  {round && n.kind === 'file' && <OldFiles ids={[n.id]} only className="block" />}
                  {n.kind === 'file' && n.assignment?.comment && <span className="block truncate max-w-[420px]">“{n.assignment.comment}”</span>}
                </span>
              </td>
              <td className="hidden md:table-cell">{n.kind === 'file' ? <StatusChip status={n.status} /> : null}</td>
              <td className="hidden md:table-cell max-w-[180px]">{n.kind === 'file' ? <Assignee f={n} /> : null}</td>
              <td className="hidden lg:table-cell text-right tabular-nums text-[var(--text-dim)]">{n.kind === 'file' && n.service ? '—' : fmtBytes(n.kind === 'file' ? n.size : stats!.bytes, wsLocale())}</td>
              <td className="pr-3">
                <div className="flex justify-end gap-0.5">
                  {n.kind === 'file' && (mine && n.assignment
                    ? <IconBtn label={tx('Mark as done')} onClick={() => actions.commit(completeAssignment(s, n.id))}><Check size={16} /></IconBtn>
                    : <IconBtn label={tx('Assign')} onClick={() => actions.setDlg({ kind: 'assign', ids: [n.id] })}><UserCheck size={16} /></IconBtn>)}
                  <Pop label={n.name} width={220} align="end" button={({ toggle: flip, ref, open: o }) => <button ref={ref} type="button" onClick={flip} aria-expanded={o} aria-label={tx('Options for {{name}}', { name: n.name })} className="w-[40px] h-[40px] sm:w-[32px] sm:h-[32px] grid place-items-center rounded-[7px] text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"><MoreHorizontal size={17} aria-hidden /></button>}>
                    {(close) => <div className="py-1.5">
                      {n.kind === 'file' && <MenuItem icon={<Download size={16} aria-hidden />} onClick={() => { close(); actions.download(n) }}>{tx('Download')}</MenuItem>}
                      {n.kind === 'file' && round && <Suspense fallback={null}><CompareFileItem f={n} close={close} /></Suspense>}
                      <MenuItem icon={<Pencil size={16} aria-hidden />} onClick={() => { close(); actions.setDlg({ kind: 'rename', id: n.id }) }}>{tx('Rename')}</MenuItem>
                      <MenuItem icon={<Pin size={16} aria-hidden />} onClick={() => { close(); actions.commit(setPinned(s, [n.id], !n.pinned)) }}>{n.pinned ? tx('Unpin') : tx('Pin to top')}</MenuItem>
                      {n.kind === 'file'
                        ? <MenuItem icon={<Flag size={16} aria-hidden />} onClick={() => { close(); actions.commit(setImportant(s, [n.id], !n.important)) }}>{n.important ? tx('Remove important flag') : tx('Mark as important')}</MenuItem>
                        : <MenuItem icon={<Folder size={16} aria-hidden />} onClick={() => { close(); actions.setDlg({ kind: 'style', id: n.id }) }}>{tx('Colour and icon')}</MenuItem>}
                    </div>}
                  </Pop>
                </div>
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

function IconBtn({ label, onClick, children, active }: { label: string; onClick: () => void; children: React.ReactNode; active?: boolean }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label} aria-pressed={active}
      className={`${useRoundOn() ? 'w-11 h-11' : 'w-[40px] h-[40px]'} sm:w-[28px] sm:h-[28px] grid place-items-center rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)] hover:bg-[var(--surface-2)] ${active ? 'text-[var(--accent-text)]' : 'text-[var(--text-dim)]'}`}>
      {children}
    </button>
  )
}

function GridView({ store, rows, s, sel, toggle, open, onDrop, dragStart }: {
  store: CdeStore; rows: CdeNode[]; s: CdeState; sel: Set<string>; toggle: (id: string) => void
  open: (n: CdeNode) => void; onDrop: (e: DragEvent, t: string | null) => void; dragStart: (e: DragEvent, id: string) => void
}) {
  const tx = useTx(), round = useRoundOn()
  return (
    <div className="grid gap-3 p-3 grid-cols-[repeat(auto-fill,minmax(170px,1fr))]">
      {rows.map((n) => (
        <div key={n.id} draggable onDragStart={(e) => dragStart(e, n.id)}
          onDragOver={n.kind === 'folder' ? (e) => e.preventDefault() : undefined}
          onDrop={n.kind === 'folder' ? (e) => void onDrop(e, n.id) : undefined}
          className={`relative rounded-[10px] border p-3 flex flex-col items-center gap-2 text-center hover:bg-[var(--bg-hover)] ${sel.has(n.id) ? 'border-[var(--accent)] bg-[var(--surface-2)]' : 'border-[var(--border)]'}`}>
          <span className="absolute left-0 top-0 z-[1]"><PickBox label={tx('Select {{name}}', { name: n.name })} checked={sel.has(n.id)} onChange={() => toggle(n.id)} /></span>
          <span className="absolute right-2 top-2 z-[1] flex gap-1">
            {n.pinned && <Pin size={12} className="text-[var(--accent-text)]" aria-label={tx('Pinned')} />}
            {n.kind === 'file' && n.important && <Flag size={12} style={{ color: 'var(--danger)' }} aria-label={tx('Important')} />}
          </span>
          <button onClick={() => open(n)} className="flex flex-col items-center gap-2 w-full">
            {n.kind === 'file' ? <FileCover store={store} f={n} size="lg" /> : <div className="h-[110px] grid place-items-center"><NodeIcon node={n} size={44} /></div>}
            <span className="text-[12.5px] font-medium break-all line-clamp-2">{n.name}</span>
          </button>
          {round && n.kind === 'file' && <OldFiles ids={[n.id]} only className="text-[12px]" />}
          {n.kind === 'file'
            ? <span className="flex items-center gap-1.5"><StatusChip status={n.status} />{n.assignment && <span className="text-[10px] font-semibold">{personOf(n.assignment.to).initials}</span>}</span>
            : <span className="text-[12px] text-[var(--text-faint)]">{tx('{{count}} files', { count: folderStats(s, n.id).files })}</span>}
        </div>
      ))}
    </div>
  )
}

const SERVICE_LABEL: Record<string, string> = { wfs: 'WFS', wms: 'WMS', wmts: 'WMTS', xyz: 'XYZ', tiles3d: '3D Tiles', geojson: 'GeoJSON' }

/** A web map service kept next to the files: WFS, WMS, WMTS, an XYZ template, a 3D Tiles tileset or a GeoJSON URL. */
function ServiceLinkDialog({ close, add }: { close: () => void; add: (name: string, service: NonNullable<CdeFile['service']>) => void }) {
  const tx = useTx()
  const [url, setUrl] = useState('')
  const [name, setName] = useState('')
  const [layers, setLayers] = useState<Array<{ name: string; title: string }> | null>(null)
  const [layer, setLayer] = useState('')
  const [checking, setChecking] = useState(false)
  const found = detectService(url)
  useEffect(() => {
    setLayers(null); setLayer('')
    if (found?.kind !== 'wfs') return
    const ctl = new AbortController()
    const t = setTimeout(() => {
      setChecking(true)
      void import('../../../lib/layers/vector-runner').then(({ loadWfsCapabilities }) => loadWfsCapabilities(found.url, ctl.signal)).then((r) => {
        if (ctl.signal.aborted) return
        setChecking(false)
        if (r.ok) { setLayers(r.caps.featureTypes.map((f) => ({ name: f.name, title: f.title || f.name }))); setLayer(r.caps.featureTypes[0]?.name ?? '') }
        else setLayers([])
      })
    }, 500)
    return () => { clearTimeout(t); ctl.abort() }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [found?.kind, found?.url])
  const submit = () => { if (found) add(name.trim() || serviceName(found.kind, found.url), { ...found, ...(layer ? { layer } : {}) }) }
  return (
    <Dialog title={tx('Add service link')} onClose={close}
      footer={<><Quiet onClick={close}>{tx('Cancel')}</Quiet><Primary onClick={submit} disabled={!found}>{tx('Add')}</Primary></>}>
      <div className="space-y-3">
        <Field label={tx('Service address')}>
          <input autoFocus value={url} onChange={(e) => setUrl(e.target.value)} className={`${inputClass} font-mono text-[12px]`} placeholder="https://…/wfs" data-testid="cde-service-url" />
        </Field>
        <p className="text-[12px] text-[var(--text-dim)]" aria-live="polite">
          {!url.trim() ? tx('Paste the address of a WFS, WMS or WMTS service, a tile template with {z}/{x}/{y}, a tileset.json or a GeoJSON file.')
            : found ? tx('Recognised as {{kind}}.', { kind: SERVICE_LABEL[found.kind] })
            : tx('Not recognised. Check that the address starts with https:// and names the service.')}
        </p>
        {found?.kind === 'wfs' && (checking ? <p className="text-[12px] text-[var(--text-faint)] animate-pulse">{tx('Reading the layers it offers…')}</p>
          : layers && (layers.length ? (
            <Field label={tx('Layer')}>
              <select value={layer} onChange={(e) => setLayer(e.target.value)} className={inputClass}>
                {layers.map((l) => <option key={l.name} value={l.name}>{l.title}</option>)}
              </select>
            </Field>
          ) : <p className="text-[12px] text-[var(--warn)]">{tx('The service did not answer this browser. You can still keep the link; it may need CORS on the server.')}</p>))}
        <Field label={tx('Name')}>
          <input value={name} onChange={(e) => setName(e.target.value)} className={inputClass} placeholder={found ? serviceName(found.kind, found.url) : ''} />
        </Field>
      </div>
    </Dialog>
  )
}

function Dialogs({ dlg, s, folder, work, close, commit }: { work: Work; dlg: Exclude<Dlg, { kind: 'link' }>; s: CdeState; folder: string | null; close: () => void; commit: (s: CdeState, gone?: string[]) => void }) {
  const tx = useTx()
  const node = 'id' in dlg ? s.nodes[dlg.id] : undefined
  const [name, setName] = useState(dlg.kind === 'rename' ? node?.name ?? '' : '')
  const [color, setColor] = useState<FolderColor>((node as CdeFolder | undefined)?.color ?? 'muted')
  const [icon, setIcon] = useState<FolderIcon>((node as CdeFolder | undefined)?.icon ?? 'folder')
  const [target, setTarget] = useState<string>('root')
  const done = (n: CdeState, gone?: string[]) => { commit(n, gone); close() }

  if (dlg.kind === 'folder' || dlg.kind === 'rename') {
    const submit = () => { if (!name.trim()) return; done(dlg.kind === 'folder' ? addFolder(s, folder, name, { color, icon })[0] : rename(s, dlg.id, name)) }
    return (
      <Dialog title={dlg.kind === 'folder' ? tx('New folder') : tx('Rename')} onClose={close}
        footer={<><Quiet onClick={close}>{tx('Cancel')}</Quiet><Primary onClick={submit} disabled={!name.trim()}>{dlg.kind === 'folder' ? tx('Create') : tx('Save')}</Primary></>}>
        <form onSubmit={(e) => { e.preventDefault(); submit() }} className="space-y-3">
          <Field label={tx('Name')}><input autoFocus value={name} onChange={(e) => setName(e.target.value)} className={inputClass} /></Field>
          {dlg.kind === 'folder' && <StylePicker color={color} icon={icon} setColor={setColor} setIcon={setIcon} />}
        </form>
      </Dialog>
    )
  }
  if (dlg.kind === 'style') {
    return (
      <Dialog title={tx('Colour and icon')} onClose={close}
        footer={<><Quiet onClick={close}>{tx('Cancel')}</Quiet><Primary onClick={() => done(styleFolder(s, dlg.id, { color, icon }))}>{tx('Save')}</Primary></>}>
        <StylePicker color={color} icon={icon} setColor={setColor} setIcon={setIcon} />
      </Dialog>
    )
  }
  if (dlg.kind === 'move') {
    const folders = Object.values(s.nodes).filter((n): n is CdeFolder => n.kind === 'folder' && !dlg.ids.some((id) => n.id === id || pathTo(s, n.id).some((p) => p.id === id)))
      .map((f) => ({ id: f.id, label: pathTo(s, f.id).map((p) => p.name).join(' / ') })).sort((a, b) => a.label.localeCompare(b.label))
    return (
      <Dialog title={tx('Move {{count}} items', { count: dlg.ids.length })} onClose={close}
        footer={<><Quiet onClick={close}>{tx('Cancel')}</Quiet><Primary onClick={() => done(move(s, dlg.ids, target === 'root' ? null : target))}>{tx('Move')}</Primary></>}>
        <Field label={tx('Destination folder')}>
          <select value={target} onChange={(e) => setTarget(e.target.value)} className={inputClass}>
            <option value="root">{tx('All files')}</option>
            {folders.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
          </select>
        </Field>
        <p className="mt-2 text-[12px] text-[var(--text-faint)]">{tx('You can also drag items onto a folder or a breadcrumb.')}</p>
      </Dialog>
    )
  }
  if (dlg.kind === 'assign') return <AssignDialog ids={dlg.ids} s={s} work={work} close={close} save={done} />
  const count = dlg.ids.reduce((n, id) => n + (s.nodes[id]?.kind === 'folder' ? folderStats(s, id).files : 1), 0)
  return (
    <Dialog title={tx('Delete {{count}} items?', { count: dlg.ids.length })} onClose={close}
      footer={<><Quiet onClick={close}>{tx('Cancel')}</Quiet><Danger onClick={() => { const [n, gone] = remove(s, dlg.ids); done(n, gone) }}>{tx('Delete')}</Danger></>}>
      <p className="text-[13px]">{tx('{{count}} files will be removed from this device, including everything inside the selected folders.', { count })}</p>
    </Dialog>
  )
}

function StylePicker({ color, icon, setColor, setIcon }: { color: FolderColor; icon: FolderIcon; setColor: (c: FolderColor) => void; setIcon: (i: FolderIcon) => void }) {
  const tx = useTx()
  return (
    <div className="space-y-3">
      <Field label={tx('Colour')}>
        <div className="flex gap-2" role="radiogroup" aria-label={tx('Colour')}>
          {FOLDER_COLORS.map((c) => (
            <button key={c} type="button" role="radio" aria-checked={c === color} aria-label={colorLabel(tx, c)} title={colorLabel(tx, c)} onClick={() => setColor(c)}
              className={`w-[40px] h-[40px] sm:w-[28px] sm:h-[28px] rounded-full border-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)] ${c === color ? 'border-[var(--text)]' : 'border-transparent'}`}>
              <span className="block w-full h-full rounded-full" style={{ background: colorVar(c) }} />
            </button>
          ))}
        </div>
      </Field>
      <Field label={tx('Icon')}>
        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={tx('Icon')}>
          {FOLDER_ICONS.map((i) => {
            const I = ICONS[i]
            return (
              <button key={i} type="button" role="radio" aria-checked={i === icon} aria-label={i} onClick={() => setIcon(i)}
                className={`w-[40px] h-[40px] sm:w-[34px] sm:h-[34px] grid place-items-center rounded-[7px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)] border ${i === icon ? 'border-[var(--accent)] bg-[var(--surface-2)]' : 'border-[var(--border)]'}`}>
                <I size={16} style={{ color: colorVar(color) }} aria-hidden />
              </button>
            )
          })}
        </div>
      </Field>
    </div>
  )
}

/** A checkbox whose whole 40 px cell takes the click, so picking files never needs aim. */
function PickBox({ label, checked, onChange }: { label: string; checked: boolean; onChange: () => void }) {
  return (
    <label className="grid h-10 w-10 cursor-pointer place-items-center">
      <input type="checkbox" aria-label={label} checked={checked} onChange={onChange} className="w-4 h-4 accent-[var(--accent)]" />
    </label>
  )
}
