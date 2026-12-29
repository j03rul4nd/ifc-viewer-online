// A day, a range, hours, a turn or a time of the day at a place of a sentence,
// in one language (./say.ts has its words). Pure: it says what it saw and how
// sure it is. What is done with it is decided in ./understand.ts.

import { weekFrom, weekStart, WEEKS } from './weeks'
import type { Every } from '../work/extra'
import { addDays, dayNumber } from '../work/work-all'
import { AFTER, PACKS, type Pack, type Which } from './say'

/** Why it was seen and not taken: the day is not in the calendar, it is over, it could be several, it is a time of the day, or a turn that cannot be kept. */
export type Why = 'none' | 'past' | 'which' | 'time' | 'turn'
export interface Days { day: string; from?: string }
export interface Hit {
  at: number; to: number; /** The words that are said again: without the little ones before. */ word: number
  kind: 'day' | 'every' | 'hours' | 'time' | 'high' | 'me'
  days?: Days; every?: Every; hours?: number; /** They were said in days of work. */ inDays?: boolean
  /** Taken; asked, because it could be another thing; or said and nothing more. */ how: 'take' | 'ask' | 'say'; why?: Why; choices?: readonly Days[]
  /** Its words stay in the title. */ stay?: boolean; /** Only where nothing goes on after it. */ edge?: boolean
  /** A weekday alone, without "on". */ plain?: boolean; until?: boolean
  /** It is not the day that was written: which words made it so. */ made?: boolean
  /** A short name, "mar", "Do": where it stands, if it has its dot, and if it is a word too. */ loose?: Loose
  /** "Tomorrow morning": how the morning is said when the day is gone, and where it was. */ half?: { leaves: string; at: number }
}
/** Days of work, and "and a half" after them. Eight hours each, as half a day is four: always asked. */
const WORK_DAYS: Record<string, readonly [string, string]> = {
  es: ['dias?|jornadas?', ' y medi[oa]'], ca: ['dies|dia|jornad(?:a|es)', ' i mi(?:g|tja)'], en: ['days?|working days?', ' and a half'], fr: ['jours?|journees?', ' et demie?'], de: ['tagen?|tage?|arbeitstagen?|arbeitstage?', ' und ein halber'],
  it: ['giorn[oi]|giornat[ae]', ' e mezz[oa]'], pt: ['dias?|jornadas?', ' e mei[oa]'], ja: ['日間', '半'], zh: ['天', '半'], th: ['วัน', 'ครึ่ง'],
}
export const DAY_HOURS = 8
export interface Loose { at: number; dot: boolean; also: boolean }
interface Atom { to: number; /** Where the day itself begins: "día 31". */ at?: number; day?: string; none?: boolean; past?: boolean; wd?: boolean; plain?: boolean; lone?: boolean; edge?: boolean; choices?: readonly Days[]; dm?: readonly [number, number]; made?: boolean; loose?: Loose }
type Got = { to: number; g: (k: string) => string | undefined }

