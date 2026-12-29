// Looking at the folders of the projects, while a screen that says it is open.
// Kept in the module: Today and the page of a project see the same. A file that
// arrives never goes in by itself: it is a line, and somebody says yes.

import { mayChange } from '../../../../../lib/workspace/live/together'
import { useEffect, useSyncExternalStore } from 'react'
import { sha256Hex } from '../../../../../lib/certify/canonical'
import { dropFolders, loadFolders, saveFolder, type FolderRow } from '../../../../../lib/workspace/round/folder-store'
import { isWatched, keyOf, look, type Before, type Entry } from '../../../../../lib/workspace/round/folder'
import type { Project } from '../../../../../lib/workspace/projects/model'
import { loadProjects } from '../../../../../lib/workspace/projects/store'
import { session } from '../session'

/** Some of these are not in the types of TypeScript yet. */
type Dir = FileSystemDirectoryHandle & { values(): AsyncIterable<FileSystemHandle>; queryPermission?(o: { mode: 'read' }): Promise<PermissionState>; requestPermission?(o: { mode: 'read' }): Promise<PermissionState> }
type Picker = (o: { id?: string; mode: 'read' }) => Promise<Dir>
interface Found extends Entry { file: File; /** Known only when a version here weighs the same. */ sha?: string }

/** `starting`: not looked at twice yet. `off`: the browser asks for permission again. `gone`: it was moved, renamed or deleted. */
export interface Watched { id: string; folder: string; state: 'starting' | 'on' | 'off' | 'gone'; /** The last look, in milliseconds. */ at?: number; arrived: readonly Found[]; odd: readonly Found[] }

const EVERY = 5000
let all: ReadonlyMap<string, Watched> = new Map()
const befores = new Map<string, Before>(), shas = new Map<string, string>(), taken = new Set<string>(), subs = new Set<() => void>()
let users = 0, timer: ReturnType<typeof setTimeout> | undefined, busy = false, again = false
const set = (next: ReadonlyMap<string, Watched>): void => { all = next; subs.forEach((s) => s()) }
const put = (w: Watched): void => set(new Map(all).set(w.id, w))
const picker = (): Picker | undefined => (globalThis as unknown as { showDirectoryPicker?: Picker }).showDirectoryPicker
export const canWatch = (): boolean => typeof picker() === 'function'

const granted = async (d: Dir): Promise<boolean> => (d.queryPermission ? (await d.queryPermission({ mode: 'read' })) === 'granted' : true)
const nameOf = (e: unknown): string => (e instanceof Error || e instanceof DOMException ? e.name : '')

async function entriesOf(dir: Dir): Promise<Found[]> {
  const out: Found[] = []
  for await (const h of dir.values()) {
    if (h.kind !== 'file' || !isWatched(h.name)) continue
    // Deleted while the folder was being read, or held by the program that writes it: the next look says.
    try { const file = await (h as FileSystemFileHandle).getFile(); out.push({ name: file.name, size: file.size, date: file.lastModified, file, ends: async () => [await file.slice(0, 64).text(), await file.slice(-256).text()] }) } catch { /* not now */ }
  }
  return out.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
}

/** The very bytes of a version that is here already, in any project: nothing has arrived. Read whole only when one weighs the same. */
async function mark(e: Found, projects: readonly Project[]): Promise<Found> {
  const key = keyOf(e)
  if (!shas.has(key)) {
    if (!projects.some((p) => p.deliveries.some((d) => d.size === e.size))) return e
    try { shas.set(key, await sha256Hex(await e.file.arrayBuffer())) } catch { return e }
  }
  return { ...e, sha: shas.get(key) }
}

async function lookAt(row: FolderRow, projects: readonly Project[]): Promise<void> {
  const dir = row.handle as Dir, was = all.get(row.id), rest = { id: row.id, folder: row.name, arrived: [], odd: [] }
  try {
    if (!(await granted(dir))) { befores.delete(row.id); put({ ...rest, state: 'off', at: was?.at }); return }
    const r = await look(await entriesOf(dir), befores.get(row.id) ?? null, Date.now()), no = new Set(row.no), arrived: Found[] = []
    for (const e of r.ready) if (!no.has(keyOf(e))) arrived.push(await mark(e, projects))
    // Stopped, or another folder chosen, while this one was being read.
    if (!all.has(row.id) || all.get(row.id)!.folder !== row.name) return
    // With one look nobody knows yet if what is there has arrived: until the second, "nothing" is not said.
    const once = !befores.has(row.id) && was?.state !== 'on' && r.waiting.length > 0
    befores.set(row.id, r.before)
    put({ ...rest, state: once ? 'starting' : 'on', at: Date.now(), arrived, odd: r.odd.filter((e) => !no.has(keyOf(e))) })
    if (r.waiting.length) again = true
  } catch (e) {
    if (!all.has(row.id)) return
    befores.delete(row.id)
    put({ ...rest, state: nameOf(e) === 'NotAllowedError' || nameOf(e) === 'SecurityError' ? 'off' : 'gone', at: was?.at })
  }
}

