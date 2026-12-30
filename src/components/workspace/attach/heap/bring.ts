// What is dropped or chosen in a project, by whichever door. What is of one
// kind goes on as always; a heap goes to ./run, that comes with the first one.

import { isSiteOn } from '../../../../lib/evidence/flag'
import { isHeap } from '../../../../lib/workspace/heap/is-heap'
import { mayChange } from '../../../../lib/workspace/live/together'
import { alsoAhead } from '../../page'
import { openWorkspace } from '../../sections/MyChecklist'
import { filesOf } from '../../sections/round/drop'
import type { Grabbed } from '../../sections/round/grab'
import { tookCopy } from './loose'

/** For the choosers of a project. A ZIP is worth nothing with the site off. */
export const ACCEPT = isSiteOn() ? '.ifc,.zip' : '.ifc'
const run = () => import('./run'), look = () => import('../../../../lib/workspace/heap/gather')
if (isSiteOn()) alsoAhead(run)

/** `asAlways`: with the files, as they went in before there were heaps. */
export function bring(got: Grabbed, projectId: string, asAlways: (files: File[]) => void): void {
  const always = (): void => { void filesOf(got, isSiteOn()).then(asAlways) }, folder = got.entries.some((e) => e.isDirectory)
  // Said at once, and nothing is read: this person only looks there (sections/round/session).
  if (!mayChange(projectId)) { always(); return }
  if (!isSiteOn() || (!folder && !isHeap(got.plain))) { always(); return }
  void (async () => {
    if (await tookCopy(got)) return
    const { gather } = await look(), g = await gather(got)
    if (folder && g.files.length && !g.unread.length && !g.more && !isHeap(g.files.map((x) => x.file))) { asAlways(g.files.map((x) => x.file)); return }
    const { bringHeap } = await run()
    // Its summary is on the page of the project.
    if (!new RegExp(`/workspace/projects/${projectId}/?$`).test(location.pathname)) openWorkspace(`projects/${projectId}`)
    await bringHeap(g, projectId)
  // What opens a heap did not come, for the network: what can go in without it, goes in.
  })().catch(always)
}
