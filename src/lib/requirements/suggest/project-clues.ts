// The clues of a project, from the files it keeps: read once, on this computer.

import { useEffect, useState } from 'react'
import { localCdeStore } from '../../workspace/cde/store'
import { official } from '../../workspace/projects/lines'
import type { Delivery, Project } from '../../workspace/projects/model'
import { keptFile } from '../../workspace/projects/store'
import { cluesOf, joinClues, type Clues } from './clues'

const seen = new Map<string, Promise<Clues | null>>()
const SIDE = 24 * 1024 * 1024

async function ofFile(d: Delivery): Promise<Clues | null> {
  const k = await keptFile(d.fileId), b = k ? await localCdeStore.getBlob(k.id) : null
  if (!b) return null
  // Of a very big file only its two ends come to memory.
  const bytes = new Uint8Array(await (b.size > SIDE * 2 ? new Blob([b.slice(0, SIDE), '\n', b.slice(-SIDE)]) : b).arrayBuffer())
  return cluesOf(bytes)
}

/** The last version of each of its models, three at most. */
export function lastFiles(p: Pick<Project, 'deliveries'>): Delivery[] {
  const by = new Map<string, Delivery>()
  for (const d of official(p)) if (d.fileId) { const k = d.stream ?? '', was = by.get(k); if (!was || was.at <= d.at) by.set(k, d) }
  return [...by.values()].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 3)
}

export async function cluesOfProject(p: Pick<Project, 'deliveries'>): Promise<Clues> {
  const l: Clues[] = []
  for (const d of lastFiles(p)) {
    let x = seen.get(d.sha256)
    if (!x) { x = ofFile(d).catch(() => null); seen.set(d.sha256, x) }
    const c = await x
    if (c) l.push(c); else seen.delete(d.sha256)
  }
  return joinClues(l)
}

/** `null` until they are read: a suggestion that changes under the hand is worse than one that comes late. */
export function useClues(p: Pick<Project, 'id' | 'deliveries'>, wanted: boolean): Clues | null {
  const [c, setC] = useState<Clues | null>(null), key = wanted ? lastFiles(p).map((d) => d.sha256).join() : '-'
  useEffect(() => {
    if (!wanted) return
    let on = true
    void cluesOfProject(p).then((x) => { if (on) setC(x) })
    return () => { on = false }
  }, [key, wanted]) // eslint-disable-line react-hooks/exhaustive-deps
  return wanted ? c : null
}
