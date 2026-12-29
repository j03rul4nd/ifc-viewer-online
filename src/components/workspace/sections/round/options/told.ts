// What the window that chooses had on the screen, as it is kept with the
// decision: names and numbers, and never the sentences. Pure.

import type { Told } from '../../../../../lib/workspace/projects/told'
import { MOST_PIECES } from '../../../../../lib/workspace/projects/told'
import type { Project } from '../../../../../lib/workspace/projects/model'
import { refOf } from '../../../../../lib/workspace/round-send/name'
import type { lacking } from '../choosing'
import type { Touch } from './facts'
import { laneOf } from './lanes'

/** What is known of what it lacks: 'reading' while it is read. */
export type LacksGot = Awaited<ReturnType<typeof lacking>> | 'failed' | 'reading'

export function lacksThen(got: LacksGot): Told['lacks'] {
  if (typeof got === 'string') return { known: false, why: got }
  const l = got?.lacks; if (!got || !l) return undefined
  if (!l.known) return { known: false, why: l.why, ...(l.of ? { of: l.of } : {}) }
  // It was made from the one that counts: there is nothing it could lack.
  if (!got.since?.length) return undefined
  return {
    known: true, since: got.since.map((d) => d.label), lacks: l.counts.lacks, back: l.pieces.filter((x) => x.option === 'lacks' && x.did === 'removed').length, differs: l.counts.differs, gone: l.counts.gone, unknown: l.counts.unknown,
    // What comes back goes first: it is what nobody would look for.
    pieces: [...l.pieces].sort((a, b) => Number(b.option === 'lacks' && b.did === 'removed') - Number(a.option === 'lacks' && a.did === 'removed')).slice(0, MOST_PIECES).map((x) => ({ ...(x.el.n ? { n: x.el.n } : {}), c: x.el.c, ...(x.el.storey ? { z: x.el.storey } : {}), did: x.did, option: x.option })),
    ...(l.moved ? { moved: true as const } : {}), ...(l.cut ? { cut: true as const } : {}),
  }
}
/** `touch` null: there is nothing beside it to touch, and nothing was said. */
export function toldNow(p: Project, stream: string, o: { touch: Touch | null; lacks: LacksGot }): Told {
  const { from, line, doubt } = laneOf(p, stream), t = o.touch, lacks = lacksThen(o.lacks)
  return {
    ...(!t ? {} : { touch: !t.known ? { known: false as const, why: t.why } : { known: true as const, rows: t.rows.map((r) => { const { t: code, own, lines } = refOf(p, p.deliveries.find((d) => d.id === r.side.deliveryId) ?? r.side); return { what: r.what, c: r.c, n: r.n, side: { t: code, own, lines, v: r.side.label } } }), ...(t.gone ? { gone: t.gone } : {}), ...(t.finish ? { finish: t.finish } : {}), ...(t.more ? { more: true as const } : {}), ...(t.whole ? { whole: true as const } : {}), ...(t.unsure ? { unsure: t.unsure } : {}) } }),
    ...(from ? { from: { label: from.label, ...(doubt ? { doubt: true as const } : line?.told ? { told: true as const } : {}) } } : {}), ...(lacks ? { lacks } : {}),
  }
}
