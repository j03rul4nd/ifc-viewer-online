// ─── The minutes of a whole project, for the client ──────────────────────────
// Pure. A client has one building, not four models: which version of each one
// counts, what crosses between them, what was closed since the last time and
// what is open, each thing with its picture. The minutes of one version
// (./minutes) say the rest. What nobody has looked at is said, never left out.

import { asideOf, clashCheck, isOverdue, lastWord, localDay, wordsOf, type Issue } from '../issues/model'
import { newest, official } from '../projects/lines'
import { latestIn, type Delivery, type Project, type StoredIssue } from '../projects/model'
import { loosePairs, looseSides } from '../round-clash/place'
import type { ClashRun } from '../round-clash/types'
import type { Round } from '../round/types'
import { leftIn, leftOf, leftText, pairsOf, stillThere, toldOf, type Told } from './left'
import type { Block } from './minutes'
import { modelNow, modelText, plainText, refOf, versionText, type ModelRef } from './name'
import { optionOf } from './about'
import { optionsBlocks, optionsSaid, type OptionSaid, type OptionTask } from './options-said'
import { howMany, notMet, rulesSaid, withText, type RulesSaid } from './rules-said'
import { and, day, many, type Tr } from './strings'
import { copiesIn } from '../round-clash/where'

/** What was read of the version of now of a model. */
export interface NowRead { found: readonly StoredIssue[] | null; round: Round | null; /** What is left, by its id: one clash is of two models and it is one decision. Null: its review could not be read. */ undecided: readonly string[] | null; /** Clashes somebody has accepted, by their pair. */ accepted?: readonly string[] }
export interface OpenLine extends Told { guid: string; due: string | null; late: boolean; models: ModelRef[]; /** Of an option that does not count: it is not work of the project. */ option?: ModelRef; who: string; picture?: string }
export interface ProjectMinutes {
  project: string; client: string; date: string
  models: Array<{ ref: ModelRef; at: string; open: number; /** With which rules it was checked (./rules-said). */ checked: RulesSaid | null; /** Nobody has said that it is the same building. */ odd?: true }>
  /** Null: nobody has looked with these versions. Undefined: one model, nothing to cross. */
  clashes: { total: number; /** Elements drawn twice inside one model: they are not in `total`. */ copies?: number; cut: boolean; sides: ModelRef[]; out: number[]; unsure: number[]; missing: ModelRef[]; /** It was looked for with a model in another place. */ elsewhere: boolean; /** What was not looked at: reinforcement, elements without a shape, and crossings of less than this, in metres. */ steel?: number; noShape?: number; under?: number; accepted: number; /** Of no pair it is known that they are together: no number is worth anything. */ blind: boolean } | null | undefined
  /** Closed since that day: the one of the versions before the last ones. Without it, since the start. */
  closed: Array<Told & { option?: ModelRef }>; since: string | null
  open: OpenLine[]
  /** Decisions nobody has taken; `unread`: of some model it could not be known. */
  undecided: number; unread: boolean
  /** `clashes` is null, and somebody did look with these versions: its result is in another computer. */
  looked?: true
  /** Decided between two solutions since that day. */
  options?: OptionSaid[]
  noIssues: boolean
}

/** The day before the last one in which something came: what was closed since then is what is new for a client. */
export function lastTime(p: Pick<Project, 'deliveries'>): string | null {
  const days = [...new Set(official(p).map((d) => localDay(new Date(d.at))))].sort()
  return days.length > 1 ? days[days.length - 2] : null
}

