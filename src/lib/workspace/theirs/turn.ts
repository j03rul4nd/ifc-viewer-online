// ─── Our sentence, with their words ─────────────────────────────────────────
// Made once for each sentence and kept. Loaded only by a company that has words.
import { agreeDe } from './german'
import { agree, type Tok } from './romance'
import { bare } from './bare'
import type { G2 } from './forms'
import { GENDERS, ONE_FORM, TERMS, type Term, type Word, type Words } from './terms'

/** English sentences where the word is another thing: a plan that is paid, a report as a verb. */
const NOT: Record<string, RegExp> = {
  drawing: /plan (page|now|has|is|includes)|\b(pro|free|team|paid|monthly|your|every|the|this|a|each) plans?\b(?!.*(drawing|pdf|sheet|level|floor))|plans? (and|&) (price|billing)|^plans?$|prices?|billing|subscri|planned/i,
  option: /(more|other|no) options|options for|^options$/i, client: /client (id|secret|side)|api client/i, report: /^report (a|an|the|this|to|it|bug|abuse)\b/i,
  model: /language model|ai model|3d model of the city/i, level: /log level|top level|\blevel of (detail|dev|inf|def|geo|acc)/i, element: /html element/i, project: /project (plan|manager|tracker)\b|projected|projection/i, visit: /visitors?|^visit |visit (our|the) (web|page)/i,
  version: /live version/i, meeting: /^meeting (the|a) /i, document: /^document (the|a|every|your) /i,
}
/** Where the word of a drawing is also the one of what is paid. */
const PLAN_IS_PAID = new Set(['en'])
/** In German and French it is also what is paid, and the dates of the work. */
const PLAN_DE = /plan (page|now|includes|opens|has no|does)|(pro|free|team|paid|monthly|project) plans?\b|\b(buy|pay|prices?|billing|planned|moved|changed|starts?|days?|dates?)\b|subscri|by the plan|good one|in force|in plan|owner|valid/i
const lowerFirst = (s: string): string => (/^\p{Lu}(?!\p{Lu})/u.test(s) ? s[0]!.toLowerCase() + s.slice(1) : s)
const upperFirst = (s: string): string => s[0]!.toUpperCase() + s.slice(1)
const esc = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

interface Hit { term: Term; many: boolean; both: boolean; g: string; ours: string; word: Word }
interface Table { re: RegExp; hits: Map<string, Hit> }

function tableOf(lang: string, words: Words, terms: readonly Term[]): Table | null {
  const hits = new Map<string, Hit>()
  for (const term of terms) {
    const word = words[term.id]?.[lang]
    if (!word?.one) continue
    for (const [one, more, g] of term.said[lang] ?? []) {
      const w = { ...word, more: word.more || word.one }
      const add = (s: string, many: boolean): void => { const k = s.toLowerCase(); if (!hits.has(k)) hits.set(k, { term, many, both: one === more, g, ours: one, word: w }) }
      add(one, false); add(more, true)
      if (lang === 'de') { if (g !== 'f') add(`${one}s`, false); if (!/[ns]$/.test(more)) add(`${more}n`, true); if (g === 'm' && /e$/.test(one)) add(`${one}n`, false) }
    }
  }
  if (!hits.size) return null
  const all = [...hits.keys()].sort((a, b) => b.length - a.length).map(esc).join('|')
  return { hits, re: ONE_FORM.has(lang) ? new RegExp(`\\{[^{}]+\\}|${all}`, 'g') : new RegExp(`\\{\\{[^}]*\\}\\}|\\{[^{}]+\\}|appareils? photo|(?:${all})(?![\\p{L}’-])|\\p{L}+(?:·\\p{L}+)?’?|\\d+(?:[.,]\\d+)*|[^\\p{L}\\d{]+|\\{`, 'giu') }
}

