// ─── What happened between two days, for the client ──────────────────────────
// Pure (docs/SITE_EVIDENCE.md, "The week in one page"). Every number is of those
// days and says so; a part with nothing in it is not there. Each sentence has a
// name of its own, so that what a person changes in one stays in that one when
// something new arrives.

import type { Between } from '../memory/between'
import { localDayOf } from '../../site/local-date'
import { daysFrom } from '../memory/data'
import type { Shot } from '../memory/shots'
import type { Issue } from '../issues/model'
import { previous, type Project } from '../projects/model'
import type { BuiltThen } from '../round-built/check'
import { isBuilt, type BuiltState } from '../round-built/said'
import type { Round } from '../round/types'
import { changesIn, kindCounts } from '../round/parts'
import { failureText, KIND_WORDS, plainClass, type Block } from './minutes'
import { optionOf } from './about'
import { modelNow, refOf, versionText } from './name'
import { and, day, many, type Tr } from './strings'

const STATES: readonly BuiltState[] = ['done', 'part', 'none']
/** Up to here, each one with its name: "1 wall" sends the client to ask which. */
const NAMED = 3
export interface BuiltFloor { name: string; /** Which ones are done, in few letters: other pieces, another mark. */ on: string; /** How many of each class, and what they are called when they are few. */ by: Record<BuiltState, Array<[c: string, n: number, names?: string[]]>> }
/** `floors` null: that version was not kept as it was read, and nobody can count its pieces. `more`: some of what was said is of pieces that nobody finds in it. */
export interface BuiltWeek { stream: string; version: string; floors: BuiltFloor[] | null; n: Record<BuiltState, number>; /** Pieces that the version has. Absent when some of what is done is not among them. */ all?: number; more?: true; /** Which ones, in few letters. */ on?: Record<BuiltState, string>; /** Who says that they are done. */ by?: string[]; /** Given as done before those days, and not any more. */ undone?: Array<[name: string, c: string]>; /** Of those days, and written down after them: who had this report before does not have it. */ after?: Array<[name: string, c: string, day: string]>; /** The half done and the not built, by their name, when they are few. */ names?: Partial<Record<BuiltState, string[]>> }
/** Something that stands, and the last version has it in another way. */
export interface Struck { g: string; n: string; c: string; kind: 'gone' | 'moved' | 'shape'; /** Metres. */ far?: number; /** Only half built. */ half?: true }

/** A few letters that say which ones: the same ones, the same letters. */
function markOf(l: readonly string[]): string {
  let h = 0x811c9dc5
  for (const c of [...l].sort().join('|')) { h ^= c.codePointAt(0)!; h = Math.imul(h, 0x01000193) }
  return `${l.length}.${(h >>> 0).toString(36)}`
}
const nameOf = (n: string): string => n.replace(/:\d{4,}$/, '').trim()
/** Of a version that came in those days, everything of it that was already built; of the rest, only what those days say. */
export function struckIn(steps: Between['built'], then: readonly BuiltThen[], arrived: ReadonlySet<string>): Struck[] {
  const to = new Map((steps ?? []).map((s) => [s.g, s.now.row]))
  return then.flatMap((x) => {
    if (!x.d) return []
    const its = new Set([...(x.floors ?? []).flatMap((f) => f.pieces.map((p) => p.g)), ...(x.away ?? []).map((p) => p.g)])
    return (x.changed ?? []).flatMap((c): Struck[] => (c.kind === 'type' || !its.has(c.kind === 'gone' ? c.built.g : c.el.g) || (!arrived.has(x.d!.id) && to.get(c.built.g) !== c.built.row) ? [] : [{ g: c.el.g, n: nameOf(c.el.n ?? ''), c: c.el.c, kind: c.kind, ...(c.kind === 'moved' && c.delta?.moveDistance ? { far: c.delta.moveDistance } : {}), ...(c.built.state === 'part' ? { half: true as const } : {}) }]))
  })
}
/** Of what was written in those days about others of before: what each one is called. Null: of some of them nobody knows it. */
export function lateNames(b: Between, then: readonly BuiltThen[]): string[] | null {
  const out = new Set<string>()
  for (const t of b.late) if (t.kind === 'built' && t.line.state !== 'none') {
    const x = then.find((y) => y.stream === t.line.s), its = new Set(t.line.ids), l = x?.said?.get(t.line.row) ?? [...(x?.floors ?? []).flatMap((f) => f.pieces), ...(x?.away ?? [])].filter((p) => its.has(p.g))
    if (!l.length || l.some((p) => !nameOf(p.n))) return null
    // Said on the 9th and denied on the 11th is not done: only what this line still says of each one.
    const still = x && new Set([...x.of.values()].flatMap((o) => (isBuilt(o) ? o.told.flatMap((y) => (y.row === t.line.row ? [y.g] : [])) : [])))
    for (const p of l) if (!still || [p.g, ...p.ids].some((g) => still.has(g))) out.add(nameOf(p.n))
  }
  return [...out].sort()
}

