// What is dropped where no project is open and has no way of its own: a copy of
// ours, or a heap that does not say which project it is of. ./LooseCard asks.

import { useSyncExternalStore } from 'react'
import { isSiteOn } from '../../../../lib/evidence/flag'
import { isHeap } from '../../../../lib/workspace/heap/is-heap'
import type { Gathered } from '../../../../lib/workspace/heap/gather'
import { filesOf } from '../../sections/round/drop'
import type { Grabbed } from '../../sections/round/grab'
import { siteFiles } from '../../sections/site/intake'

export type Waits = { is: 'copy'; files: File[] } | { is: 'heap'; got: Gathered; /** Of the ZIP or the folder, for a new project. */ name: string }
let now: Waits | null = null
const subs = new Set<() => void>()
export function setLoose(w: Waits | null): void { now = w; for (const f of [...subs]) f() }
export const looseNow = (): Waits | null => now
export const useLoose = (): Waits | null => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, looseNow, () => null)

const isCopy = async (files: readonly File[]): Promise<boolean> => (await import('../../../../lib/workspace/projects/copy/open')).isCopy(files)
/** A copy of ours is not a heap, wherever it is dropped: its files would go in one by one as papers. */
export async function tookCopy({ plain, entries }: Grabbed): Promise<boolean> {
  if (entries.some((e) => e.isDirectory) || !(await isCopy(plain))) return false
  setLoose({ is: 'copy', files: plain }); return true
}

/** `asAlways`: models alone, and photos and plans, that have their own question. */
export function bringLoose(got: Grabbed, asAlways: (files: File[]) => void): void {
  const always = (): void => { void filesOf(got, false).then(asAlways) }, folder = got.entries.find((e) => e.isDirectory)
  if (!isSiteOn() || (!folder && (!isHeap(got.plain) || siteFiles(got.plain).length === got.plain.length))) { always(); return }
  void (async () => {
    if (await tookCopy(got)) return
    const g = await (await import('../../../../lib/workspace/heap/gather')).gather(got), files = g.files.map((x) => x.file)
    if (files.length && !g.unread.length && !g.more && (!isHeap(files) || siteFiles(files).length === files.length)) { asAlways(files); return }
    const one = folder?.name ?? (got.plain.length === 1 ? got.plain[0].name : '')
    setLoose({ is: 'heap', got: g, name: one.replace(/\.[a-z0-9]{1,5}$/i, '').replace(/[_]+/g, ' ').trim().slice(0, 120) })
  })().catch(always)
}
