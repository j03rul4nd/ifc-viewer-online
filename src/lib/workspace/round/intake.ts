// ─── Which project does this file belong to? ─────────────────────────────────
// Pure. The answer is given with its evidence, and it is only "sure" when one
// place clearly wins on strong evidence: a file compared with the wrong model
// tells a hundred lies at once, and one question costs a click.
//
// Strongest first: the same bytes · many elements in common with the last
// version · the same ISO 19650 container code · the same IfcProject · a similar
// name · there is only one project.

import { detectDiscipline } from '../../federation'
import { normalizeFileName } from '../../compare/pairing'
import { fileStem, isRevision, isStatusLike, ISO_TYPE_CODES } from '../../requirements/iso-naming'
import { beforeNext, inStream, latest, latestIn, nextLabel, sameFile, streamOf, type Delivery, type Project } from '../projects/model'
import { shortTrades } from '../projects/discipline-words'
import { lineOf, lineParts, nameHint, newOption, newPart, officialOf, officialStreams, openOptions, optionsOf, tradeOf } from '../projects/lines'
import { codesOf, codeTrade, otherModel, related, SERVICES } from './model-name'
import type { FileFacts, IntakeCandidate, IntakeProposal, IntakeReason, Shared } from './types'

/** Share of the sampled elements that must be in the version before to call it the same model. */
export const SAME_ELEMENTS = 0.3
/** Fewer elements than this in the sample say nothing. */
const MIN_SAMPLE = 5
const MAX_CANDIDATES = 5

// ── Names ─────────────────────────────────────────────────────────────────────

const DATES = /\d{4}[-_.]?\d{2}[-_.]?\d{2}|\d{2}[-_.]\d{2}[-_.]\d{4}/g
const SUFFIX = (t: string): boolean => isRevision(t.toUpperCase()) || isStatusLike(t.toUpperCase()) || /^(?:v|ver|rev|r)\.?\d+[a-z]?$/i.test(t)

/**
 * "BCN-IVO-ZZ-XX-M3-A-0001-S2-P02" → "BCN-IVO-ZZ-XX-M3-A-0001": the container,
 * without its status, revision or date. Null when the name is not one: 0001 and
 * 0002 are two models, so the number is part of it.
 */
export function containerCode(fileName: string): string | null {
  const all = fileStem(fileName).replace(DATES, ' ').split(/[-_\s()]+/).filter(Boolean)
  // It ends in its number; what a download or a person adds after the revision is not part of it.
  const end = all.findIndex((x, n) => n >= 4 && /^\d{3,6}$/.test(x) && (n === all.length - 1 || SUFFIX(all[n + 1]))), t = all.slice(0, end + 1)
  if (end < 0 || !t.every((x) => /^[A-Za-z0-9]{1,8}$/.test(x))) return null
  return t.some((x) => ISO_TYPE_CODES.includes(x.toUpperCase())) ? t.join('-').toUpperCase() : null
}

/** "HOSP" and "CASA": both names are written by the same rule and start with another project's code. */
function otherProject(fileName: string, p: Project): boolean {
  const first = (n: string): string | undefined => containerCode(n)?.split('-')[0], mine = first(fileName), theirs = p.deliveries.map((d) => first(d.fileName))
  return !!mine && theirs.length > 0 && theirs.every((c) => !!c && c !== mine)
}

/**
 * Another job: it carries its own IfcProject, none of the versions has it, and
 * neither its name nor the one of its project shares a word with this one.
 * What has no IfcProject to look at is not judged.
 */
function nothingShared(f: Pick<FileFacts, 'fileName' | 'projectGid' | 'projectName'>, p: Project): boolean {
  if (!f.projectGid || !p.deliveries.length || !p.deliveries.every((d) => d.gid && d.gid !== f.projectGid)) return false
  const words = (l: readonly string[]): Set<string> => new Set(l.flatMap((x) => withoutTrade(nameParts(x).words).toLowerCase().split(' ').filter((w) => w.length > 3)))
  const mine = words([f.fileName, f.projectName]), theirs = words([p.name, ...p.deliveries.map((d) => d.fileName)])
  return ![...mine].some((w) => theirs.has(w)) && !p.deliveries.some((d) => nameLikeness(f.fileName, d.fileName) > 0)
}

