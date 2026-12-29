// ─── Backup of the projects ──────────────────────────────────────────────────
// Projects live in one browser. A backup is one JSON file with every project,
// its deliveries, what failed in them, the user's rule sets, the issues they track, what was decided and what each round remembers of it; not the IFC files, which can be huge and
// are the user's own. Restoring merges: nothing already here is lost or doubled.

import { withCounts } from '../round/stale'
import { ofItsOption, withoutVersion } from '../round/issues'
import { dropClashRuns } from '../round-clash/store'
import { decidedApart } from './decided'
import { joinDelivery } from './check-join'
import { swapFindings } from './check-swap'
import { asCalledHere, backToOption, goneWith, inItsPlace, mergeLines, movedOptions, withoutGone } from './lines-join'
import { findingsKeys, latestIn, MAX_PROJECTS, MAX_STORED_ISSUES, readProjects, streamOf, type Delivery, type Project, type StoredIssue } from './model'
import { hasOwns, loadOwns, readOwns, saveOwns, type Owns } from '../../brand/own'
import { loadCompanyBrand, normalizeBrand, saveCompanyBrand, type CompanyBrand } from '../../brand/company-brand'
import type { RuleSet } from '../../../components/workspace/sections/rules/rules-lib'
import { projectValues, type Agreed } from '../share/twice'
import { both, issuesAside, NOTHING, type Aside } from './unkept'
import { MAX_ISSUES, mergeIssues, readIssue, sameThing, type Issue } from '../issues/model'
import { changeIssues, getPictures, storedIssues } from '../issues/store'
import { apart, kept as onDisk } from '../keep/keep'
import { canOpen, isCleared, tellRestored } from '../keep/state'
import { endsOf } from '../round-clash/pairs'
import { joinDecisions, storedLines } from '../decide/log'
import { readDecision } from '../decide/line'
import { DECISION_VERSION } from '../decide/types'
import { dropRounds, getMemory, getRound, joinMemory, memoryOf, readMemory, type RoundMemory } from '../round/store'
import { copiedOf, joinCopied, readCopied } from '../round-send/copied'
import { changeRuleSets, loadRuleSets, mergeRuleSets, readRuleSets } from '../rules/store'
import { markBackup } from './last-backup'
import { readWritten, writtenIn, writtenOf, writtenOut, type Written } from './written'
import { changeProjects, dropIssues, getFindings, loadProjects, putIssues, withFindings } from './store'
import { loadCells, MINE_KEY, putCells, readCells, THEIRS_KEY, type Cells } from '../theirs/store'

const KIND = 'ifc-viewer-online/projects'

export interface Backup { kind: typeof KIND; v: 1; at: string; projects: Project[]; issues: Record<string, StoredIssue[]>; rules?: RuleSet[]; tracked?: Issue[]; pictures?: Record<string, string>
  /** The log, line by line, with the ones this version of the app cannot read. Absent = there were none. Null = there may be some, and this browser did not let us read them. */
  decisions?: unknown[] | null
  /** By delivery: what its round cannot work out again. */
  memory?: Record<string, RoundMemory>
  /** By delivery and person, when their message was copied: without it, "no answer in 10 days" would be forgotten on the other computer. */
  copied?: ReturnType<typeof copiedOf>
  /** Tasks, questions, hand-overs and their conversations (./written). Null: they go somewhere else in the same file. Absent: a copy of before they went in. */
  written?: Written | null
  /** What there may be in the browser and is not in here, because it did not let us read it. Absent = everything is in. */
  missing?: Lacking[]
  /** A copy of this project alone, made to give it to somebody: it is nobody's last backup. */
  one?: string
  /** The name, the logo and the colour of the company. Not in the copy of one project: it is given to others. */
  brand?: CompanyBrand; /** The projects and the clients that go with another look. */ looks?: Owns; /** Its words, its steps, its fields and what it sees first; and what is only of who made the copy (../theirs/store). */ theirs?: { company: { cells: Cells }; mine: { cells: Cells } } }
