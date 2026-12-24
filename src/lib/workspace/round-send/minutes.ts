// ─── The minutes of a version, for the client ────────────────────────────────
// Pure. What is said is decided here once, as blocks; the plain text is made
// here and the printed page in sections/round/minutes. Somebody who was not in
// the project reads it: no codes, no names of tools, nobody to blame, and what
// is not known is written like the rest.

import type { ChangeKind } from '../../compare/revision-types'
import { ifcClassLabel } from '../../scene-explore/ifc-class-label'
import { isOverdue, localDay, type Issue } from '../issues/model'
import { tradeOf } from '../projects/lines'
import { streamOf, type Delivery, type Project, type StoredIssue } from '../projects/model'
import { costOf, lineChanged, moneyText, priceKey, roundCost } from '../round/cost'
import type { Cost, CostLine, NoCost } from '../round/cost-types'
import { chainDiscipline } from '../round/intake'
import { mustBeCurrent } from '../round/stale'
import { ROUND_STATES, type Round, type RoundItem, type RoundState, type UnknownWhy } from '../round/types'
import type { ClashCause, ClashRun, ClashSide } from '../round-clash/types'
import type { AcceptedLine } from './accepted'
import { EMPTY, fieldOf, fieldsText, type Field } from './examples'
import { leftIn, leftText, titleText, toldOf, type Told } from './left'
import { tradeIn } from './trade'
import { ruleText } from './rule-text'
import { ofChain, people, until } from './send'
import { and, day, many, type Tr } from './strings'

export { ruleText }

// ── The minutes: what there is to say ─────────────────────────────────────────

export interface RuleCount { rule: string; n: number; /** Of the empty properties: which ones, and in how many elements each. */ fields?: Field[]; /** The ones the check did not name. */ more?: number }
export interface MinutesIssue extends Told { due: string | null; late: boolean }
export interface MinutesData {
  project: string
  client: string
  /** Code of lib/federation; '' when it is not known. */
  discipline: string
  /** What the project calls itself when the code is not known. */
  disciplineText: string
  version: string
  before: string | null
  date: string
  /** Without the ones somebody accepted, that are counted apart. */
  counts: Round['counts']
  /** Problems left as they are, and by which rule. They are always said: a client would take them for work to do. */
  settled: { n: number; rules: RuleCount[] }
  /** By rule, the longest first. Of the ones listed: `cut` when there are more. */
  rules: Record<'fixed' | 'same' | 'new', RuleCount[]>
  cut: boolean
  model: Round['model']
  /** Classes that changed. */
  /** What changed, with the same walls together, as on the screen. */
  quantities: CostLine[]
  cost: Cost | null
  noCost: NoCost | null
  retyped: number
  clashes: { run: ClashRun; sides: Array<{ discipline: string; label: string }>; missing: Array<{ discipline: string; label: string }> } | null
  closed: MinutesIssue[]
  /** With `named` false there is one group and no name in it. */
  open: Array<{ who: string; issues: MinutesIssue[] }>
  named: boolean
  unknown: Array<[UnknownWhy, number]>
  /** The issues could not be read: nothing can be said of them. */
  noIssues: boolean
  /** Clashes left as they are. */
  settledClashes: number
  /** Each decision with its reason, who and when. Only when the person says so. */
  accepted?: readonly AcceptedLine[]
}

