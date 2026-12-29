// ─── A sentence that says to do something ────────────────────────────────────
// "finish 12", "give 12 to Ana", "door plans for Friday Ana". No AI: it is read
// with the words of ./verbs and the days and people of the line that writes a task
// (../suggest). What is not understood whole is not done at all: it asks, or it
// says why. The act that comes out is one of ./run. Pure.

import { onlyProject } from '../suggest/history'
import { understand, type Part } from '../suggest/understand'
import { flat } from '../suggest/when'
import { deliveryIn, isOpen, issueIn, ME, type Entry } from '../work/work-all'
import { withBehind, type Change } from '../work/write'
import { called, personIn, plain, projectIn, wordsOf } from './find'
import { cut, dayAt, dayFirst, foreignDay, further, later, nameAt, numbersAt, offArt, offTo, patterns, resolve, titled, twoWays, type Things, type When } from './read-parts'
import type { World } from './types'
import { DENSE_LANG, VERBS, type Verb } from './verbs'

export interface Around { world: World; lang: string; today: string; now?: Date; /** The project one is in. */ projectId?: string; /** The answers that were pressed, by their id. */ picks?: ReadonlySet<string> }
export type Option = { id: string } & ({ is: 'who'; who: string; /** Nobody knows them here yet. */ fresh?: true } | { is: 'thing'; e: Entry } | { is: 'day'; day: string } | { is: 'words'; /** It is not a day, nor a person: it is part of what is written. */ said: string })
export type Reason =
  /** Nothing has that number, or is called that. */ | 'none' | 'already' | 'not' | 'two' | 'many' | 'words'
  /** To whom, or for when. */ | 'who' | /** That day is not one, or it is past. */ 'day' | /** What to say. */ 'what' | 'one' | 'version'
export type Reading =
  | { is: 'do'; act: string; input: Record<string, unknown>; things: Entry[]; /** What it changes, to be said. */ change?: Change; /** What moves with it. */ also: Array<{ e: Entry; day: string }>; /** It could be only something to look for. */ weak?: true; /** Written without saying to write it: when something is called that, it is looked for. */ bare?: true }
  | { is: 'ask'; about: 'who' | 'which' | 'day'; said: string; options: Option[]; things: Entry[]; verb: Verb; weak?: true; bare?: true }
  /** Never from a sentence: its place, and a person does it there. */
  | { is: 'open'; act: 'delete' | 'invite' | 'send' | 'plan'; things: Entry[] }
  /** Only looks: a place of here, by an act or by the search of the rest of the sentence. */
  | { is: 'go'; act: string; input: Record<string, unknown> } | { is: 'find'; rest: string }
  | { is: 'no'; why: Reason; said?: string; thing?: Entry; /** What is left once what was understood is out. */ things?: Entry[]; near?: Entry[]; who?: string }

const ORDER: readonly Verb[] = ['make', 'comment', 'label', 'urgent', 'reopen', 'finish', 'delete', 'plan', 'invite', 'agenda', 'minutes', 'message', 'compare', 'since', 'put', 'send', 'open']
const LANGS = Object.keys(VERBS)
const whole = (r: Reading | null): r is Reading => !!r && r.is !== 'no'

