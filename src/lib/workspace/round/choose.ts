// ─── "This is the one": what a team decides about its options ────────────────
// Choosing never joins two files and never deletes one. The option's file is
// ADDED as the next version of the line that counts, with its own round against
// the version that was current; the option stays, marked as chosen. As in
// ./prepare, all of it is worked out first and the version is born in one step,
// so another tab can never leave half a decision.

import { versionBrought } from '../live/brought'
import type { ModelSnapshot } from '../../compare/types'
import type { Issue } from '../issues/model'
import { originStream } from '../issues/model'
import { allIssues, changeIssues, returnNumbers } from '../issues/store'
import { localCdeStore } from '../cde/store'
import { checkFile, hashFile } from '../projects/check'
import { loadLog, publishedIn, type GateEvent } from '../projects/gate'
import { backWith, endLine, isOption, lineOf, lineParts, movedOn, nameHint, newOption, officialOf, openOptions, putLine, renamed, type End, type Line } from '../projects/lines'
import { addDelivery, checkKey, inStream, latestIn, MAX_DELIVERIES, nextLabel, previous, removeDelivery, streamOf, type CheckedFile, type Delivery, type Project, type StoredIssue } from '../projects/model'
import { changeProjects, dropIssues, getFindings, keptFile, loadProjects } from '../projects/store'
import { callSide, dropClashRuns } from '../round-clash/store'
import { openedBy } from '../heap/used'
import { builtOn, type BuiltOn } from './built-on'
import { compareVersions } from './compute'
import { withoutVersion } from './issues'
import { originOf } from './origin'
import { countsAhead, landed, makeRound, modelOf, putAhead, roundAhead, sideBefore, type Before, type Read, type Step } from './prepare'
import { refOf } from '../round-send/name'
import { changeRound, dropRounds, getRound, keepKnownIds } from './store'
import type { Round, RoundTimings } from './types'

const find = (id: string): Project | undefined => loadProjects().find((p) => p.id === id)
const thenOf = (o: Then): Then => ({ ...(o.told && Object.keys(o.told).length ? { told: o.told } : {}), ...(o.of ? { of: o.of } : {}), ...(o.figures?.length ? { figures: o.figures } : {}), ...(o.opinions?.length ? { opinions: o.opinions } : {}) })
/** What the discipline is called today: a part can be called something else later, and what was decided was said of this one. */
const modelNow = (p: Project, stream: string): Pick<End, 'there'> => { const d = latestIn(p, officialOf(stream)); if (!d) return {}; const { t, own, lines } = refOf(p, d); return { there: { model: { t, own, lines } } } }
const breathe = (): Promise<void> => new Promise((r) => { setTimeout(r, 0) })

// ── What would happen (pure) ──────────────────────────────────────────────────

export interface Choice {
  /** Its last version: the file that becomes the next one. */
  option: Delivery
  /** The one that counts today. Absent when there are only options. */
  current?: Delivery
  /** What it will be called. */
  label: string
  /** The versions that came after the one it was made from: it may lack what changed in them. Null = not known. */
  missing: Delivery[] | null
  /** The other options being studied; the ones made from the same version are put away unless somebody says no. */
  others: Array<{ stream: string; same: boolean }>
  /** What the project asks for is not what it was checked against. */
  recheck: boolean
  full: boolean
}
/** Null when there is nothing to choose: it is not an option, has no version, or was decided. */
export function choiceOf(p: Project, stream: string): Choice | null {
  const option = latestIn(p, stream), from = lineOf(p, stream)?.from
  if (!option || !isOption(stream) || lineOf(p, stream)?.end) return null
  const base = officialOf(stream)
  return {
    option, current: latestIn(p, base), label: nextLabel(p, base), missing: movedOn(p, stream),
    others: openOptions(p, base).filter((s) => s !== stream).map((s) => ({ stream: s, same: !!from && lineOf(p, s)?.from === from })),
    recheck: option.checkKey !== checkKey(p.check), full: p.deliveries.length >= MAX_DELIVERIES,
  }
}

// ── Choose ────────────────────────────────────────────────────────────────────

