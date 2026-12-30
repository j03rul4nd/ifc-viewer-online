// ─── Several files dropped together ──────────────────────────────────────────
// A folder is one thing for the person who drops it, and it can hold several
// buildings, several disciplines and several versions of each. All of it is
// read first and placed in one go: which files are the same model, in which
// order they were made, and which ones add nothing. Then there is one screen to
// agree with, not one question per file. Pure: files are placed with the same
// rules as one alone (./intake), against the projects as they would be.

import { fileStem } from '../../requirements/iso-naming'
import { latestIn, checkKey, inStream, nextLabel, type Delivery, type Project, type ProjectCheck } from '../projects/model'
import { isOption, lineParts, nameHint, newOption, newPart, officialOf, partName, tradeOf } from '../projects/lines'
import { codesOf, deliveryNumber, related } from './model-name'
import { buildingName, chainFor, containerCode, disciplineOf, proposeIntake, suggestName, points, strange } from './intake'
import type { FileFacts, IntakeCandidate, IntakeReason, Shared } from './types'

// ── Which one is newer ────────────────────────────────────────────────────────

/** "P02" → ['P', 2]; "v3", "rev03" → ['v', 3]. C (contract) comes after P (preliminary). Null when the name does not say. */
export function revisionOf(fileName: string): [scheme: 'iso' | 'v' | 'phase', n: number] | null {
  for (const t of fileStem(fileName).split(/[-_\s()[\]]+/).filter(Boolean).reverse()) {
    const iso = /^([PC])(\d{2})(?:\.(\d{1,2}))?$/i.exec(t)
    if (iso) return ['iso', (iso[1].toUpperCase() === 'C' ? 1e6 : 0) + Number(iso[2]) * 100 + Number(iso[3] ?? 0)]
    const v = /^(?:v|ver|version|rev|r)\.?(\d{1,4})(?:\.(\d{1,2}))?$/i.exec(t)
    if (v) return ['v', Number(v[1]) * 100 + Number(v[2] ?? 0)]
  }
  const phase = deliveryNumber(fileName)
  return phase === null ? null : ['phase', phase]
}

/** A date in the name, as YYYYMMDD. */
function dateOf(fileName: string): string | null {
  const s = fileStem(fileName), a = /(20\d{2})[-_.]?(0[1-9]|1[0-2])[-_.]?(0[1-9]|[12]\d|3[01])(?!\d)/.exec(s), b = /(0[1-9]|[12]\d|3[01])[-_.](0[1-9]|1[0-2])[-_.](20\d{2})(?!\d)/.exec(s)
  return a ? a[1] + a[2] + a[3] : b ? b[3] + b[2] + b[1] : null
}

/** With nothing else to say it, the names given by a rule go before the one that somebody made up. */
const byName = (a: string, b: string): number => Number(!containerCode(a)) - Number(!containerCode(b)) || fileStem(a).localeCompare(fileStem(b), undefined, { numeric: true }) || a.localeCompare(b)

/**
 * The versions of one model, oldest first. By the revision in the name when all
 * have one, then by a date in the name, then by when each file was exported;
 * one measure for all of them, or A before B before C before A could happen.
 */
export function inOrder<T extends { facts: FileFacts }>(files: readonly T[]): T[] {
  const names = files.map((f) => f.facts.fileName), revs = names.map(revisionOf)
  const keys: Array<Array<string | number | null>> = [
    revs.every((r) => r && r[0] === revs[0]?.[0]) ? revs.map((r) => r![1]) : [null],
    names.map(dateOf), files.map((f) => f.facts.exported ?? null),
  ]
  const use = keys.find((k) => k.every((x) => x !== null) && new Set(k).size > 1)
  return files.map((f, i) => ({ f, k: use?.[i] ?? 0 })).sort((a, b) => (a.k < b.k ? -1 : a.k > b.k ? 1 : byName(a.f.facts.fileName, b.f.facts.fileName))).map((x) => x.f)
}