const NONE: Round['counts'] = { new: 0, same: 0, fixed: 0, gone: 0, unknown: 0 }
export function minutesData(o: { project: Project; delivery: Delivery; from: Delivery | null; round: Round; /** Null when they could not be read. */ issues: readonly Issue[] | null; clashes: ClashRun | null; /** Always given: how many are said in any case. */ accepted?: readonly AcceptedLine[]; /** With the reason of each, who and when. */ withReasons?: boolean; /** The problems of this version, to say how many are left of each issue. */ found?: readonly StoredIssue[] | null; /** What it costs, with the prices of the project. The client may not be meant to see it. */ withCost?: boolean; /** Only when the person says so: a client does not need to know who has what. */ withPeople?: boolean; today?: string }): MinutesData {
  mustBeCurrent(o.project, o.round)
  const { project: p, delivery: d, round: r } = o, today = o.today ?? localDay(), next = until(p, d), stream = streamOf(d), mine = ofChain(o.issues ?? [], p, stream)
  const own = chainDiscipline(p), code = (s: string): string => { const c = tradeOf(s) || own; return c === 'X' ? '' : c }
  const problems = (o.accepted ?? []).filter((x) => x.rule), sorted = (n: ReadonlyMap<string, number>): RuleCount[] => [...n].filter(([, k]) => k > 0).map(([rule, k]) => ({ rule, n: k })).sort((a, b) => b.n - a.n || (a.rule < b.rule ? -1 : 1))
  const byRule = new Map<string, number>(), settled = problems.reduce((n, x) => n + x.n, 0), state = (s: RoundState): number => Math.max(0, r.counts[s] - problems.reduce((n, x) => n + (x.in?.[s] ?? 0), 0))
  for (const x of problems) byRule.set(x.rule!, (byRule.get(x.rule!) ?? 0) + x.n)
  // One line of an empty property may speak for hundreds of elements.
  const left = new Set(problems.flatMap((x) => (x.fields ?? []).map((f) => f.join('|')))), fieldsIn = (ok: (x: RoundItem) => boolean): Field[] => r.items.flatMap((x): Field[] => { const f = x.old || !ok(x) ? '' : fieldOf(x.m); return f ? [[f, x.count?.after ?? 0]] : [] }).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
  const withFields = (l: RuleCount[], s: RoundState): RuleCount[] => (s === 'fixed' ? l : l.map((x) => { const here = (i: RoundItem): boolean => !o.from || i.state === s, f = x.rule === EMPTY ? fieldsIn((i) => here(i) && !left.has(`${i.state}|${fieldOf(i.m)}`)) : [], more = r.items.reduce((n, i) => n + (i.rule === EMPTY && here(i) && !fieldOf(i.m) ? i.count?.after ?? 0 : 0), 0); return f.length ? { ...x, fields: f, ...(more ? { more } : {}) } : x }))
  // Of a first version all of them are its own, whatever they are called.
  const rules = (s: RoundState): RuleCount[] => { const n = new Map<string, number>(); for (const x of r.items) if (o.from ? x.state === s : s === 'new') n.set(x.rule, (n.get(x.rule) ?? 0) + 1); for (const a of problems) n.set(a.rule!, (n.get(a.rule!) ?? 0) - (o.from ? a.in?.[s] ?? 0 : s === 'new' ? a.n : 0)); return withFields(sorted(n), s) }
  const said = (i: Issue): MinutesIssue => ({ ...toldOf(i, o.found === undefined ? null : leftIn(i, p, d, o.found, r.renamed)), due: i.due, late: isOverdue(i, today) })
  // Closed between this version and the next one, whoever did it.
  const closedHere = (i: Issue): boolean => { const e = i.events.filter((x) => x.what === 'status').pop(); return (i.status === 'resolved' || i.status === 'closed') && !!e && e.at >= d.at && (!next || e.at < next) }
  const open = mine.filter((i) => i.status === 'open' || i.status === 'in_progress'), why = new Map<UnknownWhy, number>()
  for (const x of r.items) if (x.state === 'unknown' && x.why) why.set(x.why, (why.get(x.why) ?? 0) + 1)
  const money = o.withCost && p.prices ? roundCost(r, p.prices) : null, side = (s: ClashSide): { discipline: string; label: string } => ({ discipline: code(s.stream), label: s.label })
  const byDue = (a: MinutesIssue, b: MinutesIssue): number => (a.due ?? '9999').localeCompare(b.due ?? '9999')
  return {
    project: p.name, client: p.client, discipline: tradeIn(p, d), disciplineText: p.discipline, version: d.label, before: o.from?.label ?? null, date: d.at, counts: o.from ? (Object.fromEntries(ROUND_STATES.map((s) => [s, state(s)])) as Round['counts']) : { ...NONE, new: Math.max(d.total, ROUND_STATES.reduce((n, s) => n + r.counts[s], 0)) - settled }, settled: { n: settled, rules: sorted(byRule).map((x) => { const f = x.rule === EMPTY ? fieldsIn((i) => left.has(`${i.state}|${fieldOf(i.m)}`)) : []; return f.length ? { ...x, fields: f } : x }) },
    rules: { fixed: rules('fixed'), same: rules('same'), new: rules('new') }, cut: !!r.cut, model: r.model,
    quantities: costOf(r.quantities ?? [], undefined).lines.filter(lineChanged), cost: money?.cost ?? null, noCost: money?.why ?? null, retyped: money?.retyped ?? 0,
    clashes: o.clashes && { run: o.clashes, sides: o.clashes.sides.map(side), missing: o.clashes.notChecked.map((x) => side(x.side)) },
    closed: mine.filter(closedHere).map((i) => ({ title: i.title, due: i.due, late: false })), settledClashes: o.clashes ? (o.accepted ?? []).reduce((n, x) => n + (x.rule ? 0 : x.n), 0) : 0,
    open: !open.length ? [] : o.withPeople ? people(open).map((g) => ({ who: g.who, issues: g.list.map(said).sort(byDue) })).sort((a, b) => Number(!a.who) - Number(!b.who) || a.who.localeCompare(b.who)) : [{ who: '', issues: open.map(said).sort(byDue) }],
    named: !!o.withPeople, noIssues: !o.issues, unknown: [...why].sort((a, b) => b[1] - a[1]), ...(o.withReasons && o.accepted?.length ? { accepted: o.accepted } : {}),
  }
}