const stemOf = (code: string): string => code.replace(/\d+$/, '')
/** 0002 where all the ones there are 0001: written by the same rule, and another model. No chain of the project has that number. */
function otherNumber(fileName: string, p: Project, stream: string): boolean {
  const code = containerCode(fileName), its = inStream(p, stream).map((d) => containerCode(d.fileName))
  return !!code && its.length > 0 && its.every((c) => !!c && c !== code && stemOf(c) === stemOf(code)) && !p.deliveries.some((d) => containerCode(d.fileName) === code)
}

/** The words of a name, and apart the numbers that may tell two models apart. */
function nameParts(fileName: string): { words: string; numbers: string } {
  const bare = shortTrades(fileStem(fileName)).replace(DATES, ' ').split(/[-_\s.()[\]]+/).filter((t) => t && !SUFFIX(t)).join(' ')
  return { words: normalizeFileName(bare), numbers: (bare.replace(/\b(?:v|ver|version|rev|r|revision) ?\d+\b/gi, ' ').match(/\d+/g) ?? []).map(Number).join(',') }
}
/** Whole words only, and none that starts the name of a place: Sant Pau, Fontana, Instituto. */
const TRADE_WORD = /^(arq|arqui\w*|arch|archi\w*|est|estr|estru\w*|str|struct\w*|mep|hvac|mec|mec[aá]n\w*|mech\w*|ele|elec\w*|el[eé]c\w*|elek\w*|plumb\w*|fon|fontaner\w*|san|sanea\w*|sanit\w*|ins|inst|instal\w*|clima|climatiz\w*|fire|pci|civil|landsc\w*|tragwerk\w*|statik)$/i
const withoutTrade = (words: string): string => words.split(' ').filter((w) => w.length > 1 && !TRADE_WORD.test(w)).join(' ')

/** How alike two names are: 1 the same, 0.5 the same with other numbers, 0.4 the same building in another discipline. */
export function nameLikeness(a: string, b: string): number {
  const ca = containerCode(a), cb = containerCode(b)
  if (ca && cb) {
    if (ca === cb) return 1
    const [x, y] = [ca.split('-'), cb.split('-')]
    return x[0] === y[0] && x[1] === y[1] ? 0.4 : 0
  }
  const x = nameParts(a), y = nameParts(b), rel = related(a, b)
  if (rel === 'same') return 1
  if (rel === 'sister') return 0.4
  if (x.words && x.words === y.words) return x.numbers === y.numbers ? 1 : 0.5
  const wx = withoutTrade(x.words), wy = withoutTrade(y.words)
  return wx.length > 2 && wx === wy ? 0.4 : 0
}

/** The name that came out of a file is only its discipline ("plumb", "ARQ v3"): it names no building. */
export const onlyTrade = (name: string): boolean => { const l = shortTrades(name).split(/[_\-.\s]+/).filter(Boolean); return l.length > 0 && TRADE_WORD.test(l[0]) && l.every((t) => TRADE_WORD.test(t) || SUFFIX(t) || /^\d+$/.test(t)) }

/** What a building is called, when its name ends or begins with a discipline: "Obra Sur est" and "Obra Sur arq" → "Obra Sur". Only to put side by side files of different disciplines: "Torre Est" may be the east one. */
export function buildingName(f: Pick<FileFacts, 'fileName' | 'projectName'>): { name: string; trade: string } {
  const l = shortTrades(suggestName(f)).split(/[_\-–—|:·,.\s()]+/).filter(Boolean), off: string[] = []
  while (l.length > 1 && TRADE_WORD.test(l[l.length - 1])) off.push(l.pop()!)
  while (l.length > 1 && TRADE_WORD.test(l[0])) off.push(l.shift()!)
  const left = l.join(' '); return { name: left.length > 2 && !onlyTrade(left) ? left : '', trade: off.join(' ').toLowerCase() }
}