/** The version it is older than, when both names say so: taken in as the newest, it would tell the changes backwards. */
export function olderThan(p: Project, stream: string, fileName: string): Delivery | null {
  const mine = revisionOf(fileName), code = containerCode(fileName); if (!mine) return null
  // Not only the last one: after a P02, somebody may have added a file with a name of its own, and a P01 is still older.
  return [...inStream(p, stream)].reverse().find((d) => { const its = revisionOf(d.fileName); return !!its && its[0] === mine[0] && its[1] > mine[1] && containerCode(d.fileName) === code }) ?? null
}

// ── The plan ──────────────────────────────────────────────────────────────────

export interface PlanFile { key: number; facts: FileFacts; /** Every GlobalId in the file. */ ids: ReadonlySet<string> }
/** Where each file goes: a project's id, `new:1`… for one that does not exist yet, or null to leave it out. */
export type Choice = ReadonlyMap<number, string | null>
export interface PlanProject { id: string; name: string; isNew: boolean }
export interface PlanRow { key: number; to: string; stream: string; discipline: string; label: string; /** It is older than this version. */ older?: string; /** What tells its model from the others of its discipline: FAC, INT. */ part?: string }
export interface Aside { key: number; why: 'twin' | 'repeated' | 'older'; /** Label of the version, or name of the other file. */ of: string; projectId?: string; deliveryId?: string }
export interface Guess { projects: PlanProject[]; choice: Map<number, string | null>; /** The chain found for each one, while it stays where it was put. */ streams: Map<number, [to: string, stream: string]>; aside: Aside[]; /** What was only guessed, and why. */ doubts: Map<number, IntakeReason[]>; /** How many elements each one shares with the version it would follow. */ shared?: Map<number, Shared>; /** Nothing to ask: every file has its place in what already exists. */ clear: boolean }

export const isNewId = (id: string): boolean => id.startsWith('new:')
const CHECK: ProjectCheck = { kind: 'profile', id: 'quality' }
const blank = (id: string, name: string): Project => ({ id, name, client: '', discipline: '', check: CHECK, created: '', updated: '', deliveries: [] }) as unknown as Project
const draft = (f: PlanFile, stream: string, check: ProjectCheck): Delivery => ({
  id: `plan:${f.key}`, label: `plan:${f.key}`, at: '', fileName: f.facts.fileName, size: f.facts.size, sha256: f.facts.sha256, score: 0, total: 0, errors: 0, warnings: 0, byRule: {}, newIssues: 0, fixedIssues: 0,
  checkKey: checkKey(check), ...(stream ? { stream } : {}), ...(f.facts.projectGid ? { gid: f.facts.projectGid } : {}),
})