// ── The minutes: how it is said ───────────────────────────────────────────────

export type Block =
  | { is: 'title'; text: string; sub: string }
  | { is: 'head' | 'small-head' | 'line' | 'strong' | 'note'; text: string }
  | { is: 'list'; items: string[] }
  /** The first column is text and the rest are numbers. */
  | { is: 'table'; head: string[]; rows: string[][] }

const DISCIPLINE: Record<string, string> = { A: 'Architecture', S: 'Structure', M: 'Air conditioning', E: 'Electrical', P: 'Plumbing', F: 'Fire protection', C: 'Civil works', L: 'Landscape' }
const CLASS: Record<string, string> = {
  IFCWALL: 'Walls', IFCSLAB: 'Slabs', IFCDOOR: 'Doors', IFCWINDOW: 'Windows', IFCBEAM: 'Beams', IFCCOLUMN: 'Columns', IFCSTAIR: 'Stairs', IFCSTAIRFLIGHT: 'Stair flights', IFCRAMP: 'Ramps', IFCRAMPFLIGHT: 'Ramps', IFCRAILING: 'Railings', IFCROOF: 'Roofs',
  IFCCOVERING: 'Finishes', IFCCURTAINWALL: 'Curtain walls', IFCFOOTING: 'Foundations', IFCPILE: 'Piles', IFCMEMBER: 'Profiles', IFCPLATE: 'Panels', IFCFURNISHINGELEMENT: 'Furniture', IFCFURNITURE: 'Furniture', IFCREINFORCINGBAR: 'Reinforcement', IFCREINFORCINGMESH: 'Reinforcement',
  IFCPIPESEGMENT: 'Pipes', IFCDUCTSEGMENT: 'Ducts', IFCSANITARYTERMINAL: 'Sanitary fittings', IFCLIGHTFIXTURE: 'Lights', IFCFLOWTERMINAL: 'Fittings of the services', IFCFLOWSEGMENT: 'Pipes and ducts', IFCFLOWFITTING: 'Joints of pipes and ducts', IFCBUILDINGELEMENTPROXY: 'Elements without a type',
}
/** What a kind of element is called by people; the ones without a word keep their class, without the "Ifc". */
export const classText = (tr: Tr, ifcClass: string): string => { const w = CLASS[priceKey(ifcClass)]; return w ? tr(w) : tr('Other: {{name}}', { name: ifcClassLabel(ifcClass).replace(/^Ifc/i, '').replace(/([a-z])([A-Z])/g, '$1 $2') }) }

