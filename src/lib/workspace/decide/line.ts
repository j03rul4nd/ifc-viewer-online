// ─── One line of the log: what it may be, and which ones hold ────────────────
// Pure. Storage and backups can be old, edited or cut short: a line is read
// whole or it is not trusted.

import { DECISION_VERSION, MAX_PRINTS, type ClashEnd, type Decision, type Print } from './types'

/** What a screen gives: the log puts when, and the id. */
export type Draft = Omit<Decision, 'v' | 'id' | 'at'>

export const MAX_WHY = 500
const LONG = 2000
const str = (v: unknown, max = LONG): v is string => typeof v === 'string' && v.length <= max
const id = (v: unknown): v is string => str(v, 200) && v !== ''
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const opt = (v: unknown, ok: (x: unknown) => boolean): boolean => v === undefined || ok(v)

const isEnd = (v: unknown): boolean => { const e = v as ClashEnd; return !!e && typeof e === 'object' && [e.s, e.g, e.n, e.c].every((x) => str(x)) }
export function isPrint(v: unknown): v is Print {
  const p = v as Print
  if (!p || typeof p !== 'object') return false
  if (p.k === 'problem') return [p.rule, p.key, p.n, p.c].every((x) => str(x)) && p.rule !== '' && str(p.m, 20_000) && (p.g === null || str(p.g)) && opt(p.q, (q) => Array.isArray(q) && q.length === 2 && q.every((x) => str(x, 20_000))) && opt(p.count, (n) => num(n) && n >= 0) && opt(p.ids, (l) => Array.isArray(l) && l.every((g) => str(g, 64)))
  return p.k === 'clash' && isEnd(p.a) && isEnd(p.b) && (p.kind === 'hard' || p.kind === 'duplicate') && opt(p.depth, num) && [p.rel, p.size].every((x) => opt(x, (r) => Array.isArray(r) && r.length === 3 && r.every(num)))
}

/** A date that can be put in order as text. */
const isTime = (v: unknown): v is string => typeof v === 'string' && /^20\d\d-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(v) && !Number.isNaN(Date.parse(v))
const isDay = (v: unknown): boolean => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(v))
const isGroup = (v: unknown): boolean => { const g = v as Decision['group']; return !!g && typeof g === 'object' && (g.kind === 'rule' ? id(g.rule) : g.kind === 'cause' && str(g.family) && str(g.cause)) }

const fits = (d: Draft): boolean =>
  [d.projectId, d.deliveryId].every(id) && [d.stream, d.label, d.by].every((x) => str(x)) && Array.isArray(d.prints) && d.prints.every(isPrint)
  && opt(d.why, (x) => str(x, MAX_WHY)) && opt(d.day, isDay) && opt(d.issue, id) && opt(d.group, isGroup)
  // Accepting always has a reason and something accepted; the rest say what they need.
  && (d.what === 'accept' ? !!d.why?.trim() && d.prints.length > 0 : d.what === 'undo' ? id(d.of) : d.what === 'assign' ? id(d.issue) : d.what === 'later')

/** "And 40 more that were not kept": nobody has seen them, so nobody can accept them. */
export const BLIND = ['(more)', '(not-kept)'] as const
export const isBlind = (p: Print): boolean => p.k === 'problem' && BLIND.some((x) => p.key === `${p.rule}|${x}`)

/** Null for one that is damaged, or of a newer version of the app. */
export function readDecision(v: unknown): Decision | null {
  const d = v as Decision
  return !!d && typeof d === 'object' && d.v === DECISION_VERSION && id(d.id) && isTime(d.at) && fits(d) && d.prints.length <= MAX_PRINTS ? d : null
}

/** Its texts cut to length, or null when it cannot be saved. */
export function cleanDraft(d: Draft): Draft | null {
  const why = d.why?.trim().slice(0, MAX_WHY), { why: _, ...rest } = d
  const out: Draft = { ...rest, by: d.by.trim().slice(0, 120), label: d.label.slice(0, 120), ...(why ? { why } : {}) }
  // `undo` is written by undoDecision(), which looks for every part of it.
  return out.what !== 'undo' && out.prints.length > 0 && !(out.what === 'accept' && out.prints.some(isBlind)) && fits(out) ? out : null
}

/** The oldest first; at the same instant, by id: the same order in every browser. */
export const byTime = (a: Pick<Decision, 'at' | 'id'>, b: Pick<Decision, 'at' | 'id'>): number => (a.at < b.at ? -1 : a.at > b.at ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0)

/**
 * The lines nobody has taken back, the newest first. An `undo` is always later
 * than what it takes back, so one pass from the last to the first settles also
 * the undo of an undo, and a circle in a damaged log settles nothing.
 * `withUndo`: the undos that hold too.
 */
export function liveOf(log: readonly Decision[], withUndo = false): Decision[] {
  const out: Decision[] = [], back = new Set<string>()
  for (const d of [...log].sort((a, b) => byTime(b, a))) {
    if (back.has(d.id)) continue
    if (d.what === 'undo') back.add(d.of!)
    if (d.what !== 'undo' || withUndo) out.push(d)
  }
  return out
}

/** The ids of the lines one decision was split in: "x.1-3" is one of three. */
export function partsOf(lineId: string): string[] {
  const m = /^(.*)\.(\d{1,4})-(\d{1,4})$/.exec(lineId)
  return m ? Array.from({ length: Number(m[3]) }, (_, k) => `${m[1]}.${k + 1}-${m[3]}`) : [lineId]
}
