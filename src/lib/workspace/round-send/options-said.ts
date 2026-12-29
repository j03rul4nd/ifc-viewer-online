// ─── What was decided between two solutions, in the minutes ──────────────────
// Pure, and read from what is written in the project: which options there were,
// which one was chosen or put away, who, when and why. The ones that are still
// being studied are not told: nobody has decided, and they do not count.

import { replacedBy } from '../projects/decided'
import { lineOf, lineParts, nameOn, officialOf, optionsOf, type End, type Figures, type ModelThen, type Moment, type OpinionThen } from '../projects/lines'
import type { Told } from '../projects/told'
import { moneyText } from '../round/cost'
import { insteadOf } from '../round/instead'
import { inStream, previous, streamOf, type Delivery, type Project } from '../projects/model'
import { workIn, type Entry } from '../work/work-all'
import { optionRef } from './about'
import { linesText, refOf, versionText, modelText, type ModelRef } from './name'
import type { Block } from './minutes'
import { and, day, moment, type Tr } from './strings'
import { toldLines } from './told-said'

export interface OptionSaid {
  what: 'chosen' | 'kept'
  /** Without its version: the option as a whole. */
  ref: ModelRef
  at: string; by: string; why: string
  /** It was put away because this one was chosen: nobody gave a reason of its own. */
  instead?: ModelRef
  /** The version it became. */
  as?: string
  /** What else there was to choose from. */
  among: ModelRef[]
  /** The chain that was decided about. */
  of: string
  /** What was compared that day, of each solution, the ones left out too. `ref`: of an option. */
  figures: Array<Figures & { ref?: ModelRef }>
  opinions: Array<OpinionThen & { ref?: ModelRef }>
  /** The version that counted that day, and what the discipline was called. '' and absent when nobody wrote it. */
  current?: string; model?: ModelThen
  /** What whoever decided was warned about. */
  told?: Told
  /** What it took the place of: a decision that had been taken back, or one of another copy of the project. */
  replaces?: Moment[]
  /** It is the one of another day, made to stand again. */
  again?: Moment
  /** The names of that day were not kept: these are the ones of today. */
  today?: true
}
/** A task that came out of what was decided about the options of a chain. */
export interface OptionTask { of: string; title: string; who: readonly string[]; due: string }
/** Questions are not work that came out: they were what was asked before. */
export function optionTasks(p: Project, entries: readonly Entry[], name: (id: string) => string): OptionTask[] {
  return entries.flatMap((e) => {
    const link = e.kind === 'task' ? workIn(e)?.links.find((l) => l.type === 'options' && l.parent === p.id) : undefined, d = link && p.deliveries.find((x) => x.id === link.id)
    return d ? [{ of: officialOf(streamOf(d)), title: e.title, who: e.who.map(name), due: e.due }] : []
  })
}
const thenModel = ({ t, own, lines }: ModelRef): ModelThen => ({ t, own, lines })
const nth = (label: string): number => Number(/^v(\d+)$/.exec(label)?.[1] ?? 0)
/** What the version that counted that day was called: as it was written that day. Of what was decided before that was written down, by what was compared; or by the one before, if nobody deleted one in between. '' when it is not known. */
function currentThen(p: Project, end: End, as: Delivery | undefined): string {
  const said = end.there?.current?.label ?? (end.there ? '' : end.figures?.find((f) => f.problems !== undefined)?.label), before = as && previous(p, as.id)
  return said ?? (as && before && nth(as.label) - nth(before.label) <= 1 ? before.label : '')
}