const KIND: Record<Exclude<ChangeKind, 'unchanged'>, [string, string]> = {
  added: ['1 new element', '{{n}} new elements'], removed: ['1 element removed', '{{n}} elements removed'], moved: ['1 element moved', '{{n}} elements moved'], reshaped: ['1 element with another shape or size', '{{n}} elements with another shape or size'], type_changed: ['1 element of another type', '{{n}} elements of another type'],
  properties_changed: ['1 element with other data', '{{n}} elements with other data'], relations_changed: ['1 element in another storey or group', '{{n}} elements in another storey or group'],
} as Record<Exclude<ChangeKind, 'unchanged'>, [string, string]>
const WHY: Record<UnknownWhy, string> = {
  'other-check': 'The two versions were checked with different requirements.', 'not-run': 'A check could not finish in one of the versions.', 'list-cut': 'There are too many of one kind to follow them one by one.', 'no-findings': 'The list of problems of the version before was not kept.',
  'no-snapshot': 'The elements of one of the versions could not be read.', 'not-recognised': 'The elements could not be recognised from one version to the other.', 'repeated-id': 'Several elements share one identifier.',
  'not-asked': 'Some elements are still there, but the check does not look at them any more.', 'field-gone': 'Some empty data was removed instead of filled in.',
  'other-model': 'It does not look like the same model.',
}
const MAX_RULES = 8, MAX_ROWS = 20, MAX_CAUSES = 10, MAX_LISTED = 25

