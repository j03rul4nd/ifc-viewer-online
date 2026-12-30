// ─── Making another decision stand ───────────────────────────────────────────
// Two copies decided about one discipline, and the last one stands. Whoever
// joined them may see that the good one was the other. That is one more
// decision, of today and with their name: nothing is taken out of the history,
// and the next copy finds it as the last one. Pure: ./choose does each step.

import { takenOf, type Taken } from '../projects/decided'
import { lineOf, openOptions, optionsOf, type Moment } from '../projects/lines'
import { checkKey, latestIn, previous, type Delivery, type Project } from '../projects/model'

export interface Plan {
  one: Taken
  /** The version that counts and has to be taken out first. */
  out?: Delivery
  /** Options that were put away with what stands now, and are studied again. */
  reopen: string[]
  /** The option that is chosen, and the ones that go aside with it. Absent: the current version stays, and `aside` are put away. */
  option?: string
  aside: string[]
  /** Its rules are other ones, so its file has to be read again. */
  reads?: Delivery
}
export type NoPlan =
  /** It stands already, or nobody knows it. */
  | 'gone'
  /** The option has another version now, and it is not the one that was chosen. */
  | 'newer'
  /** What counts now is not a choice: it came after it. */
  | 'later'
export function planToStand(p: Project, stream: string, which: Moment): Plan | NoPlan {
  const all = takenOf(p, stream), one = all.find((x) => x.at === which.at && x.by === which.by), current = latestIn(p, stream)
  if (!one?.undone) return 'gone'
  const made = current && p.lines?.some((l) => l.end?.as === current.id) ? current : undefined, stands = all.filter((x) => !x.undone), now = made ? stands.find((x) => x.as === made.id) : stands[stands.length - 1]
  if (one.option) {
    const d = latestIn(p, one.option), then = one.end.there?.names?.find((n) => n.id === one.option)?.label
    if (!d) return 'gone'
    if (then && then !== d.label) return 'newer'
    // What was chosen before the one that counts came is not taken out: it goes on top of it.
    return { one, ...(made ? { out: made } : {}), reopen: made ? [] : endedWith(p, stream, now), option: one.option, aside: one.aside, ...(d.checkKey !== checkKey(p.check) ? { reads: d } : {}) }
  }
  // It said that one version stays: with another one there, that would not be true.
  const counted = one.end.there?.current?.of, left = made ? previous(p, made.id) : current
  if (counted && left?.id !== counted) return 'later'
  return { one, ...(made ? { out: made } : {}), reopen: made ? [] : endedWith(p, stream, now), aside: one.aside }
}
const endedWith = (p: Project, stream: string, now: Taken | undefined): string[] => (now && !now.option ? optionsOf(p, stream).filter((s) => { const e = lineOf(p, s)?.end; return e?.at === now.at && e.by === now.by }) : [])
/** Of the ones it put away, the ones that can be now. */
export const canGoAside = (p: Project, stream: string, plan: Pick<Plan, 'aside' | 'option'>): string[] => { const open = new Set(openOptions(p, stream)); return plan.aside.filter((s) => open.has(s) && s !== plan.option) }
