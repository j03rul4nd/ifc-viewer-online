// Finishing answers to the hand: the circle closes in the next frame, and what
// has to be written is written right after it. Pressed again before that, what
// counts is the last press, and it goes back to how it was, not to the start.

import { useEffect, useRef, useState } from 'react'
import type { Col, Entry } from '../../../../lib/workspace/work/work-all'
import type { All } from './data'
import { useA } from './strings'

/** Once this frame is on the screen, also with less motion: answering at once is not movement. */
export const afterPaint = (f: () => void): void => { if (typeof requestAnimationFrame !== 'function' || document.visibilityState !== 'visible') { f(); return } let done = false; const once = (): void => { if (!done) { done = true; f() } }; requestAnimationFrame(() => setTimeout(once, 0)); setTimeout(once, 120) }

/** How it seems while it is being written (null: as it is), and what a press does. */
export function useFinish(e: Entry, all: All, is: boolean): { done: boolean; col: Col; press: () => void } {
  const a = useA(), [seems, setSeems] = useState<boolean | null>(null), want = useRef<boolean | null>(null), busy = useRef(false), /** Written, and maybe not drawn yet. */ wrote = useRef<boolean | null>(null), before = useRef<Col>('todo'), here = useRef(true), last = useRef({ all, is }); last.current = { all, is }
  useEffect(() => { here.current = true; return () => { here.current = false } }, [])
  // From here on, what is written says how it is.
  useEffect(() => { if (!busy.current) { wrote.current = null; setSeems(null) } }, [is])
  const write = async (): Promise<void> => {
    let at = wrote.current ?? last.current.is, ok = true
    while (want.current !== null && want.current !== at) {
      const to = want.current, now = last.current.all.now.current?.by.get(e.key) ?? e
      if (to && now.col !== 'done') before.current = now.col
      const col: Col = to ? 'done' : before.current === 'done' ? 'todo' : before.current
      ok = await last.current.all.act([[now, { col }]], to ? a('“{{name}}” is finished.', { name: e.title }) : a('“{{name}}” is open again.', { name: e.title })).catch(() => false)
      if (!ok) break
      at = to; wrote.current = to
    }
    busy.current = false; want.current = null
    // Written, and not drawn yet: it goes on seeming so until it is.
    if (ok && last.current.is !== at) return
    wrote.current = null; if (here.current) setSeems(null)
  }
  const press = (): void => {
    const to = !(want.current ?? wrote.current ?? last.current.is); want.current = to; setSeems(to)
    if (!busy.current) { busy.current = true; afterPaint(() => void write()) }
  }
  const done = seems ?? is
  return { done, col: done ? 'done' : e.col === 'done' ? (seems === false && before.current !== 'done' ? before.current : 'todo') : e.col, press }
}