/** Every decision about the options of a project, the oldest first. `as`: only the ones of the moment in which that version was chosen. */
export function optionsSaid(p: Project, o: { as?: Delivery; since?: (at: string) => boolean } = {}): OptionSaid[] {
  const ended = (p.lines ?? []).flatMap((l) => (l.end && officialOf(l.id) !== l.id ? [{ l, end: l.end }] : []))
  const chosen = o.as && ended.find((x) => x.end.as === o.as!.id), mine = ended.filter((x) => (o.as ? !!chosen && x.end.at === chosen.end.at && officialOf(x.l.id) === officialOf(chosen.l.id) : !o.since || o.since(x.end.at)))
  // How each one is, is what these lines say.
  const bare = ({ now: _, ...r }: ModelRef): ModelRef => ({ ...r, v: '' }), stands = (x: { l: { id: string }; end: End }): Moment[] => replacedBy(p, x.l.id, x.end).map(({ at, by }) => ({ at, by }))
  return mine.sort((a, b) => a.end.at.localeCompare(b.end.at) || Number(a.end.what === 'kept') - Number(b.end.what === 'kept')).map(({ l, end }) => {
    const of = officialOf(l.id), model = end.there?.model, as = end.as ? p.deliveries.find((d) => d.id === end.as) : undefined, became = as?.label ?? end.there?.as, was = end.what === 'chosen' ? currentThen(p, end, as) : ''
    /** An option by the name it had that day, whatever it is called now and whatever is left of it. */
    const option = (s: string): ModelRef => {
      const line = lineOf(p, s), kept = end.there?.names?.find((n) => n.id === s), name = kept ? kept.name ?? '' : line ? nameOn(line, end.at) : ''
      return model ? { ...model, lines: [...model.lines, { is: 'option', tag: lineParts(s)?.tag ?? '', name }], v: '' } : ((r) => ({ ...r, lines: r.lines.map((x, i) => (i === r.lines.length - 1 && x.is === 'option' ? { ...x, name } : x)) }))(bare(optionRef(p, s)))
    }
    // Written before each one said which option it was of: by its version, or by its letter when that is not here any more.
    const byLabel = (id: string | undefined, label: string): string | undefined => { const d = p.deliveries.find((x) => (id ? x.id === id : x.label === label && officialOf(streamOf(x)) === of)), s = d ? streamOf(d) : `${of}~o${/^([A-Z]{1,2})\d+$/.exec(label)?.[1] ?? '?'}`; return s !== of && (d || lineOf(p, s)) ? s : undefined }
    const ref = (s: string | undefined): { ref?: ModelRef } => (s ? { ref: option(s) } : {}), took = insteadOf(p, l.id, end), replaces = stands({ l, end })
    // The ones that were there that day: the current version of then, and the options that had come and nobody had decided about.
    const others = end.what !== 'chosen' ? [] : end.there ? end.there.options ?? [] : optionsOf(p, of).filter((s) => { const e = lineOf(p, s)?.end, first = inStream(p, s)[0]; return s !== l.id && !!first && first.at <= end.at && (!e || e.at >= end.at) })
    const base = model ?? thenModel(refOf(p, { ...(inStream(p, of)[0] ?? { fileName: '', ...(of ? { stream: of } : {}) }), label: was }))
    return {
      what: end.what, ref: option(l.id), at: end.at, by: end.by.trim(), ...(took ? { why: '', instead: option(took.id) } : { why: end.why?.trim() ?? '' }), ...(became ? { as: became } : {}), of,
      figures: (end.figures ?? []).map((f) => ({ ...f, ...ref(f.option ?? byLabel(f.of, f.label)) })), opinions: (end.opinions ?? []).map((x) => ({ ...x, ...ref(x.pick === undefined ? byLabel(undefined, x.label) : x.pick) })),
      among: [...(was ? [{ ...base, v: was }] : []), ...others.map(option)],
      ...(was ? { current: was } : {}), ...(model ? { model } : {}), ...(end.told ? { told: end.told } : {}), ...(replaces.length ? { replaces } : {}), ...(end.of ? { again: end.of } : {}), ...(end.there?.names ? {} : { today: true as const }),
    }
  })
}
/** Each choice between options in a sentence for the client, the last one first, with its reason unless it says an amount: that one is for whoever sends the page to write. */
export function choicesSaid(p: Project, tr: Tr, lang: string): Array<{ key: string; text: string }> {
  return optionsSaid(p).filter((x) => x.what === 'chosen').reverse().map((x) => ({ key: `choice:${x.of}|${x.at}`, text: [tr('{{what}} was chosen on {{day}}.', { what: modelText(tr, x.ref), day: day(x.at.slice(0, 10), lang) }), x.why && !saysMoney(x.why) && tr('Why: “{{why}}”', { why: x.why })].filter(Boolean).join(' ') }))
}
/** Pieces by their name, of each kind: in a paper for the client the rest are counted. */
const MOST_NAMED = 8
const COIN = /[€$£¥฿₣]|(?:^|[^\p{L}])(?:EUR|USD|GBP|CHF|JPY|CNY|RMB|THB|euros?|dollars?|dólar(?:es)?|dòlars?|dollari?|yen(?:es)?|yuan(?:es)?)(?![\p{L}])|ユーロ|欧元|円|ยูโร|บาท/iu
const PRICED = /(?:^|[^\p{L}])(?:costs?|costes?|costos?|costar?|costará|cuestan?|precios?|presupuesto|preus?|prix|coûts?|coûter?|preis\p{L}*|kosten|kostet|prezz[oi]|custos?|custam?|preços?|prices?|budget|pounds?|libras?|lliures|sterlin[ae]|francs?|franken|franchi|francos?)(?![\p{L}])|費用|価格|値段|费用|价格|ราคา|ค่าใช้จ่าย/iu
/** Somebody wrote an amount: a sign or the name of a currency, or a figure beside what it costs. */
export const saysMoney = (text: string): boolean => COIN.test(text) || (/\d/.test(text) && PRICED.test(text))
/** The reasons a client would read with money in them. */
export const moneyIn = (list: readonly OptionSaid[]): number => new Set(list.filter((x) => saysMoney(x.why)).map((x) => x.why)).size

