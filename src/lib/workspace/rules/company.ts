// ─── The rules of the company, for the pages that are not the one of the rules ─
// A project says which rules it checks against: whether somebody has approved
// them is known by the server and by nobody else. Read once, and again when
// somebody of the company saves one.

import { useEffect, useMemo, useSyncExternalStore } from 'react'
import type { RuleSet } from '../../../components/workspace/sections/rules/rules-lib'
import { onHeard } from '../live/socket'
import { outNow } from '../live/out'
import { useRuleSets } from './store'

let sets: readonly RuleSet[] | null = null, reading: Promise<void> | null = null, uses = 0, off: (() => void) | null = null
const subs = new Set<() => void>()
/** Said by whoever has just read them. Null: nobody of a company, or it could not be read. */
export function companyRulesNow(l: readonly RuleSet[] | null): void { sets = l; subs.forEach((f) => f()) }
export const companyRules = (): readonly RuleSet[] | null => sets
const read = (): Promise<void> => (reading ??= import('../../../components/workspace/sections/rules/library-sync').then((m) => m.loadLibrary()).then(() => undefined, () => undefined).finally(() => { reading = null }))

/** `want`: there is a company to ask, and the page needs it. */
export function useCompanyRules(want: boolean): readonly RuleSet[] | null {
  useEffect(() => {
    if (!want) return
    let soon: ReturnType<typeof setTimeout> | undefined
    if (uses++ === 0) { off = onHeard((m) => { if ((m.t === 'rev' && m.project === 'rules') || (m.t === 'open' && m.open && sets)) { clearTimeout(soon); soon = setTimeout(() => void read(), 200) } }); if (!outNow()) void read() }
    return () => { if (--uses === 0) { off?.(); off = null; clearTimeout(soon) } }
  }, [want])
  const l = useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, () => sets, () => null)
  return want ? l : null
}
/** The ones of the company and the ones of this browser; of one that is in both, the company's. */
export function useAllRules(want: boolean): RuleSet[] {
  const own = useRuleSets(), theirs = useCompanyRules(want)
  return useMemo(() => (theirs ? [...theirs, ...own.filter((s) => !theirs.some((x) => x.id === s.id))] : own), [own, theirs])
}
