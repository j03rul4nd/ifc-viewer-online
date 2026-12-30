// ─── The minutes of a version, for the client ────────────────────────────────
// Pure. What is said is decided here once, as blocks; the plain text is made
// here and the printed page in sections/round/minutes. Somebody who was not in
// the project reads it: no codes, no names of tools, nobody to blame, and what
// is not known is written like the rest.

import { loosePairs, looseSides } from '../round-clash/place'
import { inCompany, tagOf } from '../share/number'
import type { ChangeKind } from '../../compare/revision-types'
import { failsAnyway } from '../decide/print'
import { asOf, isOverdue, localDay, type Issue } from '../issues/model'
import { isOption, officialOf } from '../projects/lines'
import { emptyProperty, latestIn, streamOf, type Delivery, type Project, type StoredIssue } from '../projects/model'
import { costOf, lineChanged, moneyText, roundCost } from '../round/cost'
import type { Cost, CostLine, NoCost } from '../round/cost-types'
import { partCounts } from '../round/parts'
import { mustBeCurrent } from '../round/stale'
import { ROUND_STATES, type Round, type UnknownWhy } from '../round/types'
import { inGround } from '../round-clash/basics'
import { endsOf } from '../round-clash/pairs'
import { optionsBlocks, optionsSaid, type OptionSaid, type OptionTask } from './options-said'
import type { ClashCause, ClashRun, ClashSide } from '../round-clash/types'
import { copiesIn } from '../round-clash/where'
import type { AcceptedLine } from './accepted'
import { EMPTY } from './examples'
import { leftIn, leftText, pairsOf, stillThere, toldOf, type Told } from './left'
import { classText, plainClass } from './minutes-words'
import { modelText, plainText, refOf, versionText, type ModelRef, type OptionNow } from './name'
import { ruleText } from './rule-text'
import { rulesBlocks, rulesSaid, type RulesSaid } from './rules-said'
import { ofChain, people, until } from './send'
import { and, day, many, moment, type Tr } from './strings'
import { newsLine, newsOf } from './news'

export { ruleText }

// ── The minutes: what there is to say ─────────────────────────────────────────

/** One rule of the check and how it stands. `accepted`: of the ones in the version, how many are left as they are. */
export interface RuleRow { rule: string; new: number; same: number; fixed: number; accepted: number }
export interface MinutesIssue extends Told { /** Two with one title are told apart by it, and it is how they are asked for. */ n: number; due: string | null; late: boolean }
export interface MinutesData {
  project: string
  client: string
  /** The version with its model: two of one discipline are told apart. */
  ref: ModelRef
  before: string | null
  /** When the version came in, and the day these minutes are made. */
  date: string
  written: string
  /** Without the ones somebody accepted, that are counted apart. */
  counts: Round['counts']
  /** Problems left as they are. They are always said: a client would take them for work to do. */
  settled: number
  /** Of the ones listed: `cut` when there are more. In a first version, all of them are in `new`. */
  rules: RuleRow[]
  cut: boolean
  /** Of the pieces of data left empty, in how many elements the most common one is: one line of the check may speak for hundreds. */
  emptyIn: number
  /** Of the new ones, how many were like that before and nobody asked for it; and of the ones before, how many are not asked for any more. */
  asked?: number; dropped?: number
  /** Nothing to compare it with, and yet it is not the first: the one before it is not in the project any more. Its name, or '' when nobody wrote it. */
  after?: string
  /** There is a version before, and this one looks like another building. */
  alone?: true
  model: Round['model']
  /** What changed, with the same walls together, as on the screen. */
  quantities: CostLine[]
  cost: Cost | null
  noCost: NoCost | null
  retyped: number
  /** `sides` has only what was measured, in the order of the run; `others`: clashes between two other models, that are not of this version. */
  clashes: { run: ClashRun; sides: ModelRef[]; missing: ModelRef[]; at: number; others: number } | null
  closed: MinutesIssue[]
  /** With `named` false there is one group and no name in it. */
  open: Array<{ who: string; issues: MinutesIssue[] }>
  named: boolean
  unknown: Array<[UnknownWhy, number]>
  /** Of the ones that could not be compared, the ones that do fail in this version. */
  loose: number
  /** With which rules it was checked, when the project has its own or has changed them. */
  checked: RulesSaid | null
  /** The issues could not be read: nothing can be said of them. */
  noIssues: boolean
  /** Decisions nobody has taken yet: a client would take a review half done for a finished one. */
  undecided: number
  /** Clashes left as they are. */
  settledClashes: number
  /** Each decision with its reason, who and when. Only when the person says so. */
  accepted?: readonly AcceptedLine[]
  /** It was an option: what there was to choose from, and why this one. */
  options?: readonly OptionSaid[]
  tasks?: readonly OptionTask[]
  /** Of an option: the version that does count. */
  current?: string; /** With the reasons that say an amount. */ moneySaid?: true
}

