// ─── Finding a published rule ────────────────────────────────────────────────
// By what it says, by who, by where and by what it asks, in the words of the
// person: "brandschutz wien", "tender hospital", "salidas". What is of their
// country goes first, and what can be used here before what is only linked.

import { ready, type Asked, type Source } from './sources'

export interface Look { q?: string; country?: string; topic?: Asked | ''; only?: 'here' | 'tender' | '' }

const plain = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** The country of a person from what the browser says: "de-AT" is Austria, "de" alone Germany. */
export function countryOf(languages: readonly string[]): string {
  for (const l of languages) { const m = /[-_]([A-Za-z]{2})\b/.exec(l); if (m) { const c = m[1].toUpperCase(); return c === 'UK' ? 'GB' : c } }
  const own: Record<string, string> = { es: 'ES', ca: 'ES', eu: 'ES', gl: 'ES', de: 'DE', fr: 'FR', it: 'IT', pt: 'PT', nl: 'NL', nb: 'NO', nn: 'NO', no: 'NO', da: 'DK', fi: 'FI', sv: 'SE', pl: 'PL', cs: 'CZ', he: 'IL', ja: 'JP' }
  for (const l of languages) { const c = own[l.toLowerCase()]; if (c) return c }
  return ''
}

/** `words`: what a source is called on screen, its country and what it asks, already in the language of the person. */
export function findSources(all: readonly Source[], look: Look, words: (s: Source) => string, home = ''): Source[] {
  const q = plain(look.q ?? '').split(/\s+/).filter(Boolean)
  const rank = (s: Source): number => (home && s.country === home ? 0 : 2) + (ready(s) ? 0 : 1)
  return all
    .filter((s) => (look.country === undefined || look.country === '' || s.country === (look.country === '-' ? '' : look.country))
      && (!look.topic || s.asks.includes(look.topic))
      && (!look.only || (look.only === 'here' ? ready(s) : !!s.tender))
      && (!q.length || ((t) => q.every((w) => t.includes(w)))(plain(`${s.publisher} ${s.title} ${s.country} ${s.gives} ${words(s)}`))))
    .map((s, i) => ({ s, i })).sort((a, b) => rank(a.s) - rank(b.s) || a.i - b.i).map((x) => x.s)
}
