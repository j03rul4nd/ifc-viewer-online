// ─── Where on its page is what was found ─────────────────────────────────────
// The list quotes the running text and the reader shows paragraphs and rows, so
// the same words are apart there by a line, a cell or a hyphen. They are looked
// for by their letters and figures alone. What is not found is not marked, and
// the reader does not promise it.
//
// Pure.

import type { Annex } from './open-annex'
import { fold, type Topic } from './mentions'

export type What = Topic | 'date' | 'data'
/** One thing found: its words, and what goes just before, to tell it from the same words further up. */
export interface Seen { page?: number; hit: string; before?: string; what: What }
export interface Mark { from: number; to: number; what: What }

const SOLID = /[\p{L}\d]/u
const solid = (s: string): string => [...fold(s)].filter((c) => SOLID.test(c)).join('')

/** All that was taken from the document, with its page when it has one. */
export function seenIn(a: Annex): Seen[] {
  const out: Seen[] = a.said.flatMap((m) => m.quotes.map((q): Seen => ({ page: q.page, hit: q.hit, before: q.before, what: m.topic })))
  for (const d of a.dates ?? []) out.push({ page: d.page, hit: d.hit, before: d.before, what: 'date' })
  // "01_02_FASE" is written like nothing else: wherever it is, it is what was found. "Area" is only that on its page.
  const names = new Map<string, number | undefined>()
  for (const s of a.sets) for (const n of [s.name, ...s.properties]) if (!names.has(n)) names.set(n, /[_\d]/.test(n) ? undefined : s.page)
  for (const [hit, page] of names) out.push({ page, hit, what: 'data' })
  if (a.kind === 'pdf') for (const f of a.found) {
    const page = Number(f.from?.sheet) || undefined
    for (const { facet } of [...f.spec.requirements, ...f.spec.applicability.map((facet) => ({ facet }))]) {
      const v = facet.kind === 'property' ? [facet.propertySet, facet.baseName] : facet.kind === 'entity' || facet.kind === 'attribute' ? [facet.name] : []
      for (const n of v) if (n && 'simpleValue' in n && n.simpleValue) out.push({ page, hit: n.simpleValue, what: 'data' })
    }
  }
  return out
}

/** The places of a page to put in bold, in order and without stepping on each other. */
export function marksOf(seen: readonly Seen[], text: string, page: number): Mark[] {
  let key = ''
  const at: number[] = [], low = fold(text), out: Mark[] = []
  for (let i = 0; i < low.length; i++) if (SOLID.test(low[i])) { key += low[i]; at.push(i) }
  const alone = (k: number, n: number): boolean => !SOLID.test(text[at[k] - 1] ?? ' ') && !SOLID.test(text[at[k + n - 1] + 1] ?? ' ') && text[at[k] - 1] !== '_' && text[at[k + n - 1] + 1] !== '_'
  const put = (k: number, n: number, what: What): void => { out.push({ from: at[k], to: at[k + n - 1] + 1, what }) }
  for (const s of seen) {
    if (s.page !== undefined && s.page !== page) continue
    const hit = solid(s.hit)
    if (!hit) continue
    const before = solid(s.before ?? '').slice(-24), k = before ? key.indexOf(before + hit) : -1
    if (k >= 0) { put(k + before.length, hit.length, s.what); continue }
    for (let i = key.indexOf(hit); i >= 0; i = key.indexOf(hit, i + hit.length)) if (alone(i, hit.length)) { put(i, hit.length, s.what); if (s.what !== 'data') break }
  }
  out.sort((a, b) => a.from - b.from || b.to - a.to)
  return out.filter((m, i) => !out.slice(0, i).some((x) => x.to > m.from))
}
