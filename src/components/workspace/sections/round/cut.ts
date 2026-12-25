// The browser closed while a file was being read: until its version is saved
// there is nothing of it anywhere, and the person would believe that it came in.
// The names of what is on the way are written down, and the ones of a tab that is
// not there any more are said when the app opens again, once. With them go the
// reasons that were half written, that come back to their decision.

import { loadProjects } from '../../../../lib/workspace/projects/store'
import type { Project } from '../../../../lib/workspace/projects/model'
import { doing, DUE_ROW } from './doing'
import { bringDrafts, drafts, onDrafts } from './review/place'
import type { Line, Session } from './session'

const LOCK = 'ifc-workspace-tab:'
export interface Coming { name: string; /** Milliseconds, of the drop. */ at: number }
interface Tab { id: string; files: Coming[]; /** Reasons half written, by decision. */ why?: Record<string, string> }

const ended = (l: Line): boolean => l.state === 'done' || l.state === 'failed'
/** It is there already, and that is what was being said: closing on that loses nothing. */
const known = (l: Line): boolean => l.state === 'asking' && l.opened?.proposal.kind === 'twin'
/** Files on the way, and the lost ones that nobody has read about yet. A version that is made again has its place in the project already. */
export const comingOf = (lines: readonly Line[]): Coming[] => lines.filter((l) => ((!ended(l) && !known(l)) || l.trouble === 'closed') && !l.make).map(({ name, at }) => ({ name, at }))

export interface Left { /** Nothing was saved of these. */ lost: Coming[]; /** These are versions already: only what came after may be missing. */ saved: Array<{ projectId: string; deliveryId: string; kept: boolean }> }
export function leftOf(files: readonly Coming[], projects: readonly Project[]): Left {
  const out: Left = { lost: [], saved: [] }
  for (const f of files) {
    const hit = projects.flatMap((p) => p.deliveries.map((d) => ({ p, d }))).find(({ d }) => d.fileName === f.name && Date.parse(d.at) >= f.at - 1000)
    if (hit) out.saved.push({ projectId: hit.p.id, deliveryId: hit.d.id, kept: true }); else out.lost.push(f)
  }
  return out
}

let watching = false
/** Writes down what is on the way in this tab, and gives what another one left half way. */
export async function watchCuts(session: Session, onLeft: (l: Left) => void): Promise<void> {
  // Without a sign of which tabs are alive, one that is still reading would be taken for a dead one.
  if (watching || typeof navigator === 'undefined' || !navigator.locks) return
  watching = true
  const id = crypto.randomUUID()
  void navigator.locks.request(LOCK + id, () => new Promise(() => { /* until the tab goes */ }))
  let was = '', queued = false, last: Promise<unknown> = Promise.resolve()
  const write = (): void => {
    if (queued) return
    queued = true
    last = last.then(async () => {
      queued = false
      const files = comingOf(session.get()), why = drafts(), some = files.length > 0 || Object.keys(why).length > 0, now = some ? JSON.stringify([files, why]) : ''
      if (now === was) return
      was = now
      await doing('readwrite', (os) => (some ? os.put({ id, files, why } satisfies Tab) : os.delete(id)))
    })
  }
  session.subscribe(write); onDrafts(write); write()
  const alive = new Set((await navigator.locks.query()).held?.map((l) => l.name)), tabs = ((await doing<Tab[]>('readonly', (os) => os.getAll())) ?? []).filter((t) => t.id !== DUE_ROW && t.id !== id && !alive.has(LOCK + t.id))
  if (!tabs.length) return
  bringDrafts(tabs.map((t) => t.why)); write()
  const files = tabs.flatMap((t) => (Array.isArray(t.files) ? t.files : []))
  if (files.length) onLeft(leftOf(files, loadProjects()))
  // Only once it is written down in this one: a page loaded again before it is read would forget it.
  await last
  await doing('readwrite', (os) => { for (const t of tabs) os.delete(t.id) })
}