const fold1 = (c: string): string => { const k = c.charCodeAt(0), x = k >= 0xff01 && k <= 0xff5e ? String.fromCharCode(k - 0xfee0) : c; return /[’‘´`]/.test(x) ? "'" : /[–—〜～−]/.test(x) ? '-' : /[\s\u00a0]/.test(x) ? ' ' : (x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').toLowerCase()[0] ?? x) }
/** Without accents and small, letter for letter: what is found in it is at the same place in what was written. */
export const flat = (s: string): string => { let out = ''; for (let k = 0; k < s.length; k++) out += fold1(s[k]); return out }

const WORD = /[\p{Script=Latin}\p{N}]/u, END = '(?![\\p{Script=Latin}\\p{N}])'
const long = (l: readonly string[]): string => [...l].filter(Boolean).sort((a, b) => b.length - a.length).join('|')
interface Tools { p: Pack; week: Map<string, number>; loose: Map<string, number>; lone: ReadonlySet<string>; also: ReadonlySet<string>; num: Map<string, number>; month: Array<readonly [RegExp, number]>; get: (src: string, k: number, o?: { open?: boolean; loose?: boolean; digits?: boolean }) => Got | null }
/** Getting the words of a language ready is slow, and a line asks for them with each letter. */
function toolsOf(lang: string): (text: string) => Tools {
  const p = PACKS[lang], cache = new Map<string, RegExp>(), split = (s: string | undefined): Array<[string, number]> => (s ?? '').split(',').flatMap((x, k) => x.split('|').filter(Boolean).map((w): [string, number] => [w, k]))
  const week = new Map([...split(p.week), ...split(p.lone)]), loose = new Map(split(p.loose)), num = new Map(p.numbers.split(',').flatMap((x) => { const [w, n] = [x.slice(0, x.lastIndexOf(' ')), x.slice(x.lastIndexOf(' ') + 1)]; return w.split('|').map((y): [string, number] => [y, Number(n)]) }))
  const W = long([...week.keys()]), L = long([...loose.keys()]), M = long(split(p.months).map(([w]) => w)), words = long([...num.keys()]), some = long([...num].filter(([, n]) => n > 1).map(([w]) => w))
  const base = { p, week, loose, lone: new Set(split(p.lone).map(([w]) => w)), also: new Set(split(p.also).map(([w]) => w)), num, month: split(p.months).map(([w, k]) => [new RegExp(`^(?:${w})$`, 'u'), k] as const) }
  const compile = (src: string, o: { open?: boolean; loose?: boolean; digits?: boolean }): RegExp => {
    let n = 0
    const full = src.replace(/<([WMDYN])>/g, (_, k: string) => `(?<${k.toLowerCase()}${n++}>${k === 'W' ? (o.loose ? L : W) : k === 'M' ? M : k === 'D' ? '\\d{1,2}' : k === 'Y' ? '\\d{4}' : `\\d{1,3}(?:[.,]\\d{1,2})?|${o.digits ? some : words}`})`)
    return new RegExp(`(?:${full})${o.open || AFTER[lang] || lang === 'th' ? '' : END}`, 'uy')
  }
  return (text) => ({ ...base, get: (src, k, o = {}) => {
    if (!src || (o.loose && !L)) return null
    const key = `${o.open ? 1 : 0}${o.loose ? 1 : 0}${o.digits ? 1 : 0}${src}`; let re = cache.get(key); if (!re) cache.set(key, re = compile(src, o))
    re.lastIndex = k; const m = re.exec(text); if (!m || (!o.open && WORD.test(m[0].slice(-1)) && WORD.test(text[k + m[0].length] ?? ''))) return null
    return { to: k + m[0].length, g: (x) => { for (const [name, v] of Object.entries(m.groups ?? {})) if (name.startsWith(x) && v !== undefined) return v; return undefined } }
  } })
}
const GLUE = 'vormittag|nachmittag|morgen|abend|mittag|nacht|fruh'
const ready = new Map<string, (text: string) => Tools>()
const weekdayOf = (d: string): number => (dayNumber(d) + 3) % 7
const iso = (y: number, m: number, d: number): string => { const x = new Date(Date.UTC(y, m, d)); return d > 0 && x.getUTCMonth() === m && x.getUTCDate() === d ? x.toISOString().slice(0, 10) : '' }

export function reader(raw: string, lang: string, today: string): (k: number) => Hit | null {
  let make = ready.get(lang); if (!make) ready.set(lang, make = toolsOf(lang))
  const text = flat(raw), t = make(text), { p, get } = t, year = Number(today.slice(0, 4)), after = AFTER[lang], swap = lang === 'ja' || lang === 'zh'
  const count = (s: string | undefined): number => (s === undefined ? 0 : t.num.get(s) ?? Number(s.replace(',', '.')))
  const monthOf = (s: string | undefined): number => (s === undefined ? -1 : t.month.find(([re]) => re.test(s))?.[1] ?? -1)
  /** The first time that weekday comes. Said on a monday, "monday" is the next one. */
  const coming = (w: number, which: Which): string => { const n = weekdayOf(today), first = (w - n + 7) % 7 || 7; return addDays(today, which === 'next' ? w - n + 7 : which === 'after' ? w - n + 14 : which === 'this' ? w - n : which === 'over' ? first + 7 : first) }
  /** "3/1" written in December is of January; "20/12" on the 27th was last week. */
  const dated = (d: number, m: number, y?: number): { day?: string; none?: boolean } => {
    const fits = (x: number): string => iso(x, m, d), of = y ? (y < 100 ? 2000 + y : y > 2400 ? y - 543 : y) : year, at = fits(of); if (y) return at ? { day: at } : { none: true }
    const from = addDays(today, -60), next = !at || at < from ? fits(year + 1) : at
    return next && next >= from ? { day: next } : { none: true }
  }
  const nth = (d: number): string => { for (let k = 0, m = Number(today.slice(5, 7)) - 1; k < 12; k++) { const at = iso(year + Math.floor((m + k) / 12), (m + k) % 12, d); if (at && at >= today) return at } return '' }
  const last = (m: number, y: number): string => new Date(Date.UTC(y, m + 1, 0)).toISOString().slice(0, 10)

  /** A day of the calendar: "4/1", "4 de enero", "January 4". */
  const date = (k: number): Atom | null => {
    const full = /(\d{4})-(\d{2})-(\d{2})(?!\d)/uy; full.lastIndex = k; const f = full.exec(text)
    if (f) { const day = iso(Number(f[1]), Number(f[2]) - 1, Number(f[3])); return { to: k + f[0].length, ...(day ? { day } : { none: true }) } }
    for (const src of p.dated) {
      const m = get(src, k), mm = monthOf(m?.g('m')); if (!m || mm < 0) continue
      // "2 may be late", "3 march to the gate": in English a month has its big letter.
      if (lang === 'en' && /^(?:may|march)$/.test(m.g('m')!) && !/[MA]/.test(raw.slice(k, m.to))) continue
      const d = Number(m.g('d')); if (d > 31 && !m.g('y') && d > 39) continue
      return { to: m.to, dm: [d, mm], ...dated(d, mm, m.g('y') ? Number(m.g('y')) : undefined) }
    }
    const re = lang === 'de' ? /(\d{1,2})(?:\/|\.)(\d{1,2})(?:(?:\/|\.)(\d{4}|\d{2})(?!\d)|\.(?!\d)|(?![\d.,/]\d))/uy : /(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?(?![\d/"”]|[.,]\d)/uy; re.lastIndex = k; const s = re.exec(text)
    if (!s || WORD.test(text[k + s[0].length] ?? '')) return null
    // "4.1" is a chapter: a day has a dot behind, its year, or "am" before (see `led`).
    if (lang === 'de' && !s[0].includes('/') && !s[3] && !s[0].endsWith('.') && !/(?:am|bis|vom|zum|vor|ab|den|dem) $/.test(text.slice(0, k))) return null
    const [d, m] = swap ? [Number(s[2]), Number(s[1])] : [Number(s[1]), Number(s[2])], to = k + s[0].length, y = s[3] ? Number(s[3]) : undefined
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) return { to, dm: [d, m - 1], ...dated(d, m - 1, y) }
    // Written the other way round, as in America: it is asked.
    const turned = d >= 1 && d <= 12 && m >= 13 && m <= 31 ? dated(m, d - 1, y).day : undefined
    return turned ? { to, choices: [{ day: turned }] } : null
  }
  const wk = WEEKS[lang], weekAt = (m: Got): string => (m.g('y') ? weekStart(Number(m.g('d')), Number(m.g('y'))) : weekFrom(Number(m.g('d')), today))
  const atom = (k: number, led = false): Atom | null => {
    const all: Atom[] = [], add = (m: Got | null, day: string, more: Partial<Atom> = {}): void => { if (m) all.push({ to: m.to, day, ...more }) }
    const d = date(k) ?? ((m) => { const x = m && date(m.to); return x && { ...x, at: m.to } })(get('(?:dia|giorno) ', k, { open: true })); if (d) all.push(d)
    for (const [src, which] of p.which) {
      const m = get(src, k), w = m?.g('w'); if (!m || !w) continue
      const simple = src === '<W>' || /^<W>\(\?/.test(src)
      add(m, coming(t.week.get(w)!, which), { wd: true, plain: simple && which === 'come', lone: t.lone.has(w) })
    }
    // "KW 2 Montag", "monday of week 2".
    for (const src of [`${wk.n}(?:[ /]<Y>)?,? (?:am |on |le |il )?<W>`, `<W>${wk.of}${wk.n}(?:[ /]<Y>)?`]) { const m = get(src, k), w = m && t.week.get(m.g('w') ?? ''), at = m && weekAt(m); if (m && w !== undefined && w !== null) all.push({ to: m.to, ...(at ? { day: addDays(at, w) } : { none: true }) }) }
    const dot = get('<W>\\.', k, { loose: true, open: true }), short = dot ?? get('<W>', k, { loose: true }); if (short) add(short, coming(t.loose.get(short.g('w')!)!, 'come'), { wd: true, loose: { at: k, dot: !!dot, also: t.also.has(short.g('w')!) } })
    // "Freitagabend" is one word.
    if (lang === 'de') { const m = get(`<W>(?=${GLUE})`, k, { open: true }); if (m) add(m, coming(t.week.get(m.g('w')!)!, 'come'), { wd: true, plain: true }) }
    const before = /(\S+) $/.exec(text.slice(0, k))?.[1] ?? ''
    add(get(p.today, k), today); if (!(p.morning && new RegExp(`^(?:${p.morning})$`, 'u').test(before))) add(get(p.tomorrow, k), addDays(today, 1)); add(get(p.after, k), addDays(today, 2))
    p.in.forEach((src, u) => { const m = get(src, k), n = count(m?.g('n')); if (!m || !n || n % 1) return; if (u < 2) add(m, addDays(today, u ? n * 7 : n)); else { const [y, mm, dd] = today.split('-').map(Number), at = y * 12 + mm - 1 + n, end = last(at % 12, Math.floor(at / 12)); add(m, [iso(Math.floor(at / 12), at % 12, dd), end].find(Boolean)!) } })
    for (const src of p.end) { const m = get(src, k); if (!m) continue; const mm = monthOf(m.g('m')), now = Number(today.slice(5, 7)) - 1, y = m.g('y') ? Number(m.g('y')) : mm >= 0 && mm < now ? year + 1 : year; add(m, last(mm >= 0 ? mm : now, y), { made: true }) }
    for (const [src, unit, plus] of p.ends) {
      const m = get(src, k); if (!m) continue
      const now = Number(today.slice(5, 7)) - 1 + plus, y = m.g('y') ? Number(m.g('y')) : year + plus, fri = addDays(today, 4 - weekdayOf(today) + plus * 7)
      const day = unit === 'year' ? iso(y, 11, 31) : unit === 'month' ? last(now % 12, year + Math.floor(now / 12)) : fri < today ? addDays(fri, 7) : fri; if (day >= today) add(m, day, { made: true })
    }
    for (const src of p.nth) { const m = get(src, k), n = Number(m?.g('d')); if (m && n >= 1 && n <= 31 && (lang !== 'de' || led)) add(m, nth(n), { edge: true }) }
    let best = all.sort((a, b) => b.to - a.to)[0]; if (!best) return null
    // "Monday 4 January", "tomorrow monday": one day said twice. If they do not agree, nobody is chosen.
    if (best.wd || best.day === today || best.day === addDays(today, 1)) {
      const gap = /^(?:, ?| )(?:(?:den |the |le |el dia |dia |dia |de |il )(?=\d))?/u.exec(text.slice(best.to)), at = gap ? best.to + gap[0].length : -1, more: Atom | null = !gap ? null : (date(at) ?? (best.wd ? null : ((): Atom | null => { const m = get('<W>', at); return m ? { to: m.to, wd: true, day: coming(t.week.get(m.g('w')!)!, 'come') } : null })()))
      if (more && (more.none || more.day)) {
        if (more.none) return { ...more }
        const same = best.wd ? weekdayOf(more.day!) === weekdayOf(best.day!) : more.wd ? weekdayOf(more.day!) === weekdayOf(best.day!) : more.day === best.day
        if (same) return { to: more.to, day: best.wd ? more.day : best.day, dm: more.dm }
        if (best.wd && more.dm) return { to: more.to, choices: [{ day: more.day! }] }
      }
      const bare = best.wd && /^ (\d{1,2})(?![\d/.,:]?\d)/u.exec(text.slice(best.to)), n = bare ? nth(Number(bare[1])) : ''
      if (bare && n && weekdayOf(n) === weekdayOf(best.day!) && !WORD.test(text[best.to + bare[0].length] ?? '')) best = { to: best.to + bare[0].length, day: n }
    }
    return best
  }
  const isWeekend = (d: string): boolean => weekdayOf(d) > 4
  /** "Before thursday": the last day on which there is still time. Before a monday, the friday if it is still to come. */
  const dayBefore = (d: string): string => { let x = addDays(d, -1); while (isWeekend(x)) x = addDays(x, -1); return x >= today ? x : d > today ? today : '' }
  const hit = (at: number, a: Atom, more: Partial<Hit> = {}): Hit => ({ at, to: a.to, word: at, kind: 'day', ...(a.none ? { how: 'say' as const, why: 'none' as const, stay: true } : a.choices ? { how: 'ask' as const, choices: a.choices, stay: true } : { how: 'take' as const, days: { day: a.day! } }), ...(a.edge ? { edge: true } : {}), ...(a.lone ? { edge: true } : {}), ...(a.made ? { made: true } : {}), ...(a.loose ? { loose: a.loose } : {}), ...more, ...(a.at ? { word: a.at } : {}) })
  const bareAt = (k: number): { to: number; n: number } | null => { const m = /^(\d{1,2})(?:\.(?!\d)|er|st|nd|rd|th|日|号)?(?![\d/.,:]\d|\p{Script=Latin}|\d)/u.exec(text.slice(k)), n = Number(m?.[1]); return m && n >= 1 && n <= 31 ? { to: k + m[0].length, n } : null }

  const range = (k: number): Hit | null => {
    for (const [open, conn] of p.range) {
      const o = open ? get(open, k, { open: true }) : null; if (open && !o) continue
      const j = o?.to ?? k, led = j > k, a = atom(j, true), b1 = a && (a.dm || a.wd) ? null : bareAt(j), c = get(conn, a && (a.dm || a.wd) ? a.to : b1?.to ?? -1, { open: true }); if (!c || (!b1 && !(a?.dm || a?.wd))) continue
      const z = atom(c.to, true), b2 = z && (z.dm || z.wd) ? null : bareAt(c.to), tail = (to: number): number => { const m = after && get(after.range, to, { open: true }); return m ? m.to : to }
      let from = a?.day, day = z?.dm || z?.wd ? z.day : undefined, to = z?.dm || z?.wd ? z.to : b2?.to ?? 0, none = !!(a?.none || (z?.none && z.dm))
      if (!to) continue
      if (z?.wd && !a?.wd) continue
      if (b1 && z?.dm) { from = z.day && [0, 1].map((n) => { const [y, m] = z.day!.split('-').map(Number); return iso(m - n < 1 ? y - 1 : y, (m - 1 - n + 12) % 12, b1.n) }).find((x) => x && x <= z.day!); none ||= !from }
      else if (b2 && a?.dm) { if (!led && lang !== 'en' && !swap) continue; const [y, m] = (a.day ?? today).split('-').map(Number); day = [0, 1].map((n) => iso(m - 1 + n > 11 ? y + 1 : y, (m - 1 + n) % 12, b2.n)).find((x) => x && x >= (a.day ?? '')); none ||= !day }
      else if (b1 && b2) {
        // "Del 4 al 8": it could be pillars. With "de" or without anything, it is not even asked.
        if (!led || !/^(?:del|du|vom|dal|do) /.test(text.slice(k)) || b2.n <= b1.n) continue
        const f = nth(b1.n), e = f && addDays(f, b2.n - b1.n); return f ? { at: k, to: b2.to, word: k, kind: 'day', how: 'ask', stay: true, edge: true, choices: [{ day: e, from: f }] } : null
      } else if (a?.wd && z?.wd) { day = addDays(from!, (weekdayOf(z.day!) - weekdayOf(from!) + 7) % 7) }
      if (none || !from || !day || day < from) return { at: k, to, word: j, kind: 'day', how: 'say', why: 'none', stay: true }
      // From monday to friday is also "every day".
      const all = !!a?.wd && weekdayOf(from) === 0 && weekdayOf(day) === 4
      return { at: k, to: tail(to), word: k, kind: 'day', ...(all ? { how: 'ask' as const, stay: true, choices: [{ day, from }] } : { how: 'take' as const, days: { day, from } }) }
    }
    return null
  }
  const halfAt = (k: number): { to: number; leaves: string } | null => { for (const [src, leaves] of p.half) { const m = get(`${lang === 'ja' ? '' : lang === 'th' || lang === 'de' ? ' ?' : ' '}(?:${src})`, k); if (m) return { to: m.to, leaves } } return null }
  const withHalf = (h: Hit | null): Hit | null => { const m = h && h.how === 'take' && h.days && !h.days.from && !h.stay ? halfAt(h.to) : null; if (!h || !m) return h; return /^'s /.test(text.slice(m.to)) ? { ...h, how: 'ask', stay: true, choices: [h.days!], days: undefined } : { ...h, to: m.to, half: { leaves: m.leaves, at: h.to } } }
  const day = (k: number): Hit | null => {
    const r = range(k); if (r) return r
    const b = get(p.before, k, { open: true }), e = b && atom(k); if (e?.made) return hit(k, e)
    const x = b && atom(b.to, true)
    if (b && x?.made) return hit(k, x)
    // "Before friday noon" is still the friday.
    const till = b && x?.day ? halfAt(x.to) : null; if (till) return { ...hit(k, x!), to: till.to, how: 'ask', stay: true, days: undefined, choices: [{ day: x!.day! }] }
    if (b && x) { const d = x.day && dayBefore(x.day); return x.day ? (d ? { ...hit(k, x), days: { day: d }, made: true, word: k } : { ...hit(k, x), how: 'say', days: undefined, why: 'past', stay: true }) : hit(k, x, { word: b.to }) }
    const f = get(p.from, k, { open: true }), y = f && f.to > k && atom(f.to, true); if (y && y.day) return { ...hit(k, y), how: 'ask', stay: true, days: undefined, choices: [{ day: y.day }] }
    const u = get(p.until, k, { open: true }), w = u && u.to > k && atom(u.to, true); if (u && w) return hit(k, w, { until: true, word: u.to })
    const on = get(p.on, k, { open: true }), z = (on && on.to > k ? atom(on.to, true) : null), a = atom(k), best = z && (!a || z.to >= a.to) ? hit(k, z, { word: on!.to }) : a ? hit(k, a, a.plain ? { plain: true } : {}) : null
    if (best && after && !(best.days && halfAt(best.to))) {
      const n = best.to, had = get(after.before, n, { open: true }), d = had && best.days && (best.made ? best.days.day : dayBefore(best.days.day))
      if (had) return d ? { ...best, to: had.to, days: { day: d }, made: true } : { ...best, ...(best.days ? { how: 'say' as const, why: 'past' as const, stay: true, days: undefined } : {}) }
      if (get(after.of, n, { open: true }) || get(after.from, n, { open: true })) return best.days ? { ...best, how: 'ask', stay: true, choices: [best.days], days: undefined } : best
      const s = get(after.on, n, { open: true }); return s && best.how === 'take' ? { ...best, to: s.to } : best
    }
    // "Drawings for monday's meeting".
    if (best?.days && /^'s /.test(text.slice(best.to))) return { ...best, how: 'ask', stay: true, choices: [best.days], days: undefined }
    if (best) return best
    // "El 15": a day, or the flat number 15.
    const n = on && on.to > k && on.to - k > 1 && lang !== 'de' ? bareAt(on.to) : null, m = n && nth(n.n)
    if (n && m && lang !== 'en' && /^(?:para el|per al|pour le|per il|para o|el|le|il)$/.test(text.slice(k, on!.to).trim())) return { at: k, to: n.to, word: k, kind: 'day', how: 'ask', stay: true, edge: true, choices: [{ day: m }] }
    const say = (src: string, why: Why, choices?: Days[]): Hit | null => { const v = get(src, k); return v && v.to > k ? { at: k, to: v.to, word: k, kind: 'day', how: choices?.length ? 'ask' : 'say', why, stay: true, ...(choices?.length ? { choices } : {}) } : null }
    const mon = addDays(today, 7 - weekdayOf(today)), fri = addDays(today, 4 - weekdayOf(today))
    const byN = (): Hit | null => {
      const m = get(`${wk.n}(?:/<Y>)?`, k); if (!m) return null
      const from = weekAt(m), more = /^ ?(?:-|bis|a|to|au|al|ate) ?(?:kw ?)?(\d{1,2})(?![\d\p{Script=Latin}])/u.exec(text.slice(m.to)), end = more && from ? addDays(from, (Number(more[1]) - Number(m.g('d'))) * 7) : from, to = m.to + (more?.[0].length ?? 0), base = { at: k, to, word: k, kind: 'day' as const, stay: true }
      return !from || end < from ? { ...base, how: 'say', why: 'none' } : addDays(end, 6) < today ? { ...base, how: 'say', why: 'past' } : { ...base, how: 'ask', why: 'which', choices: more ? [{ day: addDays(end, 4), from }] : [{ day: from }, { day: addDays(from, 4) }].filter((x) => x.day >= today) }
    }
    return byN() ?? say(wk.after, 'which', [{ day: addDays(mon, 7) }, { day: addDays(mon, 11) }]) ?? say(p.past, 'past') ?? say(p.nextWeek, 'which', [{ day: mon }, { day: addDays(mon, 4) }]) ?? say(p.thisWeek, 'which', fri >= today ? [{ day: fri }] : []) ?? say(p.vague, 'which') ?? (() => { const v = get(p.part, k); return v ? { at: k, to: v.to, word: k, kind: 'day' as const, how: 'take' as const, stay: true, days: { day: today } } : null })()
  }
  const every = (k: number): Hit | null => {
    const one = (m: Got, e: Every, d?: string): Hit => ({ at: k, to: m.to, word: k, kind: 'every', how: 'take', every: e, ...(d ? { days: { day: d } } : {}) }), odd = (to: number): Hit => ({ at: k, to, word: k, kind: 'every', how: 'say', why: 'turn', stay: true })
    // The same day of the week, one week yes and one no: in Spanish and in French it is called "every 15 days".
    const two = get(p.every.two, k), its = two?.g('w') ? t.week.get(two.g('w')!) : undefined
    // "Alle zwei Wochen dienstags": the day of the week goes with it, and is not a turn of its own.
    const led = (to: number): { to: number; w: number } | null => { const m = [...p.every.on, '<W>s?'].map((x) => get(`,? ?(?:am |on |le |el |il )?(?:${x})`, to)).filter((x): x is Got => !!x && x.g('w') !== undefined).sort((a, b) => b.to - a.to)[0], w = m && t.week.get(m.g('w')!); return m && w !== undefined ? { to: m.to, w } : null }
    const its2 = two && its === undefined ? led(two.to) : null
    if (two && its2) return one({ ...two, to: its2.to }, '2weeks', addDays(today, (its2.w - weekdayOf(today) + 7) % 7))
    if (two) return { ...one(two, '2weeks', its === undefined ? undefined : addDays(today, (its - weekdayOf(today) + 7) % 7)), ...(/^[a-z]+$/.test(text.slice(k, two.to)) ? { plain: true } : {}) }
    const o = get(p.every.odd, k); if (o) return odd(led(o.to)?.to ?? o.to)
    const mo = p.every.monthOn ? get(p.every.monthOn, k) : null, n = Number(mo?.g('d')); if (mo && n >= 1 && n <= 31) return one(mo, 'month', nth(n))
    for (const src of [...p.every.on, ...(lang === 'de' ? [`jeden <W>(?=${GLUE})`] : [])]) {
      const m = get(src, k, { open: src.endsWith(`${GLUE})`) }); if (!m) continue
      const said = m.g('w') ?? '', w = t.week.get(said) ?? [...t.week].find(([x]) => x.length > 3 && text.slice(k, m.to).includes(x))?.[1]; if (w === undefined) continue
      // Every monday and thursday: a task comes back once a week, and it is not chosen which.
      const second = get(p.every.and, m.to); if (second) return odd(second.to)
      const turn = get(` ?(?:${p.every.two})`, m.to), other = turn ? null : get(` ?(?:${p.every.odd})`, m.to); if (other) return odd(other.to); if (turn) return one(turn, '2weeks', addDays(today, (w - weekdayOf(today) + 7) % 7))
      return one(m, 'week', addDays(today, (w - weekdayOf(today) + 7) % 7))
    }
    // "Weekly report" is a name; "report weekly" is how often.
    for (const e of ['day', 'week', 'month'] as const) { const m = get(p.every[e], k); if (m) return { ...one(m, e), ...(/^[a-z]+$/.test(text.slice(k, m.to)) ? { plain: true } : {}) } }
    const m = get(p.every.morning, k); return m ? { ...one(m, 'day'), how: 'ask', stay: true } : null
  }
  const hours = (k: number): Hit | null => {
    const of = (m: { to: number }, h: number, more: Partial<Hit> = {}): Hit => ({ at: k, to: m.to, word: k, kind: 'hours', how: 'take', hours: Math.round(h * 100) / 100, ...more })
    for (const [src, h] of p.fixed) { const m = get(src, k); if (m) return of(m, h) }
    const half = get(p.andHalf, k); if (half) return of(half, count(half.g('n')) + 0.5)
    const both = /^(\d{1,2})(?: ?h ?([0-5]\d)(?: ?min)?|:([0-5]\d) ?h)(?![\d\p{Script=Latin}])/u.exec(text.slice(k))
    // "2h30" is what it takes; "15h30" is a time of the day.
    if (both) { const m = { to: k + both[0].length }, h = Number(both[1]) + Number(both[2] ?? both[3]) / 60; return Number(both[1]) > 5 ? { at: k, to: m.to, word: k, kind: 'time', how: 'say', why: 'time', stay: true } : of(m, h) }
    // "1 ½ Std.", "½ h".
    const bit = /^(?:(\d{1,2}) ?)?([½¼¾])/u.exec(text.slice(k)), unit = bit && get(` ?(?:${p.hours})`, k + bit[0].length); if (bit && unit) return of(unit, Number(bit[1] ?? 0) + { '½': 0.5, '¼': 0.25, '¾': 0.75 }[bit[2] as '½'])
    const m = get(`<N> ?(?:${p.hours})`, k); if (m) { const h = count(m.g('n')); return h > 0 && h <= 999 ? of(m, h) : null }
    const min = get(`<N> ?(?:${p.minutes})`, k); if (min) { const h = count(min.g('n')) / 60; return h > 0 ? of(min, h) : null }
    const [unit1, more] = WORK_DAYS[lang] ?? WORK_DAYS.en, wd = get(`<N> ?(?:${unit1})(?<h>${more})?`, k)
    if (wd) { const n = count(wd.g('n')) + (wd.g('h') ? 0.5 : 0); return n > 0 && n <= 60 ? of(wd, n * DAY_HOURS, { how: 'ask', stay: true, inDays: true }) : null }
    const d = get(p.halfDay, k); return d ? of(d, 4, { how: 'ask', stay: true }) : null
  }
  const time = (k: number): Hit | null => {
    for (const src of p.time) {
      const m = get(src, k, { digits: true }); if (!m) continue
      const n = m.g('n'); if (n && count(n) > 24 && !/min/.test(text.slice(k, m.to))) continue
      // "As 3 portas" is not "às 3": there the accent is the word.
      if (lang === 'pt' && /^as /.test(text.slice(k)) && !/^[àÀ]/.test(raw.slice(k)) && !/h/.test(text.slice(k, m.to))) continue
      return { at: k, to: m.to, word: k, kind: 'time', how: 'say', why: 'time', stay: true }
    }
    const c = /^\d{1,2}:[0-5]\d(?![\d\p{Script=Latin}])/u.exec(text.slice(k)); return c ? { at: k, to: k + c[0].length, word: k, kind: 'time', how: 'say', why: 'time', stay: true } : null
  }
  /** "毎週金曜日の会議", "3小时的": there it is part of a name, and "に" goes with the words before it. */
  const part = (h: Hit | null): Hit | null => { if (!h || !after || h.how !== 'take') return h; const c = text[h.to]; return h.kind === 'hours' && c !== 'で' && (c === 'の' || c === '的') ? h : c === 'の' || c === '的' || c === 'で' ? { ...h, how: 'ask', stay: true } : c === 'に' ? { ...h, to: h.to + 1 } : h }
  return (k) => {
    const c = text[k], prev = text[k - 1] ?? ''
    if (c === ' ' || (WORD.test(c) && (WORD.test(prev) || (/\d/.test(c) && /[.,/:-]/.test(prev) && WORD.test(text[k - 2] ?? ''))))) return null
    const e = part(withHalf(every(k))), all = [withHalf(day(k)), part(hours(k)), time(k)].filter((x): x is Hit => !!x).sort((a, b) => b.to - a.to)[0]
    if (e && (!all || e.to >= all.to)) return e
    if (all) return all
    const word = (src: string, kind: 'me' | 'high'): Hit | null => { const m = get(src, k); return m ? { at: k, to: m.to, word: k, kind, how: 'take' } : null }
    return word(p.me, 'me') ?? word(p.urgent, 'high')
  }
}
/** Of the names of this language, the words that make a day part of a name: "of", "del". */
export const ofWords = (lang: string): ReadonlySet<string> => new Set(PACKS[lang].of.split(' ').filter(Boolean))