/** The pieces, and not the parts of each one, that somebody says are in another state. `until`: the last of those days. */
export function builtInWeek(steps: Between['built'], then: readonly BuiltThen[], until = ''): BuiltWeek[] {
  const to = new Map((steps ?? []).map((s) => [s.g, s]))
  return then.flatMap((x): BuiltWeek[] => {
    const mine = [...x.of].filter(([, o]) => to.get(o.g)?.now.row === o.row), n = { done: 0, part: 0, none: 0 }
    // Made again with another identifier, one piece was spoken of with two.
    const found = new Set([...x.of].flatMap(([g, o]) => [g, o.g, ...(o.told ?? []).map((y) => y.g)])), more = [...to.values()].some((s) => s.now.s === x.stream && !found.has(s.g)) ? { more: true as const } : {}
    if (!mine.length) return more.more ? [{ stream: x.stream, version: x.d?.id ?? '', floors: null, n }] : []
    if (!x.floors || !x.d) return [{ stream: x.stream, version: x.d?.id ?? '', floors: null, n }]
    const its = new Map(mine), undone: Array<[string, string]> = [], after: NonNullable<BuiltWeek['after']> = [], which: Record<BuiltState, string[]> = { done: [], part: [], none: [] }, called: Record<BuiltState, string[]> = { done: [], part: [], none: [] }
    // What the version has out still stands: it is counted where it was.
    const all = x.floors.map((f) => ({ name: f.name, pieces: [...f.pieces, ...(x.away ?? []).filter((p) => p.floor === f.name)] })), at = new Set(all.map((f) => f.name)); for (const p of x.away ?? []) if (!at.has(p.floor)) { at.add(p.floor); all.push({ name: p.floor, pieces: x.away!.filter((q) => q.floor === p.floor) }) }
    const floors = all.flatMap((f): BuiltFloor[] => {
      const names = new Map<string, string[]>(), done: string[] = [], by: Record<BuiltState, Map<string, number>> = { done: new Map(), part: new Map(), none: new Map() }
      for (const p of f.pieces) { const o = its.get(p.g); if (!o) continue; n[o.state]++; if (o.state !== 'done' && to.get(o.g)?.from === 'done') undone.push([nameOf(p.n), p.c]); if (until && o.first && localDayOf(o.first) > until) after.push([nameOf(p.n), p.c, localDayOf(o.first)]); which[o.state].push(p.g); called[o.state].push(nameOf(p.n)); if (o.state === 'done') done.push(p.g); by[o.state].set(p.c, (by[o.state].get(p.c) ?? 0) + 1); const k = `${o.state}|${p.c}`, l = names.get(k) ?? []; l.push(nameOf(p.n)); names.set(k, l) }
      const list = (s: BuiltState): BuiltFloor['by'][BuiltState] => [...by[s]].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([c, k]) => { const l = names.get(`${s}|${c}`)!; return k <= NAMED && l.every(Boolean) ? [c, k, l.sort()] : [c, k] })
      return STATES.some((s) => by[s].size) ? [{ name: f.name, on: markOf(done), by: { done: list('done'), part: list('part'), none: list('none') } }] : []
    })
    return [{ stream: x.stream, version: x.d.id, floors: floors.length ? floors : null, n, ...((x.away ?? []).some((p) => its.get(p.g)?.state === 'done') ? {} : { all: x.floors.reduce((k, f) => k + f.pieces.length, 0) }), ...more, on: { done: markOf(which.done), part: markOf(which.part), none: markOf(which.none) }, ...(undone.length ? { undone } : {}), ...(after.length ? { after } : {}), by: [...new Set(mine.flatMap(([, o]) => (o.state === 'done' && o.by.trim() ? [o.by.trim()] : [])))].sort(), names: Object.fromEntries((['part', 'none'] as const).flatMap((k) => (called[k].length && called[k].length <= NAMED && called[k].every(Boolean) ? [[k, called[k].sort()]] : []))) }]
  })
}

