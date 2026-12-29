// ─── Fuzzy matching for the workspace palette ─────────────────────────────────
// Small and predictable: the text as it is written, its words in any order, or
// the letters that its words begin with. Accents and case are
// ignored so "certif" finds "Certificados" and "planos" finds "Planós".

import { almost } from '../../../lib/workspace/acts/near'

const folded = new Map<string, string>()
/** Kept: a long list is read again at each letter. */
export function fold(s: string): string {
  let f = folded.get(s); if (f !== undefined) return f
  f = s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); if (folded.size > 30_000) folded.clear()
  folded.set(s, f); return f
}

const isWordStart = (t: string, i: number) => i === 0 || /[\s\-_./·—&(]/.test(t[i - 1])

/** Score of `query` against `text`; null when it does not match. Higher is better. */
export function fuzzyScore(query: string, text: string): number | null {
  const q = fold(query).replace(/\s+/g, ' ').trim()
  if (!q) return 0
  const t = fold(text)
  // A plain substring always wins over a scattered match.
  const sub = t.indexOf(q)
  if (sub >= 0) return 1000 - sub * 2 + (isWordStart(t, sub) ? 200 : 0) - t.length * 0.1
  // Its words, in any order: "baño muro" finds "Muro del baño".
  const words = q.split(' ')
  if (words.length > 1) return words.every((w) => t.includes(w)) ? 600 + words.filter((w) => isWordStart(t, t.indexOf(w)) || t.includes(` ${w}`)).length * 20 + words.filter((w) => ` ${t} `.includes(` ${w} `)).length * 15 - t.length * 0.1 : null
  // Letters apart only as people shorten a name, by the start of its words: "nt" is
  // "New task". Anywhere, "baño" was found in "Abrir desde SharePoint".
  let score = 0, ti = 0, run = 0
  for (const ch of q) {
    let at = t.indexOf(ch, ti)
    while (at >= 0 && at !== ti && !isWordStart(t, at)) at = t.indexOf(ch, at + 1)
    if (at < 0 || (ti === 0 && !isWordStart(t, at))) return null
    run = at === ti ? run + 1 : 0
    score += 10 + run * 6 + (isWordStart(t, at) ? 12 : 0) - Math.min(at - ti, 10)
    ti = at + 1
  }
  return score - t.length * 0.1
}

/** Best score over a label and its extra keywords (keywords count a little less). */
export function bestScore(query: string, label: string, keywords: readonly string[] = []): number | null {
  let best = fuzzyScore(query, label)
  for (const k of keywords) {
    // Long texts (pitches, summaries) only match on a substring: scattered
    // letters would find almost anything in a sentence.
    if (k.length > 32 && !fold(k).includes(fold(query).replace(/\s+/g, ' ').trim())) continue
    const s = fuzzyScore(query, k)
    if (s !== null && (best === null || s * 0.8 > best)) best = s * 0.8
  }
  return best
}

const cut = new Map<string, string[]>()
function wordsOf(s: string): string[] { let w = cut.get(s); if (!w) { w = fold(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean); if (cut.size > 30_000) cut.clear(); cut.set(s, w) } return w }
/** Written with a mistake: every word is almost one of the text. Asked only when nothing is written like that. */
export function nearScore(query: string, label: string, keywords: readonly string[] = []): number | null {
  const q = wordsOf(query); if (!q.length || !q.some((w) => w.length >= 4)) return null
  const fits = (text: string): boolean => { const t = wordsOf(text); return q.every((w) => t.some((x) => x === w || x.startsWith(w) || almost(w, x) || (w.length >= 5 && x.length > w.length && almost(w, x.slice(0, w.length))))) }
  return fits(label) ? 80 - label.length * 0.1 : keywords.some((k) => k.length <= 60 && fits(k)) ? 50 - label.length * 0.1 : null
}