export type Lacking = 'projects' | 'issues' | 'work' | 'problems' | 'rounds' | 'decisions' | 'clashes' | 'files' | 'photos'
const LACKING: readonly Lacking[] = ['projects', 'issues', 'work', 'problems', 'rounds', 'decisions', 'clashes', 'files', 'photos']
/** A copy with something missing is worth having, and it is not "the last backup". */
async function lacking(projects: readonly Project[], tracked: unknown, lines: unknown): Promise<Lacking[]> {
  // What was erased is in the copy made before, and this one does not take its place.
  if (await isCleared(projects)) return ['issues', 'problems', 'rounds', 'decisions']
  // A list that could not be read, or part of it, waits apart until somebody says what to do with it.
  const damaged = apart().some((x) => x.key === 'ifc:workspace-projects:v1' && x.what !== 'back')
  return [...(damaged ? ['projects' as const] : []), ...(tracked ? [] : ['issues' as const]), ...((await withFindings()) || typeof indexedDB === 'undefined' ? [] : ['problems' as const]), ...((await canOpen('ifc-workspace-rounds')) ? [] : ['rounds' as const]), ...(lines || typeof indexedDB === 'undefined' ? [] : ['decisions' as const])]
}

const theirsOut = (): Pick<Backup, 'theirs'> => { const company = loadCells(THEIRS_KEY), mine = loadCells(MINE_KEY); return Object.keys(company).length || Object.keys(mine).length ? { theirs: { company: { cells: company }, mine: { cells: mine } } } : {} }
/** `texts`: false when what people wrote goes in its own place of the same file. */
export async function makeBackup(at = new Date().toISOString(), texts = true): Promise<Backup> {
  const projects = loadProjects(), issues: Backup['issues'] = {}, brand = loadCompanyBrand(), looks = loadOwns()
  for (const k of projects.flatMap((p) => p.deliveries).flatMap(findingsKeys)) { const i = await getFindings(k); if (i) issues[k] = i }
  const tracked = await storedIssues(), lines = await storedLines(), memory: Record<string, RoundMemory> = {}, about = idsOf(tracked ?? [], lines ?? []), missing = await lacking(projects, tracked, lines), copied = copiedOf(projects.flatMap((p) => p.deliveries.map((d) => d.id)))
  const written = texts ? await writtenOut(projects.map((p) => p.id)) : null
  if (texts && !written) missing.push('work')
  // One at a time: a round can be some megabytes, and what it remembers is a few lines.
  for (const d of projects.flatMap((p) => p.deliveries)) { const r = await getRound(d.id), m = r ? memoryOf(r, about) : await getMemory(d.id); if (m) memory[d.id] = m }
  return { kind: KIND, v: 1, at, projects, issues, written, ...(Object.keys(copied).length ? { copied } : {}), rules: loadRuleSets(), ...(brand ? { brand } : {}), ...(hasOwns(looks) ? { looks } : {}), ...theirsOut(), ...(tracked ? { tracked } : {}), pictures: await getPictures((tracked ?? []).flatMap((i) => i.viewpoints.map((v) => v.guid))), ...(lines?.length ? { decisions: lines } : lines || typeof indexedDB === 'undefined' ? {} : { decisions: null }), ...(Object.keys(memory).length ? { memory } : {}), ...(missing.length ? { missing } : {}) }
}
/** What a copy has of one project, and nothing of the others. Its rules go with it: they are what it is checked with. */
export function onlyProject(b: Backup, id: string): Backup {
  const projects = b.projects.filter((p) => p.id === id), of = new Set(projects.flatMap((p) => p.deliveries.map((d) => d.id))), mine = <V>(r: Record<string, V> | undefined): Record<string, V> => Object.fromEntries(Object.entries(r ?? {}).filter(([k]) => of.has(k)))
  const tracked = b.tracked?.filter((i) => i.projectId === id), seen = new Set((tracked ?? []).flatMap((i) => i.viewpoints.map((v) => v.guid))), uses = JSON.stringify(projects.map((p) => p.check))
  const { brand: _, looks: __, theirs: ___, ...rest } = b
  return {
    ...rest, one: id, ...(b.written ? { written: writtenOf(b.written, id, new Set(projects.flatMap((p) => p.deliveries.map((d) => d.sha256)))) } : {}), projects, issues: Object.fromEntries(projects.flatMap((p) => p.deliveries).flatMap(findingsKeys).flatMap((k) => (b.issues?.[k] ? [[k, b.issues[k]]] : []))), memory: mine(b.memory), pictures: Object.fromEntries(Object.entries(b.pictures ?? {}).filter(([k]) => seen.has(k))), rules: (b.rules ?? []).filter((r) => uses.includes(JSON.stringify(r.id))),
    ...(b.copied ? { copied: mine(b.copied) } : {}), ...(tracked ? { tracked } : {}), ...(b.decisions ? { decisions: b.decisions.filter((x) => { const d = x as { projectId?: unknown; deliveryId?: unknown } | null; return d?.projectId === id || (typeof d?.deliveryId === 'string' && of.has(d.deliveryId)) }) } : {}),
  }
}
/** The elements somebody has an issue or a decision about, with whatever id they had then. */
function idsOf(issues: readonly Issue[], lines: readonly unknown[]): Set<string> {
  const out = new Set<string>()
  for (const i of issues) { for (const e of i.elements) out.add(e.g); for (const p of i.clash?.pairs ?? []) for (const e of endsOf(p) ?? []) if (e.g) out.add(e.g) }
  for (const x of lines) for (const p of readDecision(x)?.prints ?? []) if (p.k === 'clash') { out.add(p.a.g); out.add(p.b.g) } else if (p.g) for (const g of [p.g, ...p.key.slice(p.rule.length + 1).split('~')]) out.add(g)
  return out
}