/** Inside these the characters are part of another word. */
const HAN = /[\u4e00-\u9fff]/, KATA = /[\u30a0-\u30ff]/
const TH_INSIDE = /(ราย|สาขา|หน้า|แรง|พนัก|โรง|ทำ|ใช้|ประสาน|หน่วย|ผล|ส่ง|เริ่ม|ก่อ|รับ|ทีม)$/
function flat(said: string, tb: Table, lang: string): string {
  return said.replace(tb.re, (m, at: number) => {
    // What is filled in is not a word.
    if (m[0] === '{') return m
    const a = said[at - 1] ?? '', b = said[at + m.length] ?? '', h = tb.hits.get(m.toLowerCase())!
    if (lang === 'ja' && ((m.length === 1 && (HAN.test(a) || HAN.test(b))) || (KATA.test(m) && (KATA.test(a) || KATA.test(b))))) return m
    if (lang === 'th' && m === 'งาน' && (TH_INSIDE.test(said.slice(0, at)) || !said.slice(at + 3).match(/^(\s|$|ที่|ของ|นี้|ใหม่|ใน|และ|หรือ|ทั้ง|เสร็จ|ค้าง|ไม่)/))) return m
    return h.word.one
  })
}

/** "en todas partes" is a place, and "el parte" is a report. */
const PLACE = /(^|[^\p{L}])((en|a|de|por|la|una|otras?|todas|ambas|dos|esta|ninguna|alguna|cualquier|mayor|gran|buena|mi|tu)\s+)partes?(?![\p{L}])/giu, MALE = /^(de|a|en|por|mi|tu)$/i
function placesIn(parts: string[]): ReadonlySet<number> {
  const said = parts.join(''), ends = [...said.matchAll(PLACE)].filter((m) => !MALE.test(m[3]!)).map((m) => m.index + m[0].length); let at = 0
  return new Set(parts.flatMap((x, k) => { at += x.length; return ends.includes(at) ? [k] : [] }))
}