/** What was on the screen when it was decided: it is kept with the decision (../projects/lines). */
export type Then = Pick<End, 'figures' | 'opinions' | 'told' | 'of'>
export interface ChooseInput extends Then {
  by: string
  why?: string
  /** Options to put away. Not given: the ones made from the same version. */
  putAway?: readonly string[]
  /** What the person had in front when they said yes: with anything else it is not done, and is asked again. */
  seen?: { option: string; current?: string }
  signal?: AbortSignal
  onStep?: (s: Step, pct: number) => void
  ruleTitle?: (rule: string) => string
}
export type NoChoice =
  | 'gone'
  /** Somebody decided about it meanwhile. */
  | 'ended'
  /** There is a version that was not on the screen. */
  | 'moved'
  /** The project has all the versions it can have. */
  | 'full'
  | 'no-room'
  /** The check of the project changed, and the file is not here to check it again. */
  | 'no-file'
  | 'stopped'
export type ChooseResult = { ok: true; delivery: Delivery; round: Round; /** No room for its round. */ unsaved?: true } | { ok: false; why: NoChoice }

interface Work { of: string; key: string; file: CheckedFile; found: StoredIssue[] | null; model: Read }

/** The file, the result and the elements of the option: kept ones when they say the same as today's check would, worked out again if not. */
async function workOf(p: Project, d: Delivery, o: ChooseInput, timings: RoundTimings): Promise<Work | null> {
  const key = checkKey(p.check), base = officialOf(streamOf(d))
  let found = await getFindings(d.id), res: CheckedFile | null = null
  if (d.checkKey !== key || (!found && d.total > 0)) {
    const kept = await keptFile(d.fileId), blob = kept ? await localCdeStore.getBlob(kept.id) : null
    const read = blob ? await hashFile(new File([blob], d.fileName)).catch(() => null) : null
    // Without the file a result of the same check is still good; one of another check is not.
    if (read?.sha256 === d.sha256) {
      const t = performance.now(), r = await checkFile({ name: d.fileName, ...read }, p.check, { signal: o.signal, onPhase: (x, n) => o.onStep?.(x, n) })
      timings.check = Math.round(performance.now() - t)
      found = [...r.issues, ...(r.requirements ?? [])]; res = r.file
    } else if (d.checkKey !== key) return null
  }
  const { fileName, size, sha256, score, total, errors, warnings, byRule, ids, notRun } = res ?? d
  const file: CheckedFile = {
    fileName, size, sha256, score, total, errors, warnings, byRule, checkKey: key, from: d.id,
    ...(ids ? { ids } : {}), ...(notRun ? { notRun } : {}), ...(base ? { stream: base } : {}), ...(d.fileId ? { fileId: d.fileId } : {}), ...(d.gid ? { gid: d.gid } : {}), ...(d.trade ? { trade: d.trade } : {}),
  }
  const t = performance.now()
  o.onStep?.('model', 0)
  const model = await modelOf(d, o.signal, (n) => o.onStep?.('model', n))
  timings.snapshot = Math.round(performance.now() - t)
  return { of: d.id, key, file, found, model }
}

/** Throws the engine's error when the file has to be checked again and cannot be. */
export async function chooseOption(projectId: string, stream: string, o: ChooseInput): Promise<ChooseResult> {
  try { return await choose(projectId, stream, o) } catch (e) {
    if (o.signal?.aborted) return { ok: false, why: 'stopped' }
    throw e
  }
}