const isIssue = (v: unknown): v is StoredIssue => {
  const i = v as StoredIssue
  return !!i && typeof i === 'object' && [i.r, i.c, i.n, i.m].every((x) => typeof x === 'string') && ['error', 'warning', 'info'].includes(i.s) && (i.g === null || typeof i.g === 'string')
}

/** Null when the text is not one of our backups. */
export function readBackup(text: string): Required<Pick<Backup, 'projects' | 'issues' | 'rules' | 'tracked' | 'pictures' | 'memory' | 'missing' | 'copied'>> & { written: Written | null; at: string; decisions: unknown[]; one?: string; looks?: Owns; theirs?: Backup['theirs']; brand?: CompanyBrand } | null {
  let v: Backup
  try { v = JSON.parse(text) as Backup } catch { return null }
  if (v?.kind !== KIND || v.v !== 1) return null
  const projects = readProjects(v), known = new Set(projects.flatMap((p) => p.deliveries.map((d) => d.id)))
  const issues: Backup['issues'] = {}, lists = new Set(projects.flatMap((p) => p.deliveries).flatMap(findingsKeys))
  for (const [id, list] of Object.entries(v.issues ?? {})) if (lists.has(id) && Array.isArray(list)) issues[id] = list.filter(isIssue).slice(0, MAX_STORED_ISSUES)
  const pictures = Object.fromEntries(Object.entries(v.pictures ?? {}).filter(([, x]) => typeof x === 'string' && x.startsWith('data:image/')))
  const memory = Object.fromEntries(Object.entries(v.memory && typeof v.memory === 'object' ? v.memory : {}).flatMap(([id, m]) => { const x = known.has(id) && readMemory(m); return x ? [[id, x]] : [] }))
  // A copy of before it was said: the decisions already were.
  const missing = LACKING.filter((x) => (Array.isArray(v.missing) && v.missing.includes(x)) || (x === 'decisions' && v.decisions === null) || (x === 'work' && v.written === undefined))
  const brand = normalizeBrand(v.brand), looks = readOwns(v.looks)
  return { written: readWritten(v.written), ...(typeof v.one === 'string' ? { one: v.one } : {}), ...(brand ? { brand } : {}), ...(hasOwns(looks) ? { looks } : {}), ...(v.theirs ? { theirs: { company: { cells: readCells(v.theirs.company) }, mine: { cells: readCells(v.theirs.mine) } } } : {}), missing, copied: readCopied(v.copied, known), decisions: linesIn(v.decisions), memory, at: typeof v.at === 'string' ? v.at : '', projects, issues, rules: readRuleSets(v.rules), tracked: (Array.isArray(v.tracked) ? v.tracked : []).flatMap((i) => readIssue(i) ?? []).slice(0, MAX_ISSUES), pictures }
}