/** What the app would do with them. `into`: the project they were dropped on. */
export function guessPlan(projects: readonly Project[], files: readonly PlanFile[], known: ReadonlyMap<string, ReadonlySet<string>>, into?: string): Guess {
  let world = [...projects], seq = 0
  const ids = new Map(known), made: PlanProject[] = [], choice = new Map<number, string | null>(), aside: Aside[] = [], doubts = new Map<number, IntakeReason[]>(), streams = new Map<number, [string, string]>(), seen = new Map<string, PlanFile>(), shared = new Map<number, Shared>(), loose = new Set<string>()
  let clear = true
  const told = (key: number, c: IntakeCandidate): void => { if (c.shared) shared.set(key, c.shared) }
  const put = (f: PlanFile, to: string, stream: string): void => { choice.set(f.key, to); streams.set(f.key, [to, stream]); world = add(world, to, f, stream); ids.set(`plan:${f.key}`, f.facts.whole ? new Set(f.facts.sample) : f.ids); if (!f.facts.whole) loose.add(`plan:${f.key}`) }
  /** The new project of this drop with the same name but for the discipline, if it has no model of this one yet. */
  const twinOf = (f: PlanFile): string => {
    // "Instalaciones" is no discipline of the list, but it is not the structure either.
    const of = (x: PlanFile): { name: string; trade: string } => { const b = buildingName(x.facts), d = disciplineOf(x.facts); return { name: b.name.toLowerCase(), trade: d === 'X' ? b.trade : d } }
    const mine = of(f); if (!mine.name || !mine.trade) return ''
    return made.find((m) => { const its = files.filter((x) => choice.get(x.key) === m.id); return its.length > 0 && its.every((x) => { const o = of(x); return o.name === mine.name && !!o.trade && o.trade !== mine.trade }) })?.id ?? ''
  }
  /** With two disciplines in it, the project is called like the building. */
  const call = (f: PlanFile, to: string): void => {
    const m = made.find((x) => x.id === to), { name } = buildingName(f.facts)
    if (m && name && m.name !== name && !world.some((x) => x.id !== to && x.name.trim().toLowerCase() === name.toLowerCase())) { m.name = name; world = world.map((x) => (x.id === to ? { ...x, name } : x)) }
  }
  // The ones whose name says that they are another option go last: an option is one of something that is already there.
  const extra = (f: PlanFile): number => Number(nameHint(f.facts.fileName)?.kind === 'option')
  for (const f of [...files].sort((a, b) => extra(a) - extra(b) || byName(a.facts.fileName, b.facts.fileName))) {
    const same = seen.get(f.facts.sha256)
    if (same) { aside.push({ key: f.key, why: 'repeated', of: same.facts.fileName }); continue }
    seen.set(f.facts.sha256, f)
    const home = into ? world.find((p) => p.id === into) : undefined
    let p = proposeIntake(home ? [home] : world, f.facts, ids, { ids: f.ids, loose })
    // Another project's code: its place may be another one, or a new one.
    if (home && p.kind === 'new' && p.foreign) p = proposeIntake(world, f.facts, ids, { ids: f.ids, loose })
    else if (home && p.kind !== 'twin') {
      const stream = p.kind === 'sure' ? p.pick.stream : p.kind === 'ask' && (p.candidates[0].as || points(p.candidates[0])) ? p.candidates[0].stream : chainFor(home, disciplineOf(f.facts), f.facts.fileName).stream
      if (p.kind === 'ask' && (p.candidates[0].as || strange(p.candidates[0]))) { doubts.set(f.key, p.candidates[0].reasons); told(f.key, p.candidates[0]); clear = false }
      put(f, home.id, stream); continue
    }
    if (p.kind === 'twin') { aside.push({ key: f.key, why: 'twin', of: p.label, projectId: p.projectId, deliveryId: p.deliveryId }); continue }
    let to: string, stream = ''
    const c = p.kind === 'sure' ? p.pick : p.kind === 'ask' && points(p.candidates[0]) && !strange(p.candidates[0]) ? p.candidates[0] : null
    if (c) {
      to = c.projectId; stream = c.stream; told(f.key, c)
      if (p.kind === 'ask') { doubts.set(f.key, c.reasons); clear = false }
      if (twinOf(f) === to) call(f, to)
    } else if ((to = twinOf(f))) {
      // "Obra Sur est" beside "Obra Sur arq": one building, each model in its own chain. It was read in the names, so it is said and can be changed.
      const its = world.find((x) => x.id === to)!, at = chainFor(its, disciplineOf(f.facts), f.facts.fileName).stream; clear = false
      // Another discipline is never the next version of the one there is.
      stream = latestIn(its, at) ? newPart(its, officialOf(at)) : at
      doubts.set(f.key, ['similar-name'])
      call(f, to)
    } else {
      // Nothing points to a project: one of its own spoils none of the others.
      to = `new:${++seq}`; clear = false
      const name = freeName(world, f.facts)
      made.push({ id: to, name, isNew: true }); world = [...world, blank(to, name)]
    }
    // In a batch nobody is asked one by one: that it may be another solution, and not the next version, is said in its row.
    const mate = c?.reasons.includes('same-elements') && !isOption(stream) ? inStream(world.find((p) => p.id === to)!, stream).slice(-1)[0] : undefined
    if (mate?.id.startsWith('plan:') && related(mate.fileName, f.facts.fileName) === 'other') { doubts.set(f.key, [...c!.reasons, 'own-name']); clear = false }
    put(f, to, stream)
  }
  // As the newest one it would tell the changes backwards: it stays out until somebody says otherwise.
  for (const r of arrange(projects, made, files, choice, streams)) if (r.older) { choice.set(r.key, null); aside.push({ key: r.key, why: 'older', of: r.older, projectId: r.to }); clear = false }
  return { projects: made, choice, streams, aside, doubts, shared, clear }
}

