// ─── ids-failures.ts ──────────────────────────────────────────────────────────
// Where a spec's failures live. `failures` holds the first 200 as objects: what
// the panels draw, the SDK sends and the comparisons read. `more` holds the rest
// in columns, only when a run asks for the full list, and only the exports read it.

import type { IdsFailure, IdsMoreFailures, IdsReason, IdsResult, IdsSpecResult } from './ids-types'

/** Failures kept as objects per specification. */
export const MAX_FAILURES_PER_SPEC = 200

/**
 * Failures kept in columns per check, over all its specifications together.
 * Measured 2026-12-25 with a rule that fails everywhere: the biggest samples stay
 * far below (Shanghai Tower, 94 MB: 2,441 elements). With its elements repeated to
 * 200,000: 35 MB in the page, 0.2 s more in the check, 58 MB of HTML that opens in
 * 3.6 s, 106 MB of JSON. At 400,000 the JSON is 211 MB and the HTML 115 MB.
 */
export const MAX_LISTED_FAILURES = 200_000

/** Collects failures in columns up to `limit`; further ones are not kept. */
export class MoreFailures {
  private readonly out: IdsMoreFailures = { ids: [], globalIds: [], names: [], classes: [], classAt: [], storeys: [], storeyAt: [], reasons: [], reasonAt: [] }
  private readonly classIx = new Map<string, number>()
  private readonly reasonIx = new Map<string, number>()

  constructor(private readonly limit: number) {}

  add(f: IdsFailure): void {
    const o = this.out
    if (o.ids.length >= this.limit) return
    o.ids.push(f.expressId)
    o.globalIds.push(f.globalId ?? '')
    o.names.push(f.name)
    o.classAt.push(indexOf(this.classIx, o.classes, f.ifcClass, f.ifcClass))
    o.reasonAt.push(indexOf(this.reasonIx, o.reasons, JSON.stringify(f.reasons), f.reasons))
  }

  /** The columns, or undefined when everything fitted in `failures`. */
  done(): IdsMoreFailures | undefined {
    return this.out.ids.length > 0 ? this.out : undefined
  }
}

function indexOf<T>(ix: Map<string, number>, table: T[], key: string, value: T): number {
  let at = ix.get(key)
  if (at === undefined) { at = table.length; ix.set(key, at); table.push(value) }
  return at
}

/** Writes the storey of every failure, kept either way. */
export function setStoreys(specs: IdsSpecResult[], names: Map<number, string>): void {
  for (const s of specs) {
    for (const f of s.failures) { const name = names.get(f.expressId); if (name) f.storey = name }
    if (!s.more) continue
    const m = s.more, ix = new Map<string, number>()
    m.storeys = []
    m.storeyAt = m.ids.map((id) => { const name = names.get(id) ?? ''; return indexOf(ix, m.storeys, name, name) })
  }
}

/** How many failures of a spec can be listed (never more than `failedCount`). */
export const listedCount = (s: IdsSpecResult): number => s.failures.length + (s.more?.ids.length ?? 0)

/** Whether every failure of a spec can be listed. If not, one that is missing may still fail. */
export const isFullList = (s: IdsSpecResult): boolean => listedCount(s) >= s.failedCount

/** Every listed failure of a spec, first the objects, then the columns. */
export function* listedFailures(s: IdsSpecResult): Generator<IdsFailure> {
  yield* s.failures
  const m = s.more
  if (!m) return
  for (let i = 0; i < m.ids.length; i++) {
    const storey = m.storeys[m.storeyAt[i]]
    const reasons: IdsReason[] = m.reasons[m.reasonAt[i]] ?? []
    yield {
      expressId: m.ids[i], ifcClass: m.classes[m.classAt[i]] ?? '', name: m.names[i],
      ...(m.globalIds[i] ? { globalId: m.globalIds[i] } : {}), ...(storey ? { storey } : {}), reasons,
    }
  }
}

/** The result without the columns, for whatever keeps it or sends it on. */
export function withoutMore(result: IdsResult): IdsResult {
  if (!result.specs.some((s) => s.more)) return result
  return { ...result, specs: result.specs.map(({ more: _more, ...s }) => s) }
}