const NONE: Round['counts'] = { new: 0, same: 0, fixed: 0, gone: 0, unknown: 0 }
/** In how many elements each piece of data is empty now: what was empty before and what is since then are two lines of one. */
export function emptyNow(r: Pick<Round, 'items'>): Map<string, number> {
  const m = new Map<string, number>()
  for (const x of r.items) if (x.rule === EMPTY && !x.old && x.state !== 'fixed' && x.state !== 'gone') { const k = emptyProperty(x) || x.id; m.set(k, (m.get(k) ?? 0) + (x.count?.after ?? 0)) }
  return m
}

const nthOf = (label: string): number => Number(/^(?:v|[A-Z]{1,2})(\d+)$/.exec(label)?.[1] ?? 0)
/** Of a version that was decided, what its discipline was called that day. */
const refThen = (p: Project, d: Delivery, options: readonly OptionSaid[]): ModelRef => { const m = options.find((x) => x.what === 'chosen')?.model; return m ? { ...refOf(p, d), ...m } : refOf(p, d) }
export function minutesData(o: { project: Project; delivery: Delivery; from: Delivery | null; round: Round; /** Null when they could not be read. */ issues: readonly Issue[] | null; clashes: ClashRun | null; /** Clashes left out of that run, because they are of two other models (decide/scope). */ others?: number; /** Always given: how many are said in any case. */ accepted?: readonly AcceptedLine[]; /** With the reason of each, who and when. */ withReasons?: boolean; /** The problems of this version, to say how many are left of each issue. */ found?: readonly StoredIssue[] | null; /** The reasons of what was chosen that say an amount go too. */ withMoney?: boolean; /** What it costs, with the prices of the project. The client may not be meant to see it. */ withCost?: boolean; /** Only when the person says so: a client does not need to know who has what. */ withPeople?: boolean; /** The ones that came out of what was decided. */ tasks?: readonly OptionTask[]; undecided?: number; today?: string }): MinutesData {
  mustBeCurrent(o.project, o.round)
  const { project: p, delivery: d, round: r } = o, today = o.today ?? localDay(), next = until(p, d), stream = streamOf(d), mine = ofChain(next ? (o.issues ?? []).flatMap((i) => asOf(i, next) ?? []) : o.issues ?? [], p, stream)
  const problems = (o.accepted ?? []).filter((x) => x.rule), settled = problems.reduce((n, x) => n + x.n, 0)
  // Another building: its problems are its own, and nothing is new, or fixed, against the one before.
  const from = r.model.failure === 'other-model' ? null : o.from, alone = !!o.from && !from
  const rows = new Map<string, RuleRow>(), row = (rule: string): RuleRow => { const had = rows.get(rule); if (had) return had; const x = { rule, new: 0, same: 0, fixed: 0, accepted: 0 }; rows.set(rule, x); return x }
  // Of a first version all of them are its own, whatever they are called.
  for (const x of r.items) { if (alone && x.old) continue; const s = from ? x.state : 'new'; if (s === 'new' || s === 'same' || s === 'fixed') row(x.rule)[s]++ }
  // They stay in their column: new and accepted is still new, and these numbers are the ones of the version's page.
  for (const x of problems) row(x.rule!).accepted += x.n
  const said = (i: Issue): MinutesIssue => ({ n: inCompany(i.projectId) ? 0 : i.n, ...toldOf(i, o.found === undefined ? null : leftIn(i, p, d, o.found, r)), due: i.due, late: isOverdue(i, today) })
  // Closed between this version and the next one, whoever did it.
  const closedHere = (i: Issue): boolean => { const e = i.events.filter((x) => x.what === 'status').pop(); return (i.status === 'resolved' || i.status === 'closed') && !!e && e.at >= d.at && (!next || e.at < next) }
  const open = mine.filter((i) => i.status === 'open' || i.status === 'in_progress'), why = new Map<UnknownWhy, number>()
  for (const x of r.items) if (x.state === 'unknown' && x.why) why.set(x.why, (why.get(x.why) ?? 0) + 1)
  const money = o.withCost && p.prices ? roundCost(r, p.prices) : null, side = (s: ClashSide): ModelRef => refOf(p, p.deliveries.find((x) => x.id === s.deliveryId) ?? s)
  // For the same day, the worst crossing first, and the ones of the ground after the ones of the building.
  const pairOf = (a: string, b: string): string => (a < b ? `${a}|${b}` : `${b}|${a}`), deep = new Map((o.clashes?.clashes ?? []).map((c) => [pairOf(c.a.g, c.b.g), (c.depth ?? 0) + (inGround(c) ? 0 : 1e3)]))
  const heavy = new Map(open.map((i) => [i.guid, Math.max(0, ...(i.clash?.pairs ?? []).map((x) => { const e = endsOf(x); return (e && deep.get(pairOf(e[0].g, e[1].g))) ?? 0 }))])), worst = (l: readonly Issue[]): Issue[] => [...l].sort((a, b) => heavy.get(b.guid)! - heavy.get(a.guid)!)
  const options = optionsSaid(p, { as: d })
  const byDue = (a: MinutesIssue, b: MinutesIssue): number => (a.due ?? '9999').localeCompare(b.due ?? '9999')
  return {
    ...(options.length ? { options, ...(o.tasks?.length ? { tasks: o.tasks } : {}), ...(o.withMoney || o.withCost ? { moneySaid: true as const } : {}) } : {}), project: p.name, client: p.client, ref: refThen(p, d, options), ...(isOption(stream) ? { current: latestIn(p, officialOf(stream))?.label ?? '' } : {}), before: from?.label ?? null, ...(!o.from && nthOf(d.label) > 1 ? { after: options[0]?.current ?? '' } : {}), ...(alone ? { alone: true as const } : {}), date: d.at, written: today, counts: from ? r.counts : { ...NONE, new: alone ? d.total : Math.max(d.total, ROUND_STATES.reduce((n, s) => n + r.counts[s], 0)) }, settled,
    rules: [...rows.values()].filter((x) => x.new > 0 || x.same > 0 || x.fixed > 0 || x.accepted > 0).sort((a, b) => b.new - a.new || b.same - a.same || b.fixed - a.fixed || (a.rule < b.rule ? -1 : 1)), cut: !!r.cut, emptyIn: Math.max(0, ...emptyNow(r).values()), model: r.model, ...(r.rules?.asked ? { asked: r.rules.asked } : {}), ...(r.rules?.dropped ? { dropped: r.rules.dropped } : {}),
    quantities: costOf(r.quantities ?? [], undefined).lines.filter(lineChanged), cost: money?.cost ?? null, noCost: money?.why ?? null, retyped: money?.retyped ?? 0,
    clashes: o.clashes && { run: o.clashes, sides: o.clashes.sides.map(side), missing: o.clashes.notChecked.map((x) => side(x.side)), at: o.clashes.sides.findIndex((s) => s.deliveryId === d.id), others: o.others ?? 0 },
    closed: mine.filter(closedHere).map((i) => ({ n: inCompany(i.projectId) ? 0 : i.n, title: i.title, due: i.due, late: false, ...(!next && stillThere(i, p, pairsOf(o.clashes), { found: o.found ?? null, round: r }) ? { there: true as const } : {}) })), settledClashes: o.clashes ? (o.accepted ?? []).reduce((n, x) => n + (x.rule ? 0 : x.n), 0) : 0,
    open: !open.length ? [] : o.withPeople ? people(open).map((g) => ({ who: g.who, issues: worst(g.list).map(said).sort(byDue) })).sort((a, b) => Number(!a.who) - Number(!b.who) || a.who.localeCompare(b.who)) : [{ who: '', issues: worst(open).map(said).sort(byDue) }],
    named: !!o.withPeople, undecided: o.undecided ?? 0, noIssues: !o.issues, unknown: [...why].sort((a, b) => b[1] - a[1]), loose: from ? r.items.filter(failsAnyway).length : 0, checked: rulesSaid(p, d, o.found), ...(o.withReasons && o.accepted?.length ? { accepted: o.accepted } : {}),
  }
}