export interface WeekIn {
  project: Project; b: Between
  /** What each version changed, by its id. Null: it could not be read. */
  rounds: ReadonlyMap<string, Round | null>
  built: readonly BuiltWeek[]; shots: readonly Shot[]
  /** Already built, and not as the last version has it. */
  struck?: readonly Struck[]
  /** Metres that the whole model has moved in the plans since something was built. */
  whole?: number
  /** How everything is today, and not what is news of some days. */
  now?: true
  /** Tasks finished in those days, the last one first. */
  tasks?: ReadonlyArray<{ key: string; title: string; who: string[] }>
  /** Tasks open today, and not at the end of those days: how many. */
  left?: number
  /** `lateNames`. */
  late?: readonly string[] | null
  /** Closed ones whose problem is still in the model. */
  there?: ReadonlySet<string>
  /** What one or several elements of a class are called, without the number. '' when there is no word for it. */
  cls?: (c: string, n: number) => string
}

/** `item`: one of a list. `shot`: its pictures are put when the paper is made. */
export type Said = { id: string; text: string; /** What it is about, in few letters: with the same words it can be of other things. */ on?: string } & ({ is: 'head' | 'small-head' | 'line' | 'note' | 'item' } | { is: 'shot'; shot: Shot })

const FLOORS = 12, LIST = 25, FEW = 5
export function weekSaid(o: WeekIn, tr: Tr, lang: string, people = false): Said[] {
  const { project: p } = o, out: Said[] = [], { b } = o
  const n2 = (one: string, several: string, n: number): string => many(tr, one, several, n, lang), num = (n: number): string => n.toLocaleString(lang)
  /** The few ones, by their name: "1 element moved" sends the client to ask which. */
  const few = (r: Round, kind: string, n: number): string => { const l = n > NAMED ? [] : r.model.changes.filter((c) => c.kind === kind).map((c) => nameOf(c.el.n ?? '')); return l.length === n && l.every(Boolean) ? ` (${l.join(', ')})` : '' }
  // The year is in the title: it is only said of a day of another one.
  const on = (iso: string): string => { const x = new Date(iso.length === 10 ? `${iso}T12:00:00` : iso); return String(x.getFullYear()) === b.to.slice(0, 4) ? x.toLocaleDateString(lang, { day: 'numeric', month: 'long' }) : day(iso, lang) }
  const put = (is: 'head' | 'small-head' | 'line' | 'note' | 'item', id: string, text: string, on?: string): void => { out.push({ is, id, text, ...(on ? { on } : {}) }) }
  // In German a noun is written with its capital wherever it is.
  const piece = (c: string, n: number): string => o.cls?.(c, n) || (lang.startsWith('de') ? plainClass(tr, c) : plainClass(tr, c).toLocaleLowerCase(lang))
  const more = (id: string, n: number): void => { if (n > 0) put('item', id, tr('and {{n}} more', { n: num(n) })) }

  // Written in these days about others of before: each one with its own, and never in the numbers.
  // How many old photos somebody brought is of who keeps them, and not of who reads this.
  const said = b.late.some((t) => t.kind === 'built'), old = b.late.filter((t) => t.kind === 'issue').length

  const struck = (): void => {
    const one = (x: Struck): string => `${x.n || piece(x.c, 1)} (${x.kind === 'gone' ? tr('it is no longer in the plans') : x.kind === 'shape' ? tr('the plans have it with another shape') : x.far ? tr('the plans have it {{d}} m away', { d: x.far.toLocaleString(lang, { maximumFractionDigits: 2 }) }) : tr('the plans have it in another place')})`
    const stands = (id: string, l: readonly Struck[], text: (list: string) => string): void => { if (l.length) put('line', id, text(and([...l.slice(0, FEW).map(one), ...(l.length > FEW ? [tr('{{n}} more', { n: num(l.length - FEW) })] : [])], lang)), markOf(l.map((x) => `${x.g}${x.kind}`))) }
    stands('built:struck', (o.struck ?? []).filter((x) => !x.half), (list) => tr('Already built, and not like that in the last plans: {{list}}.', { list }))
    stands('built:struck-half', (o.struck ?? []).filter((x) => x.half), (list) => tr('Half built, and not like that in the last plans: {{list}}.', { list }))
    if (o.whole) put('line', 'built:whole', tr('The whole model has moved {{d}} m in the plans since part of it was built. What stands has not moved.', { d: o.whole.toLocaleString(lang, { maximumFractionDigits: 2 }) }))
  }
  // ── What was built
  if (o.built.length || o.shots.length || said) {
    put('head', 'h:built', o.built.length ? tr('What was built') : tr('On site'))
    const several = o.built.length > 1, some = o.built.filter((x) => x.floors), on3 = (s: BuiltState): string => some.map((x) => x.on?.[s] ?? '').join('|')
    /** The few ones, by their name. */
    const called = (s: BuiltState, text: string): string => { const l = some.map((x) => (x.n[s] ? x.names?.[s] : [])), names = l.every(Boolean) ? l.flatMap((x) => x!) : []; return names.length && names.length <= NAMED ? `${text.replace(/[.。]$/, '')}: ${and(names, lang)}${/。$/.test(text) ? '。' : '.'}` : text }
    const all = (s: BuiltState): number => some.reduce((n, x) => n + x.n[s], 0)
    const whole = o.now && some.length === o.built.length && some.every((x) => x.all) ? some.reduce((k, x) => k + x.all!, 0) : 0
    if (all('done')) put('line', 'built:done', whole > 1 ? tr('{{n}} of the {{all}} pieces of the model were given as built.', { n: num(all('done')), all: num(whole) }) : n2('1 piece was given as built.', '{{n}} pieces were given as built.', all('done')), on3('done'))
    if (all('part')) put('line', 'built:part', called('part', n2('1 piece is half done.', '{{n}} pieces are half done.', all('part'))), on3('part'))
    if (all('none')) put('line', 'built:none', called('none', o.now ? n2('Somebody said that 1 piece is not built.', 'Somebody said that {{n}} pieces are not built.', all('none')) : n2('In these days somebody said that 1 piece is not built.', 'In these days somebody said that {{n}} pieces are not built.', all('none'))), on3('none'))
    const undone = some.flatMap((x) => x.undone ?? []); if (undone.length) put('line', 'built:undone', tr('It had been given as built, and it is not yet: {{names}}.', { names: and([...undone.slice(0, FEW).map(([a, c]) => a || piece(c, 1)), ...(undone.length > FEW ? [tr('{{n}} more', { n: num(undone.length - FEW) })] : [])], lang) }))
    const after = some.flatMap((x) => x.after ?? []); 
    if (after.length) {
      // The few ones by their name; of many, how many of each and the day they were written.
      const by = new Map<string, number>(); for (const [, c, d] of after) by.set(`${d}|${c}`, (by.get(`${d}|${c}`) ?? 0) + 1)
      const list = after.length <= FEW ? after.map(([a, c, d]) => `${a || piece(c, 1)} (${on(d)})`) : [...by].sort((x, y) => (x[0] < y[0] ? -1 : 1)).map(([k, n]) => { const [d, c] = k.split('|'); return `${num(n)} ${piece(c, n)} (${on(d)})` })
      put('note', 'built:after', tr('Of these days, and written down later: {{names}}.', { names: and([...list.slice(0, FEW), ...(list.length > FEW ? ['…'] : [])], lang) }), markOf(after.map((x) => x.join())))
    }
    // The place of what is done. The rest is few, and its number is said above.
    const lines = some.flatMap((x) => { const d = p.deliveries.find((y) => y.id === x.version); return x.floors!.filter((f) => f.by.done.length).map((f) => ({ id: `built:${x.stream}|${f.name}`, on: f.on, text: `${[several && d ? versionText(tr, refOf(p, d)) : '', f.name || tr('Without a storey')].filter(Boolean).join(' · ')}: ${and(f.by.done.map(([c, n, l]) => `${num(n)} ${piece(c, n)}${l ? ` (${l.join(', ')})` : ''}`), lang)}` })) })
    for (const l of lines.slice(0, FLOORS)) put('item', l.id, l.text, l.on)
    more('built:more', lines.length - FLOORS)
    if (o.built.some((x) => !x.floors || x.more)) put('note', 'built:blind', tr('Something more was said to be built, but how many pieces it is cannot be counted here.'))
    const by = people ? [...new Set(some.flatMap((x) => x.by ?? []))].sort() : []; if (by.length) put('note', 'built:by', tr('Who says it: {{names}}.', { names: and(by, lang) }))
    if (!b.versions.length) struck()
    for (const s of o.shots) out.push({ is: 'shot', id: `shot:${s.id}`, text: [s.floor, s.note].filter(Boolean).join('. '), shot: s })
    if (said && (!o.late || o.late.length)) put('note', 'late:built', o.late?.length ? tr('Built in days before, and written down now: {{names}}.', { names: and(o.late.length > FEW ? [...o.late.slice(0, FEW - 1), tr('{{n}} more', { n: num(o.late.length - FEW + 1) })] : o.late, lang) }) : tr('It was written that some pieces had been built in days before.'))
  }

  // ── The work that ended: without a model, it is what there is to tell
  if (o.tasks?.length) {
    put('head', 'h:tasks', tr('Tasks finished: {{n}}', { n: num(o.tasks.length) }))
    for (const x of o.tasks.slice(0, LIST)) put('item', `t:${x.key}`, people && x.who.length ? `${x.title} (${and(x.who, lang)})` : x.title)
    more('t:more', o.tasks.length - LIST)
  }

  // ── The versions that arrived
  if (b.versions.length) {
    put('head', 'h:versions', tr('Versions that arrived'))
    for (const { d } of [...b.versions].reverse().slice(0, LIST)) {
      const r = o.rounds.get(d.id), bits: string[] = []
      if (!previous(p, d.id)) { /* The first one changes nothing. */ }
      else if (!r) bits.push(tr('what it changed is not known here'))
      else {
        if (r.model.failure) bits.push(failureText(tr, r.model.failure, r.model.detail).replace(/[.。]$/, ''))
        else if (changesIn(r)) bits.push(and(kindCounts(r).map((k) => `${n2(...KIND_WORDS[k.kind], k.n)}${few(r, k.kind, k.n)}`), lang)); else if (!r.model.originShift && !r.model.turn) bits.push(tr('nothing changed in the model'))
        // Not counted element by element, and it is what most matters to who has already built.
        if (r.model.originShift) bits.push(tr('all the drawing is {{d}} m away from where it was: it is the drawing, and not what is built', { d: Math.hypot(...r.model.originShift).toLocaleString(lang, { maximumFractionDigits: 2 }) })); else if (r.model.turn) bits.push(tr('all the drawing was turned: it is the drawing, and not what is built'))
        if (r.counts.new) bits.push(n2('1 new problem', '{{n}} new problems', r.counts.new) + (r.rules?.asked ? ` (${n2('1 because more is asked for now', '{{n}} because more is asked for now', r.rules.asked)})` : ''))
        if (r.counts.fixed) bits.push(n2('1 problem fixed', '{{n}} problems fixed', r.counts.fixed))
      }
      put('item', `v:${d.id}`, `${versionText(tr, refOf(p, d))} (${on(d.at)})${bits.length ? `: ${bits.join('; ')}` : ''}`)
    }
    more('v:more', b.versions.length - LIST)
    struck()
  }

  // ── Issues
  const who = (i: Issue): string => (people && i.assignee.trim() ? i.assignee.trim() : '')
  const title = (i: Issue): string => { const x = [who(i), o.there?.has(i.guid) ? tr('what it was about is still in the model') : ''].filter(Boolean).join('; '); return x ? `${i.title} (${x})` : i.title }
  if (b.issues && b.issues.closed.length + old + (b.issues.openNow.length > LIST ? b.issues.opened.length + b.issues.reopened.length : 0)) {
    put('head', 'h:issues', tr('Issues'))
    const list = (k: string, text: string, l: readonly Issue[]): void => { if (!l.length) return; put('small-head', `i:${k}`, text); for (const i of l.slice(0, LIST)) put('item', `i:${k}|${i.guid}`, title(i)); more(`i:${k}:more`, l.length - LIST) }
    list('closed', tr('Closed: {{n}}', { n: num(b.issues.closed.length) }), b.issues.closed)
    // The ones that are open are named once, with what waits for somebody, unless they are too many for that list.
    if (b.issues.openNow.length > LIST && b.issues.opened.length) put('line', 'i:opened', tr('Opened and still open: {{n}}', { n: num(b.issues.opened.length) }))
    if (b.issues.openNow.length > LIST && b.issues.reopened.length) put('line', 'i:again', tr('Opened again: {{n}}', { n: num(b.issues.reopened.length) }))
    if (old) put('note', 'late:issue', n2('1 issue that was brought was opened in days before.', '{{n}} issues that were brought were opened in days before.', old))
  }
  if (!out.length) put('line', 'none', b.unread.length ? tr('Of these days there is nothing in what could be read here.') : tr('Nothing was written down in these days.'))

  // ── What waits for somebody
  const fresh = new Set(b.issues?.opened.map((i) => i.guid)), again = new Set(b.issues?.reopened.map((i) => i.guid)), wait = b.issues?.openNow ?? [], isLate = (i: Issue): boolean => !!i.due && i.due < b.to
  if (wait.length) {
    put('head', 'h:wait', tr('What waits for somebody'))
    const l = [...wait].sort((x, y) => (x.due ?? '9999').localeCompare(y.due ?? '9999') || x.n - y.n), n = wait.filter(isLate).length
    put('line', 'wait:open', n2('1 issue is open at the end of these days.', '{{n}} issues are open at the end of these days.', wait.length), markOf(wait.map((i) => i.guid)))
    if (n) put('line', 'wait:late', n2('1 is past its date.', '{{n}} are past their date.', n), markOf(wait.filter(isLate).map((i) => i.guid)))
    for (const i of l.slice(0, LIST)) { const x = [fresh.has(i.guid) ? tr('new') : again.has(i.guid) ? tr('opened again') : '', i.due ? tr(isLate(i) ? 'it was due {{date}}' : 'due {{date}}', { date: on(i.due) }) : '', who(i)].filter(Boolean).join('; '); put('item', `w:${i.guid}`, x ? `${i.title} (${x})` : i.title) }
    more('w:more', wait.length - LIST)
  }
  if (o.left) { if (!wait.length) put('head', 'h:wait', tr('What waits for somebody')); put('line', 'wait:tasks', tr('Tasks still open today: {{n}}. They are not written here.', { n: num(o.left) })) }
  // What is of an option that does not count is not work of the project: it is said apart, with its name.
  const aside = b.issues?.aside ?? []
  if (aside.length) {
    put('note', 'w:options', `${tr('Of options that do not count: {{n}}', { n: num(aside.length) })}. ${tr('They are not in the numbers of the project.')}`)
    for (const i of aside.slice(0, LIST)) { const of = optionOf(p, i); put('item', `o:${i.guid}`, of ? `${i.title} (${modelNow(tr, of)})` : i.title) }
    more('o:more', aside.length - LIST)
  }

  // ── What is not known
  const gaps = b.gaps ?? []
  if (gaps.length || b.unread.length) {
    put('head', 'h:gaps', tr('What is not known'))
    for (const g of gaps) put('item', `gap:${g.key}`, tr('{{floor}}: {{n}} days without photos', { floor: g.name, n: num(g.ago) }))
    if (b.unread.length) put('line', 'gap:unread', tr('Some records could not be read when this was made, so something may be missing.'))
  }
  return out
}