async function choose(projectId: string, stream: string, o: ChooseInput): Promise<ChooseResult> {
  const from = performance.now(), base = officialOf(stream), timings: RoundTimings = { total: 0 }
  const no = (why: NoChoice): ChooseResult => ({ ok: false, why })
  /** Asked at every turn, over the project as it is at that moment. */
  const look = (p: Project | undefined): Choice | NoChoice => {
    const c = p && choiceOf(p, stream)
    if (!p || !c) return p && lineOf(p, stream)?.end ? 'ended' : 'gone'
    if (o.seen && (c.option.id !== o.seen.option || c.current?.id !== o.seen.current)) return 'moved'
    return c.full ? 'full' : c
  }
  let work = null as Work | null, before = null as Before | null
  for (;;) {
    const p = find(projectId), c = look(p)
    if (!p || typeof c === 'string') return no(typeof c === 'string' ? c : 'gone')
    if (work?.of !== c.option.id || work.key !== checkKey(p.check)) work = await workOf(p, c.option, o, timings)
    if (!work) return no('no-file')
    const w = work
    if (c.current?.id !== before?.delivery.id) {
      const t = performance.now()
      before = c.current ? await sideBefore(p, c.current, base, o.signal, (n) => o.onStep?.('before', n)) : null
      timings.before = Math.round(performance.now() - t)
    }
    if (o.signal?.aborted) return no('stopped')
    o.onStep?.('compare', 0)
    await breathe()
    const at = new Date().toISOString(), [[planned], plan] = addDelivery([p], p.id, w.file, null, at)
    if (!plan) return no('full')
    const comparison = roundAhead(planned, plan, { found: w.found, model: w.model, before, at, timings })
    o.onStep?.('compare', 100)
    if (o.signal?.aborted) return no('stopped')

    if (!(await putAhead(p, plan.id, w.found))) { await dropIssues([plan.id]); return no('no-room') }
    let made: Delivery | null = null, home: Project | null = null, answer: NoChoice | 'again' = 'no-room'
    const saved = changeProjects((l) => {
      const now = l.find((x) => x.id === projectId), again = look(now)
      if (!now || typeof again === 'string') { answer = typeof again === 'string' ? again : 'gone'; return l }
      // Another check is another result, and another current version another round.
      if (again.option.id !== w.of || again.current?.id !== before?.delivery.id || checkKey(now.check) !== w.key) { answer = 'again'; return l }
      const [next, d] = addDelivery(l, projectId, { ...w.file, id: plan.id }, countsAhead(comparison, before), at)
      if (!d) { answer = 'full'; return l }
      let list = endLine(next, projectId, stream, { what: 'chosen', at, by: o.by, ...(o.why ? { why: o.why } : {}), as: d.id, ...thenOf(o), ...modelNow(now, stream) })
      // The same moment as the version: that is how going back knows which ones it put away.
      for (const x of again.others) if (o.putAway ? o.putAway.includes(x.stream) : x.same) list = endLine(list, projectId, x.stream, { what: 'kept', at, by: o.by, ...(o.why ? { why: o.why } : {}), ...(o.of ? { of: o.of } : {}), ...modelNow(now, stream) })
      made = d; home = list.find((x) => x.id === projectId)!
      return list
    })
    const d = made as Delivery | null, h = home as Project | null
    if (!saved || !d || !h) {
      await dropIssues([plan.id])
      if (saved && (answer as NoChoice | 'again') === 'again') continue
      return no(saved ? (answer as NoChoice) : 'no-room')
    }

    // From here on it exists, and stopping is too late.
    versionBrought(h.id, d)
    const { round, unsaved } = await landed(h, d, { c: comparison, found: w.found, model: w.model, before, ruleTitle: o.ruleTitle, timings: () => ({ ...timings, total: Math.round(performance.now() - from) }) })
    // What the project opens by itself goes away with the version, if somebody goes back before touching it.
    const opened = await openedBy(d.id)
    if (opened.length) await changeRound(d.id, (r) => ({ ...r, opened }))
    return { ok: true, delivery: d, round: opened.length ? { ...round, opened } : round, ...(unsaved ? { unsaved: true as const } : {}) }
  }
}

/** The current version stays and no version is made. False = not saved. */
export function keepCurrent(projectId: string, streams: readonly string[], o: { by: string; why?: string } & Then): boolean {
  const at = new Date().toISOString()
  return changeProjects((l) => {
    const p = l.find((x) => x.id === projectId)
    return streams.filter((s) => p && isOption(s) && latestIn(p, s) && !lineOf(p, s)?.end).reduce((list, s) => endLine(list, projectId, s, { what: 'kept', at, by: o.by, ...(o.why ? { why: o.why } : {}), ...thenOf(o), ...modelNow(p!, s) }), l)
  })
}
/** One that was put away, or chosen as a version that is not there any more. */
export const studyAgain = (projectId: string, stream: string, by?: string): boolean => changeProjects((l) => endLine(l, projectId, stream, null, new Date().toISOString(), by))
/** What it tries, and who makes it. */
/** `by`: who calls it so now. */
export const describeOption = (projectId: string, stream: string, o: { name: string; who: string; by?: string }): boolean => changeProjects((l) => {
  const p = l.find((x) => x.id === projectId), line: Line = (p && lineOf(p, stream)) ?? { id: stream, at: new Date().toISOString() }
  return p ? putLine(l, projectId, { ...renamed(line, o.name, o.by ?? ''), who: o.who }) : l
})

// ── Going back ────────────────────────────────────────────────────────────────

/**
 * Why a version cannot stop being the current one. What was built on it would
 * be left speaking of a version that is not there.
 */