// ── The minutes: how it is said ───────────────────────────────────────────────

export { classText, plainClass }

export type Block =
  | { is: 'title'; text: string; sub: string }
  | { is: 'head' | 'small-head' | 'line' | 'strong' | 'note'; text: string }
  | { is: 'list'; items: string[] }
  /** The first column is text and the rest are numbers. */
  | { is: 'table'; head: string[]; rows: string[][] }
  /** One thing each, with its picture when there is one. */
  | { is: 'cards'; items: Array<{ title: string; sub: string; picture?: string }> }
  /** One place each: one photo, or two of different days side by side, each with what is written under it. */
  | { is: 'photos'; /** Pictures made for it: not cut to a shape. */ whole?: true; /** Each one as wide as the page. */ wide?: true; items: Array<{ text: string; pictures: Array<{ src: string; under: string }> }> }

export const KIND_WORDS: Record<Exclude<ChangeKind, 'unchanged'>, [string, string]> = {
  added: ['1 new element', '{{n}} new elements'], removed: ['1 element removed', '{{n}} elements removed'], moved: ['1 element moved', '{{n}} elements moved'], reshaped: ['1 element with another shape or size', '{{n}} elements with another shape or size'], type_changed: ['1 element of another type', '{{n}} elements of another type'],
  properties_changed: ['1 element with other data', '{{n}} elements with other data'], relations_changed: ['1 element in another storey or group', '{{n}} elements in another storey or group'],
} as Record<Exclude<ChangeKind, 'unchanged'>, [string, string]>
const WHY: Record<UnknownWhy, string> = {
  'other-check': 'The two versions were checked with different requirements.', 'not-run': 'A check could not finish in one of the versions.', 'list-cut': 'There are too many of one kind to follow them one by one.', 'no-findings': 'The list of problems of the version before was not kept.',
  'no-snapshot': 'The elements of one of the versions could not be read.', 'not-recognised': 'The elements could not be recognised from one version to the other.', 'repeated-id': 'Several elements share one identifier.',
  'not-asked': 'Some elements are still there, but the check does not look at them any more.', 'field-gone': 'Some empty data was removed instead of filled in.', 'says-nothing': 'Some empty data was filled in with something that says nothing, like “-”.',
  'other-model': 'It does not look like the same model.',
}
const MAX_RULES = 8, MAX_ROWS = 20, MAX_CAUSES = 10, MAX_LISTED = 25

