// ─── What the page for the client says ───────────────────────────────────────
// Pure (docs/MEETING_AND_CLIENT.md, B): from what is known (./one-page) to its
// blocks, that are the paper. No name, code, file or comment goes in it: only
// what the person who sends it has chosen.

import type { Issue } from '../issues/model'
import { NOTICED_M, weigh, type HowItGoes, type Notice, type Noticed, type Reason } from './one-page'
import { textOf, type Block } from './minutes'
import { and, day, many, type Tr } from './strings'

/** One model of now, and what is different in it. */
export interface PartChanges {
  id: string
  /** Its discipline, as people say it. '' when there is only one. */
  name: string
  /** Day of the version before. '' in a first one. */
  from: string
  to: string
  /** Null: there is nothing before, or it could not be compared. */
  noticed: Noticed | null
  /** With `noticed` null: it is the first one. */
  first?: boolean
}
export type Seen = Notice & { /** Version it is of. */ part: string }
/** Every change that would be noticed, of every model, the one that is noticed most first. */
export const seenOf = (parts: readonly PartChanges[]): Seen[] =>
  parts.flatMap((p) => (p.noticed ? [...p.noticed.first, ...p.noticed.more].map((n) => ({ ...n, key: `${p.id}|${n.key}`, part: p.id })) : [])).sort((a, b) => weigh(b) - weigh(a) || (a.key < b.key ? -1 : 1))
export const MOST = 3
/** What was chosen, of what there is now. Null, or of versions that are not the ones of now: the first three. */
export function chosenOf(seen: readonly Seen[], choice: readonly string[] | null): Seen[] {
  const l = choice && seen.filter((x) => choice.includes(x.key)).slice(0, MOST)
  return l && (l.length || !choice.length) ? l : seen.slice(0, MOST)
}

export type Word = (cls: string, n: number) => string
/** "3 doors · First floor". A room is called by its name. */
export function seenTitle(x: Notice, tr: Tr, lang: string, word: Word): string {
  const n = x.els.length, own = x.cls === 'IFCSPACE' && n === 1 ? x.els[0].n.trim() : '', what = x.cls === 'IFCSPACE' ? (n === 1 ? tr('Room') : tr('rooms')) : x.cls === 'IFCTRANSPORTELEMENT' ? (n === 1 ? tr('Lift or escalator') : tr('lifts and escalators')) : word(x.cls, n) || tr('Other elements')
  return [own || (n === 1 ? what.charAt(0).toLocaleUpperCase(lang) + what.slice(1) : `${n.toLocaleString(lang)} ${what}`), x.storey].filter(Boolean).join(' · ')
}
export function seenText(x: Notice, tr: Tr, lang: string): string {
  const one = x.els.length === 1
  if (x.what === 'added') return one ? tr('It has been added to the plans.') : tr('They have been added to the plans.')
  if (x.what === 'removed') return one ? tr('It has been taken out of the plans.') : tr('They have been taken out of the plans.')
  if (x.what === 'reshaped') return one ? tr('It has another shape or size.') : tr('They have another shape or size.')
  const far = x.far !== undefined && x.far >= NOTICED_M ? new Intl.NumberFormat(lang, { style: 'unit', unit: x.far < 1 ? 'centimeter' : 'meter', maximumFractionDigits: x.far < 1 ? 0 : 1 }).format(x.far < 1 ? x.far * 100 : x.far) : ''
  if (!far) return one ? tr('It is in another place.') : tr('They are in another place.')
  return one ? tr('It has moved {{far}}.', { far }) : tr('They have moved, up to {{far}}.', { far })
}

/** The first words, and the reasons for them. */
export const howText = (h: HowItGoes, tr: Tr): string => tr(h.is === 'problem' ? 'There is a problem.' : h.is === 'decide' ? 'There is something for you to decide.' : h.is === 'well' ? 'It goes well.' : 'It is not known yet how it goes.')
export function reasonText(r: Reason, tr: Tr, lang: string): string {
  switch (r.is) {
    case 'serious-late': return many(tr, '1 important thing is late.', '{{n}} important things are late.', r.n, lang)
    case 'past-goal': return tr('It had to end on {{day}}, and there is still work to do.', { day: day(r.goal, lang) })
    case 'asked': return many(tr, 'We need 1 answer from you.', 'We need {{n}} answers from you.', r.n, lang)
    case 'undecided': return many(tr, 'We are still looking at 1 thing of what came last.', 'We are still looking at {{n}} things of what came last.', r.n, lang)
    case 'unread': return tr('Part of what came last has not been looked at yet.')
    case 'only-work': return r.clean ? tr('Nothing is late.') : tr('Nothing important is late.')
    case 'nothing-yet': return tr('There is nothing written of this project yet.')
    default: return r.clean ? tr('Nothing is late, and the last plans are checked.') : tr('Nothing important is late, and the last plans are checked.')
  }
}
const OF: Record<HowItGoes['is'], ReadonlyArray<Reason['is']>> = { problem: ['serious-late', 'past-goal'], decide: ['asked'], unknown: ['undecided', 'unread', 'nothing-yet'], well: ['nothing-against', 'only-work'] }

