// What the round screen shows, worked out apart from how it looks.

import { isNow, type MarkOf } from '../../../../lib/workspace/round/marks'
import { failsAnyway } from '../../../../lib/workspace/decide/print'
import { points } from '../../../../lib/workspace/round/intake'
import type { ChangeKind } from '../../../../lib/compare/revision-types'
import { officialStreams } from '../../../../lib/workspace/projects/lines'
import { isRequirement, latestIn, type Delivery, type Project } from '../../../../lib/workspace/projects/model'
import { and } from '../../../../lib/workspace/round-send/strings'
import { NOT_WRITTEN } from '../../../../lib/workspace/round-send/rule-words'
import { reviewFromPath } from './review/place'
import type { CompareFailure, IntakeProposal, IssueProposal, Round, RoundChange, RoundItem, RoundState, UnknownWhy } from '../../../../lib/workspace/round/types'

// ── The address ───────────────────────────────────────────────────────────────

/** /workspace/projects/<project>/round/<delivery>, and the one of its review. */
export function roundFromPath(pathname: string): { projectId: string; deliveryId: string } | null {
  const review = reviewFromPath(pathname)
  if (review) return review
  const m = /\/workspace\/projects\/([^/]+)\/round\/([^/?#]+)/.exec(pathname)
  return m ? { projectId: m[1], deliveryId: m[2] } : null
}
/** For openWorkspace. */
export const roundPath = (projectId: string, deliveryId: string): string => `projects/${projectId}/round/${deliveryId}`
/** The list that has exactly what a figure of "what changed" counts. */
export const changedPath = (projectId: string, deliveryId: string, to: { mark: MarkOf } | { show: string } | { problems: true }): string => `${roundPath(projectId, deliveryId)}?${'mark' in to ? `view=model&kind=${to.mark}` : 'show' in to ? `show=${to.show}` : 'show=now'}`

// ── Problems ──────────────────────────────────────────────────────────────────

export const MAIN: readonly RoundState[] = ['new', 'same', 'fixed']
export const ASIDE: readonly RoundState[] = ['gone', 'unknown']

/** What the lists read of a round, and of a comparison that is none (./history). */
export type Listed = Pick<Round, 'items' | 'counts' | 'cut' | 'model' | 'fromId'>
export const isFirst = (r: Pick<Round, 'fromId' | 'model'>): boolean => r.fromId === null || r.model.failure === 'first'
/** What opens: what is new, and if there is nothing new, the next that has something. */
export const firstState = (r: Pick<Round, 'counts'>): RoundState => [...MAIN, ...ASIDE].find((s) => r.counts[s] > 0) ?? 'new'

/** `now`: all the ones that it has, whatever happened to them. */
export type Shown = RoundState | 'now'
export interface Group { rule: string; severity: RoundItem['severity']; items: RoundItem[] }
/** Nearly never a fault, and there can be hundreds: after all the rest. */
const blank = (g: Group): number => +NOT_WRITTEN.has(g.rule), last = (g: Group): number => +(g.rule === 'RULE_DUPLICATE_NAME')
/** By rule, the errors first, what is wrong before what is only not written, and then the longest; the order inside is the round's. */
export function groupsOf(r: Pick<Round, 'items'>, state: Shown | 'all'): Group[] {
  const by = new Map<string, Group>(), rank = { error: 0, warning: 1, info: 2 }
  for (const i of r.items) {
    if (state === 'now' ? !isNow(i) : state !== 'all' && i.state !== state) continue
    const g = by.get(i.rule)
    if (g) g.items.push(i); else by.set(i.rule, { rule: i.rule, severity: i.severity, items: [i] })
  }
  return [...by.values()].sort((a, b) => last(a) - last(b) || rank[a.severity] - rank[b.severity] || blank(a) - blank(b) || b.items.length - a.items.length)
}

// ── Where to look ─────────────────────────────────────────────────────────────

export interface Look { key: string; now: string[]; before: string[]; side: 'before' | 'after'; /** It is looked at because of what happened to it: it is seen in the colour of that. */ change?: Exclude<ChangeKind, 'unchanged'> }

export function lookAtItem(i: RoundItem): Look | null {
  if (!i.el?.g) return null
  // `g` of a deleted one is the one it had before.
  return i.state === 'gone' ? { key: i.id, now: [], before: [i.el.was ?? i.el.g], side: 'before' } : { key: i.id, now: [i.el.g], before: [i.el.was ?? i.el.g], side: 'after' }
}
export const lookAtChange = (c: RoundChange): Look => {
  const key = `change|${c.kind}|${c.el.g}`
  if (c.kind === 'removed') return { key, now: [], before: [c.el.was ?? c.el.g], side: 'before', change: c.kind }
  return { key, now: [c.el.g], before: c.kind === 'added' ? [] : [c.el.was ?? c.el.g], side: 'after', change: c.kind }
}
export const lookAtIssue = (p: IssueProposal): Look => ({ key: `issue|${p.guid}`, now: p.now, before: p.before, side: p.now.length ? 'after' : 'before' })

// ── What the model says ───────────────────────────────────────────────────────

import { changesIn, partsOf } from '../../../../lib/workspace/round/parts'
export { builtIn, changesIn, isBuilt, kindCounts, KINDS, partsOf } from '../../../../lib/workspace/round/parts'
/** The number next to "Changes". */
export const changesCount = (r: Pick<Round, 'model'>): number => partsOf(r)?.built ?? changesIn(r)

/** Where a version opens when its data brought nothing new: on what it did to the others, on the clashes that were not there, on what changed; last, on the clashes of always. */
export const landOn = (x: { affected: boolean; clashes: boolean; /** Some was not there before. */ fresh: boolean; changes: boolean }): 'affected' | 'clashes' | 'model' | 'problems' =>
  x.affected ? 'affected' : x.clashes && (x.fresh || !x.changes) ? 'clashes' : x.changes ? 'model' : 'problems'
/** Everything was compared: only then "nothing changed" is true. */
export function complete(r: Pick<Round, 'model'>): boolean {
  const n = r.model.notCompared
  return !r.model.failure && !r.model.place && !n.noIdentity && !n.unreadable && !n.noGeometry && !n.meshOnly && !n.notRecognised?.before && !n.notRecognised?.after
}

// ── The notice on top ─────────────────────────────────────────────────────────

export type Notice =
  | { kind: 'failure'; failure: Exclude<CompareFailure, null | 'first'> }
  /** Problems without an answer, with the reasons and how many each. */
  | { kind: 'unknown'; n: number; /** Of them, the ones that do fail in this version. */ now: number; /** And of these, the ones that do not meet the rules of the project. */ rules: number; why: Array<[UnknownWhy, number]> }
  | { kind: 'unread'; n: number }
  | { kind: 'scale'; times: number }
  | null
export function noticeOf(r: Round): Notice {
  if (r.model.failure && r.model.failure !== 'first') return { kind: 'failure', failure: r.model.failure }
  if (r.model.scale) return { kind: 'scale', times: r.model.scale }
  // In a first version there is nothing to compare with: the ones that do not fit in the list are counted in it.
  const cut = r.fromId ? 0 : r.items.filter((i) => i.state === 'unknown' && i.why === 'list-cut').length
  if (r.counts.unknown > cut) {
    const by = new Map<UnknownWhy, number>()
    for (const i of r.items) if (i.state === 'unknown' && i.why && !(cut && i.why === 'list-cut')) by.set(i.why, (by.get(i.why) ?? 0) + 1)
    const fails = r.items.filter((i) => failsAnyway(i) && !(cut && i.why === 'list-cut'))
    return { kind: 'unknown', n: r.counts.unknown - cut, now: fails.length, rules: fails.filter((i) => isRequirement(i.rule)).length, why: [...by].sort((a, b) => b[1] - a[1]) }
  }
  const lost = r.model.notCompared.unreadable
  return lost ? { kind: 'unread', n: lost } : null
}

/** The labels of several versions, or the first and the last when there are many. */
export const labelsText = (list: readonly string[], lang: string): string => (list.length > 3 ? `${list[0]} – ${list[list.length - 1]}` : and(list, lang))

// ── Issues ────────────────────────────────────────────────────────────────────

export interface Sorted { fixed: IssueProposal[]; back: IssueProposal[]; ask: IssueProposal[]; /** Made from clashes, and nobody has looked for clashes with this version. */ unsearched: IssueProposal[]; done: IssueProposal[] }
export function sortProposals(list: readonly IssueProposal[]): Sorted {
  const open = list.filter((p) => !p.done), waits = (p: IssueProposal): boolean => !!p.clash?.why?.['not-searched']
  return { fixed: open.filter((p) => p.suggest === 'resolve'), back: open.filter((p) => p.suggest === 'reopen'), ask: open.filter((p) => p.suggest === 'ask' && !waits(p)), unsearched: open.filter(waits), done: list.filter((p) => p.done) }
}
export const undecided = (r: Round): number => r.proposals.filter((p) => !p.done).length

// ── Deliveries and their rounds ───────────────────────────────────────────────

export { newest } from '../../../../lib/workspace/projects/lines'

// ── The question on the way in ────────────────────────────────────────────────

export type Screen = 'twin' | 'confirm' | 'choose' | 'new'
/** Which screen a proposal opens on. */
export const screenFor = (p: IntakeProposal): Screen => (p.kind === 'twin' ? 'twin' : p.kind === 'sure' ? 'confirm' : p.kind === 'ask' ? 'choose' : 'new')
/** Chosen beforehand only when something points to it; that it is the only project is not evidence. */
export function preselect(p: IntakeProposal, here?: string): number | null {
  if (p.kind !== 'ask') return p.kind === 'sure' ? 0 : null
  if (p.candidates[0]?.reasons.includes('copied') || (p.candidates[0]?.as && p.candidates[0].reasons.includes('nothing-shared'))) return null
  // Another number, and nothing else that says that it is of this project.
  if (p.candidates[0]?.reasons.includes('other-number') && !points(p.candidates[0])) return null
  // What it is was asked because something says so.
  if (p.candidates[0]?.as) return 0
  const said = p.candidates.findIndex(points)
  if (said === 0 && (p.candidates[1]?.score ?? -1) < p.candidates[0].score) return 0
  // Dropped on a project it has nothing to do with: nobody is led to a yes.
  if (p.candidates[0]?.reasons.includes('nothing-shared')) return null
  const open = p.candidates.findIndex((c) => c.projectId === here)
  return open >= 0 ? open : null
}

/**
 * Deciding, sending, or with something half written: nobody is taken from there
 * when a version is ready. It waits in the bar, and the review says that it has arrived.
 */
export function atWork(path = location.pathname, at: Element | null = document.activeElement): boolean {
  if (/\/round\/[^/]+(\/[^/]+\/review|\/send)\/?$/.test(path)) return true
  return (at instanceof HTMLTextAreaElement || (at instanceof HTMLInputElement && !/^(checkbox|radio|button|file)$/.test(at.type))) && !!at.value.trim()
}
