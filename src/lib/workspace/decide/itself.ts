// What a version did, whoever came first. Each search keeps the models there were
// that day: against the one before it, "new" and "solved" change with the order in
// which the others arrived. Who is affected (../round-affected) asks it the other
// way: today's models, with this version and with the one before it. Where that was
// measured, it is what is said. Pure.

import { pairOf } from '../round-clash/pairs'
import type { Affected } from '../round-affected/types'
import type { ClashRun, RoundClash } from '../round-clash/types'
import type { ClashTrend } from './types'

const clashOf = (x: { x: RoundClash['a']; e: RoundClash['b'] }): RoundClash => { const [a, b] = x.x.d <= x.e.d ? [x.x, x.e] : [x.e, x.x]; return { a, b, kind: 'hard', at: [0, 0, 0] } }

/** Measured whole, against that version. Null: something of it is not known, and the searches are compared as before. */
function measuredOf(run: ClashRun, id: string, from: string | null | undefined): (Affected & { went: NonNullable<Affected['went']> }) | null {
  const a = run.affected?.find((x) => run.sides[x.d]?.deliveryId === id)
  // Moved as a whole: what came and went with that is nobody's work, and it was not looked at one by one.
  return a?.went && !a.failed && !a.whole && a.from.deliveryId === from && a.total <= a.items.length && !run.cut && !run.notChecked.length ? { ...a, went: a.went } : null
}

/** What the version solved: with the version before in its place, these would cross today. */
export function wentWith(run: ClashRun | null, id: string, from: string | null | undefined): Array<{ clash: RoundClash; is: 'resolved' | 'gone' }> | null {
  const a = run && measuredOf(run, id, from), there = a && new Set(run!.clashes.map((c) => pairOf(run!, c)))
  return a && a.went.map((w) => ({ clash: clashOf(w), is: w.gone ? 'gone' as const : 'resolved' as const })).filter((w) => !w.clash.a.g || !w.clash.b.g || !there!.has(pairOf(run!, w.clash)))
}

/** New is what this version brought, and not what another one did after it. What nobody could tell stays like that. */
export function ofItself(run: ClashRun, t: ClashTrend, id: string, from: string | null | undefined): ClashTrend {
  const a = t.fromId ? measuredOf(run, id, from) : null; if (!a) return t
  const came = new Set(a.items.flatMap((i) => (i.has === 'cross' ? [pairOf(run, clashOf(i))] : []))), counts = { ...t.counts }
  const now = t.now.map((x, k): ClashTrend['now'][number] => {
    const c = run.clashes[k]; if (x.state === 'unknown' || !c.a.g || !c.b.g || (c.a.d !== a.d && c.b.d !== a.d)) return x
    const is = came.has(pairOf(run, c)) ? 'new' as const : 'same' as const; if (is === x.state) return x
    counts[x.state]--; counts[is]++
    return is === 'new' ? { state: is } : { state: is, ...(x.was === undefined ? {} : { was: x.was }) }
  })
  return { ...t, counts, now }
}