/**
 * Models that somebody had open together and keeps as one project: they are
 * never shared out. When all of them are of one project that exists, there;
 * if not, a new one with all, also the ones that another project has.
 */
export function guessSet(projects: readonly Project[], files: readonly PlanFile[], known: ReadonlyMap<string, ReadonlySet<string>>): Guess {
  const g = guessPlan(projects, files, known), of = (f: PlanFile): string | null | undefined => g.choice.get(f.key) ?? g.aside.find((a) => a.key === f.key && a.why !== 'repeated')?.projectId
  const homes = new Set(files.filter((f) => !g.aside.some((a) => a.key === f.key && a.why === 'repeated')).map(of))
  if (homes.size === 1 && !g.projects.length) return g
  const id = 'new:1', name = freeName(projects, [...files].sort((a, b) => b.facts.size - a.facts.size)[0].facts), choice = new Map<number, string | null>(), aside: Aside[] = [], streams = new Map<number, [string, string]>(), seen = new Map<string, PlanFile>(), ids = new Map<string, ReadonlySet<string>>()
  let home = blank(id, name)
  for (const f of [...files].sort((a, b) => byName(a.facts.fileName, b.facts.fileName))) {
    const same = seen.get(f.facts.sha256)
    if (same) { aside.push({ key: f.key, why: 'repeated', of: same.facts.fileName }); continue }
    seen.set(f.facts.sha256, f)
    const p = proposeIntake([home], f.facts, ids), at = chainFor(home, disciplineOf(f.facts), f.facts.fileName).stream
    // Two that were open side by side are two versions only when they share their elements: two buildings of one discipline are two parts.
    const stream = p.kind === 'sure' ? p.pick.stream : latestIn(home, at) ? newPart(home, officialOf(at)) : at
    choice.set(f.key, id); streams.set(f.key, [id, stream]); home = add([home], id, f, stream)[0]; ids.set(`plan:${f.key}`, f.ids)
  }
  return { projects: [{ id, name, isNew: true }], choice, streams, aside, doubts: new Map(), clear: false }
}

const add = (world: Project[], id: string, f: PlanFile, stream: string): Project[] => world.map((p) => (p.id === id ? { ...p, deliveries: [...p.deliveries, draft(f, stream, p.check)] } : p))

/** Two buildings made from one template carry the same name inside: then the file's own name tells them apart. */
export function freeName(taken: readonly Pick<Project, 'name'>[], f: Pick<FileFacts, 'fileName' | 'projectName'>): string {
  const free = (n: string): boolean => !taken.some((p) => p.name.trim().toLowerCase() === n.trim().toLowerCase())
  const names = [suggestName(f), suggestName({ fileName: f.fileName, projectName: '' }), fileStem(f.fileName).slice(0, 120)], first = names.find(free)
  if (first) return first
  let n = 2
  while (!free(`${names[1]} ${n}`)) n++
  return `${names[1]} ${n}`
}

/** The chain of a file that a person says is another option, another part or just the next version, with the others where they are. */
export function retarget(projects: readonly Project[], made: readonly PlanProject[], files: readonly PlanFile[], choice: Choice, found: Guess['streams'], key: number, as: 'option' | 'part' | 'next'): string {
  const id = choice.get(key)!, others = arrange(projects, made, files, new Map([...choice].filter(([k]) => k !== key)), found).filter((x) => x.to === id)
  let p = projects.find((x) => x.id === id) ?? blank(id, '')
  for (const o of others) p = add([p], id, files.find((f) => f.key === o.key)!, o.stream)[0]
  const f = files.find((x) => x.key === key)!, at = found.get(key), base = officialOf(at?.[0] === id ? at[1] : chainFor(p, disciplineOf(f.facts), f.facts.fileName).stream)
  if (!latestIn(p, base)) return base
  const hint = nameHint(f.facts.fileName)
  return as === 'option' ? newOption(p, base, hint?.kind === 'option' ? hint.tag : undefined) : as === 'part' ? newPart(p, base) : base
}