export type Held =
  /** There is a newer one, or it is not a version that counts. */
  | 'not-last'
  /** Without it there would be no current version. */
  | 'only'
  | 'published'
  /** An option was made from it. */
  | 'option'
  /** An issue was opened from it, or one of its discipline changed since. */
  | 'issues'
  | BuiltOn
/** `on`: what somebody did with it since (./built-on). `own`: the issues it opened by itself. */
export function heldBy(p: Project, deliveryId: string, issues: readonly Issue[], log: readonly GateEvent[], on: BuiltOn | null = null, own: readonly string[] = []): Held | null {
  const d = p.deliveries.find((x) => x.id === deliveryId), stream = d ? streamOf(d) : ''
  if (!d || isOption(stream) || latestIn(p, stream)?.id !== d.id) return 'not-last'
  if (!previous(p, d.id)) return 'only'
  if (publishedIn(log, p, stream)?.d.id === d.id) return 'published'
  // One that only came while this was the current version was not made from it: it hangs from the one before again.
  if (p.lines?.some((l) => l.from === d.id && l.told && inStream(p, l.id).length > 0)) return 'option'
  const touches = (i: Issue): boolean => (i.origin ? originStream(i.origin, p) === stream : !!i.clash?.pairs.some((x) => x.startsWith(`${stream}|`) || x.includes(`~${stream}|`)))
  // What the version itself opened, resolved or opened again is taken back with it, while that is the last thing that happened to the issue.
  const byItself = (i: Issue): boolean => { const e = i.events[i.events.length - 1]; return own.includes(i.guid) ? i.updated === i.created && !i.comments.length && !i.said?.length : i.origin?.deliveryId !== d.id && !!e && e.via === 'round' && e.by === d.label && e.at === i.updated }
  return issues.some((i) => i.projectId === p.id && (i.origin?.deliveryId === d.id || (i.updated >= d.at && touches(i))) && !byItself(i)) ? 'issues' : on
}
/** For the screens: the reason, or null when it can go back. Asked again when it is done. */
export async function whyHeld(projectId: string, deliveryId: string): Promise<Held | 'gone' | null> {
  const p = find(projectId), d = p?.deliveries.find((x) => x.id === deliveryId)
  return p && d ? heldBy(p, deliveryId, await allIssues(), loadLog(), ...await since(projectId, d)) : 'gone'
}
const since = async (projectId: string, d: Delivery): Promise<[BuiltOn | null, string[]]> => { const own = (await getRound(d.id))?.opened ?? []; return [await builtOn(projectId, d.id), own] }
/** The option a version was, while the option is still there. */
export function optionOf(p: Project, d: Delivery): { stream: string; delivery: Delivery } | null {
  const from = d.from ? p.deliveries.find((x) => x.id === d.from) : undefined
  return from && isOption(streamOf(from)) ? { stream: streamOf(from), delivery: from } : null
}

export type Back = { ok: true } | { ok: false; why: Held | 'gone' | 'no-room' }
/** The issues go back to how they were, the ones it opened go away, and the ids of the version before are looked for again among dropped files. */
async function takenBack(p: Project, d: Delivery, before: Delivery | undefined, own: readonly string[]): Promise<void> {
  const ns: number[] = []
  await changeIssues((l) => ({ issues: withoutVersion(l, p, d, before?.label ?? '').filter((i) => { if (own.includes(i.guid)) ns.push(i.n); return !own.includes(i.guid) }) }))
  if (ns.length) await returnNumbers(ns)
  if (before) await keepKnownIds(before.id)
}

/** Takes the version out and opens again its option and the ones that were put away with it. The file stays: the option has it; and that it was chosen stays written. */
export async function undoChoice(projectId: string, deliveryId: string, by?: string): Promise<Back> {
  const was0 = find(projectId), it = was0?.deliveries.find((x) => x.id === deliveryId)
  if (!was0 || !it) return { ok: false, why: 'gone' }
  const issues = await allIssues(), [on, own] = await since(projectId, it)
  let answer: Back = { ok: false, why: 'gone' }, before: Delivery | undefined
  const saved = changeProjects((l) => {
    const p = l.find((x) => x.id === projectId), d = p?.deliveries.find((x) => x.id === deliveryId), was = p && d && optionOf(p, d)
    if (!p || !d || !was) return l
    const held = heldBy(p, d.id, issues, loadLog(), on, own)
    // It may have been the first one: then its options are what there was.
    if (held && held !== 'only') { answer = { ok: false, why: held }; return l }
    before = previous(p, d.id); answer = { ok: true }
    return removeDelivery(backWith(l, projectId, d.id, new Date().toISOString(), by), projectId, d.id)
  })
  if (!saved) return { ok: false, why: 'no-room' }
  if (!(answer as Back).ok) return answer
  await takenBack(was0, it, before, own)
  await Promise.all([dropIssues([deliveryId]), dropRounds([deliveryId]), dropClashRuns([deliveryId])])
  return answer
}