/** One sentence. Undefined: it had to stay as it was. */
export function say(words: Words, lang: string, key: string, said: string): string | undefined {
  const terms = TERMS.filter((t) => { if (!words[t.id]?.[lang]?.one) return false; t.key.lastIndex = 0; return t.key.test(key) && !(NOT[t.id]?.test(key) && !(t.id === 'drawing' && !PLAN_IS_PAID.has(lang))) && !(t.id === 'drawing' && /^(de|fr)$/.test(lang) && PLAN_DE.test(key) && !/photos and plans/i.test(key)) })
  if (!terms.length) return bare(words, lang, key, said) ?? said
  const id = `${lang} ${terms.map((t) => t.id).join()}`
  let kept = tables.get(words); if (!kept) tables.set(words, kept = new Map())
  let tb = kept.get(id); if (tb === undefined) kept.set(id, tb = tableOf(lang, words, terms))
  if (!tb) return said
  if (ONE_FORM.has(lang)) return flat(said, tb, lang)
  const parts = said.match(tb.re) ?? [said], skip = lang === 'es' ? placesIn(parts) : null, version = words.version?.[lang]
  if (!parts.some((p) => tb!.hits.has(p.toLowerCase()))) return bare(words, lang, key, said) ?? said
  const plural = (h: Hit, k: number): boolean => {
    // "den Kunden" is one, but not after "von" or "mit".
    if (lang === 'de' && /en$/.test(parts[k]!) && h.ours.endsWith('e') && h.g === 'm') { const l = parts.slice(Math.max(0, k - 6), k).join(''); if (/(^|[^\p{L}])(den|dem|des|(k?ein|[IiMmDdSs]e?h?r?ein|Ihr|ihr|dies|jed)(en|em|es))\s+(\p{Ll}+en\s+)?$/u.test(l) && !/(^|[^\p{L}])(aus|bei|mit|nach|seit|von|zu)\s+den\s+$/iu.test(l)) return false }
    if (lang === 'de' && /s$/.test(parts[k]!) && /\b(des|eines|jedes|dieses|ihres|keines|unseres)\s+(\p{Ll}+en\s+)?$/iu.test(parts.slice(Math.max(0, k - 4), k).join(''))) return false
    if (!h.both) return h.many
    const l = parts.slice(0, k).filter((x) => /\S/.test(x)).slice(-2).join(' ').toLowerCase()
    if (/\b(le|delle|alle|nelle|dalle|sulle|queste|tutte|altre|alcune|die|den|alle|\d+)$|\}\}$/.test(l)) return true
    if (/(la|una|l’|un’|della|dell’|alla|all’|nell’|sull’|questa|ogni|quest’|der|ein|dem|des|einen|einem|nessuna|nessun’)$/.test(l)) return false
    const all = key.match(h.term.key) ?? []
    return all.length > 0 && all.every((x) => /s$/i.test(x))
  }
  // An acronym or a word with capitals of its own is written as they wrote it.
  const cased = (from: string, to: string): string => (lang === 'de' ? to : /^\p{Lu}/u.test(from) ? upperFirst(to) : lowerFirst(to))
  if (lang === 'en') return english(parts, tb, cased)
  let ok = true
  if (lang === 'de') {
    const toks = parts.map((s, k) => { const h = tb!.hits.get(s.toLowerCase()); const many = !!h && plural(h, k); return { s, word: /[\p{L}\d{]/u.test(s), ...(h && /^\p{Lu}/u.test(s) ? { to: { s: h.word.one, more: h.word.more, g: h.word.g || (h.g as Word['g']), was: h.g as Word['g'], many, ours: h.ours } } : {}) } })
    toks.forEach((t) => { if (t.to) t.to.s = t.to.s.replace(/^\p{Ll}/u, (c) => c.toUpperCase()) })
    const r = agreeDe(toks); ok = !!r
    return r ? r.join('').replace(/\b(der|dem|den|das|die) (selben?)\b/gi, '$1$2').replace(/ {2,}/g, ' ') : undefined
  }
  const toks: Tok[] = parts.map((s, k) => { const h = skip?.has(k) ? undefined : tb!.hits.get(s.toLowerCase()); if (!h) return named(parts, k, version?.g) ?? { s, word: /[\p{L}\d{]/u.test(s) }; const many = plural(h, k); return { s, word: true, to: { s: cased(s, many ? h.word.more : h.word.one), g: (h.word.g || h.g) as G2, was: h.g as G2, many } } })
  const r = agree(lang, toks); ok = !!r
  if (!ok) return undefined
  const text = r!.join('').replace(/’ (?=\p{L})/gu, '’').replace(/ {2,}/g, ' ').trim()
  return /^\p{Lu}/u.test(said) ? upperFirst(text) : text
}
/** "la {{label}}": the name of a version stands for it. */
export function named(parts: string[], k: number, g?: string): Tok | undefined {
  if (!g || !/^\{\{(label|now|current|next|before|old|then|from|v|other)\}\}$/.test(parts[k]!) || !/^(la|della|alla|dalla|nella|na|da|à)$/i.test(parts.slice(0, k).filter((x) => /\S/.test(x)).pop() ?? '')) return undefined
  return { s: parts[k]!, word: true, to: { s: parts[k]!, g: g as G2, was: 'f', many: false } }
}
const tables = new WeakMap<Words, Map<string, Table | null>>()

function english(parts: string[], tb: Table, cased: (a: string, b: string) => string): string {
  const out = parts.map((s) => { const h = tb.hits.get(s.toLowerCase()); return h ? cased(s, h.many ? h.word.more : h.word.one) : s })
  parts.forEach((s, k) => { if (!/^an?$/i.test(s)) return; const next = k + 2; if (tb.hits.has((parts[next] ?? '').toLowerCase())) out[k] = (s[0] ?? 'a') + (/^([aeio]|u(?!ni|se|sa))/i.test(out[next]!) ? 'n' : '') })
  return out.join('')
}

/** The function that `own()` calls, with what it already said kept. */
export type Turner = (words: Words) => (lang: string, key: string, said: string) => string
export function turner(words: Words): (lang: string, key: string, said: string) => string {
  const kept = new Map<string, string>()
  return (lang, key, said) => {
    if (!GENDERS[lang] && lang !== 'en' && !ONE_FORM.has(lang)) return said
    const id = `${lang}\n${key}\n${said}`
    let v = kept.get(id)
    if (v === undefined) kept.set(id, v = say(words, lang, key, said) ?? said)
    return v
  }
}