async function lookAll(): Promise<void> {
  const rows = await loadFolders(), projects = loadProjects(), live = rows.filter((r) => projects.some((p) => p.id === r.id && !p.archived && !p.example))
  // Of a project that is no longer here, nothing stays.
  void dropFolders(rows.filter((r) => !projects.some((p) => p.id === r.id)).map((r) => r.id))
  const next = new Map(live.map((r) => { const w = all.get(r.id); return [r.id, w?.folder === r.name ? w : { id: r.id, folder: r.name, state: 'starting' as const, arrived: [], odd: [] }] }))
  if (next.size !== all.size || [...next].some(([k, v]) => all.get(k) !== v)) set(next)
  for (const r of live) await lookAt(r, projects.filter((p) => !p.example))
}

/** One look, and the next. Never two at once, and in one tab at a time. */
async function round(): Promise<void> {
  clearTimeout(timer)
  if (busy || !users || document.hidden) return
  busy = true; again = false
  try { if (navigator.locks) await navigator.locks.request('ifc-workspace-folders', { ifAvailable: true }, async (l) => { if (l) await lookAll(); else again = true }); else await lookAll() } catch { /* the next one */ } finally {
    busy = false
    if (users && !document.hidden) timer = setTimeout(() => void round(), again ? 3100 : EVERY)
  }
}
const back = (): void => { if (!document.hidden) void round() }
const subscribe = (f: () => void): (() => void) => { subs.add(f); return () => { subs.delete(f) } }

export function useFolders(): ReadonlyMap<string, Watched> {
  useEffect(() => {
    if (++users === 1) { document.addEventListener('visibilitychange', back); void round() }
    return () => { if (!--users) { clearTimeout(timer); document.removeEventListener('visibilitychange', back) } }
  }, [])
  return useSyncExternalStore(subscribe, () => all, () => all)
}

/** What a line says now: without what is going in, what went in, and what is here already. */
export function pendingOf(w: Watched, projects: readonly Project[], queue: ReadonlyArray<{ name: string; state: string; into?: string }>): readonly Found[] {
  const mine = projects.filter((p) => !p.example).flatMap((p) => p.deliveries), going = new Set(queue.filter((l) => l.into === w.id && !['done', 'failed'].includes(l.state)).map((l) => l.name))
  return w.arrived.filter((e) => !going.has(e.name) && !(e.sha && mine.some((d) => d.sha256 === e.sha)) && !(taken.has(`${w.id}|${keyOf(e)}`) && mine.some((d) => d.size === e.size)))
}

/** Asks for the folder: only from a press. False when nothing was chosen. */
export async function watchFolder(id: string): Promise<'on' | 'no' | 'failed'> {
  let dir: Dir
  try { dir = await picker()!({ id: 'ifc-deliveries', mode: 'read' }) } catch (e) { return nameOf(e) === 'AbortError' ? 'no' : 'failed' }
  const before = (await loadFolders()).find((r) => r.id === id)
  if (!(await saveFolder({ id, handle: dir, name: dir.name, no: before?.no ?? [] }))) return 'failed'
  befores.delete(id); put({ id, folder: dir.name, state: 'starting', arrived: [], odd: [] }); void round()
  return 'on'
}
/** The browser asks again after it has been closed. */
export async function goOn(id: string): Promise<void> {
  const row = (await loadFolders()).find((r) => r.id === id), dir = row?.handle as Dir | undefined
  try { if (dir?.requestPermission && (await dir.requestPermission({ mode: 'read' })) !== 'granted') return } catch { return }
  void round()
}
export async function stop(id: string): Promise<void> { const next = new Map(all); next.delete(id); befores.delete(id); set(next); await dropFolders([id]) }

export async function notThese(id: string, files: readonly Entry[]): Promise<void> {
  const keys = new Set(files.map(keyOf)), w = all.get(id)
  if (w) put({ ...w, arrived: w.arrived.filter((e) => !keys.has(keyOf(e))), odd: w.odd.filter((e) => !keys.has(keyOf(e))) })
  const row = (await loadFolders()).find((r) => r.id === id)
  if (row) await saveFolder({ ...row, no: [...row.no.filter((k) => !keys.has(k)), ...keys] })
}
/** As if they had been dropped on the project. One that changed since it was seen is looked at again. */
export async function add(id: string, files: readonly Entry[]): Promise<void> {
  const row = (await loadFolders()).find((r) => r.id === id), out: File[] = []
  for (const e of files) try { const f = await (await row!.handle.getFileHandle(e.name)).getFile(); if (f.size === e.size && f.lastModified === e.date) { out.push(f); if (mayChange(id)) taken.add(`${id}|${keyOf(e)}`) } } catch { /* it is not there any more */ }
  if (out.length) session.take(out, { into: id })
  if (out.length < files.length) void round()
}
