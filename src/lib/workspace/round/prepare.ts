// ─── From a dropped file to its round ────────────────────────────────────────
// The only part of the round that does things: it reads, checks, compares, and
// saves. Nothing is saved until everything is worked out, and the delivery is
// born in one step (changeProjects), so stopping at any moment before it leaves
// nothing behind and two tabs cannot make the same delivery twice.
//
// A model too big to compare still becomes a delivery: the check is worth having
// without the comparison, and the round says why there is none.

import { mayChange } from '../live/together'
import { versionBrought } from '../live/brought'
import { snapshotIfc } from '../../compare/snapshot-runner'
import type { ModelSnapshot } from '../../compare/types'
import { children, remove } from '../cde/model'
import { localCdeStore } from '../cde/store'
import { followUp } from '../issues/follow-up'
import type { Issue } from '../issues/model'
import { allIssues, changeIssues } from '../issues/store'
import { checkFile, hashFile, NotIfcError, type CheckResult } from '../projects/check'
import { loadPerson } from '../projects/gate'
import { following, isOtherModel } from './stale'
import { endLine, isOption, lineOf, lineParts, nameHint, newOption, officialStreams, startLine } from '../projects/lines'
import { codesOf, related } from './model-name'
import { goesBack, type GoesBack } from './goes-back'
import { originOf } from './origin'
import { changeWork, unsettled } from './questions'
import { ME } from '../work/work-all'
import { addDelivery, beforeNext, checkKey, createProject, inStream, isRequirement, latestIn, nextLabel, previous, sameFile, streamOf, type Delivery, type Project, type ProjectInput, type StoredIssue, withCheck } from '../projects/model'
import { decisionsOf } from '../decide/log'
import { idsToFollow } from '../decide/follow'
import { loadClashRun } from '../round-clash/store'
import type { ClashRun } from '../round-clash/types'
import { kept } from '../keep/keep'
import { empty, hasOf, lacks } from '../keep/state'
import { changeProjects, dropIssues, getFindings, keepFile, keptFile, loadProjects, putIssues } from '../projects/store'
import { compareVersions, type Comparison, type RoundSide } from './compute'
import { allIds, hasHoles, isCutShort, readFacts } from './facts'
import type { AskedThen, RoundRules } from './causes'
import { chainDiscipline, chainFor, disciplineOf, proposeIntake } from './intake'
import { autoReopen, carryDecisions, decide, markDone } from './issues'
import { dropKnownIds, keepRules, getKnownIds, getMemory, getRound, getSnapshot, putRound, putSnapshot, recalled, withMemory } from './store'
import type { CompareFailure, FileFacts, IntakeProposal, Round, RoundTimings } from './types'

export type Step = 'read' | 'rules' | 'ids' | 'model' | 'before' | 'compare'
export { NotIfcError }

/**
 * An IFC cut short. Refused at the door: it opens without a word, and all that
 * is missing would read as deleted. It is known a moment after the drop, before
 * anybody waits for it, and the way out is the same as for any broken copy:
 * export or copy it again.
 */
export class DamagedIfcError extends NotIfcError {}

/** The round was worked out and could not be kept. */
export class NoRoomError extends Error {}
/** Neither its file nor its problems are here: a round of it would say that it has none. */
export class NoFileError extends Error {}

export interface Opened { file: File; bytes: Uint8Array; sha256: string; facts: FileFacts; proposal: IntakeProposal; /** Milliseconds it took to read. */ readMs: number }

export type PrepareResult =
  | { ok: true; projectId: string; delivery: Delivery; round: Round; kept: boolean; /** The version is there, but this browser had no room for its round. */ unsaved?: true }
  | { ok: false; why: 'twin' | 'gone' | 'no-room' | 'stopped' | /** Who may only look there. */ 'looks'; label?: string; projectId?: string; deliveryId?: string }

/** Over this size the check and the snapshot go one after the other: each one opens the model whole, several times the size of the file. */
export const ONE_AT_A_TIME = 40 * 1024 * 1024
/** Last versions whose elements are looked at when a file is dropped. */
const MAX_KNOWN = 12

const stopped = (): Error => new DOMException('aborted', 'AbortError')
const breathe = (): Promise<void> => new Promise((r) => { setTimeout(r, 0) })
const find = (id: string): Project | undefined => loadProjects().find((p) => p.id === id)

// ── The file, and where it goes ───────────────────────────────────────────────

/** The elements of the last version of each model: the ones asked for first, then the newest. */
export async function knownIds(projects: readonly Project[], first: readonly string[] = []): Promise<Map<string, ReadonlySet<string>>> {
  const lasts = projects.filter((p) => !p.archived).flatMap((p) => [...new Set(p.deliveries.map(streamOf))].map((s) => latestIn(p, s)!)).sort((a, b) => b.at.localeCompare(a.at))
  return getKnownIds([...new Set([...first, ...lasts.map((d) => d.id)])].slice(0, MAX_KNOWN))
}