/** How the screens say it, that are not here: the sentence of a cause of clashes, and what several elements of a class are called. */
export interface ClashWords { cause: (c: ClashCause, run: ClashRun) => string; /** '' when there is no word for it. */ cls: (c: string) => string }

const howItIs = (tr: Tr, n: OptionNow, current = ''): string => n.is === 'open' || n.is === 'kept'
  ? [n.is === 'open' ? tr('This is an option that is being studied: nobody has decided that it will be built.') : tr('This option was put away: it is not what will be built.'), current && tr('The current version is {{label}}.', { label: current })].filter(Boolean).join(' ')
  : n.is === 'past' ? tr('This is not the last one of this option: {{label}} came after it.', { label: n.v }) : n.v ? tr('This option was chosen: it is {{label}}.', { label: n.v }) : tr('This option was chosen.')

export function minutesBlocks(d: MinutesData, tr: Tr, lang: string, words?: ClashWords): Block[] {
  const out: Block[] = [], num = (n: number, digits = 0): string => n.toLocaleString(lang, { maximumFractionDigits: digits, minimumFractionDigits: 0 }), n2 = (one: string, several: string, n: number, vars?: Record<string, unknown>): string => (vars ? tr(n === 1 ? one : several, { n: num(n), ...vars }) : many(tr, one, several, n, lang))
  const head = (text: string): void => { out.push({ is: 'head', text }) }, line = (text: string): void => { out.push({ is: 'line', text }) }, note = (text: string): void => { out.push({ is: 'note', text }) }
  const list = (items: string[], max: number): void => { if (items.length) out.push({ is: 'list', items: items.length > max + 1 ? [...items.slice(0, max), tr('and {{n}} more', { n: num(items.length - max) })] : items }) }
  /** The word the review has for it: one element has one name in the whole of the minutes. */
  const up = (x: string): string => x.charAt(0).toLocaleUpperCase(lang) + x.slice(1), wordOf = (x: string): string => up(words?.cls(x) || plainClass(tr, x))
  // A repeated name is seldom a fault: as in the page of the version, it is said apart and does not swell the table.
  const names = d.cut ? undefined : d.rules.find((x) => x.rule === 'RULE_DUPLICATE_NAME' && !x.accepted), rules = d.rules.filter((x) => x !== names)
  const first = d.before === null, c = names ? { ...d.counts, new: d.counts.new - names.new, same: d.counts.same - names.same, fixed: d.counts.fixed - names.fixed } : d.counts

  // Two versions with one name in one day, and one of them was taken back: the hour tells them apart.
  const chosen = d.options?.find((x) => x.what === 'chosen')
  out.push({ is: 'title', text: tr('Minutes of {{version}}', { version: plainText(tr, d.ref) }), sub: [d.project, d.client, day(d.written, lang), ...(chosen ? [tr('Decided on {{date}}', { date: moment(chosen.at, lang) })] : [])].filter(Boolean).join(' · ') })
  // Before any number: whoever reads it may think that this is what is going to be built.
  if (d.ref.now) out.push({ is: 'strong', text: howItIs(tr, d.ref.now, d.current) })
  // A meeting some days later is not of the day the file came in.
  if (localDay(new Date(d.date)) !== d.written) line(tr('This version came in on {{date}}.', { date: day(d.date, lang) }))
  if (d.undecided) line(n2('1 finding of the check of the models is still to be looked at. It is not an issue yet.', '{{n}} findings of the check of the models are still to be looked at. They are not issues yet.', d.undecided))
  if (d.options) out.push(...optionsBlocks(d.options, tr, lang, d.named, d.moneySaid, d.tasks))
  // By the names these minutes use for each model: a client does not see the names of the files.
  const named: ClashRun | null = d.clashes && { ...d.clashes.run, sides: d.clashes.run.sides.map((s, i) => ({ ...s, stream: d.clashes!.sides[i].t, fileName: modelText(tr, d.clashes!.sides[i]) || d.clashes!.sides[i].v })) }
  // How this one is was said at the top: only of the others it is said beside the name.
  const own = versionText(tr, d.ref), called = (s: ModelRef): string => (versionText(tr, s) === own ? plainText : versionText)(tr, s)
  if (d.checked) out.push(...rulesBlocks(d.checked, tr, lang))
  // What crosses in the building is read before what is missing in its data.
  const clashesFirst = !d.model.scale && !!d.clashes?.run.total
  if (clashesFirst) clashes()

  head(first ? tr('Problems') : tr('Problems compared with {{before}}', { before: d.before }))
  if (first) line(d.alone ? failureText(tr, 'other-model') : d.after ? tr('The version before it, {{label}}, is not in the project any more: there is nothing to compare it with.', { label: d.after }) : d.after === '' ? tr('The version before it is not in the project any more: there is nothing to compare it with.') : tr('This is the first version: there is nothing to compare it with.'))
  if (rules.length || c.new + c.same + c.fixed + d.settled > 0) {
    const cols = first ? (['new'] as const) : (['new', 'same', 'fixed'] as const), names = { new: first ? tr('Found') : tr('New'), same: tr('Still there'), fixed: tr('Fixed') }, cells = (x: Omit<RuleRow, 'rule'>): string[] => [...cols.map((k) => num(x[k])), ...(d.settled ? [num(x.accepted)] : [])]
    const some = rules.length > MAX_RULES + 1 ? rules.slice(0, MAX_RULES) : rules, rest = rules.slice(some.length), sum = (k: keyof Omit<RuleRow, 'rule'>): number => rest.reduce((n, x) => n + x[k], 0)
    out.push({ is: 'table', head: [tr('Problem'), ...cols.map((k) => names[k]), ...(d.settled ? [tr('Of them, accepted')] : [])], rows: [
      ...some.map((x) => [ruleText(tr, x.rule, lang), ...cells(x)]), ...(rest.length ? [[tr('Other problems'), ...cells({ new: sum('new'), same: sum('same'), fixed: sum('fixed'), accepted: sum('accepted') })]] : []),
      ...(rules.length !== 1 || d.cut ? [[tr('Total'), ...cells({ new: c.new, same: c.same, fixed: c.fixed, accepted: d.settled })]] : []),
    ] })
    if (d.cut) note(tr('There are more than this list can hold. The total counts them all.'))
    if (rules.some((x) => x.rule === EMPTY)) note(d.emptyIn > 1 ? tr('Each piece of data left empty is counted once. The one that is missing the most is missing in {{n}} elements.', { n: num(d.emptyIn) }) : tr('Each piece of data left empty is counted once, even when many elements lack it.'))
  } else if (first || !c.unknown) line(first || c.gone ? tr('No problems were found in this version.') : tr('No problems were found in this version or in the one before.'))
  if (names && names.new + names.same) note(n2('And 1 repeated name, that is seldom a fault.', 'And {{n}} repeated names, that are seldom a fault.', names.new + names.same))
  if (d.asked) note(n2('1 of the new ones was already like that: it is now that it is asked for.', '{{n}} of the new ones were already like that: it is now that they are asked for.', d.asked))
  if (d.dropped) note(n2('1 from before is not asked for any more. It is not fixed.', '{{n}} from before are not asked for any more. They are not fixed.', d.dropped))
  if (c.gone) note(n2('1 more is gone because its element was removed.', '{{n}} more are gone because their elements were removed.', c.gone))
  // They fail: that they could not be compared is the second thing.
  if (d.loose) note(n2('1 more is in this version, and it is not known if it is new. The end of these minutes says why.', '{{n}} more are in this version, and it is not known if they are new. The end of these minutes says why.', d.loose))
  if (c.unknown > d.loose) note(n2('1 more could not be compared. The end of these minutes says why.', '{{n}} more could not be compared. The end of these minutes says why.', c.unknown - d.loose))

  if (!clashesFirst && !d.model.scale) clashes()

  if (!first) {
    head(tr('Changes in the model'))
    const m = d.model, parts = partCounts({ model: m }), said = (l: typeof parts.first): string[] => l.map((k) => n2(...KIND_WORDS[k.kind], k.n)), news = new Map(newsOf({ model: m }).map((x) => [x.kind, newsLine(x, tr, lang)])), kinds = parts.first.map((k) => news.get(k.kind) ?? said([k])[0]), x = m.notCompared
    const whole = !m.place && !x.unreadable && !x.noGeometry && !x.noIdentity && !x.meshOnly && !x.notRecognised
    if (m.failure) line(failureText(tr, m.failure, m.detail))
    else if (m.scale) line(`${m.scale < 1 ? tr('The model is {{n}} times smaller than the version before.', { n: num(Math.round(1 / m.scale)) }) : tr('The model is {{n}} times bigger than the version before.', { n: num(Math.round(m.scale)) })} ${tr('One of the two files seems to have the wrong units, so quantities and clashes are not given.')}`)
    else {
      if (m.turn) line(tr('The whole model turned {{deg}}. It is not counted element by element.', { deg: `${num(Math.abs(m.turn), 1)}°` }))
      if (m.originShift) line(tr('The whole model moved {{d}} m. It is not counted element by element.', { d: num(Math.hypot(...m.originShift), 2) }))
      if (m.place) line(tr('The file says another place on the map than before. Check that it is right.'))
      // Hundreds with other data would bury the few that are something else on site: apart, as on the page of the version.
      if (kinds.length) list(kinds, 10)
      if (parts.data.length) { line(tr('Only their data changed: {{n}}', { n: num(parts.data.reduce((n, k) => n + k.n, 0)) })); list(said(parts.data), 10) }
      if (!kinds.length) line(whole ? tr('Nothing changed.') : tr('No changes in what could be compared.'))
    }

    // In other units, no quantity of one of the two is true.
    if ((d.quantities.length || d.cost || d.noCost) && !m.scale) {
      head(d.cost || d.noCost ? tr('Quantities and cost') : tr('Quantities'))
      money(d, tr, lang, out, num, wordOf)
    }
  }

  if (d.accepted?.length) {
    head(tr('Accepted as it is'))
    line(tr('It is still in the model. Somebody decided to leave it as it is, and it is not counted as fixed.'))
    list(d.accepted.map((x) => {
      const c = x.cause === undefined ? undefined : named?.causes[x.cause], what = x.rule ? `${ruleText(tr, x.rule, lang)}: ${num(x.n)}` : c && named && words ? `${words.cause(c, named)} (${num(x.n)})` : n2('1 clash', '{{n}} clashes', x.n)
      return `${what}. ${tr('Reason: {{why}}', { why: x.why.replace(/[.\s]+$/, '') })}. ${d.named && x.by ? tr('Accepted by {{who}} on {{date}}.', { who: x.by, date: day(x.at, lang) }) : tr('Accepted on {{date}}.', { date: day(x.at, lang) })}`
    }), MAX_LISTED)
  }

  const issue = (i: MinutesIssue): string => { const more = [leftText(i, tr, lang), i.due ? (i.late ? tr('it was due {{date}}', { date: day(i.due, lang) }) : tr('due {{date}}', { date: day(i.due, lang) })) : ''].filter(Boolean).join(', '); return `${tagOf(i)}${i.title}${more && ` (${more})`}` }
  if (d.noIssues) { head(tr('Issues')); line(tr('The issues could not be read when this was made: nothing is said of them here.')) }
  if (d.closed.length || d.open.length) {
    head(tr('Issues'))
    if (d.closed.length) { out.push({ is: 'small-head', text: tr('Closed in this version: {{n}}', { n: num(d.closed.length) }) }); list(d.closed.map((i) => { const more = leftText(i, tr, lang); return `${tagOf(i)}${i.title}${more && ` (${more})`}` }), MAX_LISTED) }
    const n = d.open.reduce((k, g) => k + g.issues.length, 0)
    if (n) out.push({ is: 'small-head', text: tr('Open: {{n}}', { n: num(n) }) })
    for (const g of d.open) { if (d.named) line(`${g.who || tr('Without a person')}: ${num(g.issues.length)}`); list(g.issues.map(issue), MAX_LISTED) }
  }

  const x = d.model.notCompared, blind = first ? [] : [
    ...d.unknown.map(([w, n]) => `${tr(WHY[w])} ${n2('It affects 1 problem.', 'It affects {{n}} problems.', n)}`),
    ...(x.unreadable ? [n2('1 line of a file could not be read.', '{{n}} lines of a file could not be read.', x.unreadable)] : []),
    ...(x.noGeometry ? [n2('1 element has no shape, so it is not known whether it changed.', '{{n}} elements have no shape, so it is not known whether they changed.', x.noGeometry)] : []),
    ...(x.noIdentity ? [n2('1 element has no identifier of its own.', '{{n}} elements have no identifier of their own.', x.noIdentity)] : []),
    ...(x.meshOnly ? [n2('1 element has the same size but is drawn in another way.', '{{n}} elements have the same size but are drawn in another way.', x.meshOnly)] : []),
    ...(x.notRecognised?.before ? [n2('1 element of the version before was not recognised in this one.', '{{n}} elements of the version before were not recognised in this one.', x.notRecognised.before)] : []),
    ...(x.notRecognised?.after ? [n2('1 element of this version was not recognised in the one before.', '{{n}} elements of this version were not recognised in the one before.', x.notRecognised.after)] : []),
  ]
  if (blind.length) { head(tr('What was not compared')); list(blind, 20) }
  return out

  function clashes(): void {
    if (!d.clashes) { head(tr('Clashes')); line(tr('Clashes were not looked for in this version.')); return }
    const { run, sides, missing, at, others } = d.clashes, settled = d.settledClashes ? ` ${n2('1 of them is accepted as it is.', '{{n}} of them are accepted as they are.', d.settledClashes)}` : ''
    const copies = sides.length > 1 ? copiesIn(run) : 0, total = run.total - copies
    const causes = (l: readonly ClashCause[]): void => { if (words && l.length) list([...l].sort((a, b) => b.clashes.length - a.clashes.length).map((x) => words.cause(x, named!)), MAX_CAUSES) }
    // Cause by cause, a client reads ten lines that say the same of ten elements: by kind of element and model, one says it all.
    const byKind = (): void => {
      const rows = new Map<string, number>(), low = (x: string): string => (lang.startsWith('de') ? x : x.charAt(0).toLocaleLowerCase(lang) + x.slice(1))
      for (const c of run.clashes) {
        if (c.a.d === c.b.d) continue
        const [its, other] = c.a.d === at ? [c.a, c.b] : [c.b, c.a], name = tr('{{as}} with {{bs}} of {{name}}', { as: wordOf(its.c), bs: low(wordOf(other.c)), name: modelText(tr, sides[other.d]) || sides[other.d].v })
        rows.set(name, (rows.get(name) ?? 0) + 1)
      }
      const all = [...rows].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])), some = all.length > MAX_RULES + 1 ? all.slice(0, MAX_RULES) : all, rest = all.slice(some.length).reduce((n, x) => n + x[1], 0)
      if (all.length) out.push({ is: 'table', head: [tr('Clash'), tr('How many')], rows: [...some, ...(rest ? [[tr('Other elements'), rest] as const] : []), ...(all.length > 1 ? [[tr('Total'), run.clashes.length - copies] as const] : [])].map(([x, n]) => [x, num(n)]) })
    }
    // Alone, it was still looked at for copies on top of each other.
    head(sides.length === 1 && !missing.length ? tr('Elements drawn twice') : tr('Clashes'))
    // It is about this version: what the others have between them does not speak for it.
    if (at < 0) line(tr('This version could not be checked for clashes.'))
    else if (sides.length === 1) {
      line(`${tr('Only copies inside {{name}} were looked for: there was no other model to compare it with.', { name: called(sides[0]) })} ${run.total ? n2('1 was found.', '{{n}} were found.', run.total) : tr('None were found.')}${settled}`)
      causes(run.causes)
    } else {
      const apart = (run.apart ?? []).filter(([a, b]) => a === at || b === at), missed = apart.map(([a, b]) => tr('{{a}} and {{b}} do not meet in space: nothing could be checked between them. One of the two may be out of place.', { a: called(sides[a]), b: called(sides[b]) }))
      const loose = looseSides(run, at), names = (l: readonly number[]): string => and(l.map((x) => called(sides[x])), lang)
      if (loose.out.length) missed.push(tr('Out of their place, so their clashes are not worth anything: {{list}}.', { list: names(loose.out) }))
      if (loose.unsure.length) missed.push(tr('Not known if they fit with the others, so their clashes still have to be confirmed: {{list}}.', { list: names(loose.unsure) }))
      if (run.elsewhere) missed.push(tr('One of the models has been put in another place since the clashes were looked for.'))
      // When it meets none of the others, or nobody knows if it is with them, "no clashes" would be a lie.
      if (!run.total && apart.length + loosePairs(run).filter((x) => x.includes(at)).length === sides.length - 1) missed.forEach(line)
      else {
        line(`${run.cut ? tr('At least {{n}} clashes were found: there are too many to keep them all.', { n: num(run.clashes.length - copies) }) : total ? n2('1 clash was found.', '{{n}} clashes were found.', total) : tr('No clashes were found.')}${settled} ${tr('{{name}} was compared with {{list}}.', { name: called(sides[at]), list: and(sides.filter((_, k) => k !== at).map(called), lang) })}`)
        missed.forEach(note); causes(run.causes.filter((x) => x.kind === 'moved-model')); byKind()
        if (copies) note(`${tr('Elements drawn twice')}: ${num(copies)}`)
        const meant = Object.values(run.byDesign ?? {}).reduce((n, x) => n + x, 0)
        if (meant) note(n2('In all the models, 1 normal crossing is not counted.', 'In all the models, {{n}} normal crossings are not counted.', meant))
      }
      if (others) note(n2('1 more does not touch this model: it is in the minutes of the others.', '{{n}} more do not touch this model: they are in the minutes of the others.', others))
    }
    if (missing.length) note(tr('Not checked: {{list}}.', { list: and(missing.map(called), lang) }))
    for (const x of run.steel ?? []) if (sides[x.d]) note(n2('The reinforcement of {{name}} was not checked: 1 piece.', 'The reinforcement of {{name}} was not checked: {{n}} bars and meshes.', x.n, { name: called(sides[x.d]) }))
    if (run.noShape) note(n2('In all the models, 1 element has no shape, so it is not known whether it clashes.', 'In all the models, {{n}} elements have no shape, so it is not known whether they clash.', run.noShape))
    if (run.tolerance > 0 && sides.length > 1) note(tr('Clashes of less than {{n}} mm are not counted.', { n: num(run.tolerance * 1000, 1) }))
  }
}