/** A name for a new project: what IfcProject says, or the part of the file name a person would read. */
export function suggestName(f: Pick<FileFacts, 'fileName' | 'projectName'>): string {
  if (f.projectName) {
    // "Hospital - Architecture": the project will hold the other disciplines too.
    const m = /^(.{3,}?)\s*[-–—|:·,(]\s*(\S+?)(?:\s+(?:model|modelo))?\)?$/i.exec(f.projectName)
    return m && TRADE_WORD.test(m[2]) ? m[1].trim() : f.projectName
  }
  const stem = fileStem(f.fileName), code = containerCode(f.fileName)
  if (code) return stem.split(/[-_\s]+/)[0].length > 1 ? stem.split(/[-_\s]+/)[0] : code
  const words = shortTrades(stem).replace(DATES, ' ').replace(/\((?:copy|copia|\d+)\)/gi, ' ').split(/[_\-.\s()[\]]+/).filter((t) => t && !SUFFIX(t) && !TRADE_WORD.test(t) && !/^ifc(?:\d(?:x\d)?)?$/i.test(t) && !/^(?:rev|version|ver|copy|copia)$/i.test(t))
  const name = words.join(' ').trim()
  // Only the trade is left ('plumb_ifc4'): it is said without the format, that names nothing.
  const bare = stem.split(/[_\s]+/).filter((t) => t && !/^ifc(?:\d(?:x\d)?)?$/i.test(t)).join(' ')
  return (name.length > 1 ? name : bare.length > 1 ? bare : stem.length > 1 ? stem : f.fileName).slice(0, 120)
}

// ── Chains ────────────────────────────────────────────────────────────────────

/** Short forms that detectDiscipline does not know. Read as "no discipline", a structure would go on top of the architecture. */
const SHORT: ReadonlyArray<[RegExp, string]> = [[/^(arc|arq)$/i, 'A'], [/^(est|estr|str)$/i, 'S'], [/^(ele|elc)$/i, 'E'], [/^(fon|san)$/i, 'P'], [/^mec$/i, 'M'],
  // All the services in one file, as MEP: it is not the next version of the architecture.
  [SERVICES, 'M']]
