// The team's tasks as a hook: one list for every screen that shows or creates
// them, saved as it changes and written back to the files it is about.

import { useCallback, useEffect, useMemo, useState } from 'react'
import { localDay, type Person, type WorkItem } from '../../../lib/workspace/work/model'
import { loadWork, pullFromFiles, pushToFiles, saveWork, WORK_CAME, WORK_EVENT } from '../../../lib/workspace/work/store'
import { sampleWork } from '../../../lib/workspace/work/sample'
import { localCdeStore } from '../../../lib/workspace/cde/store'
import type { CdeState } from '../../../lib/workspace/cde/model'
import { useIssues } from '../../../lib/workspace/issues/store'
import { ME } from '../sections/team/sample'
import { loadPerson } from '../../../lib/workspace/projects/gate'
import { PEOPLE, personOf, rosterOf } from './roster'
import { useTx } from '../i18n'

export { ME, PEOPLE, personOf }

/** Fired after a task or a review changed the files, so an open Files screen reloads them. */
export const FILES_EVENT = 'ifc:workspace-files'
export async function updateFiles(change: (cde: CdeState) => CdeState): Promise<void> {
  try {
    const cde = await localCdeStore.load()
    if (!cde) return
    const next = change(cde)
    if (next === cde) return
    await localCdeStore.save(next, cde)
    dispatchEvent(new Event(FILES_EVENT))
  } catch { /* no file storage here: the task itself is saved */ }
}

export interface Work {
  items: WorkItem[]
  me: string
  people: Person[]
  today: string
  /** Applies a change, saves it and, for a task about files, updates those files. False: this browser has no room, and the list stays as it was. */
  commit: (change: (items: WorkItem[]) => WorkItem[]) => boolean
}

/** `sample: false` for an account with nothing in it yet: its list starts empty. */
export function useWork({ sample = true }: { sample?: boolean } = {}): Work {
  const tx = useTx()
  const read = useCallback(() => loadWork() ?? (sample ? sampleWork(new Date(), tx) : []), [sample, tx])
  const [items, setItems] = useState<WorkItem[]>(read)
  useEffect(() => {
    const sync = () => setItems(read())
    sync()
    addEventListener(WORK_EVENT, sync); addEventListener(WORK_CAME, sync)
    addEventListener('storage', sync)
    let live = true
    // What was assigned in Files since the last visit joins the list.
    void localCdeStore.load().then((cde) => { if (live && cde) setItems((p) => { const next = pullFromFiles(p, cde); if (next !== p) saveWork(next); return next }) }).catch(() => { /* no files on this device */ })
    return () => { live = false; removeEventListener(WORK_EVENT, sync); removeEventListener(WORK_CAME, sync); removeEventListener('storage', sync) }
  }, [read])

  const commit = useCallback((change: (items: WorkItem[]) => WorkItem[]): boolean => {
    const prev = read()
    const next = change(prev)
    if (next === prev) return true
    // What is not on the disk is not shown as if it were.
    if (!saveWork(next)) { setItems(prev); return false }
    setItems(next)
    const before = new Map(prev.map((i) => [i.n, i]))
    const touched = next.filter((i) => before.get(i.n) !== i && i.kind === 'task' && i.links.some((l) => l.type === 'file'))
    // One that is deleted is not of anybody in its files either: from there it would come back.
    const left = new Set(next.map((i) => i.n)), out = prev.filter((i) => !left.has(i.n) && i.kind === 'task' && i.links.some((l) => l.type === 'file')).map((i) => ({ ...i, assignees: [] }))
    if (touched.length || out.length) void updateFiles((cde) => [...out, ...touched].reduce(pushToFiles, cde))
    return true
  }, [read])

  const issues = useIssues(), name = loadPerson()
  const people = useMemo(() => rosterOf(sample, items, (issues ?? []).map((i) => i.assignee)), [sample, items, issues, name]) // eslint-disable-line react-hooks/exhaustive-deps
  return useMemo(() => ({ items, me: ME, people, today: localDay(new Date()), commit }), [items, people, commit])
}