/** `named`: the names go too. `money`: also the reasons that say an amount; if not, that one is left out, and whoever sends it is told on the screen. */
export function optionsBlocks(list: readonly OptionSaid[], tr: Tr, lang: string, named: boolean, money = false, tasks: readonly OptionTask[] = []): Block[] {
  if (!list.length) return []
  // Several are put away in one moment, and it was one comparison.
  const seen = new Set<string>(), once = list.filter((x) => { const key = `${x.of}|${x.at}`; if (seen.has(key) || !(x.figures.length || x.opinions.length)) return false; seen.add(key); return true }), mine = tasks.filter((t) => list.some((x) => x.of === t.of))
  return [{ is: 'head', text: tr('What was chosen') }, { is: 'list', items: list.map((x) => {
    const v = { option: modelText(tr, x.ref), date: moment(x.at, lang), who: x.by, label: x.as ?? '' }, who = named && !!x.by
    return [
      x.what === 'chosen' ? (who ? tr('{{option}} was chosen on {{date}} by {{who}}.', v) : tr('{{option}} was chosen on {{date}}.', v)) : who ? tr('{{option}} was put away on {{date}} by {{who}}.', v) : tr('{{option}} was put away on {{date}}.', v),
      x.as && tr('It is {{label}}.', v), x.among.length > 0 && tr('There was also: {{list}}.', { list: and(x.among.map((r) => (r.v ? versionText(tr, r) : modelText(tr, r))), lang) }),
      // Said once for each moment, by the first line of it.
      x.replaces && list.find((y) => y.of === x.of && y.at === x.at) === x && x.replaces.map((m) => (named && m.by.trim() ? tr('It replaces the decision of {{date}} ({{who}}).', { date: moment(m.at, lang), who: m.by.trim() }) : tr('It replaces the decision of {{date}}.', { date: moment(m.at, lang) }))).join(' '),
      x.again && !x.instead && (named && x.again.by.trim() ? tr('It had been decided on {{date}} by {{who}}, and it was made to stand again.', { date: moment(x.again.at, lang), who: x.again.by.trim() }) : tr('It had been decided on {{date}}, and it was made to stand again.', { date: moment(x.again.at, lang) })),
      x.instead ? tr('{{option}} was chosen.', { option: modelText(tr, x.instead) }) : !x.why ? tr('Nobody wrote why.') : (money || !saysMoney(x.why)) && tr('Why: “{{why}}”', { why: x.why }),
    ].filter(Boolean).join(' ')
  }) }, ...(list.some((x) => x.today && [x.ref, ...x.among].some((r) => r.lines.some((l) => l.is === 'option' && l.name))) ? [{ is: 'note' as const, text: tr('The names of the options are the ones of today: the ones of that day were not kept.') }] : []),
  ...list.flatMap((x): Block[] => { const said = toldLines(tr, x.told, { base: x.current ?? '', lang, most: MOST_NAMED }); return said.length ? [{ is: 'small-head', text: tr('What was known of {{option}} that day', { option: modelText(tr, x.ref) }) }, { is: 'list', items: said }] : [] }),
  ...once.flatMap((x) => comparedBlocks(x, tr, lang, named, money)),
  ...(named && mine.length ? [{ is: 'small-head' as const, text: tr('Tasks that came out of it') }, { is: 'list' as const, items: mine.map((t) => [t.title, t.who.join(', ') || tr('Without a person'), t.due && tr('due {{date}}', { date: day(t.due, lang) })].filter(Boolean).join(' · ')) }] : [])]
}