/** Without its "option C" or "tower A": that letter is of the option or of the tower, and not of a discipline. */
function withoutLetter(fileName: string): string {
  const h = nameHint(fileName); if (!h?.tag || !/[\s][a-z]$/i.test(h.text)) return fileName
  return fileName.normalize('NFC').replace(new RegExp(h.text.split(' ').map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[\\s._-]+') + '(?![a-z0-9])', 'i'), ' ')
}
function declared(name: string): string {
  const fileName = shortTrades(withoutLetter(name)), d = detectDiscipline(fileName)
  if (d !== 'X') return d
  const all = fileStem(fileName).replace(/l·l/gi, 'll').split(/[-_.\s]+/).filter(Boolean), dumb = (w: string): boolean => SUFFIX(w) || /^(?:ifc\w{0,4}|\d+)$/i.test(w)
  // Not the first word: that one is the building. Unless the rest names none: arc_ifc4.
  for (const w of all.length > 1 && all.slice(1).every(dumb) ? all : all.slice(1)) { for (const [re, x] of SHORT) if (re.test(w)) return x; const c = codeTrade(w); if (c) return c }
  // One word and nothing else, written whole: Lüftung.ifc.
  return all.length === 1 && all[0].length > 4 ? codeTrade(all[0]) || 'X' : 'X'
}

/** 'S', 'M'… from the name; from what it is made of when the name is silent; 'X' when neither tells. */
export const disciplineOf = (f: Pick<FileFacts, 'fileName' | 'discipline'>): string => { const d = declared(f.fileName); return d === 'X' ? f.discipline ?? 'X' : d }

/** The discipline of the project's own chain: the one most of its files declare. 'X' when none or a tie. */
export function chainDiscipline(p: Project): string {
  const n = new Map<string, number>()
  for (const d of inStream(p, '')) { const c = disciplineOf({ fileName: d.fileName, discipline: d.trade }); n.set(c, (n.get(c) ?? 0) + 1) }
  const [a, b] = [...n].sort((x, y) => y[1] - x[1])
  return !a || (b && b[1] === a[1]) ? 'X' : a[0]
}

/** What a model is called when nobody knows its discipline and it is kept beside the first one of the project: its file, for it is not a part of that one. '' in any other case. */
export function strangerName(p: Project, stream: string): string {
  if (lineParts(stream)?.kind !== 'part' || tradeOf(stream) || p.lines?.some((l) => l.id === stream && l.name)) return ''
  const its = inStream(p, stream); return its.length && its.every((x) => disciplineOf({ fileName: x.fileName, discipline: x.trade }) === 'X') && chainDiscipline(p) !== 'X' ? fileStem(its[its.length - 1].fileName) : ''
}

/** The chain a file of discipline `d` goes to in a project. With its name, two models of one discipline (FAC and INT) keep a chain each. */
export function chainFor(p: Project, d: string, fileName?: string): { stream: string; isNew: boolean } {
  const at = byTrade(p, d)
  if (!fileName || !p.deliveries.length) return at
  const chains = officialStreams(p).map((s) => ({ s, names: inStream(p, s).map((x) => x.fileName) })), same = chains.filter((c) => c.names.some((n) => related(n, fileName) === 'same'))
  if (same.length === 1) return { stream: same[0].s, isNew: false }
  const there = chains.find((c) => c.s === at.stream)
  return !same.length && !at.isNew && there && there.names.every((n) => otherModel(n, fileName)) ? { stream: newPart(p, at.stream), isNew: true } : at
}
function byTrade(p: Project, d: string): { stream: string; isNew: boolean } {
  if (!p.deliveries.length) return { stream: '', isNew: false }
  const own = inStream(p, '').length > 0, of = own ? chainDiscipline(p) : 'X'
  if (own && of === d) return { stream: '', isNew: false }
  if (d !== 'X' && inStream(p, d).length) return { stream: d, isNew: false }
  if (own && (of === 'X' || d === 'X')) return { stream: '', isNew: false }
  const last = latest(p)
  if (d === 'X') return { stream: last ? streamOf(last) : '', isNew: false }
  return { stream: d, isNew: true }
}

// ── The proposal ──────────────────────────────────────────────────────────────

const WEIGHT: Record<IntakeReason, number> = { 'same-elements': 60, 'same-code': 50, 'same-project-id': 40, 'similar-name': 20, 'only-project': 5, 'nothing-shared': 0, 'other-number': 0, copied: 0, 'own-name': 0, 'put-away': 0 }
/** That it is the only project, or that nothing points to it, does not say that it is that one. */
export const points = (c: Pick<IntakeCandidate, 'reasons'>): boolean => c.reasons.some((r) => r !== 'only-project' && r !== 'nothing-shared' && r !== 'other-number')
/** Where it would go has to be asked, and nobody is led to a yes. */
export const strange = (c: Pick<IntakeCandidate, 'reasons'> | undefined): boolean => !!c && (c.reasons.includes('nothing-shared') || c.reasons.includes('copied'))
/** Points between the first and the second to be sure. */
const CLEAR = 20

interface Found { c: IntakeCandidate; strong: boolean; /** Its elements are there, and its name and its project say that it is another building. */ twinned?: true }

/** Every GlobalId a file writes, and which of the known sets hold more than elements: those are never counted. */
export interface AllOf { ids?: ReadonlySet<string>; loose?: ReadonlySet<string> }
/** What it shares with a version, only as far as it was counted. */
export function sharedWith(f: Pick<FileFacts, 'sample' | 'whole'>, theirs: ReadonlySet<string> | undefined, all: ReadonlySet<string> | undefined, loose = false): Shared | undefined {
  if (!theirs?.size || !f.sample.length) return undefined
  const mine = f.sample.filter((g) => theirs.has(g)).length, extra = mine < f.sample.length, every = all ?? (f.whole ? new Set(f.sample) : undefined)
  if (every && !loose) {
    let n = 0; for (const g of theirs) if (every.has(g)) n++
    if (n < theirs.size) return { is: 'theirs', n, of: theirs.size }
    return !f.whole ? { is: 'all' } : extra ? { is: 'its', n: mine, of: f.sample.length } : { is: 'same' }
  }
  return f.whole ? { is: 'its', n: mine, of: f.sample.length } : { is: 'about', n: Math.min(99, Math.round((mine / f.sample.length) * 100)) }
}

/**
 * Where it goes and, when its name or the project gives a reason to doubt, what
 * it is: the next version, another option, or another part. An option shares
 * its elements with the current version just as a next version does, so without
 * a sign it cannot be told apart, and nobody is asked for nothing.
 */
export function proposeIntake(projects: readonly Project[], f: FileFacts, known?: ReadonlyMap<string, ReadonlySet<string>>, all: AllOf = {}): IntakeProposal {
  const r = whatIs(projects, f, known), count = (c: IntakeCandidate): IntakeCandidate => { const s = c.afterId && known ? sharedWith(f, known.get(c.afterId), all.ids, all.loose?.has(c.afterId)) : undefined; return s ? { ...c, shared: s } : c }
  return r.kind === 'sure' ? { ...r, pick: count(r.pick), others: r.others.map(count) } : r.kind === 'ask' ? { ...r, candidates: r.candidates.map(count) } : r
}
function whatIs(projects: readonly Project[], f: FileFacts, known?: ReadonlyMap<string, ReadonlySet<string>>): IntakeProposal {
  const r = place(projects, f, known), c = r.kind === 'sure' ? r.pick : r.kind === 'ask' ? r.candidates[0] : null, p = c && projects.find((x) => x.id === c.projectId)
  if (r.kind === 'twin' || r.kind === 'new' || !c || !p || c.newStream) return r
  const base = officialOf(c.stream), last = latestIn(p, base), hint = nameHint(f.fileName)
  if (!last) return r
  const at = (stream: string, isNew: boolean, as: NonNullable<IntakeCandidate['as']>): IntakeCandidate => ({ projectId: p.id, stream, newStream: isNew, as, label: nextLabel(p, stream), afterId: beforeNext(p, stream)?.id ?? null, score: c.score, reasons: c.reasons })
  const others = r.kind === 'sure' ? r.others : r.candidates.slice(1), rest = others.filter((x) => x.projectId !== p.id)
  const sure = (stream: string): IntakeProposal => ({ kind: 'sure', pick: at(stream, false, 'next'), discipline: r.discipline, others })
  const ask = (list: IntakeCandidate[]): IntakeProposal => ({ kind: 'ask', candidates: [...list, ...rest].slice(0, MAX_CANDIDATES), discipline: r.discipline, newName: suggestName(f) })
  const saysSame = (d: Delivery | undefined): boolean => { const h = d && nameHint(d.fileName); return h ? !!hint && h.kind === hint.kind && h.tag === hint.tag : !hint }
  const open = openOptions(p, base), next = at(base, false, 'next'), option = (): IntakeCandidate => at(newOption(p, base, hint?.kind === 'option' ? hint.tag : undefined), true, 'option'), part = (): IntakeCandidate => at(newPart(p, base), true, 'part')
  // Another building, or another model: never the next version without somebody saying so. With the same elements it may be that one, renumbered.
  if (otherNumber(f.fileName, p, base) && !c.reasons.includes('copied')) {
    const [a, ...more] = c.reasons.includes('same-elements') ? [next, part(), option()] : [part(), next, option()]
    return ask([{ ...a, reasons: [...c.reasons, 'other-number'] }, ...more])
  }
  // Whose elements it has more of than of any other: with as many in two, nothing is told.
  const kept = optionsOf(p, base).filter((s) => lineOf(p, s)?.end?.what === 'kept' && !!latestIn(p, s)), has = (s: string): number => { const d = latestIn(p, s), ids = d && known?.get(d.id); return ids && f.sample.length >= MIN_SAMPLE ? f.sample.filter((g) => ids.has(g)).length : 0 }
  const most = [base, ...open, ...kept].map((s) => ({ s, n: has(s) })).sort((a, b) => b.n - a.n), like = most[0].n >= f.sample.length * SAME_ELEMENTS && most[0].n > (most[1]?.n ?? 0) ? most[0].s : undefined
  // Put away is not deleted: who goes on with it is asked, and never put on another one without a word.
  const goOn = (s: string): IntakeProposal => ask([{ ...at(s, false, 'next'), reasons: [...c.reasons, 'put-away'] }, ...(hint?.kind === 'option' ? [option(), next] : [next, option()]), ...open.map((x) => at(x, false, 'next'))])
  if (like && kept.includes(like)) return goOn(like)
  if (hint?.kind === 'option') {
    const mine = open.filter((s) => lineParts(s)!.tag === hint.tag || saysSame(latestIn(p, s))), its = mine.filter((s) => lineParts(s)!.tag === hint.tag && saysSame(latestIn(p, s)))
    // Its letter and its name, beside another one that only has its name.
    if (mine.length > 1 && its.length === 1) return ask([at(its[0], false, 'next'), ...mine.filter((s) => s !== its[0]).map((s) => at(s, false, 'next')), option(), next])
    // The same letter is not enough: the program may have given it to a file of another name.
    if (mine.length === 1 && saysSame(latestIn(p, mine[0]))) return sure(mine[0])
    const away = mine.length || saysSame(last) ? undefined : [...kept].reverse().find((s) => lineParts(s)!.tag === hint.tag) ?? [...kept].reverse().find((s) => saysSame(latestIn(p, s)))
    if (away) return goOn(away)
    if (mine.length === 1) return ask([option(), at(mine[0], false, 'next'), next])
    if (saysSame(last)) return r.kind === 'sure' ? sure(base) : r
    return ask([option(), ...open.map((s) => at(s, false, 'next')), next, part()])
  }
  if (hint?.kind === 'part' && !saysSame(last)) {
    const mine = officialStreams(p).filter((s) => tradeOf(s) === tradeOf(base) && saysSame(latestIn(p, s)))
    if (mine.length === 1) return sure(mine[0])
    // The same elements under another name: it is that model, renamed.
    if (!c.reasons.includes('same-elements')) return ask([part(), next, option()])
  }
  // Nothing says that it is of this project: whatever it is can be said, and nothing is said for them.
  if (strange(c) && r.kind === 'ask' && !c.reasons.includes('copied')) return ask([next, part(), option()])
  // An option is being tried, and no name tells the two apart.
  const tried = [...open].sort((a, b) => Number(b === like) - Number(a === like)).map((s) => at(s, false, 'next'))
  if (open.some((s) => saysSame(latestIn(p, s)))) return ask(like && open.includes(like) ? [tried[0], next, ...tried.slice(1), option()] : [next, ...tried, option()])
  // Its versions are all called alike, and this one is not: somebody gave it a name of its own.
  const [was, now] = inStream(p, base).slice(-2), alike = !!now && related(was.fileName, now.fileName) === 'same'
  // With options in the project, one version is custom enough: it may be one more.
  if (r.kind === 'sure' && (alike || open.length > 0) && related((now ?? was).fileName, f.fileName) === 'other') return ask([next, option(), part()])
  return c.stream === base ? r : r.kind === 'sure' ? sure(base) : r
}

function place(projects: readonly Project[], f: FileFacts, known?: ReadonlyMap<string, ReadonlySet<string>>): IntakeProposal {
  const active = projects.filter((p) => !p.archived && !p.example), discipline = disciplineOf(f)

  // The same bytes: nothing to compare. Checked against what the project asks for now, as sameFile does.
  const twins = [...active, ...projects.filter((p) => p.archived)].flatMap((p) => p.deliveries.filter((d) => d.sha256 === f.sha256).map((d) => ({ p, d })))
  const twin = twins.flatMap(({ p }) => { const d = sameFile(p, f.sha256); return d ? [{ p, d }] : [] })[0]
  if (twin) return { kind: 'twin', projectId: twin.p.id, deliveryId: twin.d.id, label: twin.d.label }

  const sampled = f.sample.length >= MIN_SAMPLE
  const share = (d: Delivery | undefined): number | null => { const ids = d && known?.get(d.id); return ids && sampled ? f.sample.filter((g) => ids.has(g)).length / f.sample.length : null }
  const code = containerCode(f.fileName)

  const found: Found[] = []
  for (const p of active) {
    // A house copied to make the next one keeps the identifiers of all its elements: they alone do not say that it is the same.
    const copied = !!f.projectGid && p.deliveries.length > 0 && p.deliveries.every((d) => d.gid && d.gid !== f.projectGid) && (otherProject(f.fileName, p) || nothingShared(f, p))
    const make = (stream: string, isNew: boolean, reasons: IntakeReason[], factor = 1): IntakeCandidate => ({
      projectId: p.id, stream, newStream: isNew, label: nextLabel(p, stream), afterId: latestIn(p, stream)?.id ?? null,
      score: Math.round(reasons.reduce((n, r) => n + WEIGHT[r] * (r === 'similar-name' ? factor : 1), 0)), reasons,
    })
    const at = chainFor(p, discipline, f.fileName), gidIn = !!f.projectGid && p.deliveries.some((d) => d.gid === f.projectGid)
    const mine: Found[] = []
    for (const stream of officialStreams(p)) {
      const chain = inStream(p, stream), last = chain[chain.length - 1]
      const s = share(last), same = chain.some((d) => d.sha256 === f.sha256) || (s !== null && s >= SAME_ELEMENTS)
      const codes = chain.flatMap((d) => containerCode(d.fileName) ?? []), sameCode = !!code && codes.includes(code)
      // Another container of the same discipline (…-0002) is another model: this chain is not its place.
      const otherCode = !!code && codes.length > 0 && !sameCode
      const stem = (c: string): string => c.replace(/\d+$/, ''), otherNumber = otherCode && codes.every((c) => stem(c) === stem(code!))
      const alike = Math.max(...chain.map((d) => nameLikeness(f.fileName, d.fileName)))
      const here = at.stream === stream && !at.isNew, gid = gidIn && here && (chain.some((d) => d.gid === f.projectGid) || chain.every((d) => !d.gid))
      const reasons: IntakeReason[] = []
      if (gid) reasons.push('same-project-id')
      if (same) reasons.push('same-elements')
      if (sameCode) reasons.push('same-code')
      if (!sameCode && alike >= 0.5 && (here || same)) reasons.push('similar-name')
      if (!reasons.length) continue
      // A template gives its IfcProject to every project started from it: alone, it needs the same name (another number or trade in it may be another model) or some elements.
      const gidHolds = gid && !otherCode && (alike === 1 || (s !== null && s >= 0.05))
      const c = make(stream, false, reasons, alike)
      if (otherCode && !same) c.score = Math.round(c.score / 2)
      // Its elements are here and its name says another model, or its number is another one: one inside the other, or renamed. Asked.
      const says = chain.every((d) => otherModel(d.fileName, f.fileName))
      if (same && copied && !sameCode) { c.score = Math.round(c.score / 2); c.reasons.push('copied'); mine.push({ c, strong: false, twinned: true }); continue }
      mine.push({ c, strong: (same && !says && !otherNumber) || sameCode || (gidHolds && !says) })
    }
    // The same building, a discipline it did not have yet.
    if (at.isNew && !mine.some((m) => m.strong)) {
      const alike = Math.max(0, ...p.deliveries.map((d) => nameLikeness(f.fileName, d.fileName)), withoutTrade(nameParts(f.fileName).words) === withoutTrade(nameParts(p.name).words) && withoutTrade(nameParts(p.name).words).length > 2 ? 0.4 : 0)
      const reasons: IntakeReason[] = [...(gidIn ? ['same-project-id' as const] : []), ...(alike >= 0.4 ? ['similar-name' as const] : [])]
      // The name itself must say the discipline: what the file is made of is a hint, not a new chain.
      if (reasons.length) mine.push({ c: make(at.stream, true, reasons, alike), strong: alike >= 0.4 && declared(f.fileName) !== 'X' && (gidIn || p.deliveries.some((d) => otherModel(d.fileName, f.fileName) && !!codeTrade(codesOf([f.fileName, d.fileName])[0]))) })
    }
    // Nobody knows what the ones that are there are of, and this one says it: it may be the next version, or the first of another discipline. Said, not guessed.
    if (!at.isNew && at.stream === '' && discipline !== 'X' && inStream(p, '').length > 0 && chainDiscipline(p) === 'X' && !mine.some((m) => m.strong && m.c.reasons.some((r) => r === 'same-elements' || r === 'same-code'))) {
      const alike = Math.max(0, ...p.deliveries.map((d) => nameLikeness(f.fileName, d.fileName))), reasons: IntakeReason[] = gidIn ? ['same-project-id'] : alike >= 0.4 ? ['similar-name'] : []
      if (reasons.length || active.length === 1) {
        for (const m of mine) m.strong = false
        if (!mine.some((m) => m.c.stream === '')) mine.push({ c: make('', false, reasons.length ? reasons : ['only-project'], alike), strong: false })
        const c = make(discipline, true, reasons.length ? reasons : ['only-project'], alike), best = Math.max(0, ...mine.map((m) => m.c.score))
        // A name that says the trade is more often another trade than a change of name.
        mine.push({ c: { ...c, score: declared(f.fileName) !== 'X' && reasons.length ? Math.max(c.score, best + 1) : Math.min(c.score, best) }, strong: false })
      }
    }
    // Named like the project itself, which has nothing yet.
    if (!p.deliveries.length && nameLikeness(f.fileName, p.name) >= 0.4) mine.push({ c: make('', false, ['similar-name']), strong: false })
    if (!mine.length && active.length === 1 && !otherProject(f.fileName, p)) mine.push({ c: make(at.stream, at.isNew, [nothingShared(f, p) ? 'nothing-shared' : 'only-project']), strong: false })
    found.push(...mine)
  }

  // The elements themselves, seen in one place, are worth more than a name and a project id in another.
  const seen = (x: Found): boolean => x.c.reasons.includes('same-elements') && !x.twinned
  if (found.some(seen)) for (const x of found) if (!seen(x) && !x.c.reasons.includes('same-code')) x.strong = false
  found.sort((a, b) => Number(seen(b)) - Number(seen(a)) || b.c.score - a.c.score)
  const newName = suggestName(f), [first, second] = found
  if (!first) return { kind: 'new', discipline, newName, ...(active.length > 0 && active.every((p) => otherProject(f.fileName, p)) ? { foreign: true as const } : {}) }
  if (first.strong && (!second || first.c.score - second.c.score >= CLEAR || !second.strong)) return { kind: 'sure', pick: first.c, discipline, others: found.slice(1, MAX_CANDIDATES).map((x) => x.c) }
  return { kind: 'ask', candidates: found.slice(0, MAX_CANDIDATES).map((x) => x.c), discipline, newName }
}