export const wholeOf = (then: readonly BuiltThen[]): number => then.reduce((m, x) => Math.max(m, x.whole ?? 0), 0)
/** Everything that stands today, for the paper of the whole project: the same words as of some days. */
export function builtToday(o: { project: Project; then: readonly BuiltThen[]; today: string; cls?: WeekIn['cls'] }, tr: Tr, lang: string, people = false): Said[] {
  const steps = o.then.flatMap((x) => [...x.of.values()].map((now) => ({ g: now.g, from: null, to: now.state, now }))), built = builtInWeek(steps, o.then)
  if (!built.some((x) => x.n.done + x.n.part + x.n.none || x.more || !x.floors)) return []
  const b = { from: '', to: o.today, late: [], versions: [], issues: null, gaps: [], unread: [] } as unknown as Between
  return weekSaid({ project: o.project, b, rounds: new Map(), built, shots: [], struck: struckIn(steps, o.then, new Set()), whole: wholeOf(o.then), now: true, cls: o.cls }, tr, lang, people)
}

/** What is news of the pieces in some days, as the week tells it: built since before, it is not. In sentences to be put in a report that a person writes. */
export function builtSentences(o: { project: Project; then: readonly BuiltThen[]; from: string; to: string; cls?: WeekIn['cls'] }, tr: Tr, lang: string): string[] {
  const steps = o.then.flatMap((x) => [...x.of.values()].filter((now) => now.since.day >= o.from && now.since.day <= o.to).map((now) => ({ g: now.g, from: null, to: now.state, now }))), b = { from: o.from, to: o.to, late: [], versions: [], issues: null, gaps: [], unread: [] } as unknown as Between
  return weekSaid({ project: o.project, b, rounds: new Map(), built: builtInWeek(steps, o.then), shots: [], cls: o.cls }, tr, lang).flatMap((s) => (s.id.startsWith('built:') ? [s.is === 'item' ? `- ${s.text}` : s.text] : []))
}

