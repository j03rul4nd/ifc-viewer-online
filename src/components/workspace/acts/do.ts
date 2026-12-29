// What the line says, done, with its Undo in the notice. The notice is of all
// the workspace: the box is closed and one is still where one was.

import type { Reading } from '../../../lib/workspace/acts/read'
import { isKey } from '../../../lib/workspace/acts/keys'
import { run } from '../../../lib/workspace/acts/run'
import type { May, World } from '../../../lib/workspace/acts/types'
import { issueIn } from '../../../lib/workspace/work/work-all'
import { toast, useToastStore } from '../../../stores/toastStore'
import { canUndo, isLast, wasUndone, type All } from '../sections/all-work/data'
import { checksNow } from '../sections/issues/shared'
import { deskOf } from './desk'
import { lineOf, type Words } from './line'

const MS = 12_000
/** It is as it was when its line was read. If not, that line is not true any more. */
const same = (r: Extract<Reading, { is: 'do' }>, now: World): boolean => r.things.every((e) => { const n = now.by.get(e.key); return !!n && n.col === e.col && n.due === e.due && n.title === e.title && n.who.join() === e.who.join() })

export async function doIt(r: Extract<Reading, { is: 'do' }>, w: World, all: All, may: (x: May) => boolean, x: Words): Promise<boolean> {
  const { y, a } = x, line = lineOf(r, w, x), desk = deskOf(all, may), now = await desk.read()
  if (!same(r, now)) { toast(y('It changed while you were looking, and nothing was done. Look at it again.'), 'warning', { duration: MS }); return false }
  const did = await run(r.act, r.input, desk, now)
  if (!did.ok) { toast(did.why === 'may' ? y('You can look at this, but not change it.') : y('It was not saved: this browser has no room left. Nothing changed.'), 'error', { duration: MS }); return false }
  // Once, from the notice or with the keys, on any page: Work takes back the last thing by itself.
  let used = false, shown = ''
  const undo = did.undo && (async (): Promise<boolean> => { if (used) return true; used = true; useToastStore.getState().removeToast(shown); return did.undo!() })
  const back = (): void => { if (used || !undo) return; wasUndone(undo); void undo().then((ok) => toast(ok ? y('Undone. It is as it was.') : y('It was not saved: this browser has no room left. Nothing changed.'), ok ? 'info' : 'error')) }
  if (undo) {
    canUndo(undo)
    const hear = (e: KeyboardEvent): void => { if (isKey('undo', e) && !(e.target as HTMLElement | null)?.closest?.('input, textarea, select, [contenteditable]')) { const was = isLast(undo); setTimeout(() => { if (was && isLast(undo)) back() }, 0) } }
    // Before the page: where the page takes back the last thing by itself, this one is not the last any more.
    addEventListener('keydown', hear, true); setTimeout(() => removeEventListener('keydown', hear, true), MS)
  }
  shown = toast(y('Done. {{line}}', { line }), 'success', { duration: MS, ...(undo ? { action: { label: y('Undo'), run: back } } : {}) })
  // Called done, and the last version still has it: said at once, as the button does.
  if (r.act === 'finish') {
    const l = r.things.flatMap((e) => issueIn(e) ?? []), checks = l.length ? await checksNow(l, all.projects).catch(() => null) : null, still = l.flatMap((i) => { const c = checks?.get(i.guid); return c?.state === 'still' ? [c] : [] })
    if (still.length) toast(l.length === 1 ? a('Careful: {{label}} still has it, {{left}} of {{of}}.', { label: still[0].label, left: still[0].left, of: still[0].of }) : a('Careful: the last version still has {{n}} of them.', { n: still.length }), 'warning', { duration: MS })
  }
  return true
}