/** A version that came in as the next one and was another option: it becomes one, and the version before is the current one again. */
export async function toOption(projectId: string, deliveryId: string): Promise<Back> {
  const was = find(projectId), it = was?.deliveries.find((x) => x.id === deliveryId)
  if (!was || !it) return { ok: false, why: 'gone' }
  const issues = await allIssues(), [on, own] = await since(projectId, it), read = async (x: Delivery): Promise<ModelSnapshot | null> => (await modelOf(x, undefined)).snapshot
  const from = (await originOf(was, streamOf(it), await read(it).catch(() => null), { read, upTo: it.id }).catch(() => null))?.from?.id
  let answer: Back = { ok: false, why: 'gone' }, before: Delivery | undefined, stream = '', label = ''
  const saved = changeProjects((l) => {
    const p = l.find((x) => x.id === projectId), d = p?.deliveries.find((x) => x.id === deliveryId)
    if (!p || !d) return l
    const held = heldBy(p, d.id, issues, loadLog(), on, own)
    if (held) { answer = { ok: false, why: held }; return l }
    const hint = nameHint(d.fileName)
    stream = newOption(p, streamOf(d), hint?.kind === 'option' ? hint.tag : undefined)
    before = previous(p, d.id)!; answer = { ok: true }
    label = `${lineParts(stream)!.tag}1`
    const { from: _, ...rest } = d, moved: Delivery = { ...rest, stream, label }
    // Its counts stay: it is measured against the same version as before. Who made it was never asked: it is not said.
    return putLine(l.map((x) => (x.id === projectId ? { ...x, deliveries: x.deliveries.map((y) => (y.id === d.id ? moved : y)), ...(x.lines ? { lines: x.lines.map((y) => (y.from === d.id && !y.told ? { ...y, from: before!.id } : y)) } : {}) } : x)), projectId, { id: stream, at: d.at, ...(from && p.deliveries.some((x) => x.id === from) ? { from, told: true as const } : { from: before.id }) })
  })
  if (!saved) return { ok: false, why: 'no-room' }
  if (!(answer as Back).ok) return answer
  // An option decides nothing about the issues. Its clashes are the same ones, under its new name.
  await takenBack(was, it, before, own)
  await Promise.all([changeRound(deliveryId, ({ opened: _, ...r }) => ({ ...r, stream, proposals: [] })), callSide(was.deliveries.map((x) => x.id), deliveryId, { stream, label })])
  // It was drawn from an older one: it is measured against that one.
  if (from && from !== before!.id) await makeRound(projectId, deliveryId).catch(() => null)
  return answer
}

// ── An option against any other version ───────────────────────────────────────

/** Worked out for the screen and not kept: the round of a version is the one against the version before it. Null when it was stopped or one is gone. */
export async function compareWith(projectId: string, deliveryId: string, withId: string, o: { signal?: AbortSignal; onStep?: (s: Step, pct: number) => void } = {}): Promise<Round | null> {
  const t = performance.now(), p = find(projectId), d = p?.deliveries.find((x) => x.id === deliveryId), other = p?.deliveries.find((x) => x.id === withId)
  if (!p || !d || !other) return null
  try {
    const model = await modelOf(d, o.signal, (n) => o.onStep?.('model', n)), before = await sideBefore(p, other, streamOf(d), o.signal, (n) => o.onStep?.('before', n), false, d.checkKey === checkKey(p.check))
    if (o.signal?.aborted) return null
    o.onStep?.('compare', 0)
    await breathe()
    const { round } = compareVersions({ project: p, ...before.followed, ...before.causes, from: before.side, to: { delivery: d, findings: await getFindings(d.id), snapshot: model.snapshot }, failure: model.failure ?? before.read.failure, detail: model.failure ? model.detail : before.read.detail, issues: [], timings: { total: 0 } })
    return o.signal?.aborted ? null : { ...round, timings: { total: Math.round(performance.now() - t) } }
  } catch (e) {
    if (o.signal?.aborted) return null
    throw e
  }
}