export interface Ask { text: string; /** yyyy-mm-dd, or ''. */ due: string }
export interface ClientPage {
  project: string
  client: string
  today: string
  how: HowItGoes
  /** What the person wrote instead. */
  own: string
  parts: readonly PartChanges[]
  seen: readonly Seen[]
  chosen: readonly Seen[]
  /** By the key of what was chosen, as data. */
  pictures: Readonly<Record<string, string>>
  asks: readonly Ask[]
  /** What was chosen between options, as a sentence each, when the person has ticked it. */
  choices?: readonly string[]
  /** Titles of what was closed and the person has ticked: a problem of the team never goes out by itself. */
  solved?: readonly string[]
  /** Photos of the site that were ticked, covered and without what the camera wrote. `at`: on the clock of the camera. */
  photos?: ReadonlyArray<{ src: string; at: string }>
  /** Written by the person: what comes, with its day. */
  next?: readonly Ask[]
  /** The day the job ends, when they want it said. */
  goal?: string
  /** Null: it is not in it. */
  cost: CostSaid | null
}
/** `amount` null: nothing of it could be worked out. */
export interface CostSaid { amount: string | null; /** Something is left out of it. */ part: boolean }

/** Finished in these days, the last one first: what can be told to the client as solved. The review leaves "solved" what the new version confirms, and the list "closed": both are finished, as in `round/going.ts`. */
export const SOLVED_DAYS = 14
export function solvedOf(issues: ReadonlyArray<Pick<Issue, 'guid' | 'title' | 'status' | 'projectId' | 'events'>>, project: string, now: number): Array<{ key: string; title: string; at: string }> {
  return issues.flatMap((i) => {
    const at = i.projectId === project && (i.status === 'closed' || i.status === 'resolved') ? i.events.filter((e) => e.what === 'status').pop()?.at : undefined
    return at && now - Date.parse(at) < SOLVED_DAYS * 864e5 ? [{ key: i.guid, title: i.title, at }] : []
  }).sort((a, b) => (a.at < b.at ? 1 : -1))
}

/** What the page does not say and the person who sends it has to know: how much more changed, what had nothing before, what could not be compared. */
export function untold(p: Pick<ClientPage, 'parts' | 'seen' | 'chosen'>, tr: Tr, lang: string): string[] {
  const many_ = (l: readonly Seen[]): number => l.reduce((k, x) => k + x.els.length, 0), rest = many_(p.seen) - many_(p.chosen), inside = p.parts.reduce((k, x) => k + (x.noticed ? x.noticed.inside + (x.noticed.unlisted ?? 0) : 0), 0)
  const first = p.parts.filter((x) => !x.noticed && x.first), not = p.parts.filter((x) => !x.noticed && !x.first), names = (l: readonly PartChanges[]): string => and(l.map((x) => x.name).filter(Boolean), lang), out: string[] = []
  // "More" is only said after some has been told.
  if (rest > 0) out.push(p.chosen.length ? many(tr, 'There is 1 more change in sight.', 'There are {{n}} more changes in sight.', rest, lang) : many(tr, 'There is 1 change in sight.', 'There are {{n}} changes in sight.', rest, lang))
  if (inside > 0) out.push(many(tr, 'There is 1 change that is not seen at a glance.', 'There are {{n}} changes that are not seen at a glance.', inside, lang))
  if (first.length) out.push(names(first) ? tr('{{names}}: it is the first version, so there is nothing to compare it with.', { names: names(first) }) : tr('It is the first version, so there is nothing to compare it with.'))
  if (not.length) out.push(names(not) ? tr('{{names}}: it could not be compared with the version before.', { names: names(not) }) : tr('It could not be compared with the version before.'))
  return out
}

