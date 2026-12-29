// What somebody asks, against the ways of asking for each thing. Pure.
//
// A sentence answers when it is the same question: enough of what is asked is in
// it, AND enough of it is in what is asked. One word in common with a long text is
// not an answer, and then there is none: "me he equivocado" was answered with a
// score, because of "he". A word that says nothing to an entry speaks against it:
// "make a phone call" is not of the telephone because it is not of calls. Only titles and ways of asking are looked at, never the
// explanations: they speak of everything.

import { fold } from '../../command-search/fold'
import { tokens, wordMatch } from '../../command-search/match'
import { DENSE, DENSE_FILLER, fillerOf, KANA } from './filler'

export interface Way { /** What it says without the words that say nothing. */ words: string[]; /** All of it: "who has it" is only made of those. */ whole: string }
export interface Thing<T> { item: T; ways: Way[]; /** Between two that answer the same. */ before: number }

const flat = (s: string): string => tokens(s).join(' ')
const bareDense = (s: string): string => fold(s).replace(DENSE_FILLER, ' ')
const spaces = (s: string): string => s.replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ').trim()

export function wayOf(text: string, lang: string): Way {
  if (DENSE.test(text)) { const parts = spaces(bareDense(text)).split(' ').filter(Boolean); return { words: parts, whole: spaces(fold(text)) } }
  const filler = fillerOf(lang), all = tokens(text)
  return { words: [...new Set(all.filter((w) => !filler.has(w)))], whole: all.join(' ') }
}

/** One word for another: the same, its forms, a slip of the finger, or the end of a compound ("Baustellenfotos"). */
function same(q: string, w: string, lang: string): number {
  if (q === w) return 1
  // Two or three letters begin too many words.
  if (Math.min(q.length, w.length) < 3) return 0
  const m = wordMatch(q, w)
  // With five letters, another letter is another word more often than a slip: "costa" is not "posta".
  if (m) return m > 0.65 || (q.length > 5 && q[0] === w[0]) || [...q].sort().join('') === [...w].sort().join('') ? m : 0.5
  const bare = /^(.{2,}[aei]r)(me|te|se|lo|la|le|los|las|les|nos)$/.exec(q)?.[1]
  if (bare && bare === w && /^(es|pt)/.test(lang)) return 0.95
  if (conjugated(q, w) || conjugated(w, q)) return 0.85
  if (/^(es|ca|pt)/.test(lang)) { const a = heard(q), b = heard(w); if (a.length > 3 && a === b) return 0.9 }
  return lang.startsWith('de') && w.length >= 4 && q.length >= w.length + 3 && (q.endsWith(w) || q.startsWith(w)) ? 0.8 : 0
}
/** "Pego" of "pegar", "segno" of "segnare": a form of a verb that is written down as people look it up. */
function conjugated(form: string, verb: string): boolean {
  const root = /^(.{3,})(?:are|ere|ire|ar|er|ir|re)$/.exec(verb)?.[1]
  return !!root && form !== verb && form.startsWith(root) && /^(o|a|e|i|as|es|is|an|en|on|ano|ono|amos|emos|imos|iamo|ado|ada|ido|ida|at|ato|ata|ito|ita|uto|ando|endo|iendo|ez|ons|ent|e[rd]?|ad|ed|eu|ou|aste|iste|aron|ieron|aba|ia)$/.test(form.slice(root.length))
}
/** As it sounds: b and v, the h, ll and y, z and s are written one for the other. */
export const heard = (w: string): string => w.replace(/h/g, '').replace(/v/g, 'b').replace(/ll/g, 'y').replace(/[zç]/g, 's').replace(/c(?=[ei])/g, 's').replace(/qu(?=[ei])/g, 'k').replace(/c/g, 'k')

/** "To Marta", "para mi jefe", "an den Kunden": who it is for, at the end. */
const TO: Record<string, string> = { en: 'to|for|with', es: 'a|al|para|con', ca: 'a|al|per a|amb', fr: 'a|au|pour|avec', de: 'an|fur|mit', it: 'a|al|per|con', pt: 'a|ao|para|com' }
const toWhom = (whole: string, lang: string): string[] => new RegExp(` (?:${TO[lang.slice(0, 2)] ?? TO.en}) ((?:\\S+ ){0,2}\\S+)$`).exec(` ${whole}`)?.[1].split(' ') ?? []
/** From here on it answers; and the others, only if they are nearly as good as the best one. */
const ENOUGH = 0.62, NEAR = 0.85

