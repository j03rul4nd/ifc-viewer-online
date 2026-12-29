// The same place in another graph: the same week, the version there was that day,
// the same person. Null: the other one has nothing to say there.

import { isTime, type Answer } from './types'

/** `inLine`: one is lined up with the other by its place, and not by its days. */
export function sameIn(a: Answer, i: number, b: Answer, inLine: boolean): number | null {
  const s = a.steps[i]; if (!s) return null
  if (inLine) return i < b.steps.length ? i : null
  const k = b.steps.findIndex((x) => x.key === s.key); if (k >= 0) return k
  const days = (x: Answer): boolean => isTime(x.ask.by) || x.ask.by === 'version'; if (!days(a) || !days(b)) return null
  // A version is there from the day it came to the day of the next one: at the end of the stretch, the last that had come.
  const day = a.ask.by === 'version' ? s.from : s.to; let at = -1
  b.steps.forEach((x, n) => { if (x.from <= day) at = n })
  return at >= 0 && b.steps[at].to >= s.from ? at : null
}
