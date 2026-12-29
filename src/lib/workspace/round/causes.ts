// ─── More is asked for, or the model is worse ────────────────────────────────
// Pure. The version before was checked twice: with the rules of then, and now
// with the ones of the new version. What fails in it with these and did not with
// those is of the rules: nobody touched the model. Whether two problems are the
// same is told by what is asked for and not by the name of the rule, that a new
// issue of the same requirements may write in another way.

import { emptyProperty, failing, isRequirement, type Delivery, type StoredIssue } from '../projects/model'

/** What the version before said when it was checked with its own rules. */
export interface AskedThen { delivery: Pick<Delivery, 'byRule' | 'ids' | 'notRun' | 'checkKey' | 'rules'>; findings: readonly StoredIssue[] }

/** Kept in the round when its two versions had been checked with different rules. */
export interface RoundRules {
  /** The rules the version before had been checked with. */
  key: string; name?: string
  /** False: they could not be put apart, and the round says so. */
  split: boolean
  why?: 'no-file' | 'no-findings' | 'heavy' | 'failed' | /** Neither of the two has the rules of now, and only those are kept. */ 'no-rules'
  /** Problems it had, that the rules of now do not ask about. Never "fixed". */
  dropped?: number
  /** Of which rules, by what they were called. */
  from?: string[]
}

const FEW = 20
const who = (f: StoredIssue): string => f.g ?? `${f.c}|${f.n}`
/** The same question on the same thing: under its rule, or under any other one that asks the very same. */
const underRule = (f: StoredIssue): string => `r|${f.r}|${emptyProperty(f) || who(f)}`
const underAsk = (f: StoredIssue): string | null => (isRequirement(f.r) && f.q ? `q|${f.m}|${f.q.join('|')}|${who(f)}` : null)
const keysOf = (f: StoredIssue): string[] => { const q = underAsk(f); return q ? [underRule(f), q] : [underRule(f)] }

/** Rules whose list is not whole: what is not in it proves nothing. `all`: some rule that failed is not even named. */
function cutIn(t: Pick<AskedThen, 'delivery' | 'findings'>): { rules: Set<string>; all: boolean } {
  const kept = new Map<string, number>(); for (const f of t.findings) kept.set(f.r, (kept.get(f.r) ?? 0) + 1)
  const rules = new Set([...failing(t.delivery).flatMap(([r, n]) => ((kept.get(r) ?? 0) < n && !t.findings.some((f) => f.r === r && /^\(\d+ elements\)$/.test(f.n)) ? [r] : [])), ...(t.delivery.notRun ?? [])])
  return { rules, all: !!t.delivery.ids && t.delivery.ids.failing.length < t.delivery.ids.failed }
}

export interface Causes {
  /** Fails with the rules of now and did not with the ones of then. */
  asked: ReadonlySet<StoredIssue>
  /** Nobody can say which of the two: the list of then is not whole. */
  unsure: ReadonlySet<StoredIssue>
  dropped: StoredIssue[]
}
/** The same version, with the rules of then and with the ones of now. */
export function causesOf(then: AskedThen, now: AskedThen): Causes {
  const had = new Set(then.findings.flatMap(keysOf)), has = new Set(now.findings.flatMap(keysOf)), cut = cutIn(then), cutNow = cutIn(now), asked = new Set<StoredIssue>(), unsure = new Set<StoredIssue>()
  const anyReq = cut.all || [...cut.rules].some(isRequirement), anyReqNow = cutNow.all || [...cutNow.rules].some(isRequirement)
  for (const f of now.findings) if (!keysOf(f).some((k) => had.has(k))) (cut.rules.has(f.r) || (isRequirement(f.r) && anyReq) ? unsure : asked).add(f)
  // Not in a list that is not whole: it may still be asked for.
  return { asked, unsure, dropped: then.findings.filter((f) => !keysOf(f).some((k) => has.has(k)) && !cutNow.rules.has(f.r) && !(isRequirement(f.r) && anyReqNow)) }
}
export const namesOf = (l: readonly StoredIssue[]): string[] => [...new Set(l.map((f) => f.r))].slice(0, FEW)
