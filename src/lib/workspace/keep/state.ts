// ─── What this browser has of a version ──────────────────────────────────────
// Asked when it is going to be said, never remembered: the disk fills, a file is
// deleted in Files, a browser is cleared. What is missing is said by its name.

import { useEffect, useState } from 'react'
import type { Delivery, Project } from '../projects/model'
import { keptFile, withFindings } from '../projects/store'
import { storedIssues } from '../issues/store'
import { hasSnapshot, roundRows } from '../round/store'

export interface Has {
  /** The IFC, in Files and with its contents. */
  file: boolean
  /** Its problems, one by one. */
  findings: boolean
  /** What was read of the model: enough to compare it without the file. */
  model: boolean
}
type Which = Pick<Delivery, 'id' | 'fileId'>
/** Null when this browser does not let us read it: then nothing is known, and nothing is missing. */
export async function hasOf(d: Which): Promise<Has | null> {
  const lists = await withFindings()
  return lists && { file: !!(await keptFile(d.fileId)), findings: lists.has(d.id), model: await hasSnapshot(d.id) }
}
/** Dropping its file again gives something back. */
export const lacks = (h: Has | null): boolean => !!h && (!h.file || !h.findings)
/** Nothing of it can be shown without its file. */
export const empty = (h: Has | null): boolean => !!h && !h.file && !h.findings

/** By version. Undefined until it is known. `again`: something that changes when it has to be looked at again. */
export function useHas(list: ReadonlyArray<Which | undefined>, again: unknown = 0): ReadonlyMap<string, Has | null> | undefined {
  const key = list.flatMap((d) => (d ? [`${d.id}:${d.fileId ?? ''}`] : [])).join(), [got, set] = useState<{ key: string; map: ReadonlyMap<string, Has | null> }>()
  useEffect(() => {
    let live = true
    void (async () => { const map = new Map<string, Has | null>(); for (const x of key.split(',').filter(Boolean)) { const [id, fileId] = x.split(':'); map.set(id, await hasOf({ id, fileId: fileId || undefined })) } if (live) set({ key, map }) })()
    return () => { live = false }
  }, [key, again])
  return got?.key === key ? got.map : undefined
}

/**
 * The list of projects is here and everything else is gone: this browser was
 * cleared. Anything left of a version, or one issue, says that it was not.
 */
export async function isCleared(projects: readonly Project[]): Promise<boolean> {
  const had = projects.filter((p) => !p.example).flatMap((p) => p.deliveries), lists = had.length ? await withFindings() : null
  if (!lists || had.some((d) => lists.has(d.id)) || (await storedIssues())?.length !== 0) return false
  if (!(await canOpen('ifc-workspace-rounds')) || (await roundRows()).rounds.length) return false
  for (const d of had) if (await keptFile(d.fileId)) return false
  return true
}

const VERSION: Record<string, number> = { 'ifc-workspace-cde': 2 }
/** The stores answer the same to "there is none" and to "it cannot be read", and those are two different things to say. */
export const canOpen = (name: string): Promise<boolean> => new Promise((res) => {
  if (typeof indexedDB === 'undefined') { res(true); return }
  try {
    const r = indexedDB.open(name, VERSION[name] ?? 1)
    let none = false
    // Not there yet: it is left for its own store to make.
    r.onupgradeneeded = () => { none = true; r.transaction?.abort() }
    r.onsuccess = () => { r.result.close(); res(true) }
    r.onerror = () => res(none)
    r.onblocked = () => res(true)
  } catch { res(false) }
})

// ── A backup that came back ───────────────────────────────────────────────────

const BACK = 'ifc:workspace-restored'
/** What was missing may be here now: the screens look again. */
export const tellRestored = (): void => { if (typeof dispatchEvent === 'function') dispatchEvent(new Event(BACK)) }
export function useRestored(): number {
  const [n, set] = useState(0)
  useEffect(() => { const on = (): void => set((x) => x + 1); addEventListener(BACK, on); return () => removeEventListener(BACK, on) }, [])
  return n
}