/** The word for one model among the others of its discipline, before any of them exists. */
function calledIn(p: Project, stream: string, planned: ReadonlyMap<string, readonly PlanFile[]>, fileName: string): string {
  const l = lineParts(stream), base = l ? l.base : stream, name = partName(p, stream) || (l?.kind === 'part' && nameHint(fileName)?.text) || ''
  if (name || l?.kind === 'option') return name
  const first = (s: string): string | undefined => latestIn(p, s)?.fileName ?? planned.get(s)?.[0]?.facts.fileName
  const beside = l ? first(base) : [...planned.keys()].filter((s) => { const x = lineParts(s); return x?.kind === 'part' && x.base === base }).map(first)[0]
  return beside && related(fileName, beside) !== 'other' ? codesOf([fileName, beside])[0] : ''
}

/** The chains of a project that does not exist yet, its own ('') the first. When the files of its own were taken away, the first discipline left is the own one. */
function ownFirst(by: ReadonlyMap<string, PlanFile[]>): Map<string, PlanFile[]> {
  const keys = [...by.keys()]
  if (!keys.length) return new Map()
  const trade = tradeOf(keys[0]), own = by.has('') ? '' : keys.filter((k) => tradeOf(k) === trade).sort((a, b) => Number(isOption(a)) - Number(isOption(b)) || a.length - b.length || (a < b ? -1 : 1))[0]
  const named = [...by].map(([k, l]): [string, PlanFile[]] => [k === own ? '' : own && k.startsWith(`${own}~`) ? k.slice(own.length) : k, l])
  return new Map(named.sort(([a], [b]) => Number(b === '') - Number(a === '')))
}

/** The rows for a choice, in the order they will be done: project by project, each model from its oldest version. */
export function arrange(projects: readonly Project[], made: readonly PlanProject[], files: readonly PlanFile[], choice: Choice, found?: Guess['streams']): PlanRow[] {
  const out: PlanRow[] = [], order = [...new Set([...choice.values()].filter((x): x is string => !!x))]
  for (const id of order) {
    const real = projects.find((p) => p.id === id), m = made.find((x) => x.id === id)
    if (!real && !m) continue
    let p = real ?? blank(id, m!.name)
    const mine = files.filter((f) => choice.get(f.key) === id), by = new Map<string, PlanFile[]>()
    // Which chain each one is of, with the oldest deciding which is the project's own.
    for (const f of inOrder(mine)) { const at = found?.get(f.key), s = at?.[0] === id ? at[1] : chainFor(p, disciplineOf(f.facts), f.facts.fileName).stream; by.set(s, [...(by.get(s) ?? []), f]); p = add([p], id, f, s)[0] }
    let q = real ?? blank(id, m!.name)
    const planned = real ? by : ownFirst(by)
    // The first file makes the project, and what makes it is the project's own chain: it goes first, or the structure would take its place and the front of the building end up on top of it.
    for (const [stream, list] of [...planned].sort(([a], [b]) => Number(isOption(a)) - Number(isOption(b)))) for (const f of inOrder(list)) {
      const label = nextLabel(q, stream), older = real ? olderThan(real, stream, f.facts.fileName) : null
      const part = calledIn(q, stream, planned, f.facts.fileName)
      out.push({ key: f.key, to: id, stream, discipline: disciplineOf(f.facts), label, ...(older ? { older: older.label } : {}), ...(part ? { part } : {}) })
      q = { ...q, deliveries: [...q.deliveries, { ...draft(f, stream, q.check), label }] }
    }
  }
  return out
}

