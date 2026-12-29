// ─── Checking a file before it is sent ───────────────────────────────────────
// The heavy half of the page of a supplier: it comes when a file is chosen. The
// check is the one of a project (projects/check), with the rules of the link, on
// a project that exists only here; what it finds is told by the same code that
// writes the list of a person (round-send/link). So the two cannot disagree.

import { snapshotIfc } from '../../lib/compare/snapshot-runner'
import { readStepStart } from '../../lib/ifc-authoring-tool'
import { parseIds } from '../../lib/ids/ids-parser'
import { fromRule, newIssue, type Issue } from '../../lib/workspace/issues/model'
import { checkFile, hashFile, NotIfcError, type CheckResult } from '../../lib/workspace/projects/check'
import { addDelivery, createProject, failCount, isRequirement, verdict, type Delivery, type Project, type ProjectCheck, type StoredIssue } from '../../lib/workspace/projects/model'
import { elementsOf, programOf, type Known } from '../../lib/workspace/round-send/known'
import { sheetOf } from '../../lib/workspace/round-send/link'
import { asksOf } from '../../lib/workspace/round-send/requirements'
import { ruleText } from '../../lib/workspace/round-send/rule-text'
import type { RulesSheet } from '../../lib/workspace/round-send/rules-open'
import { trFor } from '../../lib/workspace/round-send/strings'
import type { LinkSheet } from '../../lib/workspace/round-send/types'
import { hasHoles, isCutShort, readFacts } from '../../lib/workspace/round/facts'

export type Trouble = 'not-ifc' | 'cut' | 'too-big' | 'unread' | 'failed'
export class CheckError extends Error { constructor(public readonly why: Trouble, detail = '') { super(detail || why) } }

export type Step = 'read' | 'rules' | 'ids' | 'places'
/**
 * - `meets`: it has what the project asks for, and all of it was looked at.
 * - `below`: it does not.
 * - `found`: the project sets no minimum, and there are things to see.
 * - `clean`: it sets none, and nothing was found.
 * - `unsure`: nothing says no, and something could not be looked at.
 */
export type Says = 'meets' | 'below' | 'found' | 'clean' | 'unsure'
export interface Checked {
  file: { name: string; size: number }
  says: Says
  score: number; min?: number
  total: number
  /** `idle`: requirements about things the file does not have. */
  ids?: { failed: number; idle: number; total: number }
  sheet: LinkSheet
  /** Of each item of the sheet: how many times it fails. 0 = a requirement that names no element. */
  times: number[]
  /** The first ones, that decide it; the rest can be put right too and do not stop it. */
  main: number
  /** Requirements that fail and are not listed. */
  more: number
  /** What was not looked at: the names of the rules, of the requirements, the name of an IDS nobody could read, and lines of the file. */
  blind: { rules: string[]; asks: string[]; ids?: string; lines: number }
  /** The storey of each thing could not be read. */
  lost: boolean
}