/** What somebody changed: the text there was, and theirs. Null: it is taken out. */
export type Edits = Record<string, { was: string; now: string | null; /** What it was about then. */ on?: string }>
/** With what was changed. A sentence that says something else now keeps the words of the person: the screen says that there is another. */
export const withEdits = (said: readonly Said[], edits: Edits): Said[] => said.flatMap((s) => { const e = edits[s.id]; return !e ? [s] : e.now === null ? [] : [{ ...s, text: e.now }] })
/** The ones whose own words are not the ones that were changed. */
export const movedOn = (said: readonly Said[], edits: Edits): Said[] => said.filter((s) => edits[s.id] && edits[s.id].now !== null && (edits[s.id].was !== s.text || otherThings(s, edits)))
/** The same words, about other things. What was changed before this was kept cannot tell. */
export const otherThings = (s: Said, edits: Edits): boolean => { const e = edits[s.id]; return !!e?.on && !!s.on && e.on !== s.on && e.was === s.text }

/** `first`: what the person wants to say before anything. `src`: the picture of a photo, already small and drawn again; '' when there is none. */
export function weekBlocks(o: { project: string; client: string; from: string; to: string; first?: string }, said: readonly Said[], tr: Tr, lang: string, src: ReadonlyMap<string, string> = new Map()): Block[] {
  const out: Block[] = [{ is: 'title', text: tr('Report of {{project}}', { project: o.project }), sub: [o.client, daysFrom(o.from, o.to) ? tr('From {{a}} to {{b}}', { a: day(o.from, lang), b: day(o.to, lang) }) : day(o.to, lang)].filter(Boolean).join(' · ') }]
  // A title with nothing under it is not said: everything of its part was taken out.
  const kept = said.filter((s, i) => s.is !== 'small-head' || said[i + 1]?.is === 'item').filter((s, i, all) => s.is !== 'head' || (!!all[i + 1] && all[i + 1].is !== 'head'))
  for (const x of (o.first ?? '').split(/\n+/)) if (x.trim()) out.push({ is: 'line', text: x.trim() })
  for (const s of kept) {
    const last = out[out.length - 1]
    if (s.is === 'item') { if (last.is === 'list') last.items.push(s.text); else out.push({ is: 'list', items: [s.text] }) }
    else if (s.is === 'shot') {
      const { shot } = s, pictures = [...(shot.before ? [{ src: src.get(shot.before.id) ?? '', under: day(shot.before.day, lang) }] : []), { src: src.get(shot.id) ?? '', under: day(shot.day, lang) }]
      if (last.is === 'photos') last.items.push({ text: s.text, pictures }); else out.push({ is: 'photos', items: [{ text: s.text, pictures }] })
    } else out.push({ is: s.is, text: s.text })
  }
  return out
}