/** What a file says of itself, for several that came together: its bytes are not kept. Throws as openFile. */
export async function lookAt(file: File, signal?: AbortSignal): Promise<{ facts: FileFacts; ids: ReadonlySet<string> }> {
  if (signal?.aborted) throw stopped()
  const { bytes, sha256 } = await hashFile(file)
  if (isCutShort(bytes)) throw new DamagedIfcError(file.name)
  await breathe()
  if (signal?.aborted) throw stopped()
  return { facts: readFacts({ name: file.name, bytes, sha256 }), ids: allIds(bytes) }
}

/** Throws NotIfcError (DamagedIfcError when it is one cut short), or AbortError. */
export async function openFile(file: File, signal?: AbortSignal): Promise<Opened> {
  const t = performance.now()
  if (signal?.aborted) throw stopped()
  const { bytes, sha256 } = await hashFile(file)
  if (isCutShort(bytes)) throw new DamagedIfcError(file.name)
  // Let the page draw between two pieces of work.
  await breathe()
  const facts = readFacts({ name: file.name, bytes, sha256 }), projects = loadProjects()
  if (signal?.aborted) throw stopped()
  let proposal = proposeIntake(projects, facts)
  if (proposal.kind !== 'twin') {
    const first = proposal.kind === 'sure' ? [proposal.pick, ...proposal.others] : proposal.kind === 'ask' ? proposal.candidates : []
    const known = await knownIds(projects, first.flatMap((c) => c.afterId ?? []))
    if (known.size) proposal = proposeIntake(projects, facts, known, bytes.byteLength <= ONE_AT_A_TIME ? { ids: allIds(bytes) } : {})
  }
  if (signal?.aborted) throw stopped()
  return { file, bytes, sha256, facts, proposal, readMs: Math.round(performance.now() - t) }
}

// ── Snapshots ─────────────────────────────────────────────────────────────────

export type Read = { snapshot: ModelSnapshot; failure?: undefined; detail?: undefined } | { snapshot: null; failure: Exclude<CompareFailure, null>; detail?: string }

