// A line as a person says it: "Tomorrow check the slab, Ana, 3 h". The day, who,
// the hours, the project and what comes back are read wherever they stand, taken
// out of the title and shown apart. Pure. What is not sure stays in the title and
// is asked, and what was seen and cannot be taken is said: nothing written goes
// away in silence (docs/WORK_FAST.md, "N. Work").

import { localDate } from '../../site/local-date'
import type { Every } from '../work/extra'
import { parseQuick, type Person } from '../work/model'
import { ME } from '../work/work-all'
import { PACKS } from './say'
import { weighDay, weighHours } from './unsure'
import { flat, ofWords, reader, type Days, type Hit, type Why } from './when'

export type { Why }
export type Part = { id: string; kind: 'who'; who: string } | { id: string; kind: 'day'; day: string; /** Its first day, when it said two. */ start?: string; /** The words, when the day is worked out from them: "before thursday". */ made?: string } | { id: string; kind: 'project'; project: string } | { id: string; kind: 'label'; label: string } | { id: string; kind: 'hours'; hours: number; /** The days it said, at eight hours each. */ inDays?: string } | { id: string; kind: 'high' } | { id: string; kind: 'every'; every: Every; /** Its first turn, when it said one. */ day?: string; /** As it was written. */ said: string }
export interface Note { why: Why; /** As it was written. */ said: string }
export interface Understood {
  title: string; parts: Part[]
  /** What it could be, to be asked and never taken: pressed, its `id` goes in `picks`. */ asks: Part[]
  /** What was seen and is not taken, with why. It stays in the title. */ notes: Note[]
  /** The line gives this to somebody that nobody knows here yet: to be asked too. */ newcomer?: string
  /** What the line says something of, understood or not: nothing usual is offered over it. */ wrote: ReadonlySet<Part['kind']>
}
export interface Around { people: readonly Person[]; projects: ReadonlyArray<{ id: string; name: string }>; locale: string; now?: Date; /** Parts that were taken off: they are words again. */ off?: ReadonlySet<string>; /** What was asked and was yes. */ picks?: ReadonlySet<string>; /** Hours that were asked about, and are what it takes. */ takes?: number }

/** After these the name is what it is about, and not who does it: "call Ana", "llamar a Ana", "planos para Ana". */
const ABOUT = new Set('a al to with for of from about by con para de del sin sobre amb per dels avec pour chez du des sans mit fur von vom ohne bei an zu di da do dal com ao sem em los'.split(' '))
/** "Measure the ramp for Ana": she does it, or it is made for her. It is asked. */
const FOR = new Set('for para per pour fur pro'.split(' '))
/** "Call Ana", "ask Ana": the same without a little word. */
const CALL = new Set('call phone ring ask tell email mail remind thank meet appeler rappeler prevenir contacter relancer chiamare avvisare sentire ligar avisar contactar trucar anrufen fragen'.split(' '))
/** "The minutes are made by Rosa": she does it, and the sentence needs her name. */
const DOES = new Set('hace hara lleva prepara trae viene va revisa fa fara porta does makes brings macht bringt pruft fait prepare apporte vient porta faz traz leva'.split(' '))
export const isAbout = (word: string): boolean => ABOUT.has(flat(word))
const IN = new Set('in en at im a em no na dans sur on al nel nella bei'.split(' ')), THE = new Set('la el en na l les il lo o a the die der das le un una unes the los las i gli'.split(' '))
/** "Sant Jordi 8", "calle Mar": a street, and nobody. */
const PLACE = new Set('sant san santa santo sankt saint sainte sao calle carrer rua rue via street road avenida avinguda avenue plaza placa praca place piazza platz paseo passeig hotel edificio edifici torre bloque building tower'.split(' '))
/** Before some days: they are counted from somewhere, or they come back. */
const NOT_TAKES = new Set('hace desde tras despues antes cada fa des despres abans ago since after before every each last next past depuis apres avant tous toutes chaque dernier derniers prochain prochains y seit nach vor jede jeden alle letzten nachsten da dopo prima ogni ultimi prossimi ha apos ante todos ultimos proximos 每 毎'.split(' '))
/** What begins with a big letter after a day and is a place of the building. */
const THINGS = new Set('planta sotano nivel bloque edificio escalera bano banos cocina garaje cubierta fachada nave floor level basement block building roof garage kitchen etage niveau sous-sol toit halle dach keller geschoss decke wand fenster piano tetto piso cave garagem telhado 检查 确认 施工 会议 楼板 確認 検査 会議 开会 验收 交底 浇筑 安装 打扫'.split(' '))
/** "Meeting 10h" is rather when it is; "drawings 10h" is what they take. */
const EVENT = /(^|\P{L})(reunion|visita|cita|llamada|entrevista|reunio|trucada|meeting|visit|call|appointment|interview|rendez-vous|rdv|visite|appel|besprechung|termin|besuch|sitzung|riunione|appuntamento|sopralluogo|chiamata|reuniao|chamada)(?!\p{L})|会議|打ち合わせ|会议|开会|ประชุม/u
/** Up to this many, "3h" of a meeting is what it takes. */
const SURE = 5
const NAME = /^\p{Lu}[\p{Ll}\p{M}'’]+(?:-\p{Lu}?\p{Ll}+)*$/u, DENSE = /^[\u0e00-\u0e7f\u30a0-\u30ff\u3400-\u9fff]{2,8}$/, GLUED = /[\u0e00-\u0e7f\u3040-\u30ff\u3400-\u9fff]/
const LETTER = /[\p{L}\p{N}\p{M}]/u, STOP = /[,;:.()!?…、。，：·！？】\]]/, AND = /^(?: ?[,&、] ?| (?:y|e|i|et|and|und) |と|和|และ)$/

