// ─── The issues made from clashes, after a search ────────────────────────────
// Pure. The same rules as the issues made from the check (round/issues): "solve
// it" needs every clash of the issue gone in a search that could have found it,
// with both elements still in their files and with a shape. A deleted element is
// said, and anything that could not be told is for a person, with the reason.

import { isOpen, ofToday, type Issue } from '../issues/model'
import { SAME } from '../decide/types'
import { latestIn, streamOf, type Delivery, type Project } from '../projects/model'
import { lastStatus, MAX_FRAMED } from '../round/issues'
import type { ClashStill, ClashWhy, IssueProposal, Round } from '../round/types'
import { endsOf, idsIn, joined, MAX_PAIRS, pairOf, streamsOf } from './pairs'
import { signIn } from './place'
import type { ClashRun } from './types'

/** What a search saw. */
export interface Seen {
  /** By discipline: how many elements have each GlobalId, and the ones without a shape. */
  files: ReadonlyMap<string, { times: ReadonlyMap<string, number>; noShape: ReadonlySet<string>; /** In the file and left out of the search, with its reason: it did not fit. */ out?: ReadonlySet<string> }>
  /** Pairs that cross on purpose, written as in the issues. */
  normal: ReadonlySet<string>
}

// ── The way of an element through the versions ────────────────────────────────

/** `by`: metres. `whole`: nearly every element is in another place and it was not one shift: the building turned. */
export interface Moved { by: readonly number[]; whole: boolean }
const STILL: Moved = { by: [0, 0, 0], whole: false }
const turned = (m: Pick<Round['model'], 'byKind' | 'elements'>): boolean => { const n = m.byKind?.moved ?? 0; return n >= 8 && n >= 0.8 * Math.min(m.elements.before, m.elements.after) }
/** One model moved as a whole and the other did not go with it: that two of their elements do not cross any more is nobody's work. */
export const parted = (a: Moved = STILL, b: Moved = STILL): boolean => a.whole !== b.whole || Math.hypot(...a.by.map((v, k) => v - b.by[k])) > SAME.rel

/** What the rounds of one discipline say of an element named with an id of any of its versions. */
export interface Trail { /** How the model moved as a whole after that version; without one, since the first round it has. */ moved(since?: string): Moved; now(g: string): string; /** In the version before the last. */ before(g: string): string; gone(g: string): boolean; /** Taken for the same only because it stands in the same place, and it is of another type now: a wall drawn again as its layers. Good to look at, not to say that a clash was solved. */ guess(g: string): boolean; }
/** `rounds`: the ones there are, from the first version to the one of today. */
export function trailOf(rounds: ReadonlyArray<Pick<Round, 'id' | 'renamed' | 'gone' | 'model'>>, today: string): Trail {
  const steps = rounds.map((r) => ({
    id: r.id, renamed: r.renamed ?? {},
    was: new Map(r.model.changes.flatMap((c) => (c.el.was && c.el.g ? [[c.el.was, c.el.g] as const] : []))),
    other: new Set(r.model.changes.flatMap((c) => (c.el.was && c.el.was !== c.el.g && c.match?.method === 'geometry' && c.kinds.includes('type_changed') ? [c.el.was] : []))),
    lost: new Set([...(r.gone ?? []), ...r.model.changes.flatMap((c) => (c.kind === 'removed' && c.el.g ? [c.el.g] : []))]),
  }))
  const walk = (g: string, list: typeof steps): { g: string; gone: boolean; guess: boolean } => list.reduce<{ g: string; gone: boolean; guess: boolean }>((x, s) => ({ g: s.renamed[g] ?? s.was.get(x.g) ?? x.g, gone: x.gone || s.lost.has(x.g) || s.lost.has(g), guess: x.guess || s.other.has(x.g) }), { g, gone: false, guess: false })
  const earlier = steps.filter((s) => s.id !== today)
  const moved = (since?: string): Moved => {
    const l = rounds.slice(rounds.findIndex((r) => r.id === since) + 1)
    return { by: [0, 1, 2].map((k) => l.reduce((s, r) => s + (r.model.originShift?.[k] ?? 0), 0)), whole: l.some((r) => !!r.model.turn || (!!r.model.elements && turned(r.model))) }
  }
  return { moved, now: (g) => walk(g, steps).g, before: (g) => walk(g, earlier).g, gone: (g) => walk(g, steps).gone, guess: (g) => walk(g, steps).guess }
}

// ── What to propose ───────────────────────────────────────────────────────────

export interface Followed {
  /** Each with the delivery whose round shows it: the one that asked, or the newest of its own disciplines when it is not about that one. */
  proposals: Array<{ at: string; p: IssueProposal }>
  /** The open ones that still cross. Nothing is asked about them, but whoever said "done" has to know: in the round of each of its disciplines. */
  still: Array<{ at: string; s: ClashStill }>
  renamed: Record<string, string>
}

