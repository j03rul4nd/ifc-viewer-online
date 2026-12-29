// The parts of a sentence that says to do something: which things, who and when.
// What is left over is given back: nothing written is passed over in silence. Pure.

import { PACKS } from '../suggest/say'
import { flat, reader, type Hit } from '../suggest/when'
import { addDays, dayNumber, ME, type Entry, type Kind } from '../work/work-all'
import { byNumber, byTitle, called, personIn, plain, wordsOf, type Which } from './find'
import type { World } from './types'
import { DENSE_LANG, VERBS, type Verb } from './verbs'

const KINDS: ReadonlyArray<readonly Kind[]> = [['task', 'question'], ['problem'], ['question', 'task']]
const letter = (c: string | undefined): boolean => !!c && /[\p{Script=Latin}\p{N}]/u.test(c)
const cache = new Map<string, RegExp>()
const re = (src: string, flags = 'u'): RegExp => { const k = `${flags}/${src}`, had = cache.get(k); if (had) { had.lastIndex = 0; return had } const r = new RegExp(src, flags); cache.set(k, r); return r }

// ── The verbs ────────────────────────────────────────────────────────────────

const ready = new Map<string, Array<{ re: RegExp; swap: boolean }>>()
/** `…` is where the rest goes, `>>` the second part, and `<<` says that the first one is what the other calls second. */
export function patterns(lang: string, verb: Verb): Array<{ re: RegExp; swap: boolean }> {
  const key = `${lang} ${verb}`, had = ready.get(key); if (had) return had
  const dense = DENSE_LANG.has(lang), v = VERBS[lang], kinds = `(?:${v.kinds.map((k, i) => `(?<k${i}>${k})`).join('|')})`, gap = dense ? ' *' : '\\b[ :,]*', out = v[verb].split(' | ').map((x) => {
    const swap = x.includes('<<'), src = x.trim().replace('<<', '').replace('KIND', kinds), whole = /…|>>|\.\*/.test(src) ? src : `${src}…`
    const body = whole.replace(/^…/, dense ? '(.+?) *' : '(.+?) *\\b').replace(swap ? /…(.*)$/ : /$^/, (_, sep: string) => `${gap}(.+?) *\\b${sep}${gap}(.+)`).replace(/…$/, `${gap}(.+)`).replace(/…/g, dense ? ' *(.+?) *' : '\\b[ :,]*(.+?) *\\b').replace(/>>$/, `${gap}(.+)`).replace(/>>/, ' *(.+?) *')
    return { re: new RegExp(`^${body}$`, 'ud'), swap }
  })
  ready.set(key, out); return out
}
/** What was said, cut by the pattern: the same letters as they were written. */
export function cut(raw: string, text: string, p: { re: RegExp; swap: boolean }): { parts: string[]; kind: number } | null {
  const m = p.re.exec(text) as (RegExpExecArray & { indices?: Array<[number, number] | undefined> }) | null; if (!m) return null
  const named = m.groups ?? {}, kind = [0, 1, 2].findIndex((k) => named[`k${k}`] !== undefined), taken = new Set(kind < 0 ? [] : [`${(m as unknown as { indices: { groups?: Record<string, [number, number]> } }).indices.groups?.[`k${kind}`]}`])
  const parts = (m.indices ?? []).slice(1).flatMap((x) => (x && !taken.has(`${x}`) ? [raw.slice(x[0], x[1]).trim()] : []))
  return { parts: p.swap ? parts.reverse() : parts, kind }
}

// ── Which things ─────────────────────────────────────────────────────────────