interface Span { at: number; to: number; kind: Part['kind'] | 'time'; parts: Part[]; asks: Part[]; note?: Note; /** Its words go to the chip. */ goes: boolean; /** What it leaves when it goes: "in the morning". */ leaves?: string; /** Where "for" begins, in "for Ana": it leaves with the name once it is hers. */ from?: number }

export function understand(typed: string, { people, projects, locale, now = new Date(), off = new Set(), picks = new Set(), takes }: Around): Understood {
  const line = typed.normalize('NFC').trim().replace(/\s+/g, ' '), text = flat(line), lang = PACKS[locale.slice(0, 2)] ? locale.slice(0, 2) : 'en', today = localDate(now), of = ofWords(lang)
  const spans: Span[] = [], free = (a: number, b: number): boolean => !spans.some((s) => a < s.to && b > s.at), starts = (k: number): Span | undefined => spans.find((s) => s.at === k)
  const letter = (k: number): boolean => k >= 0 && k < line.length && LETTER.test(line[k]) && !GLUED.test(line[k])
  let unknown = '', signed = 0
  /** The rest of a name that is not of here, when the sentence ends or changes after it. */
  const surname = (k: number): string => { const m = /^((?: [^\s,;:.()]+){1,2})/u.exec(line.slice(k)), l: string[] = []; let to = k; for (const w of m?.[1].trim().split(' ') ?? []) { if (!NAME.test(w) || THINGS.has(flat(w)) || starts(to + 1) || hits.some((h) => h.at === to + 1)) break; l.push(w); to += w.length + 1 } return l.length && ends(to) ? l.join(' ') : '' }

  // ── What has a sign of its own ──
  const sign = /(^| )([@#]\S+|!{1,2}(?= |$))/gu
  for (let m = sign.exec(line); m; m = sign.exec(line)) {
    const at = m.index + m[1].length, word = m[2].replace(/[.,;:]+$/, ''), to = at + word.length, put = (parts: Part[], asks: Part[] = []): void => { spans.push({ at, to, kind: parts[0]?.kind ?? asks[0]?.kind ?? 'who', parts, asks, goes: true }) }
    if (word[0] === '!') put([{ id: 'high', kind: 'high' }])
    else if (word[0] === '#') { const l = parseQuick(`x ${word}`, [], locale, now).labels[0]; if (l) put([{ id: `label:${l}`, kind: 'label', label: l }]) }
    else if (word.length > 2) {
      // "@Sabine Lorenz": both words are her name.
      const all = people.filter((p) => p.name.includes(' ') && text.startsWith(flat(p.name.trim()), at + 1) && !letter(at + 1 + flat(p.name.trim()).length)).sort((a, b) => b.name.length - a.name.length)[0]
      if (all) { const parts: Part[] = [{ id: `who:${all.id}`, kind: 'who', who: all.id }]; spans.push({ at, to: at + 1 + flat(all.name.trim()).length, kind: 'who', parts, asks: [], goes: true }); continue }
      const said = flat(word.slice(1)).replace(/_/g, ' '), exact = people.filter((p) => flat(p.name) === said || p.id === word.slice(1)), some = exact.length ? exact : people.filter((p) => flat(p.name).split(' ').some((_, k, w) => w.slice(k).join(' ').startsWith(said)))
      const l = some.map((p): Part => ({ id: `who:${p.id}`, kind: 'who', who: p.id }))
      if (l.length === 1) put(l); else if (l.length) put([], l); else if (/^@\p{L}{2,}/u.test(word)) { signed = to; unknown = word.slice(1).replace(/_/g, ' '); spans.push({ at, to, kind: 'who', parts: [], asks: [], goes: false }) }
    }
  }

  // ── Names of here, with all their words: before a day is looked for in them ──
  interface Named { at: number; to: number; ids: string[]; kind: 'who' | 'project'; whole: boolean }
  const named: Named[] = [], find = (name: string, ids: string[], kind: Named['kind'], whole: boolean): void => {
    const f = flat(name.normalize('NFC').trim().replace(/\s+/g, ' ')); if (f.length < 2) return
    for (let k = text.indexOf(f); k >= 0; k = text.indexOf(f, k + 1)) if (!(letter(k - 1) && letter(k)) && !(letter(k + f.length) && letter(k + f.length - 1)) && free(k, k + f.length)) named.push({ at: k, to: k + f.length, ids, kind, whole })
  }
  const by = (key: (n: string) => string, l: ReadonlyArray<{ id: string; name: string }>): Map<string, string[]> => { const m = new Map<string, string[]>(); for (const p of l) { const k = key(p.name); if (k) m.set(k, [...new Set([...(m.get(k) ?? []), p.id])]) } return m }
  for (const [n, ids] of by((x) => flat(x.trim()), projects)) find(n, ids, 'project', true)
  const wholes = by((x) => flat(x.trim()), people); for (const [n, ids] of wholes) find(n, ids, 'who', true)
  for (const [n, ids] of by((x) => flat(x.trim().split(/\s+/)[0]), people)) if (!wholes.has(n)) find(n, ids, 'who', false)
  // The longest one, and each letter in one only.
  named.sort((a, b) => b.to - b.at - (a.to - a.at) || Number(b.whole) - Number(a.whole)); const names: Named[] = []
  for (const n of named) if (!names.some((x) => n.at < x.to && n.to > x.at)) names.push(n)
  const big = (k: number): boolean => /^[\p{Lu}\p{Lo}\p{N}]/u.test(line.slice(k))

  // ── Days, hours, turns and times, from left to right ──
  const reads = [reader(line, lang, today), ...(lang === 'en' ? [] : [reader(line, 'en', today)])], hits: Hit[] = []
  for (let k = 0; k < line.length;) {
    const s = starts(k), inside = names.find((n) => n.at <= k && k < n.to && (n.to - n.at > 1) && (text.slice(n.at, n.to).includes(' ') || big(n.at)) && !(lang === 'de'))
    if (s) { k = s.to; continue }
    // "Domingo", "Mar", "Mayo": with a big letter it is the person of here, but not "el domingo" or the first word.
    if (inside && (inside.at > 0 || lang === 'es')) { k = inside.to; continue }
    // English is read in every language, but not its little words.
    const h = reads[0](k) ?? ((x) => (x && (x.kind === 'day' || x.kind === 'every') && x.to - x.at > 4 ? x : null))(reads[1]?.(k) ?? null)
    if (!h || !free(h.at, h.to)) { k++; continue }
    // "3 Mayo", and somebody here is called Mayo.
    const last = /(\p{Lu}\p{L}+)$/u.exec(line.slice(h.at, h.to))?.[1]
    if (h.kind === 'day' && last && lang !== 'de' && lang !== 'en' && !/ de /.test(text.slice(h.at, h.to)) && people.some((p) => p.name.split(/\s+/).includes(last)) && h.at > 0) { h.how = 'ask'; h.stay = true; h.choices = h.days ? [h.days] : []; h.days = undefined }
    hits.push(h); k = Math.max(h.to, k + 1)
  }
  const ends = (k: number): boolean => { const j = line[k] === ' ' ? k + 1 : k; return j >= line.length || STOP.test(line[j]) || line.slice(j, j + 2) === '- ' || hits.some((h) => h.at === j) || !!starts(j) }
  /** Nobody of here, no more words: after it the sentence ends or something else begins. */
  const quiet = (k: number): boolean => ends(k) || names.some((n) => n.at === (line[k] === ' ' ? k + 1 : k) && big(n.at))
  // A short name of a day that is a word here is out before the rest is weighed.
  for (const h of [...hits]) {
    const w = weighDay(h, { line, text, lang, quiet }); if (w === 'word') hits.splice(hits.indexOf(h), 1)
    else if (w === 'ask' && h.how !== 'say') { h.choices ??= h.days ? [h.days] : []; h.how = 'ask'; h.stay = true; h.days = undefined; h.half = undefined }
  }
  const before = (k: number): string => { const j = line[k - 1] === ' ' ? k - 1 : k; if (hits.some((h) => h.to === j) || spans.some((s) => s.to === j)) return ''; return /[^\s,;:.()'"]+$/u.exec(text.slice(0, j))?.[0] ?? '' }
  const day = (d: Days, made?: string): Part => ({ id: `day:${d.day}`, kind: 'day', day: d.day, ...(d.from ? { start: d.from } : {}), ...(made ? { made } : {}) })
  const real = hits.filter((h) => !(h.edge && !quiet(h.to)))
  for (const h of real) {
    const said = line.slice(h.word, h.to), full = line.slice(h.at, h.to).trim(), prev = before(h.at), s: Span = { at: h.at, to: h.to, kind: h.kind === 'me' ? 'who' : h.kind, parts: [], asks: [], goes: !h.stay }, ask = (l: Part[]): void => { s.asks = l; s.goes = false }
    if (h.kind === 'day') {
      const part = h.days && day(h.days, h.made ? full : undefined), nextWord = /^ (\p{L}+)/u.exec(text.slice(h.to))?.[1] ?? ''
      if (h.how === 'say') { if (h.why === 'past' && of.has(prev)) continue; s.note = { why: h.why!, said }; if (h.why === 'which' && of.has(prev)) continue }
      else if (h.how === 'ask') { const l = (h.choices ?? []).map((c) => day(c)); if (/^(?:de|of|di) /.test(`${prev} `) && /^[1-3]\/[1-8]$/.test(said)) continue; ask(l) }
      // "Photos 3 y 4 de enero": two photos, or two days.
      else if (part && /\d (?:y|e|i|et|and|und|o|u|ou|or|oder) $/.test(text.slice(0, h.at)) && /^\d/.test(said)) ask([part])
      // "The meeting of monday", "friday meeting notes", "viernes santo": the day is part of the name.
      else if (part && (of.has(prev) || (lang === 'th' && text.slice(0, h.at).endsWith('ของ')) || (/^[1-9]\/\d/.test(said) && ABOUT.has(prev)))) { if (/^\d\/\d$/.test(said)) continue; ask([part]) }
      else if (part && h.plain && (/^(?:santo|santa|saint|sant)$/.test(nextWord) || of.has(nextWord) || (lang === 'en' && !quiet(h.to)))) ask([part])
      // "The night shift of tomorrow": the night is of what follows.
      else if (part && h.half && h.at > 0 && lang === 'en' && !quiet(h.to) && nextWord && ![ABOUT, IN, THE].some((l) => l.has(nextWord))) ask([part])
      else if (part) s.parts = [part]
    } else if (h.kind === 'hours') {
      // "2 days late", "since 2 days": it is not what it takes.
      if (h.inDays && (!quiet(h.to) || ABOUT.has(prev) || of.has(prev) || IN.has(prev) || NOT_TAKES.has(prev))) continue
      const part: Part = { id: `hours:${h.hours!}`, kind: 'hours', hours: h.hours!, ...(h.inDays ? { inDays: full } : {}) }, small = /^[\p{Script=Latin}]+$/u.test(prev) && (ABOUT.has(prev) || of.has(prev) || IN.has(prev) || prev === 'cada' || prev === 'every')
      const w = h.how === 'take' ? weighHours(h, { line, text, lang, quiet }, (k) => hits.some((x) => x.at === k)) : 'ask', thing = /^(?:の|的| (?:de|of|di|von|d['’]))/.test(text.slice(h.to)) || (w === 'ask' && !quiet(h.to))
      if (picks.has(part.id) || takes === h.hours) { s.parts = [part]; s.goes = !thing }
      else if (w === 'word') { s.note = { why: 'time', said }; s.goes = false }
      else if (h.how === 'ask' || w === 'ask' || small || (h.hours! > SURE && EVENT.test(text))) ask([part])
      else s.parts = [part]
    } else if (h.kind === 'every') {
      if (h.how === 'say') s.note = { why: h.why!, said }
      else { const part: Part = { id: `every:${h.every!}`, kind: 'every', every: h.every!, said: full, ...(h.days ? { day: h.days.day } : {}) }; if (h.how === 'ask' || of.has(prev) || (h.plain && !quiet(h.to))) ask([part]); else s.parts = [part] }
    } else if (h.kind === 'time') s.note = { why: 'time', said }
    else if (h.kind === 'me') { if (!quiet(h.to) || !(before(h.at) === '' || line[h.at - 2] === ',') || !people.some((p) => p.id === ME)) continue; s.parts = [{ id: `who:${ME}`, kind: 'who', who: ME }] }
    else { const part: Part = { id: 'high', kind: 'high' }; 
      // "Urgente!!", "【至急】": its signs go with it.
      s.to += /^ ?[!！]*[\]】)]?[!！]*/.exec(line.slice(h.to))![0].trimEnd().length; s.at -= /[¡[【(]*$/.exec(line.slice(0, h.at))![0].length
      if (!quiet(h.to)) { if (before(s.at) || s.at > 0) continue; ask([part]) } else if (before(s.at)) ask([part]); else s.parts = [part] }
    if (h.half && s.goes) { s.leaves = h.half.leaves; s.note = { why: 'time', said: h.half.leaves } }
    spans.push(s)
  }

  // ── Projects and people ──
  names.sort((a, b) => a.at - b.at)
  const other = (k: number): RegExpExecArray | null => /^ ?([\p{L}\p{N}][^\s,;:.()]*)/u.exec(line.slice(k))
  for (let k = 0; k < names.length; k++) {
    const n = names[k]; if (!free(n.at, n.to)) continue
    const many = text.slice(n.at, n.to).includes(' '), prev = before(n.at), first = n.at === 0
    if (n.kind === 'project') {
      const parts = n.ids.map((id): Part => ({ id: `project:${id}`, kind: 'project', project: id })), same = big(n.at) === big(0) || big(n.at), led = IN.has(prev) && !(prev === 'a' && lang === 'es')
      if (!many && !(same && big(n.at))) { if (quiet(n.to) && !THE.has(prev) && !ABOUT.has(prev)) spans.push({ at: n.at, to: n.to, kind: 'project', parts: [], asks: parts, goes: false }); continue }
      const at = led && !first ? text.lastIndexOf(prev, n.at) : n.at, digit = /^ ?\d/.test(line.slice(n.to)) && !quiet(n.to), left = [...line].reduce((t, _, j) => (j >= at && j < n.to) || spans.some((x) => x.goes && j >= x.at && j < x.to) ? t : t + line[j], '').split(' ').filter((w) => /\p{L}/u.test(w)).length
      if (parts.length > 1 || digit || first || (!many && (!quiet(n.to) || (!led && (ABOUT.has(prev) || THE.has(prev)))))) spans.push({ at: n.at, to: n.to, kind: 'project', parts: [], asks: parts, goes: false })
      else spans.push({ at, to: n.to, kind: 'project', parts, asks: [], goes: !(ABOUT.has(prev) && !led) && !THE.has(prev.replace(/^(?:en|a|na|no)$/, '')) && (led || quiet(n.to)) && (left > 1 || GLUED.test(line)) })
      continue
    }
    // Several together: "Marta y Luis". What is true of one is of all.
    const group = [n]; while (names[k + 1]?.kind === 'who' && AND.test(line.slice(group[group.length - 1].to, names[k + 1].at)) && big(names[k + 1].at) && free(names[k + 1].at, names[k + 1].to)) group.push(names[++k])
    let at = n.at, lead = prev; const to = group[group.length - 1].to, honour = GLUED.test(line[to] ?? '') ? /^(?:さん|さま|様|くん)/.exec(line.slice(to))?.[0].length ?? 0 : 0
    // "La Rosa", "en Jordi", "a Marta": the little word before a name goes with it.
    if ((lang === 'ca' && /^(?:la|en|na|el)$/.test(prev)) || (lang === 'it' && prev === 'la') || (lang === 'pt' && prev === 'o')) { at = text.lastIndexOf(prev, n.at); lead = before(at) }
    const stopped = quiet(to + honour), next = other(to), nextBig = !stopped && !!next && NAME.test(next[1]), asks = group.flatMap((g) => g.ids.map((id): Part => ({ id: `who:${id}`, kind: 'who', who: id }))), sure = group.every((g) => g.ids.length === 1), put = (parts: Part[], ask: Part[], goes: boolean): void => { spans.push({ at: goes ? at : n.at, to: to + honour, kind: 'who', parts, asks: ask, goes }) }
    if (!big(n.at)) { if (!before(n.at) && n.at > 0 && stopped) put([], asks, false); continue }
    const latin = !GLUED.test(line[n.at])
    // "The glass on friday, to Marta": what is about her is asked, when it stands apart.
    if (latin && ABOUT.has(lead) && stopped && lead.length < 4 && at > lead.length + 1 && !before(at - lead.length - 1) && /^(?:a|to|an|per|au)$/.test(lead)) { put([], asks, false); continue }
    // "Per a la Marta": in Catalan it is two words.
    const two = lang === 'ca' && lead === 'a' && before(at - 2) === 'per', word = two ? 'per a' : lead
    if (latin && (two || FOR.has(lead)) && at > word.length + 1 && !(nextBig && !n.whole && lang !== 'de')) { put([], asks, false); spans[spans.length - 1].from = at - word.length - 1; continue }
    if (latin && (ABOUT.has(lead) || PLACE.has(lead))) continue
    // "La reunión con Ana, Marta": the list goes on.
    if (line[at - 2] === ',' && names.some((x) => x.kind === 'who' && x.to === at - 2 && !spans.some((s) => s.at <= x.at && s.to >= x.to))) continue
    if (/^ ?\d/.test(line.slice(to)) && !stopped) continue
    // "Ana Gómez", and here there is an Ana Gil: it is somebody else.
    if (nextBig && !n.whole && latin) { const more = surname(to); if (more && !unknown && (n.at > 0 || lang !== 'de')) unknown = `${line.slice(n.at, to)} ${more}` }
    if (nextBig && !n.whole && lang !== 'de') continue
    if (!latin) { const glued = GLUED.test(line[n.at - 1] ?? '') && !hits.some((h) => h.to === n.at); if (/^(?:に|と|の|へ|给|让|的)/.test(line.slice(to + honour))) continue; if (/(?:给|让|找|叫|问|通知|โทรหา ?|กับ ?|ของ ?|ถาม ?|แจ้ง ?)$/.test(line.slice(0, n.at))) { if (lang === 'th') put([], asks, false); continue } if (glued || !stopped) { put([], asks, false); continue } }
    const rest = `${line.slice(0, at)} ${line.slice(to)}`, words = rest.split(' ').filter((w) => /\p{L}/u.test(w)).length, prevRaw = /(\S+) ?$/.exec(line.slice(0, at))?.[1] ?? '', partOfName = latin && !n.whole && lang !== 'de' && !!lead && NAME.test(prevRaw) && line.lastIndexOf(prevRaw, at) > 0
    if (DOES.has(lead)) put(sure ? asks : [], sure ? [] : asks, false)
    else if (!stopped || (first && !/^ ?[,:;-]/.test(line.slice(to)) && !hits.some((h) => h.at === to + 1)) || CALL.has(lead) || (latin && lead && words < 2) || partOfName) put([], asks, false)
    else put(sure ? asks : [], sure ? [] : asks, true)
  }

  // ── What was pressed, and what was taken off ──
  const wrote = new Set<Part['kind']>(), all: Part[] = [], asks: Part[] = [], notes: Note[] = []
  for (const s of spans) if (s.kind !== 'time') wrote.add(s.kind)
  // Two days, and which one is not said: both are asked.
  for (const kind of ['day', 'hours', 'project', 'every'] as const) {
    const l = spans.filter((s) => s.kind === kind && s.parts.some((p) => !off.has(p.id))), ids = new Set(l.map((s) => s.parts[0].id)); if (ids.size < 2) continue
    const yes = l.find((s) => picks.has(s.parts[0].id)), until = kind === 'day' ? hits.filter((h) => h.until) : [], one = yes ?? (until.length === 1 ? l.find((s) => s.at === until[0].at) : undefined)
    for (const s of l) if (s !== one) { s.asks = one && yes ? [] : s.parts; s.parts = []; s.goes = false }
  }
  // "Every monday until the 15th": a turn has no end here.
  if (spans.some((s) => s.parts.some((p) => p.kind === 'every' && !off.has(p.id)))) for (const h of hits) { const s = h.until && spans.find((x) => x.at === h.at && x.kind === 'day'); if (s && s.parts.length) { s.note = { why: 'turn', said: line.slice(h.at, h.to) }; s.parts = []; s.goes = false } }
  for (const s of spans) {
    // The day is said: another one in the sentence is of something else.
    if ((s.kind === 'day' || s.kind === 'hours') && !s.parts.length && !(s.kind === 'hours' && s.note) && !s.asks.some((p) => picks.has(p.id)) && spans.some((x) => x.kind === s.kind && x.parts.some((p) => !off.has(p.id)))) continue
    const yes = s.asks.filter((p) => picks.has(p.id)), l = [...s.parts, ...yes]
    // Of two called Ana, once it is one the name leaves the title; "Luis has to send it" needs his.
    if (yes.length && s.kind === 'who' && !s.goes && !s.parts.length && ends(s.to) && s.at > 0 && !CALL.has(before(s.at)) && !ABOUT.has(before(s.at))) s.goes = true
    if (yes.length && s.from !== undefined && ends(s.to)) { s.at = s.from; s.goes = true }
    if (l.some((p) => off.has(p.id))) s.goes = false
    for (const p of l) if (!off.has(p.id) && !all.some((x) => x.id === p.id)) all.push(p)
    if (!yes.length) for (const p of s.asks) if (!off.has(p.id) && !asks.some((x) => x.id === p.id)) asks.push(p)
    if (!l.length) s.goes &&= !s.asks.length
    if (s.leaves && !s.goes) s.note = undefined
    if (s.note && !notes.some((n) => n.said === s.note!.said)) notes.push(s.note)
  }

  // ── The title: every word that was not taken ──
  const cut = (): string => {
    let out = '', k = 0; const gone = spans.filter((s) => s.goes).sort((a, b) => a.at - b.at)
    for (const s of gone) { out += line.slice(k, Math.max(k, s.at)) + (s.leaves ? (GLUED.test(s.leaves) && lang !== 'th' ? s.leaves : ` ${s.leaves} `) : ''); k = Math.max(k, s.to) }
    out += line.slice(k); if (!gone.length) return line
    out = out.replace(/\( *\)/g, '').replace(/\s+/g, ' ').replace(/ +([,;:.、。])/g, '$1').replace(/([,;:、])(?:\s*[,;:、])+/g, '$1').replace(/^[\s,;:.、。!！-]+/, '').replace(/[\s,;:、-]+$/, '')
    return gone[0].at === 0 ? out.charAt(0).toLocaleUpperCase(locale) + out.slice(1) : out
  }
  const title = cut()
  // Nothing would be left to do: then it was the title.
  if (!/\p{L}/u.test(title)) return { title: line, parts: all.filter((p) => p.kind === 'label' || p.kind === 'high'), asks: all.filter((p) => p.kind !== 'label' && p.kind !== 'high'), notes, wrote }

  // ── Somebody new: a name just after a day, hours or a project, and the sentence ends ──
  // With who it is already said, a name of nobody of here is part of what is written.
  let newcomer = signed ? `${unknown}${surname(signed) && ` ${surname(signed)}`}` : all.some((p) => p.kind === 'who') || !/\p{L}/u.test(title.replace(unknown, '')) ? '' : unknown
  if (!newcomer && !all.some((p) => p.kind === 'who')) for (const s of [...spans].sort((a, b) => a.at - b.at)) {
    if (s.kind === 'who' || s.kind === 'label' || s.kind === 'high' || (lang === 'de' && s.kind === 'hours' && !s.parts.length)) continue
    const m = /^(?:, ?| )?(?:(?:a|to|an|à) )?((?:[^\s,;:.()]+)(?: [^\s,;:.()]+){0,3})/u.exec(line.slice(s.to)); if (!m) continue
    const from = s.to + m[0].length - m[1].length, run: string[] = []; let to = from
    for (const w of m[1].split(' ')) { if (run.length && !NAME.test(w)) break; if (!(NAME.test(w) || (!run.length && (GLUED.test(w) ? DENSE.test(w) && line[from - 1] === ' ' : false))) || starts(to)) break; run.push(w); to = from + run.join(' ').length }
    if (!run.length || run.length > 3 || !ends(to) || THINGS.has(flat(run[0])) || !free(from, to) && !spans.some((x) => x.kind === 'who' && !x.parts.length && x.at === from && x.to < to)) continue
    if (names.some((n) => n.at === from && n.to === to) || !title.includes(run.join(' ')) || !/\p{L}/u.test(title.replace(run.join(' '), ''))) continue
    newcomer = run.join(' '); break
  }
  // "Tiles in the bathroom Marc 2 days": just before what it takes.
  if (!newcomer && lang !== 'de' && !all.some((p) => p.kind === 'who')) for (const h of hits) {
    if (h.kind !== 'hours' || !spans.some((s) => s.at === h.at)) continue
    const w = /(\S+) $/.exec(line.slice(0, h.at)), at = w ? w.index : 0, lead = before(at)
    if (w && at > 0 && lead && NAME.test(w[1]) && !THINGS.has(flat(w[1])) && !ABOUT.has(lead) && !PLACE.has(lead) && !of.has(lead) && !IN.has(lead) && !THE.has(lead) && !CALL.has(lead) && !NAME.test(/(\S+) $/.exec(line.slice(0, at))?.[1] ?? '') && !names.some((n) => n.at === at) && title.includes(w[1])) { newcomer = w[1]; break }
  }
  // "Leak in the bathroom, Paco, today": a name alone between commas. In German any word can begin with a big letter.
  if (!newcomer && lang !== 'de' && !all.some((p) => p.kind === 'who')) {
    const cuts = [...line.matchAll(/[^,;]+/g)].map((m) => ({ at: m.index! + (m[0].length - m[0].trimStart().length), said: m[0].trim() })).filter((c) => c.said), alone = cuts.filter((c, k) => k > 0 && !hits.some((h) => h.at <= c.at && h.to > c.at) && c.said.split(' ').length <= 3 && c.said.split(' ').every((w) => NAME.test(w)) && !THINGS.has(flat(c.said.split(' ')[0])))
    if (alone.length === 1 && !spans.some((x) => x.parts.length && x.at === alone[0].at) && title.includes(alone[0].said) && !names.some((n) => n.at === alone[0].at && n.kind === 'project')) newcomer = alone[0].said
  }
  if (newcomer) wrote.add('who')
  return { title, parts: all, asks, notes, wrote, ...(newcomer ? { newcomer } : {}) }
}