export function failureText(tr: Tr, f: Exclude<Round['model']['failure'], null>, detail?: string): string {
  switch (f) {
    case 'first': return tr('There is no version before this one.')
    case 'no-file': return tr(detail === 'this' ? 'The models were not compared: the file of this version was not kept.' : 'The models were not compared: the file of the version before was not kept.')
    case 'too-big': return tr('The models were not compared: they are too big.')
    case 'other-model': return tr('The models were not compared: this version does not look like the one before.')
    case 'skipped': return tr('The models were not compared.')
    default: return tr('The models were not compared: one of the files could not be read.')
  }
}

/** Two classes that people call the same are one line: a client would read the second as a mistake. */
function merged(lines: readonly CostLine[], name: (l: CostLine) => string): CostLine[] {
  const out = new Map<string, CostLine>()
  for (const l of lines) {
    const key = name(l), a = out.get(key)
    out.set(key, !a ? l : { ...a, countBefore: a.countBefore + l.countBefore, countAfter: a.countAfter + l.countAfter, volumeBefore: a.volumeBefore + l.volumeBefore, volumeAfter: a.volumeAfter + l.volumeAfter, missing: { before: a.missing.before + l.missing.before, after: a.missing.after + l.missing.after }, ...(a.twice || l.twice ? { twice: { before: (a.twice?.before ?? 0) + (l.twice?.before ?? 0), after: (a.twice?.after ?? 0) + (l.twice?.after ?? 0) } } : {}), amount: a.amount === null || l.amount === null ? a.amount ?? l.amount : a.amount + l.amount })
  }
  return [...out.values()]
}

