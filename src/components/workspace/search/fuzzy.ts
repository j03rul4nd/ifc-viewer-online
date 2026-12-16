// ─── Fuzzy matching for the workspace palette ─────────────────────────────────
// Small and predictable: every query character must appear in order. Matches
// at the start, at word starts and in a run score higher; accents and case are
// ignored so "certif" finds "Certificados" and "planos" finds "Planós".

export const fold = (s: string): string => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

const isWordStart = (t: string, i: number) => i === 0 || /[\s\-_./·—&(]/.test(t[i - 1])

/** Score of `query` against `text`; null when it does not match. Higher is better. */
export function fuzzyScore(query: string, text: string): number | null {
  const q = fold(query).replace(/\s+/g, ' ').trim()
  if (!q) return 0
  const t = fold(text)
  // A plain substring always wins over a scattered match.
  const sub = t.indexOf(q)
  if (sub >= 0) return 1000 - sub * 2 + (isWordStart(t, sub) ? 200 : 0) - t.length * 0.1
  let score = 0, ti = 0, run = 0
  for (const ch of q) {
    if (ch === ' ') { run = 0; continue }
    const at = t.indexOf(ch, ti)
    if (at < 0) return null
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