/** The problems an option had. Written before its own were counted apart: of the ones nobody could compare it is not known whose they are. */
const totalOf = (f: Figures): { n?: number; least?: boolean } => (f.total !== undefined ? { n: f.total } : f.only === undefined ? {} : { n: f.only + (f.both ?? 0), least: !!f.unknown })
/** The solutions as they were compared that day, and what each one thought. What was not known is said, and is never a zero. */
export function comparedBlocks(x: OptionSaid, tr: Tr, lang: string, named: boolean, money: boolean): Block[] {
  const num = (n: number): string => n.toLocaleString(lang), unknown = tr('not known'), called = (f: { label: string; ref?: ModelRef }): string => (f.ref ? `${linesText(tr, { ...f.ref, lines: f.ref.lines.filter((l) => l.is === 'option') })} · ${f.label}` : f.label)
  const base = x.figures.find((f) => f.problems !== undefined), says = (n: number | undefined): string => (n === undefined ? unknown : num(n)), sure = (f: Figures, n: string): string => (f.loose ? tr('{{n}}, to be confirmed', { n }) : n), out: Block[] = []
  if (x.figures.length) {
    // Made to stand again, what is read was compared the day it was decided.
    out.push({ is: 'small-head', text: tr('What was compared on {{date}}', { date: moment(x.again?.at ?? x.at, lang) }) })
    out.push({
      is: 'table', head: [tr('Solution'), tr('Problems'), ...(base ? [tr('That {{label}} does not have', { label: base.label })] : []), tr('Clashes'), tr('Pieces that differ'), ...(money ? [tr('Cost')] : [])],
      rows: x.figures.map((f) => { const own = f === base, all = totalOf(f), seen = f.pieces === undefined ? unknown : f.some ? tr('at least {{n}}', { n: num(f.pieces) }) : num(f.pieces); return [called(f), own ? says(f.problems) : all.least ? tr('at least {{n}}', { n: num(all.n!) }) : says(all.n), ...(base ? [own ? '—' : says(f.only)] : []), sure(f, f.least && f.clashes !== undefined ? tr('at least {{n}}', { n: num(f.clashes) }) : says(f.clashes)), own ? '—' : f.data ? tr('{{n}}, and {{m}} only in their data', { n: seen, m: num(f.data) }) : seen, ...(money ? [own ? '—' : f.cost === undefined ? unknown : f.cost ? moneyText(f.cost, f.currency ?? 'EUR', lang) : tr('The same')] : [])] }),
    })
  }
  if (named && x.opinions.length) {
    out.push({ is: 'small-head', text: tr('What each one thought') })
    out.push({ is: 'list', items: x.opinions.map((o) => `${o.who}${o.by ? ` (${tr('{{who}} wrote it down', { who: o.by })})` : ''}: ${called(o)}${o.why && (money || !saysMoney(o.why)) ? `. ${tr('Why: “{{why}}”', { why: o.why })}` : ''}`) })
  }
  return out
}