/** Never throws but when it was stopped: without the comparison there is still a delivery. */
async function readModel(name: string, bytes: Uint8Array, signal: AbortSignal | undefined, onPct?: (n: number) => void): Promise<Read> {
  // The runner only hears an abort that comes later.
  if (signal?.aborted) throw stopped()
  if (isCutShort(bytes)) return { snapshot: null, failure: 'unreadable', detail: 'cut-short' }
  try {
    const snapshot = await snapshotIfc({ fileName: name, buffer: bytes, exact: true }, onPct, signal)
    if (!snapshot.elements.length && readFacts({ name, bytes, sha256: '' }).sample.length) return { snapshot: null, failure: 'unreadable', detail: 'no-elements' }
    return { snapshot }
  } catch (e) {
    if (signal?.aborted) throw e
    const detail = (e instanceof Error ? e.message : String(e)).slice(0, 300)
    // It ends well and is not whole: the engine falls over it as if it had no memory left.
    if (hasHoles(bytes)) return { snapshot: null, failure: 'unreadable', detail: 'cut-short' }
    return { snapshot: null, failure: /memory|alloc|abort\(|timeout|unreachable|out of bounds|array buffer/i.test(detail) ? 'too-big' : 'unreadable', detail }
  }
}

export const fileOf = async (d: Delivery): Promise<Blob | null> => ((await keptFile(d.fileId)) ? localCdeStore.getBlob(d.fileId!) : null)

/** The snapshot of a delivery: the one kept, or read again from its file and kept. */
export async function modelOf(d: Delivery, signal: AbortSignal | undefined, onPct?: (n: number) => void, keptOnly = false): Promise<Read> {
  const have = await getSnapshot(d.id)
  // Read before rooms and units were: from its file again, when it is here.
  if (have && (have.unit || keptOnly || !(await keptFile(d.fileId)))) return { snapshot: have }
  if (keptOnly) return { snapshot: null, failure: 'skipped' }
  const blob = await fileOf(d)
  if (!blob) return have ? { snapshot: have } : { snapshot: null, failure: 'no-file' }
  const r = await readModel(d.fileName, new Uint8Array(await blob.arrayBuffer()), signal, onPct)
  if (r.snapshot) await putSnapshot(d.id, r.snapshot)
  return r.snapshot || !have ? r : { snapshot: have }
}

/**
 * The problems of a delivery: the ones kept, or found again in its file when they
 * did not fit or were erased. Only against what it was checked then: with other
 * requirements they would be another list.
 */
export async function findingsOf(p: Project, d: Delivery, signal: AbortSignal | undefined, o: { bytes?: Uint8Array; keptOnly?: boolean; onStep?: (s: Step, pct: number) => void } = {}): Promise<StoredIssue[] | null> {
  const have = await getFindings(d.id)
  if (have || o.keptOnly || d.checkKey !== checkKey(p.check)) return have
  const bytes = o.bytes ?? await (await fileOf(d))?.arrayBuffer().then((b) => new Uint8Array(b))
  if (!bytes) return null
  try {
    const r = await checkFile({ name: d.fileName, bytes, sha256: d.sha256 }, p.check, { signal, onPhase: o.onStep }), all = [...r.issues, ...(r.requirements ?? [])]
    await putIssues(d.id, all)
    return all
  } catch (e) { if (signal?.aborted) throw e; return null }
}

type Followed = Pick<Round, 'renamed' | 'gone' | 'solved'>
/**
 * What the rounds know of the elements of the issues: their ids in this version and
 * the deleted ones. From the nearest round of the chain, itself included. All it saw
 * deleted counts: an issue can be made after its round.
 */
async function followedUpTo(p: Project, d: Delivery | undefined): Promise<Followed> {
  const chain = d ? inStream(p, streamOf(d)) : []
  for (let i = d ? chain.findIndex((x) => x.id === d.id) : -1; i >= 0; i--) { const r = await getRound(chain[i].id); if (r) return { renamed: r.renamed, solved: r.solved, gone: [...(r.gone ?? []), ...r.model.changes.flatMap((c) => (c.kind === 'removed' && c.el.g ? [c.el.g] : []))] }; const m = await getMemory(chain[i].id); if (m) return { renamed: m.renamed, gone: m.gone } }
  return {}
}

/**
 * What the next version has to be asked about, besides the elements of the
 * issues: the ones somebody decided about, and the ones that crossed another
 * model in the last search of each discipline. Without storage there are none,
 * and what was decided comes back instead of being taken for accepted.
 */
async function followedIn(p: Project, stream: string): Promise<string[]> {
  const log = await decisionsOf(p.id), runs: ClashRun[] = []
  for (const s of new Set([...officialStreams(p), stream])) {
    const chain = inStream(p, s)
    for (let i = chain.length - 1; i >= 0; i--) { const r = await loadClashRun(chain[i].id); if (r) { runs.push(r); break } }
  }
  return idsToFollow(log, runs, stream)
}

export interface Before { delivery: Delivery; side: RoundSide; read: Read; followed: Followed & { follow: string[] }; causes: { then?: AskedThen; notSplit?: RoundRules['why'] } }
/** Over this size the version before is only checked again when somebody asks: it takes as long as the new one. */
export const CHECK_AGAIN = 150 * 1024 * 1024
/**
 * The version before as the rules of now see it, only for this comparison: what
 * it says of itself does not change. `then`: what its own ones said, to put apart
 * what is new because more is asked for (./causes).
 */
async function withRulesNow(p: Project, d: Delivery, side: RoundSide, signal: AbortSignal | undefined, keptOnly: boolean, asked: boolean): Promise<{ side: RoundSide; causes: Before['causes'] }> {
  const as = (why: RoundRules['why']): { side: RoundSide; causes: Before['causes'] } => ({ side, causes: { notSplit: why } })
  if (d.checkKey === checkKey(p.check)) return { side, causes: {} }
  if (!side.findings) return as('no-findings')
  if (keptOnly || (d.size > CHECK_AGAIN && !asked)) return as('heavy')
  const blob = await fileOf(d); if (!blob) return as('no-file')
  try {
    const r = await checkFile({ name: d.fileName, bytes: new Uint8Array(await blob.arrayBuffer()), sha256: d.sha256 }, p.check, { signal }), findings = [...r.issues, ...(r.requirements ?? [])]
    return { side: { ...side, delivery: withCheck(d, r.file, d.at, false), findings }, causes: { then: { delivery: d, findings: side.findings } } }
  } catch (e) { if (signal?.aborted) throw e; return as('failed') }
}
/** `ofNow`: the version it is compared with was checked with the rules of now. `asked`: somebody wants it though it is heavy. */
export async function sideBefore(p: Project, d: Delivery, stream: string, signal: AbortSignal | undefined, onPct?: (n: number) => void, keptOnly = false, ofNow = true, asked = false): Promise<Before> {
  const read = await modelOf(d, signal, onPct), own: RoundSide = { delivery: d, findings: await findingsOf(p, d, signal, { keptOnly }), snapshot: read.snapshot }
  const { side, causes } = ofNow ? await withRulesNow(p, d, own, signal, keptOnly, asked) : { side: own, causes: {} }
  return { delivery: d, side, causes, read, followed: { ...await followedUpTo(p, d), follow: await followedIn(p, stream) } }
}

// ── The issues of the project ─────────────────────────────────────────────────

/**
 * What is done without asking, in one change over the issues as they are now:
 * open again what a round had resolved; when the project asked for it, resolve
 * what is right for certain and open one issue per failing rule.
 */
async function settleIssues(p: Project, d: Delivery, c: Comparison, found: readonly StoredIssue[], title: (rule: string) => string): Promise<Round> {
  const plain = c.propose(await allIssues()), auto = p.onDelivery, at = d.at
  if (!plain.proposals.length && (!auto || auto.open === 'none')) return plain
  let settled = plain
  const ok = await changeIssues((l, next) => {
    let r = c.propose(l)
    const back = autoReopen(l, r, d.label, at)
    let issues = back.issues
    r = markDone(r, back.reopened, 'reopened', d.label, at)
    if (auto?.sync) {
      const right = new Map(r.proposals.filter((x) => x.suggest === 'resolve').map((x) => [x.guid, x])), done: string[] = []
      issues = issues.map((i) => { const x = right.get(i.guid), n = x ? decide(i, x, 'resolved', '', d.label, at) : i; if (n !== i) done.push(i.guid); return n })
      r = markDone(r, done, 'resolved', d.label, at)
    }
    // Another building: its problems are its own, never more elements in the issues of this one.
    if (auto && auto.open !== 'none') issues = r.model.failure === 'other-model' ? [...issues, ...openNew([], p, d, found, {}, { next, title })] : openNew(issues, { ...p, onDelivery: { ...auto, sync: false } }, d, found, r.renamed ?? {}, { next, title })
    settled = r
    return { issues }
  })
  return ok ? settled : plain
}

/** followUp knows an element by its GlobalId: with new ids each one would join its own issue a second time. */
function openNew(issues: readonly Issue[], p: Project, d: Delivery, found: readonly StoredIssue[], renamed: Readonly<Record<string, string>>, o: { next: () => number; title: (rule: string) => string }): Issue[] {
  const was = new Map<Issue, Issue>(), byGuid = new Map<string, Issue>()
  const list = issues.map((i) => {
    if (i.projectId !== p.id || !i.elements.some((e) => renamed[e.g])) return i
    const x = { ...i, elements: i.elements.map((e) => (renamed[e.g] ? { ...e, g: renamed[e.g] } : e)) }
    was.set(x, i); byGuid.set(i.guid, i)
    return x
  })
  return followUp(list, p, d, found, { next: o.next, title: o.title, author: loadPerson() || d.label }).issues.map((i) => {
    const same = was.get(i), old = byGuid.get(i.guid)
    return same ?? (old ? { ...i, elements: [...old.elements, ...i.elements.slice(old.elements.length)] } : i)
  })
}

// ── What happens to every version that arrives ────────────────────────────────
// From a dropped file (below) or from an option that was chosen (./choose): the
// same steps, in the same order, and written once.

/** The round of a version that is not anywhere yet, against the one it will come after. */
export function roundAhead(planned: Project, plan: Delivery, o: { found: StoredIssue[] | null; model: Read; before: Before | null; at: string; timings: RoundTimings }): Comparison {
  const { found, model, before, at, timings } = o
  return compareVersions({
    project: planned, from: before?.side ?? null, to: { delivery: plan, findings: found, snapshot: model.snapshot },
    failure: !before ? 'first' : model.failure ?? before.read.failure, detail: model.failure ? model.detail : before?.read.detail,
    issues: [], at, timings, ...before?.followed, ...before?.causes,
  })
}
/** Before it is born: the rules it was checked with, and its problems. A version whose problems are nowhere would be a line with nothing behind it. False = no room. */
export async function putAhead(p: Project, planId: string, found: StoredIssue[] | null): Promise<boolean> {
  await keepRules(p.check)
  return !found || putIssues(planId, found)
}
/** The counts of a delivery speak of the rules, and only of what is certain. */
export function countsAhead(c: Comparison, before: Before | null): { added: StoredIssue[]; fixed: StoredIssue[] } | null {
  const many = (s: 'new' | 'fixed'): StoredIssue[] => new Array<StoredIssue>(c.count(s, (r) => !isRequirement(r)))
  return before ? { added: many('new'), fixed: many('fixed') } : null
}
/** It exists, and stopping is too late: what its file was read into, the issues of the project and its round. */
export async function landed(h: Project, d: Delivery, o: { c: Comparison; found: StoredIssue[] | null; model: Read; before: Before | null; ruleTitle?: (rule: string) => string; timings: () => RoundTimings }): Promise<{ round: Round; unsaved: boolean }> {
  const { c, found, model, before } = o
  // The version an option was made from is still the last one of its own line, and is looked for among dropped files.
  if (model.snapshot && (await putSnapshot(d.id, model.snapshot)) && before && streamOf(before.delivery) === streamOf(d)) await dropKnownIds(before.delivery.id)
  // An option being tried opens, closes and reopens nothing: the issues are about the current version.
  const settled = isOption(streamOf(d)) ? c.round : await settleIssues(h, d, c, found ?? [], o.ruleTitle ?? ((r) => r))
  const round: Round = { ...settled, id: d.id, projectId: h.id, timings: o.timings() }, unsaved = !(await putRound(round))
  // Nobody hears that it is ready before it is on the disk.
  await kept()
  return { round, unsaved }
}

// ── Prepare ───────────────────────────────────────────────────────────────────

/** Takes the file out of Files again, and its folder when it was made for it. */
export async function unkeep(id: string | undefined, hadFolder: boolean): Promise<void> {
  if (!id) return
  const s = await localCdeStore.load(), dir = s?.nodes[id]?.parent ?? null
  if (s?.nodes[id]) {
    let [next] = remove(s, [id])
    if (dir && !hadFolder && !children(next, dir).length) [next] = remove(next, [dir])
    await localCdeStore.save(next, s)
  }
  await localCdeStore.deleteBlobs([id])
}

export interface PrepareInput {
  opened: Opened
  to: { projectId: string; stream: string; discipline?: string; /** The project had nothing when its place was decided, and nobody chose it by hand. */ blank?: true } | { newProject: ProjectInput; discipline?: string }
  by: string
  /** When the file was dropped: Date.now(). */
  droppedAt: number
  signal?: AbortSignal
  onStep?: (s: Step, pct: number) => void
  ruleTitle?: (rule: string) => string
  /** It was made from an older version than the one that counts. `next`: in it goes, all the same; `option`: it is another solution, made from that one; null: it stays out. */
  onBack?: (x: GoesBack) => Promise<'next' | 'option' | null>
  /** Almost nothing of the version that counts is in it. True: in it goes, all the same. */
  onOther?: (x: OtherModel) => Promise<boolean>
}
/** `label`: what it would be called. */
export interface OtherModel { current: Delivery; label: string }

/** Throws the engine's error when the file cannot be checked, as `deliver` does. */
export async function prepareRound(o: PrepareInput): Promise<PrepareResult> {
  try { return await prepare(o) } catch (e) {
    if (o.signal?.aborted) return { ok: false, why: 'stopped' }
    throw e
  }
}

async function prepare(o: PrepareInput): Promise<PrepareResult> {
  const { opened, by, signal, onStep } = o, { file, bytes, sha256, facts } = opened, timings: RoundTimings = { total: 0, read: opened.readMs }
  const timed = async <T>(k: Exclude<keyof RoundTimings, 'total'>, f: () => Promise<T> | T): Promise<T> => { const t = performance.now(); try { return await f() } finally { timings[k] = Math.round((timings[k] ?? 0) + performance.now() - t) } }
  const check = (): void => { if (signal?.aborted) throw stopped() }
  const isNew = 'newProject' in o.to; let stream = 'stream' in o.to ? o.to.stream : ''
  /** Another tab put another discipline first in the empty project: what was to be its own model is not a version of that one. */
  const placeIn = (p: Project): string => {
    if (!('blank' in o.to) || !o.to.blank || !p.deliveries.length) return stream
    const mine = disciplineOf(facts), own = chainDiscipline(p); if (mine === 'X' || own === 'X') return stream
    return (stream === '' && own !== mine) || (stream === mine && own === mine) ? chainFor(p, mine, file.name).stream : stream
  }
  // Since the drop, and not since now: the other tab may end while this one is being asked where it goes.
  const started = new Date(o.droppedAt > 1e12 ? o.droppedAt : performance.timeOrigin + o.droppedAt).toISOString()
  const input: ProjectInput | null = 'newProject' in o.to ? { ...o.to.newProject, discipline: o.to.newProject.discipline || (o.to.discipline === 'X' ? '' : o.to.discipline) } : null
  // A new project is only drawn here: it exists when its first delivery does.
  const drawn = input ? createProject([], input)[1] : null
  const current = (): Project | undefined => (isNew ? drawn ?? undefined : find((o.to as { projectId: string }).projectId))
  const twinIn = (list: readonly Project[]): PrepareResult | null => {
    // In a new project the same file is a twin only when another tab has just added it: before that, the person was told and chose.
    const hit = isNew
      ? list.flatMap((p) => p.deliveries.filter((d) => d.sha256 === sha256 && d.at >= started && d.checkKey === checkKey(input!.check)).map((d) => ({ p, d })))[0]
      : list.flatMap((p) => { const d = p.id === (o.to as { projectId: string }).projectId ? sameFile(p, sha256) : undefined; return d ? [{ p, d }] : [] })[0]
    return hit ? { ok: false, why: 'twin', label: hit.d.label, projectId: hit.p.id, deliveryId: hit.d.id } : null
  }

  check()
  const project = current()
  if (!project) return { ok: false, why: isNew ? 'no-room' : 'gone' }
  const twin = twinIn(loadProjects())
  if (twin) return twin
  if (!isNew && !mayChange(project.id)) return { ok: false, why: 'looks' }

  // 1. The check and the elements of this version, and of the one before when they are not kept.
  const both = new AbortController(), pass = (): void => both.abort()
  signal?.addEventListener('abort', pass, { once: true })
  let res: CheckResult, model: Read, before: Before | null = null
  // An option that starts is measured against the version it was drawn from, which is not always the current one.
  let drawnOf: string | undefined
  const comesAfter = (p: Project): Delivery | undefined => (isOption(stream) && !latestIn(p, stream) ? p.deliveries.find((d) => d.id === drawnOf) : undefined) ?? beforeNext(p, stream)
  try {
    const checking = (): Promise<CheckResult> => timed('check', () => checkFile({ name: file.name, bytes, sha256 }, project.check, { signal: both.signal, onPhase: (p, n) => onStep?.(p, n) }))
    const reading = (): Promise<Read> => { onStep?.('model', 0); return timed('snapshot', () => readModel(file.name, bytes, both.signal, (n) => onStep?.('model', n))) }
    const earlier = async (its: Read): Promise<Before | null> => {
      if (isOption(stream) && !latestIn(project, stream)) drawnOf = (await originOf(project, stream, its.snapshot, { read: async (x) => (await modelOf(x, both.signal)).snapshot, signal: both.signal })).from?.id
      const d = comesAfter(project); if (!d) return null; onStep?.('before', 0); return timed('before', () => sideBefore(project, d, stream, both.signal, (n) => onStep?.('before', n))) }
    if (bytes.byteLength > ONE_AT_A_TIME) { res = await checking(); model = await reading(); before = await earlier(model) }
    else {
      // The first to fail stops the other one.
      const fail = (e: unknown): never => { both.abort(); throw e }
      ;[res, [model, before]] = await Promise.all([checking().catch(fail), (async (): Promise<[Read, Before | null]> => { const its = await reading(); return [its, await earlier(its)] })().catch(fail)])
    }
  } finally { signal?.removeEventListener('abort', pass) }
  check()

  // 2. Compared, kept and saved. Again when another tab added a version meanwhile.
  const found = [...res.issues, ...(res.requirements ?? [])], checkedAs = () => ({ ...res.file, ...(stream ? { stream } : {}), ...(facts.projectGid ? { gid: facts.projectGid } : {}), ...(facts.discipline ? { trade: facts.discipline } : {}) })
  /** Who brings the file is not who drew it: that is not said for them. */
  const line = (at: string, p: Project): { name?: string; at: string; from?: string } => {
    const l = lineParts(stream), first = l?.kind === 'part' ? inStream(p, l.base).slice(-1)[0] : undefined
    // "INT", next to the "FAC" that was there: the word that tells the two names apart.
    return { at, ...(drawnOf ? { from: drawnOf } : {}), ...(l?.kind === 'part' ? { name: nameHint(file.name)?.text ?? (first && related(first.fileName, file.name) !== 'other' ? codesOf([file.name, first.fileName])[0] : undefined) } : {}) }
  }
  // One that was put away and gets a version is studied again, in the same step: never a version nobody sees.
  const begun = (l: readonly Project[], id: string, at: string, p: Project): Project[] => { const next = startLine(l, id, stream, line(at, p)); return lineOf(p, stream)?.end?.what === 'kept' ? endLine(next, id, stream, null, at, loadPerson()) : next }
  let fileId: string | undefined, tried = false, hadFolder = true, asked = '', apart = ''
  const undo = async (r: PrepareResult): Promise<PrepareResult> => { await unkeep(fileId, hadFolder); return r }
  for (;;) {
    const p = current(), at = new Date().toISOString()
    if (!p) return undo({ ok: false, why: 'gone' })
    stream = placeIn(p)
    const checked = checkedAs(), last = comesAfter(p)
    if (last?.id !== before?.delivery.id) before = last ? await timed('before', () => sideBefore(p, last, stream, signal, (n) => onStep?.('before', n))) : null
    // A heavy one that is not kept is not read again for this: somebody is waiting.
    if (o.onBack && before && !isOption(stream) && asked !== before.delivery.id) {
      asked = before.delivery.id; const now = before
      const back = await goesBack(p, stream, model.snapshot, { label: nextLabel(p, stream), signal, read: async (x) => (x.id === now.delivery.id ? now.read : await modelOf(x, signal, undefined, x.size > ONE_AT_A_TIME)).snapshot })
      if (back) {
        const say = await o.onBack(back)
        if (!say || signal?.aborted) return undo({ ok: false, why: 'stopped' })
        if (say === 'option') { const hint = nameHint(file.name); stream = newOption(p, stream, hint?.kind === 'option' ? hint.tag : undefined); drawnOf = back.sure ? back.from.id : undefined; continue }
      }
    }
    onStep?.('compare', 0)
    await breathe()
    // The delivery as it will be: the round is worked out before anything exists.
    const [[planned], plan] = addDelivery(begun([p], p.id, at, p), p.id, checked, null, at)
    if (!plan) return undo({ ok: false, why: 'no-room' })
    const c = await timed('compare', () => roundAhead(planned, plan, { found, model, before, at, timings }))
    onStep?.('compare', 100)
    if (o.onOther && before && !isOption(stream) && apart !== before.delivery.id && isOtherModel(c.round)) {
      apart = before.delivery.id
      if (!(await o.onOther({ current: before.delivery, label: plan.label })) || signal?.aborted) return undo({ ok: false, why: 'stopped' })
      // Somebody was thinking meanwhile: the project is looked at again.
      continue
    }

    if (!tried) {
      check()
      tried = true
      const folder = p.name.replace(/[\\/]/g, '-')
      hadFolder = children((await localCdeStore.load()) ?? { nodes: {} }, null).some((n) => n.kind === 'folder' && n.name === folder)
      fileId = await keepFile(p, file, by)
    }
    if (signal?.aborted) return undo({ ok: false, why: 'stopped' })
    if (!(await putAhead(project, plan.id, found))) return undo({ ok: false, why: 'no-room' })

    let delivery: Delivery | null = null, home: Project | null = null, answer: PrepareResult | 'again' = { ok: false, why: 'no-room' }
    const saved = changeProjects((l) => {
      delivery = null
      const other = twinIn(l)
      if (other) { answer = other; return l }
      let list = l, id = p.id
      if (input) { const [next, made] = createProject(l, input); if (!made) return l; list = next; id = made.id }
      const now = list.find((x) => x.id === id)
      if (!now) { answer = { ok: false, why: 'gone' }; return l }
      // Taken from them while it was read.
      if (!isNew && !mayChange(id)) { answer = { ok: false, why: 'looks' }; return l }
      if (placeIn(now) !== stream || comesAfter(now)?.id !== before?.delivery.id) { answer = 'again'; return l }
      const [next, d] = addDelivery(begun(list, id, at, now), id, { ...checked, id: plan.id, fileId }, countsAhead(c, before), at)
      if (!d) return l
      delivery = d; home = next.find((x) => x.id === id)!
      return next
    })
    // From here on it exists, and stopping is too late.
    const d = delivery as Delivery | null, h = home as Project | null
    if (!saved || !d || !h) {
      await dropIssues([plan.id])
      if (saved && (answer as PrepareResult | 'again') === 'again') continue
      return undo(saved ? (answer as PrepareResult) : { ok: false, why: 'no-room' })
    }
    versionBrought(h.id, d)
    // What had been asked about it waits for an answer again.
    const ended = lineOf(p, stream)?.end; if (ended?.what === 'kept') changeWork((l) => unsettled(l, h, stream, { by: ME, at: ended.at }))
    const { round, unsaved } = await landed(h, d, { c, found, model, before, ruleTitle: o.ruleTitle, timings: () => ({ ...timings, total: Math.max(0, Math.round((o.droppedAt > 1e12 ? Date.now() : performance.now()) - o.droppedAt)) }) })
    return { ok: true, projectId: h.id, delivery: d, round, kept: !!fileId, ...(unsaved ? { unsaved: true as const } : {}) }
  }
}

// ── For a delivery that has none, or again ────────────────────────────────────

/** Null when the delivery is not there or it was stopped. What was already decided in it stays. `keptOnly`: from what is kept, without opening a file. */
export async function makeRound(projectId: string, deliveryId: string, o: { signal?: AbortSignal; onStep?: (s: Step, pct: number) => void; keptOnly?: boolean; /** The version before is checked again with the rules of now, however big it is. */ causes?: boolean } = {}): Promise<Round | null> {
  const t = performance.now(), { signal, onStep } = o, p = find(projectId), d = p?.deliveries.find((x) => x.id === deliveryId)
  if (!p || !d) return null
  try {
    const timings: RoundTimings = { total: 0 }, old = previous(p, d.id)
    onStep?.('model', 0)
    const model = await modelOf(d, signal, (n) => onStep?.('model', n), o.keptOnly)
    const found = await findingsOf(p, d, signal, { keptOnly: o.keptOnly, onStep })
    if (d.checkKey === checkKey(p.check)) await keepRules(p.check)
    if (!found && !model.snapshot && model.failure === 'no-file') throw new NoFileError(d.fileName)
    timings.snapshot = Math.round(performance.now() - t)
    if (old) onStep?.('before', 0)
    const before = old ? await sideBefore(p, old, streamOf(d), signal, (n) => onStep?.('before', n), o.keptOnly, d.checkKey === checkKey(p.check), o.causes) : null
    timings.before = Math.round(performance.now() - t - timings.snapshot)
    if (signal?.aborted) return null
    onStep?.('compare', 0)
    await breathe()
    const t2 = performance.now()
    const c = compareVersions({ project: p, from: before?.side ?? null, to: { delivery: d, findings: found, snapshot: model.snapshot }, failure: !before ? 'first' : model.failure ?? before.read.failure, detail: model.failure === 'no-file' ? 'this' : model.failure ? model.detail : before?.read.detail, issues: [], timings, ...before?.followed, ...before?.causes })
    timings.compare = Math.round(performance.now() - t2)
    if (signal?.aborted) return null
    // Resolved and opened by hand stay as they are; only what a round had resolved opens again.
    let round = isOption(streamOf(d)) ? c.round : c.propose(await allIssues())
    if (round.proposals.some((x) => x.suggest === 'reopen')) {
      let next = round
      const at = new Date().toISOString()
      if (await changeIssues((l) => { const r = c.propose(l), b = autoReopen(l, r, d.label, at); next = markDone(r, b.reopened, 'reopened', d.label, at); return { issues: b.issues } })) round = next
    }
    const had = await getRound(d.id)
    // Made again without a file it had then, it does not forget the elements it could follow with it.
    const memory = had ? recalled(had) : await getMemory(d.id)
    round = { ...carryDecisions(had, memory ? withMemory(round, memory, true) : round), timings: { ...timings, total: Math.round(performance.now() - t) } }
    onStep?.('compare', 100)
    // The delivery may have been deleted while this was being read.
    const now = find(projectId)
    if (!now?.deliveries.some((x) => x.id === deliveryId)) return null
    // Or the one before it, and then this compares with nothing.
    if (previous(now, deliveryId)?.id !== old?.id) return await makeRound(projectId, deliveryId, o)
    if (!(await putRound(round))) throw new NoRoomError()
    if (d.recount || (had && had.fromId !== round.fromId)) recount(projectId, deliveryId, round, c)
    return round
  } catch (e) {
    if (signal?.aborted) return null
    throw e
  }
}

/** The counts of a version whose version before changed. Of the rules, and only of what is certain: when the two models could not be compared, nothing is said here. */
function recount(projectId: string, deliveryId: string, round: Round, c: Comparison): void {
  const n = (s: 'new' | 'fixed'): number => c.count(s, (r) => !isRequirement(r)), { failure } = round.model
  changeProjects((l) => l.map((p) => (p.id !== projectId || (previous(p, deliveryId)?.id ?? null) !== round.fromId ? p : { ...p, deliveries: p.deliveries.map((d): Delivery => {
    if (d.id !== deliveryId) return d
    const { recount: _, ...rest } = d
    return failure === 'first' ? { ...rest, newIssues: d.total, fixedIssues: 0 } : failure ? { ...rest, newIssues: 0, fixedIssues: 0, recount: true } : { ...rest, newIssues: n('new'), fixedIssues: n('fixed') }
  }) })))
}

// ── A version that lost something ─────────────────────────────────────────────

/** The version that has these very bytes and is not whole: dropping its file again completes it. */
export async function holeOf(projectId: string, deliveryId: string): Promise<boolean> {
  const d = find(projectId)?.deliveries.find((x) => x.id === deliveryId)
  return !!d && lacks(await hasOf(d))
}

export type CompleteResult = { ok: true; /** Its file is in Files again. */ kept: boolean } | { ok: false; why: 'gone' | 'other-file' | 'no-room' | 'stopped' }

/** Its file, dropped or chosen again: it is kept, its problems are found again if they are not here, and its round and the ones that waited for it are made. No new version. */
export async function completeVersion(o: { file: File; bytes: Uint8Array; sha256: string; projectId: string; deliveryId: string; by: string; signal?: AbortSignal; onStep?: (s: Step, pct: number) => void }): Promise<CompleteResult> {
  const { signal, onStep, projectId, deliveryId } = o, here = (): Delivery | undefined => find(projectId)?.deliveries.find((x) => x.id === deliveryId)
  const p = find(projectId), d = here()
  if (!p || !d) return { ok: false, why: 'gone' }
  if (d.sha256 !== o.sha256) return { ok: false, why: 'other-file' }
  const has = await hasOf(d)
  try {
    let fileId = has?.file ? d.fileId : undefined
    if (!fileId) {
      fileId = await keepFile(p, o.file, o.by)
      if (fileId && !changeProjects((l) => l.map((x) => (x.id !== projectId ? x : { ...x, deliveries: x.deliveries.map((y) => (y.id === deliveryId ? { ...y, fileId } : y)) })))) { await localCdeStore.deleteBlobs([fileId]); fileId = undefined }
    }
    if (!has?.findings) await findingsOf(p, d, signal, { bytes: o.bytes, onStep })
    if (!fileId && !has?.model) { onStep?.('model', 0); const r = await readModel(d.fileName, o.bytes, signal, (n) => onStep?.('model', n)); if (r.snapshot) await putSnapshot(d.id, r.snapshot) }
    if (signal?.aborted) return { ok: false, why: 'stopped' }
    const now = here(), got = now && await hasOf(now)
    if (!now) return { ok: false, why: 'gone' }
    if (empty(got ?? null) && !got?.model) return { ok: false, why: 'no-room' }
    const r = await getRound(deliveryId)
    if (!r || (r.model.failure && r.model.failure !== 'first') || !has?.findings) await makeRound(projectId, deliveryId, { signal, onStep })
    // The next ones were compared without it, or not at all.
    for (const x of following(find(projectId) ?? p, deliveryId)) { const y = await getRound(x.id); if (y && (y.model.failure === 'no-file' || !has?.findings)) await makeRound(projectId, x.id, { signal, onStep }) }
    await kept()
    return signal?.aborted ? { ok: false, why: 'stopped' } : { ok: true, kept: !!fileId }
  } catch (e) {
    if (signal?.aborted) return { ok: false, why: 'stopped' }
    if (e instanceof NoRoomError) return { ok: false, why: 'no-room' }
    throw e
  }
}