/** `causeText`: the sentence of a cause of clashes (round-clash knows them). */
export function minutesBlocks(d: MinutesData, tr: Tr, lang: string, causeText?: (c: ClashCause, run: ClashRun) => string): Block[] {
  const out: Block[] = [], num = (n: number, digits = 0): string => n.toLocaleString(lang, { maximumFractionDigits: digits, minimumFractionDigits: 0 }), n2 = (one: string, several: string, n: number): string => many(tr, one, several, n, lang)
  const head = (text: string): void => { out.push({ is: 'head', text }) }, line = (text: string): void => { out.push({ is: 'line', text }) }, note = (text: string): void => { out.push({ is: 'note', text }) }
  const list = (items: string[], max: number): void => { if (items.length) out.push({ is: 'list', items: items.length > max ? [...items.slice(0, max), tr('and {{n}} more', { n: num(items.length - max) })] : items }) }
  const trade = (code: string): string => (DISCIPLINE[code] ? tr(DISCIPLINE[code]) : '')
  const first = d.before === null, c = d.counts

  out.push({ is: 'title', text: tr('Minutes of version {{version}}', { version: d.version }), sub: [d.project, trade(d.discipline) || d.disciplineText, d.client, day(d.date, lang)].filter(Boolean).join(' · ') })

  // One line, with what is not known in it.
  const left = d.settled.n ? [n2('1 accepted as it is', '{{n}} accepted as they are', d.settled.n)] : []
  const parts = (first ? [...(c.new ? [n2('1 to solve', '{{n}} to solve', c.new)] : []), ...left] : [
    n2('1 fixed', '{{n}} fixed', c.fixed), n2('1 still there', '{{n}} still there', c.same), n2('1 new', '{{n}} new', c.new),
    ...(c.gone ? [n2('1 removed with its element', '{{n}} removed with their element', c.gone)] : []), ...(c.unknown ? [n2('1 not compared', '{{n}} not compared', c.unknown)] : []), ...left,
  ])
  out.push({ is: 'strong', text: first ? (left.length ? tr('This is the first version. Problems: {{list}}.', { list: and(parts, lang) }) : c.new ? n2('This is the first version. It has 1 problem.', 'This is the first version. It has {{n}} problems.', c.new) : tr('This is the first version. No problems were found.')) : c.fixed + c.same + c.new + c.gone + c.unknown + d.settled.n === 0 ? tr('No problems were found in this version or in the one before.') : tr('Problems compared with {{before}}: {{list}}.', { before: d.before, list: and(parts, lang) }) })

  const rules = (title: string, l: RuleCount[]): void => { if (l.length) { out.push({ is: 'small-head', text: title }); list(l.map((x) => `${ruleText(tr, x.rule, lang)}: ${num(x.n)}${x.fields ? ` (${fieldsText(x.fields, x.more ?? 0, tr, lang, 6)})` : ''}`), MAX_RULES) } }
  if (d.rules.fixed.length + d.rules.same.length + d.rules.new.length + d.settled.n) {
    head(tr('Problems'))
    if (!first) { rules(tr('Fixed'), d.rules.fixed); rules(tr('Still there'), d.rules.same) }
    rules(first ? tr('Found') : tr('New'), d.rules.new)
    // With the reason of each, they are listed below.
    if (!d.accepted) rules(tr('Accepted as it is'), d.settled.rules)
    if (d.cut) note(tr('There are more than this list can hold. The totals above count them all.'))
  }

  if (!first) {
    head(tr('Changes in the model'))
    const m = d.model, kinds = (Object.keys(KIND) as Array<Exclude<ChangeKind, 'unchanged'>>).flatMap((k) => { const n = m.byKind[k] ?? 0; return n ? [n2(...KIND[k], n)] : [] }), x = m.notCompared
    const whole = !x.unreadable && !x.noGeometry && !x.noIdentity && !x.meshOnly && !x.notRecognised
    if (m.failure) line(failureText(tr, m.failure, m.detail))
    else if (m.scale) line(`${m.scale < 1 ? tr('The model is {{n}} times smaller than the version before.', { n: num(Math.round(1 / m.scale)) }) : tr('The model is {{n}} times bigger than the version before.', { n: num(Math.round(m.scale)) })} ${tr('One of the two files seems to have the wrong units, so quantities and clashes are not given.')}`)
    else {
      if (m.originShift) line(tr('The whole model moved {{d}} m. It is not counted element by element.', { d: num(Math.hypot(...m.originShift), 2) }))
      if (kinds.length) list(kinds, 10); else line(whole ? tr('Nothing changed.') : tr('No changes in what could be compared.'))
    }

    // In other units, no quantity of one of the two is true.
    if (d.quantities.length && !m.scale) {
      head(d.cost || d.noCost ? tr('Quantities and cost') : tr('Quantities'))
      money(d, tr, lang, out, num)
    }
  }

  const called = (s: { discipline: string; label: string }): string => [trade(s.discipline), s.label].filter(Boolean).join(' ')
  // By the names these minutes use for each model: a client does not see the names of the files.
  const named: ClashRun | null = d.clashes && { ...d.clashes.run, sides: d.clashes.run.sides.map((s, i) => ({ ...s, stream: d.clashes!.sides[i].discipline, fileName: called(d.clashes!.sides[i]) })) }
  if (d.clashes && !d.model.scale) {
    const { run, sides, missing } = d.clashes
    head(tr('Clashes between disciplines'))
    const settled = d.settledClashes ? ` ${n2('1 of them is accepted as it is.', '{{n}} of them are accepted as they are.', d.settledClashes)}` : '', causes = (): void => { if (causeText && run.causes.length) list([...run.causes].sort((a, b) => b.clashes.length - a.clashes.length).map((x) => causeText(x, named!)), MAX_CAUSES) }
    const seen = sides.filter((s) => !missing.some((x) => x.discipline === s.discipline && x.label === s.label))
    if (seen.length === 1) {
      // Alone, it was still looked at for copies on top of each other.
      line(`${tr('Only copies inside {{name}} were looked for: there was no other model to compare it with.', { name: called(seen[0]) })} ${run.total ? n2('1 was found.', '{{n}} were found.', run.total) : tr('None were found.')}${settled}`)
      causes()
    } else if (!seen.length) line(tr('There are not two models to compare.'))
    else {
      const gone = new Set(sides.flatMap((s, i) => (missing.some((x) => x.discipline === s.discipline && x.label === s.label) ? [i] : []))), apart = (run.apart ?? []).filter(([a, b]) => !gone.has(a) && !gone.has(b))
      const missed = apart.map(([a, b]) => tr('{{a}} and {{b}} do not meet in space: nothing could be checked between them. One of the two may be out of place.', { a: called(sides[a]), b: called(sides[b]) }))
      // When no two of them meet, "no clashes" would be a lie.
      if (!run.total && apart.length === (seen.length * (seen.length - 1)) / 2) missed.forEach(line)
      else {
        line(`${run.total ? n2('1 clash was found.', '{{n}} clashes were found.', run.total) : tr('No clashes were found.')}${settled} ${tr('Compared: {{list}}.', { list: and(seen.map(called), lang) })}`)
        missed.forEach(note)
        if (causeText && run.causes.length) { note(n2('It comes from 1 cause.', 'They come from {{n}} causes.', run.causes.length)); causes() }
        const meant = Object.values(run.byDesign ?? {}).reduce((n, x) => n + x, 0)
        if (meant) note(n2('1 crossing is drawn that way on purpose and is not counted.', '{{n}} crossings are drawn that way on purpose and are not counted.', meant))
      }
    }
    if (missing.length) note(tr('Not checked: {{list}}.', { list: and(missing.map(called), lang) }))
    if (run.noShape) note(n2('1 element has no shape and was not checked.', '{{n}} elements have no shape and were not checked.', run.noShape))
    if (run.tolerance > 0) note(tr('Clashes of less than {{n}} mm are not counted.', { n: num(run.tolerance * 1000, 1) }))
  }

  if (d.accepted?.length) {
    head(tr('Accepted as it is'))
    line(tr('It is still in the model. Somebody decided to leave it as it is, and it is not counted as fixed.'))
    list(d.accepted.map((x) => {
      const c = x.cause === undefined ? undefined : named?.causes[x.cause], what = x.rule ? `${ruleText(tr, x.rule, lang)}: ${num(x.n)}` : c && named && causeText ? `${causeText(c, named)} (${num(x.n)})` : n2('1 clash', '{{n}} clashes', x.n)
      return `${what}. ${tr('Reason: {{why}}', { why: x.why.replace(/[.\s]+$/, '') })}. ${x.by ? tr('Accepted by {{who}} on {{date}}.', { who: x.by, date: day(x.at, lang) }) : tr('Accepted on {{date}}.', { date: day(x.at, lang) })}`
    }), MAX_LISTED)
  }

  const issue = (i: MinutesIssue): string => { const more = [leftText(i, tr, lang), i.due ? (i.late ? tr('it was due {{date}}', { date: day(i.due, lang) }) : tr('due {{date}}', { date: day(i.due, lang) })) : ''].filter(Boolean).join(', '); return `${titleText(i, tr, lang)}${more && ` (${more})`}` }
  if (d.noIssues) { head(tr('Issues')); line(tr('The issues could not be read when this was made: nothing is said of them here.')) }
  if (d.closed.length || d.open.length) {
    head(tr('Issues'))
    if (d.closed.length) { out.push({ is: 'small-head', text: tr('Closed in this version: {{n}}', { n: num(d.closed.length) }) }); list(d.closed.map((i) => i.title), MAX_LISTED) }
    const n = d.open.reduce((k, g) => k + g.issues.length, 0)
    if (n) out.push({ is: 'small-head', text: tr('Open: {{n}}', { n: num(n) }) })
    for (const g of d.open) { if (d.named) line(`${g.who || tr('Without a person')}: ${num(g.issues.length)}`); list(g.issues.map(issue), MAX_LISTED) }
  }

  const x = d.model.notCompared, blind = first ? [] : [
    ...d.unknown.map(([w, n]) => `${tr(WHY[w])} ${n2('It affects 1 problem.', 'It affects {{n}} problems.', n)}`),
    ...(x.unreadable ? [n2('1 line of a file could not be read.', '{{n}} lines of a file could not be read.', x.unreadable)] : []),
    ...(x.noGeometry ? [n2('1 element has no shape that can be measured.', '{{n}} elements have no shape that can be measured.', x.noGeometry)] : []),
    ...(x.noIdentity ? [n2('1 element has no identifier of its own.', '{{n}} elements have no identifier of their own.', x.noIdentity)] : []),
    ...(x.meshOnly ? [n2('1 element has the same size but is drawn in another way.', '{{n}} elements have the same size but are drawn in another way.', x.meshOnly)] : []),
    ...(x.notRecognised?.before ? [n2('1 element of the version before was not recognised in this one.', '{{n}} elements of the version before were not recognised in this one.', x.notRecognised.before)] : []),
    ...(x.notRecognised?.after ? [n2('1 element of this version was not recognised in the one before.', '{{n}} elements of this version were not recognised in the one before.', x.notRecognised.after)] : []),
  ]
  if (blind.length) { head(tr('What was not compared')); list(blind, 20) }
  return out
}