/** The quantities that changed and, when there are prices, what they come to. The unit prices are the person's own and are not written. */
function money(d: MinutesData, tr: Tr, lang: string, out: Block[], num: (n: number, digits?: number) => string, wordOf: (c: string) => string): void {
  const { cost } = d, priced = !!cost && !!cost.currency, amount = (n: number): string => moneyText(n, cost!.currency, lang)
  const vol = (v: number, count: number, missing: number): string => (!count ? num(0) : missing >= count ? '—' : `${num(v, 2)}${missing ? ' *' : ''}`)
  // The lines of the cost, that are the quantities with the same walls together; only what changed.
  const changed = (cost?.lines ?? d.quantities).filter(lineChanged), lines = merged(changed, (l) => wordOf(l.ifcClass)), shown = lines.slice(0, MAX_ROWS)
  if (!shown.length) { out.push({ is: 'line', text: tr('The quantities are the same.') }); if (cost || d.noCost) out.push({ is: 'strong', text: d.noCost ? tr('The cost is not known.') : tr('The cost does not change.') }); return }
  // Asked for and not there: it is said, or the reader would think that it was forgotten.
  if (cost && cost.total === null) out.push({ is: 'strong', text: tr('The cost is not known: nothing of what changes has a price.') })
  // With something left out it is not the cost of the change: it is said in the same line, not only below.
  if (priced && cost!.total !== null) out.push({ is: 'strong', text: tr(changed.some((l) => l.amount === null) ? 'Estimate of a part of the change: {{amount}}' : 'Estimate of the change: {{amount}}', { amount: cost!.total ? tr('about {{amount}}', { amount: amount(cost!.total) }) : amount(0) }) })
  out.push({
    is: 'table', head: [tr('Element'), tr('Before'), tr('Now'), tr('m³ before'), tr('m³ now'), ...(priced ? [tr('Estimate')] : [])],
    rows: shown.map((l) => [wordOf(l.ifcClass), num(l.countBefore), num(l.countAfter), vol(l.volumeBefore, l.countBefore, l.missing.before), vol(l.volumeAfter, l.countAfter, l.missing.after), ...(priced ? [l.amount === null ? '—' : amount(l.amount)] : [])]),
  })
  const note = (text: string): void => { out.push({ is: 'note', text }) }
  if (lines.length > shown.length) note(tr('and {{n}} more', { n: num(lines.length - shown.length) }))
  if (shown.some((l) => l.missing.before || l.missing.after)) note(tr('* Some of them have no volume that can be measured.'))
  for (const l of shown) if (l.twice) note(tr('{{list}}: the file draws some of them twice in the same place: {{n}} m³ are repeated.', { list: wordOf(l.ifcClass), n: num(l.twice.after || l.twice.before, 2) }))
  if (priced) {
    const names = (w: (l: Cost['lines'][number]) => boolean): string => and([...new Set(changed.filter(w).map((l) => wordOf(l.ifcClass)))], lang)
    const bare = names((l) => l.why === 'no-price'), blind = names((l) => l.amount === null && !!l.why && l.why !== 'no-price')
    note(tr('It is an estimate: the difference in quantity by the prices of the project.'))
    if (bare) note(tr('Without a price: {{list}}.', { list: bare }))
    if (blind) note(tr('Not estimated, because their volume could not be measured the same way in both versions: {{list}}.', { list: blind }))
    if (d.retyped) note(many(tr, '1 element changed its type. It counts as one less of the old type and one more of the new.', '{{n}} elements changed their type. They count as fewer of the old type and more of the new.', d.retyped, lang))
  } else if (d.noCost === 'unreadable') note(tr('The cost was not estimated: part of a file could not be read.'))
}