/** GlobalIds that several elements had in one version. When one of them is deleted, the other goes on with the id of both. */
export interface Twice { stream: string; deliveryId: string; ids: ReadonlySet<string> }
/** `run` crossed the last version of every discipline: an older one says nothing about an issue of today. `twice`: what is known of the versions before. */
export function proposeClashes(o: { project: Project; delivery: Delivery; run: ClashRun; issues: readonly Issue[]; seen: Seen; trails: ReadonlyMap<string, Trail>; twice?: readonly Twice[] }): Followed {
  const { project, delivery, run, seen } = o, found = new Set(run.clashes.map((c) => pairOf(run, c))), renamed: Record<string, string> = {}, still: Followed['still'] = []
  const missing = new Map(run.notChecked.map((x) => [x.side.stream, x.why])), apart = new Set((run.apart ?? []).map(([a, b]) => joined(run.sides[a].stream, run.sides[b].stream)))
  /** The id that is in the file: the one of the issue goes first, it may have come back. */
  const ids = new Map<string, string>(), idNow = (stream: string, g: string): string => {
    const k = `${stream}|${g}`, is = ids.get(k) ?? (seen.files.get(stream)?.times.has(g) ? g : o.trails.get(stream)?.now(g) ?? g)
    ids.set(k, is)
    return is
  }

  const when = new Map(project.deliveries.map((d) => [d.id, d.at]))
  /** Since the version it was made with: what was repeated before that, and not then, says nothing of it. */
  const wasTwice = (stream: string, g: string, id: string, made: string): boolean => !!o.twice?.some((t) => t.stream === stream && (t.ids.has(g) || t.ids.has(id)) && (when.get(t.deliveryId) ?? '') >= made)
  const judge = (pair: string, made: (stream: string) => string, from: (stream: string) => string | undefined, placed: (stream: string) => string): 'left' | 'fixed' | 'gone' | ClashWhy => {
    const ends = endsOf(pair)
    if (found.has(pair)) return 'left'
    if (!ends || ends.some((e) => !e.g)) return 'not-recognised'
    const two = ends.map((e) => idNow(e.stream, e.g)), now = joined(`${ends[0].stream}|${two[0]}`, `${ends[1].stream}|${two[1]}`)
    if (found.has(now)) return 'left'
    const at = ends.map((e, k) => ({ e, file: seen.files.get(e.stream), id: two[k], times: seen.files.get(e.stream)?.times.get(two[k]) ?? 0 }))
    if (at.some((x) => !x.times && o.trails.get(x.e.stream)?.gone(x.e.g))) return 'gone'
    for (const x of at) if (!x.file) return missing.get(x.e.stream) ?? 'no-version'
    if (at.some((x) => x.times > 1 || (x.times && wasTwice(x.e.stream, x.e.g, x.id, made(x.e.stream))))) return 'repeated-id'
    if (at.some((x) => !x.times)) return 'not-recognised'
    if (at.some((x) => x.file!.out?.has(x.id))) return 'too-big'
    if (at.some((x) => x.file!.noShape.has(x.id))) return 'no-shape'
    if (seen.normal.has(now)) return 'normal'
    if (apart.has(joined(ends[0].stream, ends[1].stream))) return 'apart'
    if (ends[0].stream !== ends[1].stream && parted(...(ends.map((e) => o.trails.get(e.stream)?.moved(from(e.stream))) as [Moved?, Moved?]))) return 'model-moved'
    // Somebody put one of the two in another place since the issue was made.
    if (ends[0].stream !== ends[1].stream && ends.some((e) => placed(e.stream) !== signIn(run, run.sides.find((s) => s.stream === e.stream)?.deliveryId ?? ''))) return 'model-moved'
    if (at.some((x) => x.id !== x.e.g && o.trails.get(x.e.stream)?.guess(x.e.g))) return 'not-recognised'
    return run.cut ? 'cut' : 'fixed'
  }

  /** Made on an option: the version it became has the same file. */
  const asVersion = (id: string | undefined): string | undefined => (id && project.lines?.length ? project.deliveries.find((d) => d.from === id)?.id : undefined) ?? id
  const proposals = o.issues.flatMap((x): Followed['proposals'] => {
    const i = x.projectId === project.id ? ofToday(x, project) : x
    if (i.projectId !== project.id || !i.clash || i.origin || i.status === 'closed') return []
    const { pairs, versions } = i.clash, streams = streamsOf(pairs), last = new Map(streams.map((s) => [s, latestIn(project, s)]))
    for (const s of streams) for (const g of idsIn(pairs, s)) { const now = idNow(s, g); if (now !== g) renamed[g] = now }
    const there = [...last.values()].filter((d): d is Delivery => !!d), newest = there.reduce<Delivery | null>((a, d) => (a && a.at >= d.at ? a : d), null)
    // The same versions it was made with have nothing new to say.
    if (!newest || !streams.some((s) => { const d = last.get(s); return !d || (versions ? versions[s] !== d.id : d.at > i.created) })) return []

    const states = pairs.map((x) => judge(x, (s) => when.get(versions?.[s] ?? '') ?? '', (s) => asVersion(versions?.[s]), (s) => i.clash!.placed?.[s] ?? '')), n = (s: string): number => states.filter((x) => x === s).length, left = n('left'), gone = n('gone')
    const why: Partial<Record<ClashWhy, number>> = {}
    for (const s of states) if (s !== 'left' && s !== 'fixed' && s !== 'gone') why[s] = (why[s] ?? 0) + 1
    const unknown = states.length - left - gone - n('fixed')
    // An issue with more clashes than the ones it could keep.
    if (!left && pairs.length >= MAX_PAIRS) why.cut ??= 1
    if (!states.length) why['not-recognised'] = 1
    const suggest = isOpen(i) ? (left ? null : gone || Object.keys(why).length ? 'ask' : 'resolve') : left && (lastStatus(i)?.at ?? '') < newest.at ? 'reopen' : null
    // Somebody asked to solve these. That the search calls one of them normal now does not take it away: they still cross.
    const cross = left + n('normal'), unsure = unknown - n('normal')
    if (isOpen(i) && left) for (const d of there) still.push({ at: d.id, s: { guid: i.guid, left: cross, of: states.length, ...(unsure ? { unsure } : {}), with: Object.fromEntries(streams.map((s) => [s, last.get(s)?.id ?? ''])) } })
    if (!suggest) return []

    const home = streams.includes(streamOf(delivery)) ? delivery : newest, own = streamOf(home), trail = o.trails.get(own)
    // The clashes that are there go first: they are the ones to look at.
    const els = idsIn([...pairs.filter((_, k) => states[k] === 'left'), ...pairs], own), file = seen.files.get(own)
    return [{ at: home.id, p: {
      guid: i.guid, n: i.n, title: i.title, assignee: i.assignee, suggest, left, of: states.length, gone, unknown,
      now: [...new Set(els.map((g) => idNow(own, g)))].filter((g) => file?.times.has(g)).slice(0, MAX_FRAMED), before: [...new Set(els.map((g) => trail?.before(g) ?? g))].slice(0, MAX_FRAMED),
      clash: { with: Object.fromEntries(streams.map((s) => [s, last.get(s)?.id ?? ''])), ...(Object.keys(why).length ? { why } : {}) },
    } }]
  })
  return { proposals, still, renamed }
}

