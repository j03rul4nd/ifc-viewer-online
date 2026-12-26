// ─── The minutes of a whole project, for the client ──────────────────────────
// Pure. A client has one building, not four models: which version of each one
// counts, what crosses between them, what was closed since the last time and
// what is open, each thing with its picture. The minutes of one version
// (./minutes) say the rest. What nobody has looked at is said, never left out.

import { clashCheck, isOverdue, localDay, wordsOf, type Issue } from '../issues/model'
import { newest } from '../projects/lines'
import type { Delivery, Project, StoredIssue } from '../projects/model'
import { loosePairs, looseSides } from '../round-clash/place'
import type { ClashRun } from '../round-clash/types'
import type { Round } from '../round/types'
import { leftIn, leftOf, leftText, toldOf, type Told } from './left'
import type { Block } from './minutes'
import { modelText, refOf, versionText, type ModelRef } from './name'
import { and, day, many, type Tr } from './strings'

/** What was read of the version of now of a model. */
export interface NowRead { found: readonly StoredIssue[] | null; round: Round | null; /** What is left, by its id: one clash is of two models and it is one decision. Null: its review could not be read. */ undecided: readonly string[] | null; /** Clashes somebody has accepted, by their pair. */ accepted?: readonly string[] }
export interface OpenLine extends Told { guid: string; due: string | null; late: boolean; models: ModelRef[]; who: string; picture?: string }
export interface ProjectMinutes {
  project: string; client: string; date: string
  models: Array<{ ref: ModelRef; at: string; open: number }>
  /** Null: nobody has looked with these versions. Undefined: one model, nothing to cross. */
  clashes: { total: number; cut: boolean; sides: ModelRef[]; out: number[]; unsure: number[]; missing: ModelRef[]; /** It was looked for with a model in another place. */ elsewhere: boolean; accepted: number; /** Of no pair it is known that they are together: no number is worth anything. */ blind: boolean } | null | undefined
  /** Closed since that day: the one of the versions before the last ones. Without it, since the start. */
  closed: Told[]; since: string | null
  open: OpenLine[]
  /** Decisions nobody has taken; `unread`: of some model it could not be known. */
  undecided: number; unread: boolean
  /** `clashes` is null, and somebody did look with these versions: its result is in another computer. */
  looked?: true
  noIssues: boolean
}

/** The day before the last one in which something came: what was closed since then is what is new for a client. */
export function lastTime(p: Pick<Project, 'deliveries'>): string | null {
  const days = [...new Set(p.deliveries.map((d) => localDay(new Date(d.at))))].sort()
  return days.length > 1 ? days[days.length - 2] : null
}