/** As plain text, to paste in a mail. */
export const minutesText = (d: MinutesData, tr: Tr, lang: string, words?: ClashWords): string => textOf(minutesBlocks(d, tr, lang, words), lang)
export function textOf(blocks: readonly Block[], lang: string): string {
  return blocks.map((b) => {
    switch (b.is) {
      case 'title': return `${b.text}\n${b.sub}`
      case 'head': return `\n${b.text.toLocaleUpperCase(lang)}`
      case 'small-head': return `\n${b.text}`
      case 'list': return b.items.map((x) => `- ${x}`).join('\n')
      case 'table': return b.rows.map((r) => `- ${r[0]}: ${r.length === 2 ? r[1] : r.slice(1).map((x, i) => `${b.head[i + 1]} ${x}`).join(' · ')}`).join('\n')
      case 'cards': return b.items.map((x) => `- ${x.title}${x.sub && ` (${x.sub})`}`).join('\n')
      // A copied text has no pictures: the day of one alone says nothing.
      case 'photos': return b.items.filter((x) => x.text).map((x) => `- ${[x.text, x.pictures.map((p) => p.under).join(' / ')].filter(Boolean).join(' · ')}`).join('\n')
      case 'strong': return `\n${b.text}`
      default: return b.text
    }
  }).join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n'
}
