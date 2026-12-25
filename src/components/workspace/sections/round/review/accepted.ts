// What somebody accepted and is still there, decision by decision: to list it,
// count it and take it back. Pure.

import { contextOf } from '../../../../../lib/workspace/decide/context'
import { isNow, printOfClash, printsOf, standings } from '../../../../../lib/workspace/decide/print'
import type { ReviewInput } from '../../../../../lib/workspace/decide/review'
import type { Decision, Print, ReviewItem } from '../../../../../lib/workspace/decide/types'
import { pairOf } from '../../../../../lib/workspace/round-clash/pairs'
import type { RoundElement } from '../../../../../lib/workspace/round/types'
import { sentenceOf, wordsOf } from './say'

export interface Accepted { line: Decision; /** Problems, and clashes, that are here now. */ problems: number; clashes: number; text: string }
interface Mine { line: Decision; items: number[]; clashes: number[] }

/** The clashes of now that somebody accepted, each by its pair: the same one is seen from two models. */
export function acceptedPairs(input: ReviewInput): string[] {
  const { clashes: run, decisions } = input
  if (!run || !decisions.some((d) => d.what === 'accept')) return []
  const ctx = input.ctx ?? contextOf({ project: input.project, delivery: input.delivery, round: input.round, issues: input.issues, today: input.today })
  return standings(run.clashes.map((_, k) => printOfClash(run, k)), decisions, ctx).flatMap((s, k) => (s.state === 'accepted' ? [pairOf(run, run.clashes[k])] : []))
}

export function acceptedIn(input: ReviewInput, lang: string): Accepted[] {
  const { round, clashes: run, decisions } = input, by = new Map<string, Mine>(), w = wordsOf(lang)
  if (!decisions.some((d) => d.what === 'accept')) return []
  const ctx = input.ctx ?? contextOf({ project: input.project, delivery: input.delivery, round, issues: input.issues, today: input.today })
  const put = (prints: readonly Print[], at: (k: number, m: Mine) => void): void => standings(prints, decisions, ctx).forEach((s, k) => {
    if (s.state !== 'accepted' || !s.by) return
    const m = by.get(s.by.id) ?? { line: s.by, items: [], clashes: [] }
    by.set(s.by.id, m); at(k, m)
  })
  const items = round.items.filter(isNow), prints = printsOf(items)
  put(prints, (k, m) => m.items.push(k))
  if (run) put(run.clashes.map((_, k) => printOfClash(run, k)), (k, m) => m.clashes.push(k))

  const storeys = (l: ReadonlyArray<string | undefined>): string[] => [...new Set(l.flatMap((x) => x || []))]
  return [...by.values()].sort((a, b) => b.line.at.localeCompare(a.line.at)).map((m) => {
    const said: string[] = []
    const byRule = new Map<string, number[]>()
    for (const k of m.items) byRule.set(items[k].rule, [...byRule.get(items[k].rule) ?? [], k])
    for (const [rule, l] of byRule) {
      const els = l.flatMap((k): RoundElement[] => (items[k].el ? [items[k].el!] : []))
      said.push(sentenceOf({ id: '', group: 'new', about: 'problems', severity: 'info', size: l.length, rule, prints: l.map((k) => prints[k]), els, storeys: storeys(els.map((e) => e.storey)), proof: { kind: 'views', now: [], before: [] }, actions: [] } as ReviewItem, input, lang))
    }
    if (run && m.clashes.length) {
      const mine = new Set(m.clashes), n = run.causes.findIndex((c) => c.clashes.length === mine.size && c.clashes.every((k) => mine.has(k))), at = storeys(m.clashes.map((k) => run.clashes[k].a.s || run.clashes[k].b.s)), x = w.n('{{n}} clash/{{n}} clashes', mine.size)
      // Its cause may have more crossings now, that nobody accepted: then only these are counted.
      said.push(n >= 0 ? sentenceOf({ about: 'cause', cause: n, group: 'new' } as ReviewItem, input, lang) : at.length === 1 ? w.t('{{x}} on {{storey}}', { x, storey: at[0] }) : at.length ? w.t('{{x}} on {{s}} storeys', { x, s: at.length }) : x)
    }
    return { line: m.line, problems: m.items.length, clashes: m.clashes.length, text: said.join('. ') }
  })
}