export function projectMinutes(o: { project: Project; issues: readonly Issue[] | null; now: ReadonlyMap<string, NowRead>; run: ClashRun | null; pictures?: Readonly<Record<string, string>>; today?: string }): ProjectMinutes {
  const { project: p, run } = o, today = o.today ?? localDay(), last = newest(p), mine = (o.issues ?? []).filter((i) => i.projectId === p.id), since = lastTime(p)
  const open = mine.filter((i) => i.status === 'open' || i.status === 'in_progress'), of = new Map(open.map((i) => [i.guid, wordsOf(i, p)]))
  // A clash is of two models, and only a search speaks of it; the rest, the version of now of its own model.
  const left = (i: Issue): Told => { if ((i.clash || i.lost?.length) && !i.origin) return toldOf(i, leftOf(i, clashCheck(i, p, (id) => o.now.get(id)?.round))); const d = of.get(i.guid)?.[0], r = d && o.now.get(d.id); return toldOf(i, d && r ? leftIn(i, p, d, r.found, r.round) : null) }
  const closed = mine.filter((i) => { const e = i.events.filter((x) => x.what === 'status').pop(); return (i.status === 'resolved' || i.status === 'closed') && !!e && (!since || localDay(new Date(e.at)) >= since) })
  const loose = run && looseSides(run), pairs = run ? run.sides.length * (run.sides.length - 1) / 2 : 0
  // The result of a search does not go in a light copy, and the issues that came out of it do.
  const ids = new Set(last.map((d) => d.id)), these = (w: Readonly<Record<string, string>> | undefined): boolean => { const l = Object.values(w ?? {}); return l.length > 1 && l.every((x) => ids.has(x)) }
  const looked = !run && last.length > 1 && (mine.some((i) => these(i.clash?.versions)) || [...o.now.values()].some((x) => these(x.round?.searched)))
  return {
    ...(looked ? { looked } : {}), project: p.name, client: p.client, date: today, since,
    models: last.map((d) => ({ ref: refOf(p, d), at: d.at, open: open.filter((i) => of.get(i.guid)!.some((x) => x.id === d.id)).length })),
    clashes: last.length < 2 ? undefined : run && { total: run.total, cut: !!run.cut, sides: run.sides.map((s) => refOf(p, p.deliveries.find((x) => x.id === s.deliveryId) ?? s)), out: loose!.out, unsure: loose!.unsure, missing: run.notChecked.map((x) => refOf(p, p.deliveries.find((y) => y.id === x.side.deliveryId) ?? x.side)), elsewhere: !!run.elsewhere, accepted: new Set([...o.now.values()].flatMap((x) => x.accepted ?? [])).size, blind: pairs > 0 && loosePairs(run).length + (run.apart?.length ?? 0) >= pairs },
    closed: closed.map((i) => ({ title: i.title })),
    open: open.map((i): OpenLine => { const v = i.viewpoints.find((x) => o.pictures?.[x.guid]); return { ...left(i), guid: i.guid, due: i.due, late: isOverdue(i, today), models: (of.get(i.guid) ?? []).map((d: Delivery) => refOf(p, d)), who: i.assignee, ...(v ? { picture: o.pictures![v.guid] } : {}) } })
      .sort((a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999')),
    undecided: new Set([...o.now.values()].flatMap((x) => x.undecided ?? [])).size, unread: last.some((d) => (o.now.get(d.id)?.undecided ?? null) === null), noIssues: !o.issues,
  }
}

export function projectBlocks(d: ProjectMinutes, tr: Tr, lang: string, o: { /** The names of who has each thing. */ people: boolean }): Block[] {
  const out: Block[] = [], num = (n: number): string => n.toLocaleString(lang), n2 = (one: string, several: string, n: number): string => many(tr, one, several, n, lang), names = (l: readonly ModelRef[]): string => and(l.map((x) => versionText(tr, x)), lang)
  const head = (text: string): void => { out.push({ is: 'head', text }) }, line = (text: string): void => { out.push({ is: 'line', text }) }, note = (text: string): void => { out.push({ is: 'note', text }) }
  out.push({ is: 'title', text: tr('Minutes of {{version}}', { version: d.project }), sub: [d.client, day(d.date, lang)].filter(Boolean).join(' · ') })
  if (d.undecided) line(n2('The review is not finished: 1 decision is left.', 'The review is not finished: {{n}} decisions are left.', d.undecided))
  if (d.unread) note(tr('Of some models it could not be known if their review is finished.'))

  head(tr('Models'))
  out.push({ is: 'table', head: [tr('Model'), tr('Version of now'), tr('It arrived on'), tr('Open issues')], rows: d.models.map((m) => [modelText(tr, m.ref) || m.ref.v, m.ref.v, day(m.at, lang), d.noIssues ? '—' : num(m.open)]) })
  if (!d.noIssues && d.models.reduce((n, m) => n + m.open, 0) > d.open.length) note(tr('An issue between two models is counted in both.'))

  if (d.clashes !== undefined) {
    head(tr('Clashes between the models')); const c = d.clashes
    if (!c) line(d.looked ? tr('Clashes were looked for with these versions, but the result was not at hand when this was made.') : tr('There is no record of a search for clashes with these versions.'))
    else {
      // When nobody knows of any pair that it is together, a number of clashes is not a fact.
      if (!c.blind) line(c.cut ? tr('At least {{n}} clashes were found: there are too many to keep them all.', { n: num(c.total) }) : c.total ? n2('1 clash was found.', '{{n}} clashes were found.', c.total) : tr('No clashes were found.'))
      if (!c.blind && c.accepted) line(n2('1 of them is accepted.', '{{n}} of them are accepted.', c.accepted))
      const say = c.blind ? line : note
      if (c.out.length) say(tr('Out of their place, so their clashes are not worth anything: {{list}}.', { list: names(c.out.map((k) => c.sides[k])) }))
      if (c.unsure.length) say(tr('Not known if they fit with the others, so their clashes still have to be confirmed: {{list}}.', { list: names(c.unsure.map((k) => c.sides[k])) }))
      if (c.blind && !c.out.length && !c.unsure.length) line(tr('The models do not meet in space: nothing could be checked between them.'))
      if (c.elsewhere) note(tr('One of the models has been put in another place since the clashes were looked for.'))
      if (c.missing.length) note(tr('Not checked: {{list}}.', { list: names(c.missing) }))
    }
  }

  head(tr('Issues'))
  if (d.noIssues) { line(tr('The issues could not be read when this was made: nothing is said of them here.')); return out }
  if (d.closed.length) { out.push({ is: 'small-head', text: d.since ? tr('Closed since {{date}}: {{n}}', { date: day(d.since, lang), n: num(d.closed.length) }) : tr('Closed: {{n}}', { n: num(d.closed.length) }) }); out.push({ is: 'list', items: d.closed.map((x) => x.title) }) }
  if (!d.open.length) line(d.closed.length ? tr('Nothing is open.') : tr('There are no issues.'))
  else {
    const late = d.open.filter((x) => x.late).length
    out.push({ is: 'small-head', text: `${tr('Open: {{n}}', { n: num(d.open.length) })}${late ? ` · ${n2('1 is past its date.', '{{n}} are past their date.', late).replace(/[.。]$/, '')}` : ''}` })
    const solved = d.open.filter((x) => x.left?.is === 'none').length
    if (solved) line(n2('1 of them is no longer found in the last version: it only has to be closed.', '{{n}} of them are no longer found in the last version: they only have to be closed.', solved))
    out.push({ is: 'cards', items: d.open.map((x) => ({ title: x.title, sub: [x.models.map((m) => modelText(tr, m) || m.v).join(', '), leftText(x, tr, lang), x.due ? (x.late ? tr('it was due {{date}}', { date: day(x.due, lang) }) : tr('due {{date}}', { date: day(x.due, lang) })) : '', d.open.length && o.people ? x.who || tr('Without a person') : ''].filter(Boolean).join(' · '), ...(x.picture ? { picture: x.picture } : {}) })) })
  }
  return out
}