export function read(line: string, o: Around): Reading | null {
  const raw = line.normalize('NFC').trim().replace(/\s+/g, ' '), lang = VERBS[o.lang.slice(0, 2)] ? o.lang.slice(0, 2) : 'en'; if (raw.length < 3) return null
  // The name of something that is here: it is looked for.
  const all = plain(raw); if (o.world.entries.some((e) => called(e).plain === all)) return null
  const own = inOne(raw, lang, o); if (whole(own)) return own
  if (!own) for (const l of ['en', ...LANGS]) if (l !== lang) { const r = inOne(raw, l, o); if (r) return r }
  if (own || asks(raw, lang)) return own
  return ofNumber(raw, lang, o) ?? (saysNo(raw, lang) ? null : written(raw, lang, 'task', o, true))
}
/** "The 12 for Friday" speaks of a task that is here, and is not a new one called "The 12". */
function ofNumber(raw: string, lang: string, o: Around): Reading | null {
  const n = numbersAt(raw, lang), dense = DENSE_LANG.has(lang); if (!n || !n.rest || (dense ? !/^(?:は|を|が|に|の|的)/.test(n.rest) && !n.of[0].kind : /^\d/.test(raw))) return null
  // "The 12th of January call Luis" begins with a day.
  if (dayFirst(raw, lang, o.today)) return null
  const x = resolve(o.world, n.of, picksOf(o)); if (x.is === 'none') return unclear(x, 'put')
  return saysNo(raw, lang) ? { is: 'no', why: 'not', ...(x.is === 'ok' ? { things: x.list } : {}) } : put(raw, raw, lang, o)
}
/** "Luis does not come today" tells something, and gives nothing to do. */
const saysNo = (raw: string, lang: string): boolean => { const t = flat(raw), not = VERBS[lang].not; return DENSE_LANG.has(lang) ? new RegExp(`(?:${not})`, 'u').test(t) : new RegExp(`(?:^|[ ,])(?:${not.replace(/\|(?:sin|sense|sans|ohne|senza|sem)$/, '')})(?=[ ,]|$|')`, 'u').test(t) }
const asks = (raw: string, lang: string): boolean => { const t = flat(raw); return /[?？¿]/.test(raw) || (DENSE_LANG.has(lang) ? new RegExp(VERBS[lang].asks).test(t) : new RegExp(`^(?:${VERBS[lang].asks})\\b`).test(t)) }

/** With the verbs of one language. The first that is understood whole; if none is, why the first was not. */
function inOne(raw: string, lang: string, o: Around): Reading | null {
  const text = flat(raw), first = attempt(raw, text, lang, o); if (whole(first)) return first
  const not = new RegExp(DENSE_LANG.has(lang) ? `(?:${VERBS[lang].not})` : `(?:^|(?<a>[ ,]))(?:${VERBS[lang].not})(?=[ ,]|$|')'?`, 'gu'), bare = keep(raw, text, not)
  if (bare !== null) { const r = attempt(bare, flat(bare), lang, o); if (r && r.is !== 'find' && r.is !== 'go' && !(r.is === 'no' && r.why === 'none' && !r.said)) return { is: 'no', why: 'not', ...('things' in r && r.things?.length ? { things: r.things } : {}) } }
  return first
}
/** Without the words that say no. Null: there is none. */
const keep = (raw: string, text: string, not: RegExp): string | null => { let out = '', at = 0; for (let m = not.exec(text); m && m[0]; m = not.exec(text)) { out += `${raw.slice(at, m.index)} `; at = m.index + m[0].length } return at || out ? (out + raw.slice(at)).replace(/\s+/g, ' ').trim() : null }

function attempt(raw: string, text: string, lang: string, o: Around): Reading | null {
  let why: Reading | null = null
  const question = asks(raw, lang)
  for (const verb of ORDER) {
    if (question && verb !== 'since') continue
    for (const p of patterns(lang, verb)) {
      const m = cut(raw, text, p); if (!m) continue
      const r = one(verb, m.parts, m.kind, raw, lang, o); if (whole(r)) return r
      why ??= r
    }
  }
  return why
}

// ── Each act ─────────────────────────────────────────────────────────────────

const NONE: ReadonlySet<string> = new Set()
const picksOf = (o: Around): ReadonlySet<string> => o.picks ?? NONE
const keyIn = (l: readonly Entry[]): string[] => l.map((e) => e.key)
const which = (x: Extract<Things, { is: 'which' }>, verb: Verb): Reading => ({ is: 'ask', about: 'which', said: x.said, options: x.list.slice(0, 6).map((e) => ({ id: `thing:${e.key}`, is: 'thing', e })), things: [], verb })
const NEEDS_OPEN = (v: Verb): boolean => v !== 'reopen'