/** More than anybody decides in a lifetime: a file that has more is not ours. */
const MAX_LINES = 200_000
/** Whole lines, and the ones of a newer version of the app: it will read them. A damaged one says nothing to anybody. */
const linesIn = (v: unknown): unknown[] => (Array.isArray(v) ? v.slice(0, MAX_LINES).filter((x) => {
  const d = x as { v?: unknown; id?: unknown; projectId?: unknown; deliveryId?: unknown } | null
  return !!readDecision(x) || (!!d && typeof d === 'object' && typeof d.v === 'number' && d.v > DECISION_VERSION && [d.id, d.projectId, d.deliveryId].every((s) => typeof s === 'string' && s !== '' && s.length <= 200) && JSON.stringify(d).length < 5e6)
}) : [])

/**
 * The versions of both copies, in one order. The one each copy has is kept: a clock that was wrong one day does not
 * turn an old version into the last one. Dates only place what one copy knows and the other does not.
 */
function joinChains(mine: readonly Delivery[], theirs: readonly Delivery[], have: ReadonlySet<string>): Delivery[] {
  const out = [...mine]
  let after = -1
  for (const d of theirs) {
    if (have.has(d.id)) { after = Math.max(after, out.findIndex((x) => x.id === d.id)); continue }
    let k = after + 1
    // Between two that both copies have, by date among what only this one has there.
    const shared = new Set(theirs.map((x) => x.id))
    while (k < out.length && !shared.has(out[k].id) && (out[k].at < d.at || (out[k].at === d.at && out[k].id < d.id))) k++
    out.splice(k, 0, d); after = k
  }
  return out
}

/**
 * Joins two lists: the same project keeps every delivery of both and the
 * settings changed last. A delivery moved to another project (../round/separate)
 * is in one only: where it is here.
 */
export function mergeProjects(here: readonly Project[], there: readonly Project[], agreed?: Agreed): Project[] {
  const out = [...here], held = new Set(here.flatMap((p) => p.deliveries.map((d) => d.id)))
  for (const theirs of there) {
    const mineToo = new Set(here.find((x) => x.id === theirs.id)?.deliveries.map((d) => d.id)), left = theirs.deliveries.filter((d) => mineToo.has(d.id) || !held.has(d.id))
    if (!left.length && theirs.deliveries.length && !here.some((x) => x.id === theirs.id)) continue
    const theirsNow = left.length === theirs.deliveries.length ? theirs : { ...theirs, deliveries: left }
    const i = out.findIndex((x) => x.id === theirs.id)
    if (i < 0) { if (out.length < MAX_PROJECTS) out.push(theirsNow); continue }
    const mine = out[i], p = asCalledHere(mine, theirsNow), have = new Set(mine.deliveries.map((d) => d.id))
    const set = knownOf(mine, p, p.updated > mine.updated ? p : mine, agreed), same = new Map(p.deliveries.map((d) => [d.id, d]))
    const all = joinChains(mine.deliveries.map((d) => { const t = same.get(d.id); return t ? joinDelivery(d, t, set.check, agreed) : d }), p.deliveries, have), lines = mergeLines(mine.lines, p.lines, p.updated === mine.updated ? undefined : p.updated > mine.updated, new Map(all.map((d) => [d.id, d.label])))
    const deliveries = withoutGone(all, lines), next = { ...set, deliveries, ...(lines ? { lines } : {}) }
    // Where one went, or came in between, the one after it is compared with another one now.
    out[i] = lines ? withCounts([mine, p], next) : next
  }
  return out
}