/** The ones that answer, the best first; none when nothing does. `rest`: it is what is left of a longer question, and one word of a way of asking is not enough. */
export function ask<T>(things: readonly Thing<T>[], query: string, lang: string, rest = false): T[] {
  const dense = DENSE.test(query), q = wayOf(query, lang), whole = ` ${flat(query)} `
  if (!q.words.length && !q.whole) return []
  // "Who has more work": a sentence with one word that says something is not that word alone.
  const sentence = !dense && q.words.length === 1 && (rest || q.whole.split(' ').length > 2)
  // How rare each word is, over what can be asked: "change" is in many, "language" in one.
  // Each word of the question, against each word that there is, once.
  const near = new Map<string, Map<string, number>>(), like = (a: string, b: string): number => near.get(a)?.get(b) ?? 0
  const has = new Map<string, number>(), rare = (w: string): number => has.get(w) ?? 1
  if (!dense) {
    const every = things.map((t) => new Set(t.ways.flatMap((x) => x.words)))
    const vocabulary = new Set(every.flatMap((s) => [...s]))
    for (const w of [...vocabulary, ...q.words]) has.set(w, 0)
    for (const s of every) for (const w of s) has.set(w, has.get(w)! + 1)
    for (const a of q.words) { const its = new Map<string, number>(); for (const b of vocabulary) { const m = same(a, b, lang); if (m) its.set(b, m) } near.set(a, its) }
    // "Pass this to Marta": a word that is of nothing here and goes after "to" is somebody.
    const strange = toWhom(q.whole, lang).filter((w) => !fillerOf(lang).has(w))
    if (strange.length && strange.length < q.words.length && strange.every((w) => !every.some((s) => s.has(w)))) q.words = q.words.filter((w) => !strange.includes(w))
    // A word that nobody has is of something else: it weighs as the rarest one.
    for (const [w, n] of has) has.set(w, Math.log(1 + things.length / Math.max(1, n || (q.words.includes(w) ? every.filter((s) => [...near.get(w)!.keys()].some((x) => s.has(x))).length : 1))))
  }
  const scored = things.map((t) => ({ ...t, all: dense ? [] : [...new Set(t.ways.flatMap((w) => w.words))] })).map((t) => ({ t, n: dense && known(q, t.ways) < 0.62 ? 0 : Math.max(0, ...t.ways.map((w) => (dense ? denseScore(q, w) : score(q, w, t.all)))) * t.before })).filter((x) => x.n >= ENOUGH).sort((a, b) => b.n - a.n)
  return scored.filter((x) => x.n >= scored[0].n * NEAR).map((x) => x.t.item)

  function score(q: Way, w: Way, all: readonly string[]): number {
    // The very sentence, and long enough to be one.
    const said = w.whole.includes(' ') && whole.includes(` ${w.whole} `)
    if (!w.words.length || !q.words.length) return said ? 1 : 0
    let mine = 0, its = 0, allMine = 0, allIts = 0
    const found = new Map<string, number>()
    for (const a of q.words) { let top = 0; for (const b of w.words) { const m = like(a, b); if (m > top) top = m; if (m > (found.get(b) ?? 0)) found.set(b, m) } mine += top * rare(a); allMine += rare(a) }
    for (const b of w.words) { its += (found.get(b) ?? 0) * rare(b); allIts += rare(b) }
    // One way of asking is here whole: what else is asked can be in another of its ways.
    if (its / allIts >= 0.9) mine = Math.max(mine, 0.85 * q.words.reduce((n, a) => n + rare(a) * Math.max(0, ...all.map((b) => like(a, b))), 0))
    // What the entry never says, in any of its ways. One in three is let go; with less than two of them known, none.
    const strange = q.words.filter((a) => !all.some((b) => like(a, b) >= 0.65)).length, hits = q.words.length - strange
    // A sentence of its own inside a longer one: "how long is the front".
    if (said && strange) return strange > 1 ? 0 : 0.65
    if (strange && (hits < 2 || strange * 3 > q.words.length)) return 0
    if (said) return Math.max(0.7, both(mine / allMine, its / allIts, w.words.length)) + 0.3
    if (sentence && its / allIts < 0.9) return 0
    return both(mine / allMine, its / allIts, w.words.length)
  }
}
/** `mine`: how much of the question is in it. `its`: how much of it is in the question. */
function both(mine: number, its: number, words: number): number {
  // Two things said and both of them are here, or what is asked is one of its words.
  if (its >= 0.9 && mine >= (words > 1 ? 0.34 : 0.4)) return 0.62 + 0.38 * mine
  if (mine >= 0.7 && its >= 0.3) return 0.5 * mine + 0.15 + 0.35 * its
  return mine >= 0.5 && its >= 0.5 ? (mine + its) / 2 : 0
}

/** How much of what is asked is said by any of its ways: "change the bulb" has only half in "what changes". */
function known(q: Way, ways: readonly Way[]): number {
  const text = q.words.join(''), weigh = (c: string): number => (KANA.test(c) ? 0.25 : 1), mark = new Array<boolean>(text.length).fill(false)
  if (ways.some((w) => w.whole === q.whole)) return 1
  for (const p of new Set(ways.flatMap((w) => w.words))) { const at = p.length > 1 || /[\u3400-\u9fff]/.test(p) ? text.indexOf(p) : -1; if (at >= 0) mark.fill(true, at, at + p.length) }
  let all = 0, mine = 0; [...text].forEach((c, i) => { all += weigh(c); if (mark[i]) mine += weigh(c) })
  return all ? mine / all : 0
}

function denseScore(q: Way, w: Way): number {
  const text = q.words.join(''), mark = new Array<boolean>(text.length).fill(false), weigh = (c: string): number => (KANA.test(c) ? 0.25 : 1), of = (s: string): number => [...s].reduce((n, c) => n + weigh(c), 0)
  let its = 0, allIts = 0
  if (w.whole.length > 1 && q.whole === w.whole) return 1
  for (const p of w.words) {
    const n = of(p), at = text.indexOf(p); allIts += n
    if (at >= 0) { its += n; mark.fill(true, at, at + p.length); continue }
    // Pairs in common, for a word that ends in another way.
    let kept = 0
    for (let i = 0; i + 1 < p.length; i++) { const two = p.slice(i, i + 2); if (KANA.test(two[0]) && KANA.test(two[1])) continue; const k = text.indexOf(two); if (k >= 0) { kept++; mark.fill(true, k, k + 2) } }
    its += (n * kept) / Math.max(1, p.length - 1)
  }
  const mine = [...text].reduce((n, c, i) => n + (mark[i] ? weigh(c) : 0), 0) / Math.max(0.01, of(text))
  return allIts ? both(mine, its / allIts, w.words.length) : 0
}
