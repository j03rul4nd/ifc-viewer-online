// What is known of the heap of each project. Apart from what does the work
// (./run), that comes with the first heap and not with the page of the project.

import { useSyncExternalStore } from 'react'
import type { ProjectCheck } from '../../../../lib/workspace/projects/model'
import type { At, Row } from '../../../../lib/workspace/heap/work'

export interface Heap {
  state: 'working' | 'done' | 'undoing' | 'undone'
  /** While it works. Null: it waits for the browser to give the files. */
  at: At | null
  rows: readonly Row[]
  junk: number
  /** There were more than we take in one go: nothing was taken. */
  more?: true
  /** Undone, and these stay, because somebody has used them. */
  stay?: string[]
  /** Put to use from the summary: rules that check the project, issues that were read. They stay if it is undone. */
  used?: number[]
  /** The rules the project had before some of these. */
  rules?: { row: number; name: string; was: ProjectCheck }
  /** Something of it could not be done, or undone. */
  stuck?: true
  /** And it was while undoing. */
  undid?: true
  /** When it came: it is kept with it (./kept). */
  since?: string
  /** Before it, the project had no folder in Files. */
  bare: boolean
}
let heaps: ReadonlyMap<string, Heap> = new Map()
const subs = new Set<() => void>()
export const heapsNow = (): ReadonlyMap<string, Heap> => heaps
export function put(projectId: string, h: Heap | null): void {
  const next = new Map(heaps); if (h) next.set(projectId, h); else next.delete(projectId); heaps = next
  if (typeof addEventListener !== 'undefined') { removeEventListener('beforeunload', ask); if ([...heaps.values()].some((x) => x.state === 'working' || x.state === 'undoing')) addEventListener('beforeunload', ask) }
  for (const f of [...subs]) f()
}
export const change = (projectId: string, p: Partial<Heap>): void => { const h = heaps.get(projectId); if (h) put(projectId, { ...h, ...p }) }
/** Leaving in the middle: what is in stays, but the rest has to be dropped again. */
function ask(e: BeforeUnloadEvent): void { e.preventDefault() }

export const heapOf = (projectId: string): Heap | null => heaps.get(projectId) ?? null
export const onHeaps = (f: () => void): (() => void) => { subs.add(f); return () => { subs.delete(f) } }
export const useHeap = (projectId: string): Heap | null => useSyncExternalStore(onHeaps, () => heapOf(projectId), () => null)
/** Whether a line of the queue of versions is told here: then the queue does not open its version when it ends. */
export const isOfHeap = (line: number): boolean => [...heaps.values()].some((h) => h.rows.some((r) => r.line === line))
