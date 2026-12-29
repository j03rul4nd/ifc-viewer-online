// ─── What is taken away from a comparison ────────────────────────────────────
// The report, the list and the issues are made by the builders of always. This
// gives them the changes that are on screen, with their words and no others: a
// report that counts something else than the screen is worse than none.

import { diffRevisions } from '../revision-diff'
import type { RevisionChange, RevisionDiff } from '../revision-types'
import type { ModelSnapshot } from '../types'
import type { ModelComparison, RoundChange } from '../../workspace/round/types'

/** Each one is the camera going there: more than these and nobody waits for them. */
export const MAX_PICTURES = 60
/** Two on each page. The numbers of the summary count them all, and the page says how many come after it. */
export const MAX_CARDS = 300

export function reportDiff(before: ModelSnapshot, after: ModelSnapshot, m: ModelComparison, labels: { base: string; head: string }): RevisionDiff {
  const d = diffRevisions([before], [after], undefined, { labels }), was = new Map<string, RevisionChange>(), is = new Map<string, RevisionChange>()
  for (const c of d.changes) {
    for (const g of c.match.baseGlobalIds) if (!was.has(g)) was.set(g, c)
    for (const g of c.match.headGlobalIds) if (!is.has(g)) is.set(g, c)
    ;(c.kind === 'removed' ? was : is).set(c.globalId, c)
  }
  const changes = m.changes.map((c): RevisionChange => {
    const found = c.kind === 'removed' ? was.get(c.el.was ?? c.el.g) : is.get(c.el.g) ?? was.get(c.el.was ?? c.el.g)
    return { ...(found ?? bare(c, before, after)), globalId: c.el.g, name: c.el.n || null, ifcClass: c.el.c, storey: c.el.storey ?? null, kind: c.kind, kinds: c.kinds, summary: c.summary, delta: c.delta }
  })
  return { ...d, changes, byKind: { ...d.byKind, ...m.byKind } }
}

/** On screen and not among the ones of the engine: its line, without the detail. */
function bare(c: RoundChange, before: ModelSnapshot, after: ModelSnapshot): RevisionChange {
  const gone = c.kind === 'removed', fresh = c.kind === 'added', e = (gone ? before : after).elements.find((x) => x.globalId === c.el.g)
  return {
    globalId: c.el.g, status: gone ? 'removed' : fresh ? 'added' : 'modified', ifcClass: c.el.c, name: c.el.n || null, storey: c.el.storey ?? null,
    ...(fresh ? {} : { baseFile: before.fileName }), ...(gone ? {} : { headFile: after.fileName }), ...(e ? (gone ? { baseExpressId: e.expressId } : { headExpressId: e.expressId }) : {}),
    changes: [], kind: c.kind, kinds: c.kinds, summary: c.summary, match: { ...c.match, baseGlobalIds: fresh ? [] : [c.el.was ?? c.el.g], headGlobalIds: gone ? [] : [c.el.g] },
  }
}