const FIELDS_OF = ['name', 'client', 'discipline', 'check', 'minScore', 'archived', 'onDelivery', 'prices'] as const
/** Its settings: what only one of the two changed is of that one. */
function knownOf(mine: Project, theirs: Project, by: Project, agreed?: Agreed): Project {
  const of = agreed?.(`p|${mine.id}`, projectValues(mine), projectValues(theirs)); if (!of) return by
  const out: Project = { ...by }
  for (const k of FIELDS_OF) { const who = of(k), from = who === 'mine' ? mine : who === 'theirs' ? theirs : null; if (from) { if (from[k] === undefined) delete out[k as 'prices']; else Object.assign(out, { [k]: from[k] }) } }
  return out
}

export type RestoreResult = { ok: true; /** Texts of the copy that did not stay, and what got another number here. */ aside?: Aside; /** Versions of here that went with a choice that does not stand, and the project as it was with them. */ gone?: Array<{ before: Project; d: Delivery }>; /** Tasks and questions that were not here. */ tasks?: number; /** This browser had no name, and signs with the one of the copy from now on. */ signs?: string; projects: number; deliveries: number; /** Issues that were here and are not as they were: a colleague worked on them. */ changed?: number; /** Decisions that were not here. */ decided?: number; /** Versions that were here without their problems and have them again. */ filled?: number; /** Issues that were not here, and the ones of them that are about the same as one of here: by number. */ tracked?: number; twice?: Array<[number, number]>; /** What the copy was made without: what there is here of it stays. */ without?: Lacking[] } | { ok: false; why: 'not-a-backup' | 'no-room' | 'unread' }

