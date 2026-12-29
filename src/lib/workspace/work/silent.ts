// ─── A question that ended without its answer ────────────────────────────────
// Whoever decides ends the question to the others too. That is not a task that
// somebody did, and nobody is said to have done it. Pure: it is worked out from
// what happened, so it is also right for what was asked before this was.

import type { WorkEvent, WorkItem } from './model'

type Asked = Pick<WorkItem, 'ask' | 'events'>
/** Who had it when it ended and had said nothing. `at`: that moment; without it, the last time it ended. */
export function silentIn(w: Asked, at?: string): string[] {
  const end = w.ask ? [...w.events].reverse().find((e) => e.what === 'state' && e.to === 'done' && (!at || e.at === at)) : undefined
  if (!end) return []
  const until = Date.parse(end.at), had = new Set<string>(), spoke = new Set<string>([end.who])
  for (const e of w.events as WorkEvent[]) {
    if (Date.parse(e.at) > until) continue
    if (e.what === 'assigned' && e.to) had.add(e.to); else if (e.what === 'unassigned' && e.to) had.delete(e.to); else if (e.what === 'comment') spoke.add(e.who)
  }
  return [...had].filter((x) => !spoke.has(x))
}
/** It ended, and nobody had answered it, or not all of them had. */
export const endedAsked = (w: Asked, at?: string): 'answered' | 'silent' | 'part' => {
  const silent = silentIn(w, at); if (!silent.length) return 'answered'
  return w.events.some((e) => e.what === 'comment' && w.events.some((x) => x.what === 'assigned' && x.to === e.who)) ? 'part' : 'silent'
}