export function clientBlocks(p: ClientPage, tr: Tr, lang: string, word: Word): Block[] {
  const out: Block[] = [{ is: 'title', text: p.project, sub: [tr('How the project goes'), p.client, day(p.today, lang)].filter(Boolean).join(' · ') }]
  if (p.own.trim()) out.push({ is: 'strong', text: p.own.trim() })
  else out.push({ is: 'strong', text: howText(p.how, tr) }, { is: 'line', text: p.how.because.filter((r) => OF[p.how.is].includes(r.is)).map((r) => reasonText(r, tr, lang)).join(' ') })

  if (p.asks.length) out.push({ is: 'head', text: tr('What we need from you') }, { is: 'list', items: p.asks.map((a) => (a.due ? tr('{{what}} Before {{day}}.', { what: /[.!?。！？]$/.test(a.text.trim()) ? a.text.trim() : `${a.text.trim()}.`, day: day(a.due, lang) }) : a.text.trim())) })

  if (p.photos?.length) out.push({ is: 'head', text: tr('Photos of the site') }, { is: 'photos', items: p.photos.map((x) => ({ text: x.at ? day(x.at.slice(0, 10), lang) : '', pictures: [{ src: x.src, under: '' }] })) })

  // Only what the person chose to show: how many more there are is told to them (`untold`), and the title does not say "all".
  const said = p.chosen.map((x) => ({ x, text: `${seenTitle(x, tr, lang, word)}. ${seenText(x, tr, lang)}`, src: p.pictures[x.key] })), changes: Block[] = []
  if (said.length) {
    const shown = said.filter((s) => s.src), bare = said.filter((s) => !s.src), of = new Set(p.chosen.map((x) => x.part))
    if (shown.length) changes.push({ is: 'photos', whole: true, items: shown.map((s) => ({ text: s.text, pictures: [{ src: s.src, under: s.x.els.length > 1 ? tr('One of them.') : '' }] })) })
    if (bare.length) changes.push({ is: 'list', items: bare.map((s) => s.text) })
    // With what it is compared: one line for all, and none when it came today, for that says nothing to a client.
    const from = new Map<string, string[]>()
    for (const x of p.parts) if (of.has(x.id)) { const a = day(x.from, lang); if (a !== day(x.to, lang)) from.set(a, [...(from.get(a) ?? []), x.name]) }
    if (from.size) changes.push({ is: 'note', text: [...from].map(([d, l]) => { const who = and(l.filter(Boolean), lang); return from.size > 1 && who ? tr('{{names}}: compared with the plans of {{day}}.', { names: who, day: d }) : tr('Compared with the plans of {{day}}.', { day: d }) }).join(' ') })
  } else if (p.parts.length && p.parts.every((x) => x.first && !x.noticed)) changes.push({ is: 'line', text: tr('These are the first plans, so nothing has changed yet.') })
  // Of one that is new or could not be read, "nothing" would be false.
  else if (!p.seen.length && p.parts.length && p.parts.every((x) => x.noticed)) changes.push({ is: 'line', text: tr('Nothing that you would notice.') })
  if (changes.length) out.push({ is: 'head', text: tr('Changes in the plans') }, ...changes)

  if (p.choices?.length) out.push({ is: 'head', text: tr('What has been decided') }, { is: 'list', items: [...p.choices] })

  if (p.solved?.length) out.push({ is: 'head', text: tr('Found and solved') }, { is: 'list', items: [...p.solved] })

  if (p.next?.length || p.goal) out.push({ is: 'head', text: tr('What comes next') }, { is: 'list', items: [...(p.next ?? []).map((a) => (a.due ? `${day(a.due, lang)}: ${a.text.trim()}` : a.text.trim())), ...(p.goal ? [tr('We expect to finish on {{day}}.', { day: day(p.goal, lang) })] : [])] })

  if (p.cost) {
    out.push({ is: 'head', text: tr('What the change costs') })
    if (p.cost.amount === null) out.push({ is: 'line', text: tr('It could not be worked out.') })
    else out.push({ is: 'strong', text: p.cost.amount }, { is: 'note', text: p.cost.part ? tr('It is an estimate, and only of a part: not everything that changed could be measured or has a price.') : tr('It is an estimate: the difference in quantity by the prices of the project.') })
  }
  return out.filter((b) => b.is !== 'line' || !!b.text.trim())
}
export const clientText = (p: ClientPage, tr: Tr, lang: string, word: Word): string => textOf(clientBlocks(p, tr, lang, word), lang)