/** `agreed`: with a project that several share (../share), what each field was the last time that both agreed. */
export async function restoreBackup(text: string, agreed?: Agreed): Promise<RestoreResult> {
  const b = readBackup(text)
  if (!b) return { ok: false, why: 'not-a-backup' }
  // Half a copy put back would look like a whole one: nothing goes in while something cannot be read.
  const held = await storedIssues(), before = loadProjects(), empty = !before.length && !held?.length
  if (!held || !(await canOpen('ifc-workspace-projects')) || !(await canOpen('ifc-workspace-rounds')) || !(await canOpen('ifc-workspace-decisions'))) return { ok: false, why: 'unread' }
  const swap = await swapFindings(before, mergeProjects(before, b.projects, agreed), b.issues)
  if (!swap) return { ok: false, why: 'no-room' }
  if (!changeProjects((l) => mergeProjects(l, b.projects, agreed))) { await swap.back(); return { ok: false, why: 'no-room' } }
  await swap.end()
  if (b.rules.length && !changeRuleSets((l) => mergeRuleSets(l, b.rules))) return { ok: false, why: 'no-room' }
  const now = loadProjects(), moved = movedOptions(now), back = backToOption(now, new Map([...b.projects, ...before].flatMap((p) => p.deliveries.map((d) => [d.id, d] as const))))
  const gone = before.flatMap((p) => { const out = goneWith(now.find((x) => x.id === p.id)?.lines); return p.deliveries.filter((d) => out.has(d.id)).map((d) => ({ before: p, d })) }), apart2 = decidedApart(before, now)
  // As when somebody undoes it: what it had opened or closed goes back, and what a person did with it is of its option.
  if (gone.length && !(await changeIssues((l) => ({ issues: gone.reduce((x, g) => withoutVersion(x, g.before, g.d, latestIn(now.find((p) => p.id === g.before.id)!, streamOf(g.d))?.label ?? ''), [...l]).map((i) => ofItsOption(i, back)) })))) return { ok: false, why: 'no-room' }
  if (gone.length) { const ids = gone.map((g) => g.d.id); await Promise.all([dropIssues(ids), dropRounds(ids), dropClashRuns(ids)]) }
  const tracked = b.tracked.map((i) => { const origin = i.origin && inItsPlace(i.origin, moved); return ofItsOption(origin === i.origin ? i : { ...i, origin }, back) })
  let aside = NOTHING
  if (b.tracked.length && !(await changeIssues((l, next) => { const issues = mergeIssues(l, tracked, next, agreed); aside = issuesAside(l, tracked, issues); return { issues, pictures: b.pictures } }))) return { ok: false, why: 'no-room' }
  const after = loadProjects(), kept = new Set(after.flatMap((p) => p.deliveries.map((d) => d.id)))
  const had = new Set(before.flatMap((p) => p.deliveries.map((d) => d.id)))
  let filled = 0
  // Of a version that is here with another check, the problems of the copy are not the ones it speaks of.
  const theirs = new Map(b.projects.flatMap((p) => p.deliveries).map((d) => [d.id, d.checkKey])), lists = new Set(after.flatMap((p) => p.deliveries).flatMap((d) => findingsKeys(d).filter((k) => k !== d.id || (theirs.get(d.id) ?? d.checkKey) === d.checkKey)))
  for (const [id, list] of Object.entries(b.issues)) if (lists.has(id) && !(await getFindings(id))) { if (!(await putIssues(id, list))) return { ok: false, why: 'no-room' }; if (had.has(id)) filled++ }
  // What was decided goes to the project its version is in here, which may be another one than in the copy (../round/separate).
  const home = new Map(after.flatMap((p) => p.deliveries.map((d) => [d.id, p.id]))), ours = new Set(after.map((p) => p.id))
  const lines = b.decisions.flatMap((x) => { const d = x as { projectId: string; deliveryId: string }, projectId = home.get(d.deliveryId) ?? d.projectId; const here = inItsPlace(d, moved); return ours.has(projectId) ? [projectId === d.projectId ? here : { ...here, projectId }] : [] })
  const ours2 = new Set(((await storedLines()) ?? []).map((x) => (x as { id?: string }).id)), decided = lines.filter((x) => !ours2.has((x as { id?: string }).id)).length
  if (!(await joinDecisions(lines))) return { ok: false, why: 'no-room' }
  if (!(await joinMemory(new Map(Object.entries(b.memory).filter(([id]) => kept.has(id)))))) return { ok: false, why: 'no-room' }
  joinCopied(b.copied)
  const wrote = b.written && await writtenIn(b.written, after.map((p) => p.id), empty, !!b.one)
  if (b.written && !wrote) return { ok: false, why: 'no-room' }
  // The one of here stays: a copy never changes how the company looks.
  if (b.brand && !b.one && !loadCompanyBrand()) saveCompanyBrand(b.brand)
  if (b.looks && !b.one && !hasOwns(loadOwns())) saveOwns(b.looks)
  // Joined cell by cell: the newest of each one stays, whoever it is of.
  if (b.theirs && !b.one) { putCells(b.theirs.company.cells, THEIRS_KEY); putCells(b.theirs.mine.cells, MINE_KEY) }
  // All there is now is what the file has.
  if (empty && !b.missing.length && !b.one) markBackup(b.at)
  const was = new Set(held.map((i) => i.guid)), all = await storedIssues() ?? [], came = new Set(all.flatMap((i) => (was.has(i.guid) ? [] : [i.guid]))), twice = sameThing(all, came)
  const then = new Map(held.map((i) => [i.guid, JSON.stringify(i)])), changed = all.filter((i) => then.has(i.guid) && then.get(i.guid) !== JSON.stringify(i)).length
  await onDisk(); tellRestored()
  if (wrote) aside = both(aside, wrote.aside)
  if (apart2.length) aside = { ...aside, apart: apart2 }
  return { ok: true, ...(aside.unkept.length || aside.renumbered.length || aside.apart ? { aside } : {}), ...(gone.length ? { gone } : {}), ...(wrote && wrote.tasks ? { tasks: wrote.tasks } : {}), ...(wrote && wrote.signs ? { signs: wrote.signs } : {}), projects: after.length - before.length, deliveries: after.reduce((n, p) => n + p.deliveries.filter((d) => !had.has(d.id)).length, 0), ...(changed ? { changed } : {}), ...(decided ? { decided } : {}), ...(came.size ? { tracked: came.size } : {}), ...(twice.length ? { twice } : {}), ...(filled ? { filled } : {}), ...(b.missing.length ? { without: b.missing } : {}) }
}
