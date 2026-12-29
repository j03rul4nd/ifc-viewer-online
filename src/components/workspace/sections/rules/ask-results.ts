// ─── The ticked checks, run on the person's own model ────────────────────────
// A few specifications at a time, so the screen answers while a big model is
// being looked at. What was already worked out is kept: ticking one more box
// does not run the rest again.

import { useEffect, useMemo, useRef, useState } from 'react'
import { checkSpec } from '../../../../lib/ids/ids-engine'
import { acrossVersions } from '../../../../lib/ids/ids-other-version'
import type { IdsElement, IdsSpecification } from '../../../../lib/ids/ids-types'

export interface Outcome {
  /** Elements it is about, and how many of them do not have it. */
  looked: number; missing: number
  /** It has to be in the model and there is none. */
  absent: boolean
  /** There must be none, so `missing` are the ones there are. */
  none: boolean
  unread: boolean
}
const SLICE_MS = 24
const keyOf = (s: IdsSpecification): string => JSON.stringify([s.cardinality, s.applicability, s.requirements])

export function outcomeOf(specs: readonly IdsSpecification[], one: (s: IdsSpecification) => Outcome | undefined): Outcome | undefined {
  const l = specs.map(one)
  if (!l.length || l.some((x) => !x)) return undefined
  return (l as Outcome[]).reduce((a, b) => ({ looked: a.looked + b.looked, missing: a.missing + b.missing, absent: a.absent || b.absent, none: a.none && b.none, unread: a.unread || b.unread }))
}
export function runOne(s: IdsSpecification, elements: IdsElement[]): Outcome {
  const r = checkSpec(acrossVersions(s), elements)
  return { looked: r.applicableCount, missing: r.failedCount, absent: r.applicableCount === 0 && r.status === 'fail', none: s.cardinality === 'prohibited', unread: r.skippedReason === 'unread' }
}

/** Gives the outcome of a specification, or undefined while it is not known yet. */
export function useOutcomes(specs: readonly IdsSpecification[], elements: IdsElement[] | null): { of: (s: IdsSpecification) => Outcome | undefined; busy: boolean } {
  const kept = useRef<{ elements: IdsElement[] | null; map: Map<string, Outcome> }>({ elements: null, map: new Map() })
  if (kept.current.elements !== elements) kept.current = { elements, map: new Map() }
  const [, bump] = useState(0), [busy, setBusy] = useState(false)
  const keys = useMemo(() => new Map(specs.map((s) => [s, keyOf(s)])), [specs])
  useEffect(() => {
    if (!elements) return
    const { map } = kept.current, todo = [...keys].filter(([, k]) => !map.has(k))
    if (!todo.length) return
    let stop = false, i = 0
    setBusy(true)
    const step = (): void => {
      if (stop) return
      const until = performance.now() + SLICE_MS
      while (i < todo.length && performance.now() < until) { const [s, k] = todo[i++]; if (!map.has(k)) map.set(k, runOne(s, elements)) }
      bump((n) => n + 1)
      if (i < todo.length) setTimeout(step, 0); else setBusy(false)
    }
    const t = setTimeout(step, 0)
    return () => { stop = true; clearTimeout(t); setBusy(false) }
  }, [keys, elements])
  return { of: (s) => kept.current.map.get(keys.get(s) ?? keyOf(s)), busy }
}