/** The things of a body that says nothing else. Null: it is not of something here, and it may be another sentence. */
function things(body: string, verb: Verb, lang: string, o: Around): { list: Entry[] } | { r: Reading | null } {
  const n = numbersAt(body, lang), x = n ? resolve(o.world, n.of, picksOf(o)) : titled(o.world, body, lang, NEEDS_OPEN(verb), picksOf(o))
  if (n?.rest) return { r: rest(n.rest, x?.is === 'ok' ? x.list : [], lang) }
  return !x ? { r: null } : x.is === 'ok' ? { list: x.list } : { r: unclear(x, verb) }
}
const unclear = (x: Exclude<Things, { is: 'ok' }>, verb: Verb): Reading | null => (x.is === 'which' ? which(x, verb) : x.is === 'many' ? { is: 'no', why: 'many' } : x.near.length ? which({ is: 'which', said: x.said, list: x.near }, verb) : x.number ? { is: 'no', why: 'none', said: x.said } : null)
/** Something more was said after what was understood: another thing to do, or words that change it. None of it is done. */
function rest(said: string, list: Entry[], lang: string): Reading {
  const v = VERBS[lang], text = flat(said), dense = DENSE_LANG.has(lang), does = (t: string): boolean => ORDER.some((verb) => verb !== 'make' && patterns(lang, verb).some((p) => p.re.test(t)))
  const cuts = [...text.matchAll(new RegExp(dense ? `(?:${v.and}|[,;])` : `(?:^| )(?:${v.and}) |[,;.] ?`, 'gu'))].map((m) => m.index + m[0].length), other = cuts.find((k) => does(text.slice(k).replace(/^(?:then|luego|despues|puis|dann|poi|depois) /, '')))
  return other === undefined ? { is: 'no', why: 'words', said, things: list } : { is: 'no', why: 'two', said: said.slice(other), things: list }
}
const act = (name: string, list: Entry[], input: Record<string, unknown>, change: Change | undefined, o: Around): Reading => {
  const also = change && (change.due !== undefined || change.start !== undefined) ? withBehind(o.world.entries, list.map((e) => [e, change] as const)).slice(list.length).map(([e, c]) => ({ e, day: c.due ?? '' })) : []
  return { is: 'do', act: name, input, things: list, ...(change ? { change } : {}), also }
}
/** A version is answered in its page. */
const version = (l: readonly Entry[]): Reading | null => { const e = l.find((x) => deliveryIn(x)); return e ? { is: 'no', why: 'version', thing: e } : null }