// ── In the round ──────────────────────────────────────────────────────────────

const sameVersions = (a: Readonly<Record<string, string>>, b: Readonly<Record<string, string>>): boolean => { const k = Object.keys(a); return k.length === Object.keys(b).length && k.every((s) => a[s] === b[s]) }

/** A round with what this search says instead of what an earlier one did. What was decided on the same versions stays. */
export function withClashes(r: Round, mine: readonly IssueProposal[], searched: Record<string, string>, still: readonly ClashStill[] = []): Round {
  const had = new Map(r.proposals.map((p) => [p.guid, p])), have = new Set(mine.map((p) => p.guid))
  const next = mine.map((p) => {
    const b = had.get(p.guid)
    return b?.clash && !p.done && b.suggest === p.suggest && sameVersions(b.clash.with, p.clash!.with) ? { ...p, ...(b.done ? { done: b.done } : {}), ...(b.shots ? { shots: b.shots } : {}) } : p
  })
  const { still: _, ...rest } = r
  return { ...rest, searched, ...(still.length ? { still: [...still] } : {}), proposals: [...next, ...r.proposals.filter((p) => !have.has(p.guid) && (!p.clash || p.done))] }
}

/** Without what a later version of either discipline has left out of date, or all that a search said when a model is not where it was then (`moved`): another search has to say it. The same round when there is nothing of that. */
export function upToDate(r: Round, p: Project, moved = false): Round {
  const own = latestIn(p, r.stream)?.id === r.id
  const ok = (x: IssueProposal): boolean => !x.clash || !!x.done || (!moved && (own || !x.clash.why?.['not-searched']) && Object.entries(x.clash.with).every(([s, id]) => (latestIn(p, s)?.id ?? '') === id))
  const now = (x: ClashStill): boolean => !moved && Object.entries(x.with).every(([s, id]) => (latestIn(p, s)?.id ?? '') === id)
  return r.proposals.every(ok) && (r.still ?? []).every(now) ? r : { ...r, proposals: r.proposals.filter(ok), ...(r.still ? { still: r.still.filter(now) } : {}) }
}