export interface Numbers { of: Array<{ n: number; kind?: readonly Kind[] }>; /** What comes after them, as it was written. */ rest: string }
/** "12", "la 12", "task 12", "12 y 13", "#3": at the beginning. */
export function numbersAt(raw: string, lang: string): Numbers | null {
  const v = VERBS[lang], dense = DENSE_LANG.has(lang), art = v.art ? `(?:(?:${v.art})(?: |'))?` : '', kinds = v.kinds.map((k, i) => `(?<k${i}>${k})`).join('|'), en = VERBS.en.kinds.map((k, i) => `(?<e${i}>${k})`).join('|')
  const lead = re(`^ *${art}(?:(?:${kinds}${lang === 'en' ? '' : `|${en}`}) *)?(?:#|n[º°.]\\.? ?|num\\.? )?(\\d{1,6})(?:番|号)?${dense ? '(?![\\d./%]|:\\d)' : '(?![\\p{L}\\d]| ?[%€$]|[./:]\\d)'}`), sep = re(`^ *(?:,|&|\\b(?:${v.and})\\b|${dense ? v.and : ','}) *`)
  const text = flat(raw), of: Numbers['of'] = []; let at = 0, kind: readonly Kind[] | undefined
  for (;;) {
    const s = of.length ? sep.exec(text.slice(at)) : null, from = at + (s ? s[0].length : 0); if (of.length && !s) break
    const m = lead.exec(text.slice(from)); if (!m) break
    const k = [0, 1, 2].findIndex((x) => (m.groups?.[`k${x}`] ?? m.groups?.[`e${x}`]) !== undefined); if (k >= 0) kind = KINDS[k]
    of.push({ n: Number(m[m.length - 1]), ...(kind ? { kind } : {}) }); at = from + m[0].length
  }
  return of.length ? { of, rest: raw.slice(at).trim() } : null
}
export type Things = { is: 'ok'; list: Entry[] } | { is: 'which'; said: string; list: Entry[] } | { is: 'none'; said: string; near: Entry[]; number?: true } | { is: 'many' }
export function resolve(w: World, of: Numbers['of'], picks: ReadonlySet<string>): Things {
  const out: Entry[] = []
  for (const x of of) {
    const f = byNumber(w.entries, x.n, { kind: x.kind }), e = f.is === 'one' ? f.e : f.is === 'several' ? f.list.find((y) => picks.has(`thing:${y.key}`)) : undefined
    if (!e) return f.is === 'several' ? { is: 'which', said: String(x.n), list: f.list } : { is: 'none', said: String(x.n), near: [], number: true }
    if (!out.includes(e)) out.push(e)
  }
  return { is: 'ok', list: out }
}
/** By its title, without the little words in front. `open` false: only what is finished. */
export function titled(w: World, raw: string, lang: string, open: boolean, picks: ReadonlySet<string>): Things | null {
  const v = VERBS[lang], dense = DENSE_LANG.has(lang), text = flat(raw).trim(); if (!plain(raw)) return null
  if (re(dense ? `^(?:${v.all})` : `^(?:(?:${v.art})(?: |'))?(?:${v.all})\\b`).test(text)) return { is: 'many' }
  const all: Which[] = [byTitle(w.entries, raw, { open })], head = re(`^ *${v.art ? `(?:(?:${v.art})(?: |'))?` : ''}(?:(?:${v.kinds.map((k, i) => `(?<k${i}>${k})`).join('|')})${dense ? '' : '\\b'}[ :]*)?`).exec(flat(raw)), k = [0, 1, 2].findIndex((x) => head?.groups?.[`k${x}`] !== undefined), tail = raw.slice(head?.[0].length ?? 0)
  if (tail !== raw && plain(tail)) all.push(byTitle(w.entries, tail, { open, kind: k < 0 ? undefined : KINDS[k] }))
  const hit = all.find((x) => x.is === 'one') ?? all.find((x) => x.is === 'several')
  // "The P02" is a word of "Send P02 to the owner", and not its name: it is asked.
  if (hit?.is === 'one') { const said = wordsOf(tail).length, part = !dense && said * 2 < called(hit.e).words.filter((x) => x.length > 2).length; return part && !picks.has(`thing:${hit.e.key}`) ? { is: 'which', said: raw.trim(), list: [hit.e] } : { is: 'ok', list: [hit.e] } }
  if (hit?.is === 'several') { const e = hit.list.find((x) => picks.has(`thing:${x.key}`)); return e ? { is: 'ok', list: [e] } : { is: 'which', said: raw.trim(), list: hit.list } }
  const near = [...new Set(all.flatMap((x) => (x.is === 'none' ? x.near : [])))], one = near.find((x) => picks.has(`thing:${x.key}`))
  return one ? { is: 'ok', list: [one] } : { is: 'none', said: raw.trim(), near }
}

// ── Who ──────────────────────────────────────────────────────────────────────

export interface Named { /** One of them is who was said. */ ids: string[]; said: string; from: number; to: number }
/** Somebody of here at the end, or at the beginning, of what is written. */
export function nameAt(w: World, raw: string, lang: string, where: 'start' | 'end'): Named | null {
  const text = flat(raw), end = text.replace(/(?:さん|さま|様|くん)?[ .,;。]*$/u, '').length, v = VERBS[lang], names = new Set<string>()
  for (const p of w.people) { const l = p.name.trim().split(/\s+/); for (let k = l.length; k > 0; k--) names.add(l.slice(0, k).join(' ')) }
  for (const me of v.me.split('|')) names.add(me)
  let best: Named | null = null
  for (const name of names) {
    const f = flat(name); if (f.length < 2 && !/[^\p{Script=Latin}]/u.test(f)) continue
    const from = where === 'end' ? end - f.length : 0, to = from + f.length
    if (from < 0 || text.slice(from, to) !== f || (letter(f[0]) && letter(text[from - 1])) || (letter(f[f.length - 1]) && letter(text[to]))) continue
    const me = v.me.split('|').includes(f), x = me ? { is: 'one' as const, id: ME } : personIn(w, name), ids = x.is === 'one' ? [x.id] : x.is === 'several' ? x.list : []
    if (ids.length && (!best || f.length > best.to - best.from)) best = { ids, said: raw.slice(from, to), from, to: where === 'end' ? raw.length : to }
  }
  return best
}
/** "A la Rosa": the word in front of her name is not of the thing. */
export const offArt = (raw: string, lang: string): string => { const art = VERBS[lang].art, m = art ? re(`(?:^| )(?:${art})(?:'| )?$`).exec(flat(raw.trimEnd())) : null, cutAt = m ? raw.trimEnd().slice(0, m.index) : null; return cutAt && offTo(cutAt, lang, 'end') !== cutAt.trim() ? cutAt : raw }
/** The little word that leads to who or to when, off one end. */
export function offTo(raw: string, lang: string, where: 'start' | 'end'): string {
  const v = VERBS[lang], dense = DENSE_LANG.has(lang), to = [...v.to.split('|')].sort((a, b) => b.length - a.length).join('|'), t = raw.replace(where === 'end' ? /[ ,;:]+$/ : /^[ ,;:]+/, ''), m = re(where === 'end' ? `(?:${dense ? '' : '(?:^|[ ])'}(?:${to}))$` : `^(?:${to})${dense ? ' *' : "(?:[ ]|')"}`).exec(flat(t))
  return (m ? (where === 'end' ? t.slice(0, m.index) : t.slice(m[0].length)) : t).trim()
}

// ── When ─────────────────────────────────────────────────────────────────────

export type When = { is: 'day'; day: string; from: number } | { is: 'ask'; days: string[]; said: string; from: number; /** It is said in another language. */ foreign?: true } | { is: 'bad'; said: string; why: string; from: number }
const readOf = (raw: string, lang: string, today: string): ((k: number) => Hit | null) => reader(raw, lang, today)
/** "1/8" in English is one day in London and another in New York. */
export function twoWays(said: string, lang: string, today: string): string[] | null {
  const m = lang === 'en' ? /(?:^|\s)(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{4}))?$/.exec(said.trim()) : null, a = Number(m?.[1]), b = Number(m?.[2]); if (!m || a === b || a > 12 || b > 12 || !a || !b) return null
  const on = (month: number, day: number): string => { const y = Number(m[3] ?? today.slice(0, 4)), s = (n: number): string => `${n}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`; return !m[3] && s(y) < today ? s(y + 1) : s(y) }
  return [on(b, a), on(a, b)].sort()
}
/** A day at the end of what is written: the longest that is one. */
export function dayAt(raw: string, lang: string, today: string): When | null {
  const s = raw.replace(/[ .,;。]+$/, ''), text = flat(s), hit = (l: string): When | null => {
    const r = readOf(s, l, today)
    for (let k = 0; k < s.length; k++) {
      if (letter(text[k - 1]) && letter(text[k])) continue
      const h = r(k); if (!h || h.kind !== 'day') continue
      // Its hour, or what goes on after it, is not of the day.
      if (h.to !== s.length && s.slice(h.to).trim()) continue
      const said = s.slice(h.word, h.to)
      if (h.how === 'say') return { is: 'bad', said, why: h.why ?? 'which', from: h.at }
      const both = twoWays(said, l, today); if (both) return { is: 'ask', days: both, said, from: h.at }
      const days = h.how === 'ask' ? (h.choices ?? []).map((d) => d.day) : h.days ? [h.days.day] : []; if (!days.length) return { is: 'bad', said, why: 'which', from: h.at }
      return h.how === 'ask' || h.days?.from ? { is: 'ask', days, said, from: h.at } : { is: 'day', day: days[0], from: h.at }
    }
    return null
  }
  const own = hit(lang); if (own) return own
  const other = foreignDay(s, lang, today, true); return other && { is: 'ask', days: [other.day], said: other.said, from: other.from, foreign: true }
}
export const dayFirst = (raw: string, lang: string, today: string): boolean => { const r = readOf(raw, lang, today), k = raw.search(/\d/); return r(0)?.kind === 'day' || r(k)?.kind === 'day' }
/** Names of days that are also another word where they are read. */
const WORDS = /^(?:segunda|terca|quarta|quinta|sexta|marti|mardi|sabado|domani|dema|over|fins|hier|ende)$/
/** A day said in another language than the sentence: it is asked, and never taken. */
export function foreignDay(raw: string, lang: string, today: string, end = false): { day: string; said: string; from: number } | null {
  const text = flat(raw)
  for (const l of Object.keys(PACKS)) {
    if (l === lang) continue
    const r = readOf(raw, l, today)
    for (let k = 0; k < raw.length; k++) {
      if (letter(text[k - 1]) && letter(text[k])) continue
      const h = r(k); if (!h || h.kind !== 'day' || h.how !== 'take' || !h.days || h.days.from || (end && h.to !== raw.length)) continue
      const said = raw.slice(h.word, h.to).trim(), word = flat(said); if ((letter(word[0]) && word.length < 5) || !/\p{L}/u.test(word) || WORDS.test(word)) continue
      return { day: h.days.day, said, from: h.at }
    }
  }
  return null
}
const IN: Record<string, readonly [string, string]> = { es: ['en ', ''], ca: ['en ', ''], en: ['in ', ''], fr: ['dans ', ''], de: ['in ', ''], it: ['tra ', ''], pt: ['em ', ''], ja: ['', '後'], zh: ['', '后'], th: ['อีก ', ''] }
/** "Postpone 12 a week": so many days after the ones it had. Null: it is not said like that. */
export function further(raw: string, lang: string, today: string): number | null {
  const [a, b] = IN[lang], s = `${a}${raw.trim().replace(/^(?:um|di|by|de|d['’]) ?/i, '')}${b}`, h = readOf(s, lang, today)(0)
  return h?.kind === 'day' && h.how === 'take' && h.days && !h.days.from && h.to === s.length ? dayNumber(h.days.day) - dayNumber(today) : null
}
export const later = (day: string, n: number): string => addDays(day, n)