const MEMORY = /memory|alloc|abort\(|timeout|unreachable|out of bounds|array buffer/i
const text = (e: unknown): string => (e instanceof Error ? `${e.name} ${e.message}` : String(e))
/** What became of a file the engine fell over. One that ends well and is not whole looks as if there was no memory left. */
const trouble = (e: unknown, bytes?: Uint8Array): CheckError => new CheckError(bytes && hasHoles(bytes) ? 'cut' : MEMORY.test(text(e)) ? 'too-big' : 'failed', text(e))

async function open(file: File): Promise<{ bytes: Uint8Array; sha256: string }> {
  let got: Awaited<ReturnType<typeof hashFile>>
  try { got = await hashFile(file) } catch (e) {
    if (e instanceof NotIfcError) throw new CheckError('not-ifc')
    // Moved, open in another program or still in the cloud; or longer than what fits in one piece.
    throw new CheckError(e instanceof RangeError || MEMORY.test(text(e)) ? 'too-big' : 'unread', text(e))
  }
  if (isCutShort(got.bytes)) throw new CheckError('cut')
  return got
}

const canRead = (xml: string): boolean => { try { return parseIds(xml).specifications.length > 0 } catch { return false } }
const SEVERITY = { error: 0, warning: 1, info: 2 }

/** Throws CheckError, or AbortError when it was stopped. */
export async function runCheck(file: File, asked: RulesSheet, o: { lang: string; signal?: AbortSignal; onStep?: (s: Step, pct: number) => void }): Promise<Checked> {
  const { lang, signal, onStep } = o, halt = (): void => { if (signal?.aborted) throw new DOMException('aborted', 'AbortError') }
  onStep?.('read', 0)
  const { bytes, sha256 } = await open(file)
  halt()
  // Requirements that nobody can read do not take the rest away: what can be looked at is, and the answer is never yes.
  const readable = asked.ids === undefined || canRead(asked.ids), check: ProjectCheck = asked.ids !== undefined && readable ? { kind: 'ids', name: asked.name, xml: asked.ids } : { kind: 'profile', id: asked.profile ?? '' }
  let r: CheckResult
  try { r = await checkFile({ name: file.name, bytes, sha256 }, check, { rules: asked.rules, signal, onPhase: (p, n) => onStep?.(p, n) }) } catch (e) { halt(); throw trouble(e, bytes) }
  halt()

  // Where each thing is. Without shapes: nobody looks at it here, and it is most of the time.
  onStep?.('places', 0)
  let model: Awaited<ReturnType<typeof snapshotIfc>> | null = null
  try { model = await snapshotIfc({ fileName: file.name, buffer: bytes, geometry: false }, (n) => onStep?.('places', n), signal) } catch (e) { halt(); if (trouble(e, bytes).why === 'cut') throw new CheckError('cut') }
  // Nothing came out of a file that has elements: what was not found in it says nothing.
  const empty = !!model && !model.elements.length && readFacts({ name: file.name, bytes, sha256 }).sample.length > 0
  if (empty) throw new CheckError('failed', 'no elements')

  const [list, made] = createProject([], { name: asked.project.length > 1 ? asked.project : `${asked.project}  IFC`, discipline: asked.discipline, check, minScore: asked.min ?? null }), [[p], d] = addDelivery(list, made!.id, r.file, null) as [Project[], Delivery]
  const found: StoredIssue[] = [...(r.requirements ?? []), ...r.issues], fails = failsOf(d, found), tr = trFor(lang), title = (rule: string): string => ruleText(tr, rule, lang)
  // A requirement can come without a name; an issue cannot.
  const pairs = fails.flatMap((rule, k) => { const i = newIssue({ title: title(rule).trim() || 'IDS', ...fromRule(p, d, rule, found) }, k + 1, ''); return i ? [{ rule, i }] : [] }), issues: Issue[] = pairs.map((x) => x.i)
  const known: Known = { models: new Map([['', { delivery: d, app: programOf(readStepStart(bytes.slice(0, 64 * 1024).buffer)), els: model ? elementsOf(model, new Set(found.flatMap((f) => f.g ?? []))) : new Map(), round: null, findings: found }]]), asks: asksOf(p) }
  const sheet = sheetOf({ who: '', issues, fresh: 0, back: 0, waiting: 0 }, { project: p, delivery: d, by: '', known, title, lang, tr })

  const says = verdict(p, d), low = p.minScore !== null && d.score < p.minScore, specs = fails.filter(isRequirement).length
  const blind: Checked['blind'] = { rules: (r.file.notRun ?? []).map(title), asks: r.blind?.asks ?? [], lines: r.blind?.lines ?? 0, ...(readable ? {} : { ids: asked.name }) }
  const unseen = blind.rules.length + blind.asks.length + blind.lines > 0 || !!blind.ids
  // A minimum or an IDS says what passes. Without them there is no line to cross: only what whoever receives it will see.
  const bar = p.minScore !== null || asked.ids !== undefined
  return {
    file: { name: file.name, size: file.size }, score: d.score, ...(p.minScore !== null ? { min: p.minScore } : {}), total: d.total, ...(d.ids ? { ids: { failed: d.ids.failed, idle: d.ids.total - d.ids.failed - d.ids.passed, total: d.ids.total } } : {}),
    says: says === 'below' ? 'below' : !bar && fails.length ? 'found' : unseen ? 'unsure' : bar ? 'meets' : 'clean',
    sheet, times: pairs.map((x) => (found.some((f) => f.r === x.rule && f.m === 'specRequiredButAbsent') ? 0 : failCount(d, x.rule) ?? 0)), main: !bar || low ? fails.length : says === 'below' ? specs : 0, more: Math.max(0, (d.ids?.failed ?? 0) - specs), blind, lost: !model,
  }
}

/** Everything it fails: the requirements first, then the errors, and in each the one that fails the most. */
function failsOf(d: Delivery, found: readonly StoredIssue[]): string[] {
  const worst = new Map<string, number>()
  for (const f of found) worst.set(f.r, Math.min(worst.get(f.r) ?? 9, SEVERITY[f.s]))
  const rank = (r: string): number => (isRequirement(r) ? -1 : worst.get(r) ?? 9)
  return [...new Set([...(d.ids?.failing ?? []).map((s) => `ids:${s.name}`), ...Object.entries(d.byRule).filter(([, n]) => n > 0).map(([r]) => r)])].sort((a, b) => rank(a) - rank(b) || (failCount(d, b) ?? 0) - (failCount(d, a) ?? 0))
}