function failureText(tr: Tr, f: Exclude<Round['model']['failure'], null>, detail?: string): string {
  switch (f) {
    case 'first': return tr('There is no version before this one.')
    case 'no-file': return tr(detail === 'this' ? 'The models were not compared: the file of this version was not kept.' : 'The models were not compared: the file of the version before was not kept.')
    case 'too-big': return tr('The models were not compared: they are too big.')
    case 'other-model': return tr('The models were not compared: this version does not look like the one before.')
    case 'skipped': return tr('The models were not compared.')
    default: return tr('The models were not compared: one of the files could not be read.')
  }
}

/** The quantities that changed and, when there are prices, what they come to. The unit prices are the person's own and are not written. */
function money(d: MinutesData, tr: Tr, lang: string, out: Block[], num: (n: number, digits?: number) => string): void {
  const { cost } = d, priced = !!cost && !!cost.currency, amount = (n: number): string => moneyText(n, cost!.currency, lang)
  const vol = (v: number, count: number, missing: number): string => (!count ? num(0) : missing >= count ? '—' : `${num(v, 2)}${missing ? ' *' : ''}`)
  // The lines of the cost, that are the quantities with the same walls together; only what changed.
  const lines = (cost?.lines ?? d.quantities).filter(lineChanged), shown = lines.slice(0, MAX_ROWS)
  if (!shown.length) { out.push({ is: 'line', text: tr('The quantities are the same.') }); return }
  // With something left out it is not the cost of the change: it is said in the same line, not only below.
  if (priced && cost!.total !== null) out.push({ is: 'strong', text: tr(lines.some((l) => l.amount === null) ? 'Estimate of a part of the change: {{amount}}' : 'Estimate of the change: {{amount}}', { amount: cost!.total ? tr('about {{amount}}', { amount: amount(cost!.total) }) : amount(0) }) })
  out.push({
    is: 'table', head: [tr('Element'), tr('Before'), tr('Now'), tr('m³ before'), tr('m³ now'), ...(priced ? [tr('Estimate')] : [])],
    rows: shown.map((l) => [classText(tr, l.ifcClass), num(l.countBefore), num(l.countAfter), vol(l.volumeBefore, l.countBefore, l.missing.before), vol(l.volumeAfter, l.countAfter, l.missing.after), ...(priced ? [l.amount === null ? '—' : amount(l.amount)] : [])]),
  })
  const note = (text: string): void => { out.push({ is: 'note', text }) }
  if (lines.length > shown.length) note(tr('and {{n}} more', { n: num(lines.length - shown.length) }))
  if (shown.some((l) => l.missing.before || l.missing.after)) note(tr('* Some of them have no volume that can be measured.'))
  if (priced) {
    const names = (w: (l: Cost['lines'][number]) => boolean): string => and(lines.filter(w).map((l) => classText(tr, l.ifcClass)), lang)
    const bare = names((l) => l.why === 'no-price'), blind = names((l) => l.amount === null && !!l.why && l.why !== 'no-price')
    note(tr('It is an estimate: the difference in quantity by the prices of the project.'))
    if (bare) note(tr('Without a price: {{list}}.', { list: bare }))
    if (blind) note(tr('Not estimated, because their volume could not be measured the same way in both versions: {{list}}.', { list: blind }))
    if (d.retyped) note(many(tr, '1 element changed its type. It counts as one less of the old type and one more of the new.', '{{n}} elements changed their type. They count as fewer of the old type and more of the new.', d.retyped, lang))
  } else if (d.noCost === 'unreadable') note(tr('The cost was not estimated: part of a file could not be read.'))
}

/** As plain text, to paste in a mail. */
export function minutesText(d: MinutesData, tr: Tr, lang: string, causeText?: (c: ClashCause, run: ClashRun) => string): string {
  return minutesBlocks(d, tr, lang, causeText).map((b) => {
    switch (b.is) {
      case 'title': return `${b.text}\n${b.sub}`
      case 'head': return `\n${b.text.toLocaleUpperCase(lang)}`
      case 'small-head': return `\n${b.text}`
      case 'list': return b.items.map((x) => `- ${x}`).join('\n')
      case 'table': return b.rows.map((r) => `- ${r[0]}: ${r.slice(1).map((x, i) => `${b.head[i + 1]} ${x}`).join(' · ')}`).join('\n')
      case 'strong': return `\n${b.text}`
      default: return b.text
    }
  }).join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n'
}