function one(verb: Verb, parts: string[], kind: number, raw: string, lang: string, o: Around): Reading | null {
  const body = parts[0] ?? '', w = o.world
  switch (verb) {
    case 'make': return body ? written(body, lang, kind === 1 ? 'issue' : kind === 2 ? 'question' : 'task', o, false) : null
    case 'invite': return { is: 'open', act: 'invite', things: [] }
    case 'plan': return { is: 'open', act: 'plan', things: [] }
    // "Send the drawings tomorrow Luis" is something to do, and not something to send now.
    case 'send': { const t = written(raw, lang, 'task', o, true); return t && !('weak' in t && t.weak) ? t : { is: 'open', act: 'send', things: [] } }
    case 'open': { const n = numbersAt(body, lang), x = n && !n.rest ? resolve(w, n.of, picksOf(o)) : null; return x?.is === 'ok' ? { is: 'go', act: 'look', input: { thing: x.list[0].key } } : x ? unclear(x, verb) : body ? { is: 'find', rest: body } : null }
    case 'agenda': case 'minutes': case 'since': return place(verb, parts, lang, o)
    case 'message': { const x = personIn(w, body); return x.is === 'one' && x.id !== ME ? { is: 'go', act: 'message', input: { who: x.id } } : null }
    case 'compare': return versions(body, lang, o)
    case 'comment': return comment(parts.join(': '), lang, o)
    case 'put': return put(body, raw, lang, o)
    case 'label': {
      const x = things(body, verb, lang, o), label = (parts[1] ?? '').replace(/^#/, '').trim(); if ('r' in x) return x.r
      if (!label || wordsOf(label).length > 4) return { is: 'no', why: 'words', said: label, things: x.list }
      const list = x.list.filter((e) => !e.labels.some((l) => plain(l) === plain(label))); return version(list) ?? (list.length ? act('label', list, { things: keyIn(list), labels: [label] }, { labels: [label] }, o) : { is: 'no', why: 'already', thing: x.list[0] })
    }
    case 'urgent': { const x = things(body, verb, lang, o); if ('r' in x) return x.r; const [e] = x.list; return version(x.list) ?? (x.list.length > 1 ? { is: 'no', why: 'many' } : e.high ? { is: 'no', why: 'already', thing: e } : act('change', [e], { thing: e.key, urgent: true }, { high: true }, o)) }
    case 'delete': { const x = things(body, verb, lang, o); return 'r' in x ? x.r : version(x.list) ?? { is: 'open', act: 'delete', things: x.list } }
    default: {
      const x = things(body, verb, lang, o); if ('r' in x) return x.r
      const done = verb === 'finish', list = x.list.filter((e) => isOpen(e) === done); if (!list.length) return { is: 'no', why: 'already', thing: x.list[0] }
      return version(list) ?? act(verb, list, { things: keyIn(list) }, { col: done ? 'done' : 'todo' }, o)
    }
  }
}

/** Gives it to somebody, moves it to a day, or both. */
function put(body: string, raw: string, lang: string, o: Around): Reading | null {
  const w = o.world, picks = picksOf(o), led = nameAt(w, offTo(body, lang, 'start'), lang, 'start'), after = led ? offTo(body, lang, 'start').slice(led.to).trim() : ''
  // "Give Rosa 12": who comes first only when a number comes after it.
  const front = led && numbersAt(after, lang) ? led : null, n = numbersAt(front ? after : body, lang); let tail = n ? n.rest : body, when: When | null = null
  const who = front ? [front] : []
  for (let turn = 0; turn < 6; turn++) {
    const d: When | null = when ? null : dayAt(tail, lang, o.today); if (d) { when = d; tail = offTo(tail.slice(0, d.from), lang, 'end'); continue }
    const p = front ? null : nameAt(w, tail, lang, 'end'); if (!p) break
    const left = tail.slice(0, p.from).replace(/[ ,]+$/, ''), glue = new RegExp(`(?:,|${DENSE_LANG.has(lang) ? '' : '(?:^| )'}(?:${VERBS[lang].and}))$`, 'u'), before = offArt(tail.slice(0, p.from), lang), and = [before, offTo(before, lang, 'end')].map((x) => glue.exec(flat(x.trimEnd()))).find(Boolean)
    // "Call Luis": without anything before it, his name is part of the title.
    if (!n && !left) break
    who.unshift(p); if (and && nameAt(w, tail.slice(0, and.index), lang, 'end')) { tail = tail.slice(0, and.index); continue }
    tail = offTo(before, lang, 'end')
  }
  tail = offTo(tail, lang, 'end')
  const x = n ? resolve(w, n.of, picks) : tail ? titled(w, tail, lang, true, picks) : null; if (!x) return null
  if (x.is !== 'ok') return x.is === 'none' && !x.number && !who.length && !when ? null : unclear(x, 'put')
  const list = x.list, v = version(list); if (v) return v
  if (n && tail) {
    const said = offTo(tail, lang, 'start'), words = wordsOf(said), later1 = !who.length && !when ? further(tail, lang, o.today) ?? further(said, lang, o.today) : null
    if (later1 !== null) return shifted(list, later1, raw, o)
    const vague = dayAt(tail, lang, o.today); if (vague?.is === 'bad') return { is: 'no', why: 'day', said: vague.said, things: list }
    if (!who.length && !when && words.length && words.length < 3 && said !== tail && !/\d/.test(said) && !new RegExp(`^(?:${VERBS[lang].art || '$^'})$`).test(words[0])) {
      const fresh = said.replace(/[.,;]+$/, ''), near = personIn(w, fresh), id = `new:${plain(fresh)}`
      const some = near.is === 'none' ? near.near : [], one1 = some.find((p) => picks.has(`who:${p}`)); if (one1 || picks.has(id)) return given(list, [one1 ?? `+${fresh}`], undefined, o)
      return { is: 'ask', about: 'who', said: fresh, options: [...some.map((p): Option => ({ id: `who:${p}`, is: 'who', who: p })), { id, is: 'who', who: fresh, fresh: true }], things: list, verb: 'put' }
    }
    return rest(tail, list, lang)
  }
  if (when?.is === 'bad') return { is: 'no', why: 'day', said: when.said, things: list }
  if (!who.length && !when) return { is: 'no', why: 'who', things: list }
  for (const p of who) if (p.ids.length > 1 && !p.ids.some((id) => picks.has(`who:${id}`))) return { is: 'ask', about: 'who', said: p.said, options: p.ids.map((id) => ({ id: `who:${id}`, is: 'who', who: id })), things: list, verb: 'put' }
  let day = when?.is === 'day' ? when.day : undefined
  if (when?.is === 'ask') { day = when.days.find((d) => picks.has(`day:${d}`)); if (!day) return { is: 'ask', about: 'day', said: when.said, options: when.days.map((d) => ({ id: `day:${d}`, is: 'day', day: d })), things: list, verb: 'put' } }
  if (day && day < o.today) return { is: 'no', why: 'day', said: day, things: list }
  return given(list, who.map((p) => p.ids.find((id) => p.ids.length === 1 || picks.has(`who:${id}`))!), day, o)
}
/** Said back a name that is new without its sign. */
export const bareName = (who: string): string => who.replace(/^\+/, '')
function given(list: Entry[], who: string[], day: string | undefined, o: Around): Reading {
  const same = (e: Entry): boolean => (!who.length || (e.who.length === who.length && who.every((x) => e.who.includes(x) || e.who.includes(o.world.name(x))))) && (day === undefined || e.due === day), left = list.filter((e) => !same(e))
  if (!left.length) return { is: 'no', why: 'already', thing: list[0], ...(who.length ? { who: who[0] } : {}) }
  if (who.length > 1 && left.some((e) => issueIn(e))) return { is: 'no', why: 'one', thing: left.find((e) => issueIn(e)) }
  const change: Change = { ...(who.length ? { who: who.map(bareName) } : {}), ...(day !== undefined ? { due: day } : {}) }
  return who.length ? act('give', left, { things: keyIn(left), who, ...(day !== undefined ? { day } : {}) }, change, o) : act('set_day', left, { things: keyIn(left), day }, change, o)
}
/** These bring it nearer, and not further. */
const NEARER = /^(?:adelant|avanc|bring forward|anticip|antecip|提前)/
function shifted(list: Entry[], n: number, raw: string, o: Around): Reading {
  const days = new Set(list.map((e) => e.due)), was = [...days][0]; if (days.size > 1 || !was) return { is: 'no', why: 'day', said: '', things: list }
  const day = later(was, NEARER.test(flat(raw)) ? -n : n); return day < o.today ? { is: 'no', why: 'day', said: day, things: list } : given(list, [], day, o)
}

function comment(body: string, lang: string, o: Around): Reading | null {
  const n = numbersAt(body, lang), at = n ? -1 : body.search(/[:：]/), x = n ? resolve(o.world, n.of, picksOf(o)) : at > 0 ? titled(o.world, body.slice(0, at), lang, true, picksOf(o)) : null; if (!x) return null
  if (x.is !== 'ok') return unclear(x, 'comment')
  const text = (n ? n.rest : body.slice(at + 1)).replace(/^[\s:：,-]+/, '').trim(); if (x.list.length > 1) return { is: 'no', why: 'many' }
  return text ? { is: 'do', act: 'comment', input: { thing: x.list[0].key, text }, things: x.list, change: { text }, also: [] } : { is: 'no', why: 'what', things: x.list }
}
const LABELS = (o: Around, projectId: string): string[] => (o.world.projects.find((p) => p.id === projectId)?.deliveries ?? []).map((d) => d.label)
function versions(body: string, lang: string, o: Around): Reading | null {
  const v = VERBS[lang], bits = body.split(new RegExp(` *(?:,|&|\\b(?:${v.and}|con|amb|with|to|and|mit|avec|com)\\b|${DENSE_LANG.has(lang) ? v.and : ','}) *`, 'iu')).filter(Boolean); if (bits.length !== 2) return null
  for (const p of o.world.projects.filter((x) => !x.archived).sort((a, b) => Number(b.id === o.projectId) - Number(a.id === o.projectId))) {
    const l = LABELS(o, p.id).map(plain), own = plain(p.name), b = plain(bits[1]).replace(new RegExp(` (?:\\S+ )?${own.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`), '')
    if (l.filter((x) => x === plain(bits[0])).length === 1 && l.filter((x) => x === b).length === 1) return { is: 'go', act: 'compare', input: { project: p.id, from: bits[0].trim(), to: o.world.projects.find((x) => x.id === p.id)!.deliveries.find((d) => plain(d.label) === b)!.label } }
  }
  return null
}
function place(verb: 'agenda' | 'minutes' | 'since', parts: string[], lang: string, o: Around): Reading | null {
  const said = verb === 'since' ? parts.length > 1 ? parts[0] : '' : parts[0] ?? '', x = said ? projectIn(o.world, said) : null, id = x?.is === 'one' ? x.id : !said ? o.projectId ?? onlyProject(o.world.projects) : ''
  if (said && !id) return null
  if (verb === 'agenda') return { is: 'go', act: 'agenda', input: id ? { project: id } : {} }
  if (verb === 'minutes') return id ? { is: 'go', act: 'minutes', input: { project: id } } : null
  const past = back(parts[parts.length - 1] ?? '', lang, o.today); return past ? { is: 'go', act: 'changed_since', input: { day: past, ...(id ? { project: id } : {}) } } : null
}
/** "Since Monday" is the one that went by. */
function back(said: string, lang: string, today: string): string | null {
  const d = dayAt(said, lang, today); if (d?.is !== 'day') return null
  let day = d.day; while (day > today) day = later(day, -7); return day
}

// ── Something new ────────────────────────────────────────────────────────────

/** A line that writes a task. `bare`: without a verb that says so, and then it needs a day or a person. */
function written(raw0: string, lang: string, kind: 'task' | 'issue' | 'question', o: Around, bare: boolean): Reading | null {
  // "New issue: crack for Marc": his, or part of what it is called. It is asked.
  const forWhom = bare ? null : nameAt(o.world, raw0, lang, 'end'), before = forWhom ? raw0.slice(0, forWhom.from).trimEnd() : '', led = !!forWhom && forWhom.ids.length === 1 && offTo(before, lang, 'end') !== before && !!offTo(before, lang, 'end')
  const his = led ? `who:${forWhom.ids[0]}` : '', raw = his && picksOf(o).has(his) ? `${offTo(before, lang, 'end')} ${forWhom!.said}` : raw0
  const w = o.world, picks = picksOf(o), words = [...picks].flatMap((p) => (p.startsWith('word:') ? [p.slice(5)] : [])), fresh = [...picks].flatMap((p) => (p.startsWith('new:') ? [p.slice(4)] : []))
  const off = new Set(words.flatMap((s) => (/^(?:who|day):/.test(s) ? [s] : []))), people = [...w.people, ...fresh.map((n) => ({ id: `+${n}`, name: n, initials: '' }))]
  // What somebody pressed is a person of here for this line.
  const known = [...picks, ...fresh.map((n) => `who:+${n}`)], look = (more: string[]): ReturnType<typeof understand> => understand(raw, { people, projects: w.projects, locale: lang, now: o.now, off, picks: new Set([...known, ...more]) })
  // Without spaces the words before a name are not counted: a name alone at the end is who does it.
  let u = look([]); const last = DENSE_LANG.has(lang) && / /.test(raw) ? nameAt(w, raw, lang, 'end') : null; if (last?.ids.length === 1 && raw[last.from - 1] === ' ' && !off.has(`who:${last.ids[0]}`) && !words.includes(`who:${last.ids[0]}`)) u = look([`who:${last.ids[0]}`])
  const has = <K extends Part['kind']>(k: K) => u.parts.filter((p): p is Extract<Part, { kind: K }> => p.kind === k), title = u.title.trim().replace(/^\p{Ll}/u, (c) => c.toLocaleUpperCase(lang))
  if (!/\p{L}/u.test(title)) return null
  const who = has('who').map((p) => p.who), day = has('day')[0], hours = has('hours')[0], every = has('every')[0], askDay = u.asks.flatMap((p) => (p.kind === 'day' ? [p.day] : [])), askWho = u.asks.flatMap((p) => (p.kind === 'who' ? [p.who] : []))
  const abroad = day || askDay.length ? null : foreignDay(title, lang, o.today), away = abroad && !words.includes(abroad.said) ? abroad : null, yes = away && picks.has(`day:${away.day}`) ? away.day : undefined
  const written2 = lang === 'en' && day && !day.start ? /\b\d{1,2}[/.-]\d{1,2}(?:[/.-]\d{4})?\b/.exec(raw)?.[0] : undefined, both = written2 ? twoWays(written2, lang, o.today) : null
  if (both && !both.some((d) => picks.has(`day:${d}`))) return { is: 'ask', about: 'day', said: written2!, options: both.map((d) => ({ id: `day:${d}`, is: 'day', day: d })), things: [], verb: 'make' }
  const when = both?.find((d) => picks.has(`day:${d}`)) ?? day?.day ?? yes ?? every?.day, any = !!when || askDay.length > 0 || !!away || !!hours, note = u.notes.find((n) => n.why === 'none' || n.why === 'past' || n.why === 'which')
  if (bare && !any && !who.length) return null
  const weak = bare && !any ? { weak: true as const } : {}
  // "Ana", and there is an Ana and an Ana Ruiz: it is not known which one.
  const twice = who.find((id) => { const n = w.name(id); return !picks.has(`who:${id}`) && !/\s/.test(n.trim()) && w.people.some((p) => p.id !== id && wordsOf(p.name)[0] === wordsOf(n)[0]) && !new RegExp(`@`).test(raw) })
  const ask = (about: 'who' | 'day', said: string, options: Option[], word: string): Reading => ({ is: 'ask', about, said, options: [...options, { id: `word:${word}`, is: 'words', said }], things: [], verb: 'make', ...weak, ...(bare ? { bare: true as const } : {}) })
  if (twice) return ask('who', w.name(twice), w.people.filter((p) => wordsOf(p.name)[0] === wordsOf(w.name(twice))[0]).map((p) => ({ id: `who:${p.id}`, is: 'who', who: p.id })), `who:${twice}`)
  if (his && !who.length && !picks.has(his) && !words.includes(his)) return ask('who', forWhom!.said, [{ id: his, is: 'who', who: forWhom!.ids[0] }], his)
  if (note && (who.length || when || bare === false)) return { is: 'no', why: 'day', said: note.said }
  if (askWho.length && (any || !bare)) return ask('who', firstOf(askWho.map(w.name)), askWho.map((id) => ({ id: `who:${id}`, is: 'who', who: id })), `who:${askWho[0]}`)
  if (askDay.length) return ask('day', dayWord(raw, title, u), askDay.map((d) => ({ id: `day:${d}`, is: 'day', day: d })), `day:${askDay[0]}`)
  if (away && !yes) return ask('day', away.said, [{ id: `day:${away.day}`, is: 'day', day: away.day }], away.said)
  if (u.newcomer && !who.length && !words.includes(u.newcomer) && (any || !bare)) { const near = personIn(w, u.newcomer), some = near.is === 'none' ? near.near : []; return ask('who', u.newcomer, [...some.map((id): Option => ({ id: `who:${id}`, is: 'who', who: id })), { id: `new:${u.newcomer}`, is: 'who', who: u.newcomer, fresh: true }], u.newcomer) }
  if (kind === 'issue' && who.length > 1) return { is: 'no', why: 'one' }
  const name = yes && away ? title.replace(away.said, ' ').replace(/\s+/g, ' ').replace(/[\s,;:]+$/, '').trim() || title : title, projectId = has('project')[0]?.project ?? o.projectId ?? onlyProject(w.projects), labels = has('label').map((p) => p.label)
  if (day && day.day < o.today) return { is: 'no', why: 'day', said: day.day }
  const change: Change = { title: name, who: who.map(bareName), ...(when ? { due: when } : {}), ...(day?.start ? { start: day.start } : {}), ...(hours ? { hours: hours.hours } : {}), ...(every && kind !== 'issue' ? { every: every.every } : {}), ...(labels.length ? { labels } : {}), ...(has('high').length ? { high: true } : {}), ...(projectId ? { projectId } : {}) }
  return { is: 'do', act: 'make', things: [], change, also: [], ...weak, ...(bare ? { bare: true as const } : {}), input: { title: name, kind, ...(who.length ? { who } : {}), ...(when ? { day: when } : {}), ...(change.start ? { start: change.start } : {}), ...(change.hours ? { hours: change.hours } : {}), ...(change.every ? { every: change.every } : {}), ...(labels.length ? { labels } : {}), ...(change.high ? { urgent: true } : {}), ...(projectId ? { project: projectId } : {}) } }
}
const firstOf = (names: string[]): string => { const f = new Set(names.map((n) => n.split(/\s+/)[0])); return f.size === 1 ? [...f][0] : names[0] }
/** The words of a day that is asked: they are still in the title. */
const dayWord = (raw: string, title: string, u: { notes: ReadonlyArray<{ said: string }> }): string => u.notes[0]?.said ?? (title.length < raw.length ? title : raw)
