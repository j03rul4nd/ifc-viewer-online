// ─── While the comparison is open, the page below hears nothing ──────────────
// The viewer listens to the keyboard and to dropped files in the whole window,
// from many places. This one listens first (it is loaded with the page, before
// any of them), so one key never does two things: not in the comparison and in
// the model below it, which has to be as it was.

/** True: this one is not for the comparison but for something open inside it, and it goes on. */
type Listener = (e: KeyboardEvent) => boolean | void
const open: Listener[] = []

const KEYS = ['keydown', 'keyup', 'keypress'] as const
function hear(e: Event): void {
  const on = open[open.length - 1]
  if (!on) return
  if (e.type === 'keydown' && on(e as KeyboardEvent)) return
  e.stopImmediatePropagation()
}
if (typeof window !== 'undefined') for (const k of KEYS) window.addEventListener(k, hear, true)

/** Keys go to `f` alone (the last one that asked) until the function that it gives is called. The browser still does its own part: Tab, writing, pressing a button. */
export function takeKeys(f: Listener): () => void { open.push(f); return () => { const i = open.lastIndexOf(f); if (i >= 0) open.splice(i, 1) } }
export const hasKeys = (): boolean => open.length > 0
