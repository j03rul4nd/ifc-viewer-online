// ─── command-search/match ────────────────────────────────────────────────────
// Ranks short documents (commands, rules, places) against what a person typed,
// in any of the ten languages, with typos. No model, no network: the query
// never leaves the device, like the IFC.
//
// The question is usually a sentence ("como arreglo los guid repetidos"), so
// this is not a subsequence match like the workspace palette's: it drops the
// filler words, compares what is left word by word, and weighs each by how
// rare it is. One rare word found beats three common ones.
//
// Pure.

import { fold } from './fold'
import { STOPWORDS } from './stopwords'

export { fold }

const CJK = /[\u3040-\u30ff\u3400-\u9fff\u0e00-\u0e7f]/
const WORD = /[\u3040-\u30ff\u3400-\u9fff]+|[\u0e00-\u0e7f]+|[\p{L}\p{N}]+/gu

/** Words of a text. Scripts written without spaces are cut into pairs. */
export function tokens(text: string): string[] {
  const out: string[] = []
  for (const [w] of fold(text).matchAll(WORD)) {
    if (!CJK.test(w)) { out.push(w); continue }
    if (w.length === 1) out.push(w)
    for (let i = 0; i + 1 < w.length; i++) out.push(w.slice(i, i + 2))
  }
  return out
}

/** The words that carry meaning; all of them when every word is filler. */
export function queryTokens(text: string): string[] {
  const all = [...new Set(tokens(text))]
  const kept = all.filter((w) => !STOPWORDS.has(w))
  return kept.length ? kept : all
}

/** Edits (including swapped neighbours) between a and b, or limit + 1. */
export function editDistance(a: string, b: string, limit: number): number {
  if (Math.abs(a.length - b.length) > limit) return limit + 1
  let before: number[] = []
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const row = [i]
    let low = i
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      let v = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, before[j - 2] + 1)
      row.push(v)
      if (v < low) low = v
    }
    if (low > limit) return limit + 1
    before = prev
    prev = row
  }
  return prev[b.length]
}

/** How well a typed word stands for a document word: 0 (not) to 1 (same). */
export function wordMatch(q: string, d: string): number {
  if (q === d) return 1
  if (CJK.test(q)) return 0
  if (q.length >= 2 && d.startsWith(q)) return 0.7 + 0.25 * (q.length / d.length)
  // Same stem, other ending: "validar" / "validación", "walls" / "wall".
  let shared = 0
  while (shared < q.length && shared < d.length && q[shared] === d[shared]) shared++
  if (shared >= 4 && shared >= 0.6 * Math.max(q.length, d.length)) return 0.75
  if (shared >= 3 && shared >= d.length && q.length - d.length <= 2) return 0.75
  const limit = q.length >= 8 ? 2 : q.length >= 5 ? 1 : 0
  if (limit && editDistance(q, d, limit) <= limit) return 0.65
  return 0
}

function nearStopword(w: string): boolean {
  if (w.length < 4) return false
  for (const s of STOPWORDS) if (s.length >= 4 && editDistance(w, s, 1) <= 1) return true
  return false
}

export interface SearchDoc<T> {
  item: T
  /** What the row shows. Counts most. */
  label: string
  /** Other names for it, and the words of someone who has the problem. */
  keywords?: string
  description?: string
}

interface Indexed<T> { doc: SearchDoc<T>; words: Map<string, number>; label: string }
export interface SearchIndex<T> { docs: Indexed<T>[]; df: Map<string, number> }

export function buildIndex<T>(docs: readonly SearchDoc<T>[]): SearchIndex<T> {
  const df = new Map<string, number>()
  const out = docs.map((doc) => {
    const words = new Map<string, number>()
    const add = (text: string | undefined, weight: number): void => {
      for (const w of text ? tokens(text) : []) {
        if (!STOPWORDS.has(w) && (words.get(w) ?? 0) < weight) words.set(w, weight)
      }
    }
    add(doc.label, 1); add(doc.keywords, 0.85); add(doc.description, 0.5)
    for (const w of words.keys()) df.set(w, (df.get(w) ?? 0) + 1)
    return { doc, words, label: fold(doc.label) }
  })
  return { docs: out, df }
}

export interface Hit<T> { item: T; score: number }

/**
 * Best first. `score` is the share of the question the document answers (0–1),
 * plus a little for a label that contains the question as typed. Documents that
 * answer less than `min` of it are left out: a wrong suggestion costs more than
 * a missing one.
 */
export function search<T>(index: SearchIndex<T>, query: string, min = 0.45): Hit<T>[] {
  const q = queryTokens(query)
  if (!q.length) return []
  const whole = fold(query).trim()
  const n = index.docs.length
  const best = index.docs.map(() => new Float64Array(q.length))
  // How rare the words are that this one matches, over the whole catalogue.
  const weight = q.map((w, k) => {
    let found = 0
    index.docs.forEach((d, i) => {
      let top = 0
      for (const [word, where] of d.words) {
        const m = wordMatch(w, word)
        if (m && m * where > top) top = m * where
      }
      best[i][k] = top
      if (top) found++
    })
    // Hiragana is grammar (particles, endings): the meaning is in the rest.
    if (/[\u3041-\u309f]/.test(w)) return 0.1 * Math.log(1 + n)
    if (found) return Math.log(1 + n / found)
    // A word nobody has is noise, or the name of something else: it counts, but
    // it must not sink a question whose other words are clear. A mistyped
    // filler word, or a pair cut across two words of Japanese, says nothing.
    if (CJK.test(w)) return 0.15 * Math.log(1 + n)
    return nearStopword(w) ? 0 : 0.6 * Math.log(1 + n)
  })
  const total = weight.reduce((a, b) => a + b, 0)
  if (!total) return []
  const hits: Hit<T>[] = []
  index.docs.forEach((d, i) => {
    let sum = 0
    for (let k = 0; k < q.length; k++) sum += best[i][k] * weight[k]
    let score = sum / total
    if (score < min) return
    if (d.label === whole) score += 0.5
    else if (whole.length > 1 && d.label.startsWith(whole)) score += 0.25
    else if (whole.length > 2 && d.label.includes(whole)) score += 0.15
    hits.push({ item: d.doc.item, score })
  })
  return hits.sort((a, b) => b.score - a.score)
}