export function projectMinutes(o: { project: Project; issues: readonly Issue[] | null; now: ReadonlyMap<string, NowRead>; run: ClashRun | null; /** Versions that look like another building (../round/buildings). */ odd?: ReadonlySet<string>; pictures?: Readonly<Record<string, string>>; today?: string }): ProjectMinutes {
  const { project: p, run } = o, today = o.today ?? localDay(), last = newest(p), mine = (o.issues ?? []).filter((i) => i.projectId === p.id), since = lastTime(p)
  const open = mine.filter((i) => i.status === 'open' || i.status === 'in_progress'), about = (i: Issue): Delivery[] => { const l = wordsOf(i, p), d = !l.length && typeof i.model === 'string' ? latestIn(p, i.model) : undefined; return d ? [d] : l }, of = new Map(open.map((i) => [i.guid, about(i)])), ours = open.filter((i) => !asideOf(i, p))
  // A clash is of two models, and only a search speaks of it; the rest, the version of now of its own model.
  const left = (i: Issue): Told => { if ((i.clash || i.lost?.length) && !i.origin) return toldOf(i, leftOf(i, clashCheck(i, p, (id) => o.now.get(id)?.round))); const d = of.get(i.guid)?.[0], r = d && o.now.get(d.id); return toldOf(i, d && r ? leftIn(i, p, d, r.found, r.round) : null) }
  const closed = mine.filter((i) => { const e = i.events.filter((x) => x.what === 'status').pop(); return (i.status === 'resolved' || i.status === 'closed') && !!e && (!since || localDay(new Date(e.at)) >= since) })
  const crossed = pairsOf(run), loose = run && looseSides(run), pairs = run ? run.sides.length * (run.sides.length - 1) / 2 : 0
  const options = optionsSaid(p, { since: (at) => !since || localDay(new Date(at)) >= since })
  const ofOption = (i: Issue): { option?: ModelRef } => { const r = optionOf(p, i); return r ? { option: r } : {} }
  // The result of a search does not go in a light copy, and the issues that came out of it do.
  const ids = new Set(last.map((d) => d.id)), these = (w: Readonly<Record<string, string>> | undefined): boolean => { const l = Object.values(w ?? {}); return l.length > 1 && l.every((x) => ids.has(x)) }
  const looked = !run && last.length > 1 && (mine.some((i) => these(i.clash?.versions)) || [...o.now.values()].some((x) => these(x.round?.searched)))
  return {
    ...(looked ? { looked } : {}), ...(options.length ? { options } : {}), project: p.name, client: p.client, date: today, since,
    models: last.map((d) => ({ ref: refOf(p, d), at: d.at, open: ours.filter((i) => of.get(i.guid)!.some((x) => x.id === d.id)).length, checked: rulesSaid(p, d, o.now.get(d.id)?.found), ...(o.odd?.has(d.id) ? { odd: true as const } : {}) })),
    clashes: last.length < 2 ? undefined : run && { total: run.total - copiesIn(run), ...(copiesIn(run) ? { copies: copiesIn(run) } : {}), cut: !!run.cut, sides: run.sides.map((s) => refOf(p, p.deliveries.find((x) => x.id === s.deliveryId) ?? s)), out: loose!.out, unsure: loose!.unsure, missing: run.notChecked.map((x) => refOf(p, p.deliveries.find((y) => y.id === x.side.deliveryId) ?? x.side)), elsewhere: !!run.elsewhere, ...(run.steel?.length ? { steel: run.steel.reduce((n, x) => n + x.n, 0) } : {}), ...(run.noShape ? { noShape: run.noShape } : {}), ...(run.tolerance > 0 ? { under: run.tolerance } : {}), accepted: new Set([...o.now.values()].flatMap((x) => x.accepted ?? [])).size, blind: pairs > 0 && loosePairs(run).length + (run.apart?.length ?? 0) >= pairs },
    closed: closed.map((i) => ({ title: i.title, ...ofOption(i), ...(stillThere(i, p, crossed, o.now.get(lastWord(i, p)?.id ?? '')) ? { there: true as const } : {}) })),
    open: open.map((i): OpenLine => { const v = i.viewpoints.find((x) => o.pictures?.[x.guid]); return { ...left(i), guid: i.guid, due: i.due, late: isOverdue(i, today), models: (of.get(i.guid) ?? []).map((d: Delivery) => refOf(p, d)), who: i.assignee, ...ofOption(i), ...(v ? { picture: o.pictures![v.guid] } : {}) } })
      .sort((a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999')),
    undecided: new Set([...o.now.values()].flatMap((x) => x.undecided ?? [])).size, unread: last.some((d) => (o.now.get(d.id)?.undecided ?? null) === null), noIssues: !o.issues,
  }
}

export function projectBlocks(d: ProjectMinutes, tr: Tr, lang: string, o: { /** The names of who has each thing. */ people: boolean; /** The reasons of what was chosen that say an amount. */ money?: boolean; /** The ones that came out of what was chosen. */ tasks?: readonly OptionTask[]; /** The day of the end and the work that is open, when whoever sends it wants it said. */ dates?: { goal: string; open: number; late: number } | null; /** What stands (./week, `builtToday`), already in words. */ built?: readonly Block[]; /** Tasks that are open today: how many, and not which ones. */ openTasks?: number }): Block[] {
  const ours = d.open.filter((x) => !x.option), theirs = d.open.filter((x) => x.option)
  const out: Block[] = [], num = (n: number): string => n.toLocaleString(lang), n2 = (one: string, several: string, n: number): string => many(tr, one, several, n, lang), names = (l: readonly ModelRef[]): string => and(l.map((x) => versionText(tr, x)), lang)
  const head = (text: string): void => { out.push({ is: 'head', text }) }, line = (text: string): void => { out.push({ is: 'line', text }) }, note = (text: string): void => { out.push({ is: 'note', text }) }
  out.push({ is: 'title', text: tr('Report of {{project}}', { project: d.project }), sub: [d.client, day(d.date, lang)].filter(Boolean).join(' · ') })
  if (o.dates) {
    const { goal, open, late } = o.dates
    line([goal && tr('It has to end on {{date}}.', { date: day(goal, lang) }), open ? `${tr('Open work: {{n}}.', { n: num(open) })}${late ? ` ${tr('Late: {{n}}.', { n: num(late) })}` : ''}` : tr('There is no open work.')].filter(Boolean).join(' '))
  }

  // With one model, a number of its own beside the one of the project is two answers to one question.
  const each = d.models.length > 1
  if (d.models.length) head(tr('Models'))
  if (d.models.length) out.push({ is: 'table', head: [tr('Model'), tr('Version of now'), tr('It arrived on'), ...(each ? [tr('Open issues')] : [])], rows: d.models.map((m) => [modelText(tr, m.ref) || m.ref.v, m.ref.v, day(m.at, lang), ...(each ? [d.noIssues ? '—' : num(m.open)] : [])]) })
  for (const m of d.models) if (m.odd) out.push({ is: 'strong', text: tr('{{version}} looks like another building: nobody has said that it is the same one.', { version: plainText(tr, m.ref) }) })
  if (!d.noIssues && d.models.reduce((n, m) => n + m.open, 0) > ours.length) note(tr('An issue between two models is counted in both.'))
  const free = d.noIssues || !each ? 0 : ours.filter((x) => !x.models.length).length
  if (free) note(n2('1 open issue is of the whole project, and of no model of the table.', '{{n}} open issues are of the whole project, and of no model of the table.', free))
  if (d.undecided) note(n2('1 finding of the check of the models is still to be looked at. It is not an issue yet.', '{{n}} findings of the check of the models are still to be looked at. They are not issues yet.', d.undecided))
  if (d.unread) note(tr('Of some models it could not be known if their review is finished.'))
  if (d.options) out.push(...optionsBlocks(d.options, tr, lang, o.people, o.money, o.tasks))
  out.push(...(o.built ?? []))

  const ruled = d.models.flatMap((m) => (m.checked ? [{ ...m, checked: m.checked }] : []))
  if (ruled.length) {
    head(tr('Rules of the project'))
    for (const m of ruled) {
      const said = `${versionText(tr, m.ref)}. ${withText(m.checked, tr)} ${howMany(m.checked, tr, lang)}`.trim(), not = notMet(m.checked, tr, lang, 10)
      out.push({ is: m.checked.other ? 'strong' : 'line', text: said })
      if (not.length) out.push({ is: 'list', items: not })
      if (m.checked.unseen) note(n2('1 rule found nothing to look at in this model: it is not known if it is met.', '{{n}} rules found nothing to look at in this model: it is not known if they are met.', m.checked.unseen))
    }
  }

  if (d.clashes !== undefined) {
    head(tr('Clashes between the models')); const c = d.clashes
    if (!c) line(d.looked ? tr('Clashes were looked for with these versions, but the result was not at hand when this was made.') : tr('There is no record of a search for clashes with these versions.'))
    else {
      // When nobody knows of any pair that it is together, a number of clashes is not a fact.
      if (!c.blind) line(c.cut ? tr('At least {{n}} clashes were found: there are too many to keep them all.', { n: num(c.total) }) : c.total ? n2('1 clash was found.', '{{n}} clashes were found.', c.total) : tr('No clashes were found.'))
      if (!c.blind && c.copies) note(`${tr('Elements drawn twice')}: ${num(c.copies)}`)
      if (!c.blind && c.accepted) line(n2('1 of them is accepted.', '{{n}} of them are accepted.', c.accepted))
      const say = c.blind ? line : note
      if (c.out.length) say(tr('Out of their place, so their clashes are not worth anything: {{list}}.', { list: names(c.out.map((k) => c.sides[k])) }))
      if (c.unsure.length) say(tr('Not known if they fit with the others, so their clashes still have to be confirmed: {{list}}.', { list: names(c.unsure.map((k) => c.sides[k])) }))
      // Nobody has said that they are badly placed: how many there are is known, and that nobody has confirmed them too.
      if (c.blind && !c.out.length && c.unsure.length && c.total) line(n2('As the models are now there is 1, still to be confirmed.', 'As the models are now there are {{n}}, still to be confirmed.', c.total))
      if (c.blind && !c.out.length && !c.unsure.length) line(tr('The models do not meet in space: nothing could be checked between them.'))
      if (c.elsewhere) note(tr('One of the models has been put in another place since the clashes were looked for.'))
      if (c.missing.length) note(tr('Not checked: {{list}}.', { list: names(c.missing) }))
      if (c.steel) note(n2('The reinforcement was not checked: 1 piece.', 'The reinforcement was not checked: {{n}} bars and meshes.', c.steel))
      if (c.noShape) note(n2('In all the models, 1 element has no shape, so it is not known whether it clashes.', 'In all the models, {{n}} elements have no shape, so it is not known whether they clash.', c.noShape))
      if (c.under) note(tr('Clashes of less than {{n}} mm are not counted.', { n: (c.under * 1000).toLocaleString(lang, { maximumFractionDigits: 1 }) }))
    }
  }

  head(tr('Issues'))
  // Without this, a job with twenty hours of work ahead said that there was nothing.
  const jobs = (): void => { if (o.openTasks) line(tr('Tasks still open today: {{n}}. They are not written here.', { n: num(o.openTasks) })) }
  if (d.noIssues) { jobs(); line(tr('The issues could not be read when this was made: nothing is said of them here.')); return out }
  const ended = d.closed.filter((x) => !x.option), endedApart = d.closed.filter((x) => x.option)
  const list = (l: ProjectMinutes['closed']): void => { out.push({ is: 'list', items: l.map((x) => { const more = [x.option && modelNow(tr, x.option), leftText(x, tr, lang)].filter(Boolean).join(', '); return more ? `${x.title} (${more})` : x.title }) }) }
  if (ended.length) { out.push({ is: 'small-head', text: d.since ? tr('Closed since {{date}}: {{n}}', { date: day(d.since, lang), n: num(ended.length) }) : tr('Closed: {{n}}', { n: num(ended.length) }) }); list(ended) }
  const still = ended.filter((x) => x.there).length
  const cards = (l: readonly OpenLine[]): void => { out.push({ is: 'cards', items: l.map((x) => ({ title: x.title, sub: [x.models.map((m) => modelNow(tr, m)).join(', '), leftText(x, tr, lang), x.due && o.dates ? (x.late ? tr('it was due {{date}}', { date: day(x.due, lang) }) : tr('due {{date}}', { date: day(x.due, lang) })) : '', o.people ? x.who || tr('Without a person') : ''].filter(Boolean).join(' · '), ...(x.picture ? { picture: x.picture } : {}) })) }) }
  if (!ours.length) line(still ? n2('No issue is open, but what 1 of the closed ones was about is still in the model.', 'No issue is open, but what {{n}} of the closed ones were about is still in the model.', still) : d.undecided ? tr('No issue is open, but there are decisions left in the review.') : d.closed.length || theirs.length ? tr('Nothing is open.') : tr('There are no issues.'))
  else {
    // The dates of each thing go with the others, or not at all: whoever left them out sends none.
    const late = o.dates ? ours.filter((x) => x.late).length : 0
    out.push({ is: 'small-head', text: `${tr('Open: {{n}}', { n: num(ours.length) })}${late ? ` · ${n2('1 is past its date.', '{{n}} are past their date.', late).replace(/[.。]$/, '')}` : ''}` })
    const solved = ours.filter((x) => x.left?.is === 'none').length
    if (solved) line(n2('1 of them is no longer found in the last version: it only has to be closed.', '{{n}} of them are no longer found in the last version: they only have to be closed.', solved))
    cards(ours)
  }
  // Open and closed, all of what was found in what nobody has chosen, in one place.
  if (theirs.length + endedApart.length) {
    out.push({ is: 'small-head', text: tr('Of options that do not count: {{n}}', { n: num(theirs.length + endedApart.length) }) }); note(tr('They are not in the numbers of the project.'))
    if (theirs.length) cards(theirs)
    if (endedApart.length) { line(tr('Closed: {{n}}', { n: num(endedApart.length) })); list(endedApart) }
  }
  jobs()
  return out
}
