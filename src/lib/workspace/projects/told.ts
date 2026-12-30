// ─── What the window said before the yes ─────────────────────────────────────
// Whoever chooses an option is warned: what stops being touched, what the
// current version has and the option does not, what comes back. It is part of
// what was decided, so it stays with the decision (./lines, `End.told`). Codes
// and names of things, never sentences: each one reads it in their language.
// What was not known that day is written as not known.

import type { ModelThen } from './lines'

/** The other discipline, with the version that was looked at. */
export type SideThen = ModelThen & { v: string }
export interface TouchThen { what: 'stops' | 'crosses' | 'unlike' | 'frees'; /** Its class. */ c: string; n: number; side: SideThen }
/** What may have been resting on what is not there any more. Its class is all that is known: whether it did is for who made it. */
export const mayRest = (c: string): boolean => /^IFC(BEAM|SLAB|MEMBER|STAIR|RAMP|ROOF|PLATE)/i.test(c)
export interface PieceThen { n?: string; c: string; /** Its storey. */ z?: string; /** What the current version had done with it. */ did: 'changed' | 'added' | 'removed'; option: 'lacks' | 'differs' | 'gone' | 'unknown' }
export interface Told {
  /** What it does to the others. */
  touch?: { known: false; why: string } | { known: true; rows: TouchThen[]; /** Clashes of the current one that it does not have. */ gone?: number; /** Finishes that only lose contact. */ finish?: number; more?: true; whole?: true; unsure?: 'part' | 'loose' }
  /** The version it was made from. `told`: by its elements; without it, it is only the one that counted when its file came. */
  from?: { label: string; told?: true; /** Its file name said an older one: it was only compared with this. */ doubt?: true }
  /** What the versions after that one changed and it does not have. `back`: of what it lacks, what another version had taken out, and is there again. */
  lacks?: { known: false; why: string; of?: string } | { known: true; since: string[]; lacks: number; back: number; differs: number; gone: number; unknown: number; pieces: PieceThen[]; moved?: true; cut?: true }
}
/** Pieces that are written by their name: the numbers count all of them. */
export const MOST_PIECES = 40
/** Something was missing, or nobody could tell. */
export const lacksSome = (l: Told['lacks']): boolean => !!l && (!l.known || l.lacks + l.differs + l.gone + l.unknown > 0 || !!l.moved || !!l.cut)

const text = (x: unknown): x is string => typeof x === 'string', count = (x: unknown): number => (typeof x === 'number' && Number.isFinite(x) && x > 0 ? x : 0), list = (x: unknown): unknown[] => (Array.isArray(x) ? x : [])
export function readModel(v: unknown): ModelThen | undefined {
  const m = v as ModelThen | null
  return m && typeof m === 'object' && text(m.t) && text(m.own) && Array.isArray(m.lines) && m.lines.every((l) => !!l && ['name', 'part', 'option'].includes(l.is) && text(l.tag) && text(l.name)) ? { t: m.t, own: m.own, lines: m.lines.map(({ is, tag, name }) => ({ is, tag, name })) } : undefined
}
/** Storage can be old, edited or cut short: what cannot be read is not there, and is never a zero. */
export function readTold(v: unknown): Told | undefined {
  const t = v as Told | null; if (!t || typeof t !== 'object') return undefined
  const out: Told = {}, a = t.touch, l = t.lacks
  if (a && a.known === false && text(a.why)) out.touch = { known: false, why: a.why }
  else if (a && a.known === true && Array.isArray(a.rows)) out.touch = { known: true, rows: a.rows.flatMap((r) => { const side = readModel(r?.side); return side && text(r.side.v) && text(r.c) && count(r.n) && ['stops', 'crosses', 'unlike', 'frees'].includes(r.what) ? [{ what: r.what, c: r.c, n: r.n, side: { ...side, v: r.side.v } }] : [] }), ...(count(a.gone) ? { gone: count(a.gone) } : {}), ...(count(a.finish) ? { finish: count(a.finish) } : {}), ...(a.more ? { more: true as const } : {}), ...(a.whole ? { whole: true as const } : {}), ...(a.unsure === 'part' || a.unsure === 'loose' ? { unsure: a.unsure } : {}) }
  if (t.from && text(t.from.label)) out.from = { label: t.from.label, ...(t.from.doubt ? { doubt: true as const } : t.from.told ? { told: true as const } : {}) }
  if (l && l.known === false && text(l.why)) out.lacks = { known: false, why: l.why, ...(text(l.of) ? { of: l.of } : {}) }
  else if (l && l.known === true) out.lacks = {
    known: true, since: list(l.since).filter(text), lacks: count(l.lacks), back: count(l.back), differs: count(l.differs), gone: count(l.gone), unknown: count(l.unknown),
    pieces: list(l.pieces).flatMap((x) => { const p = x as PieceThen | null; return p && text(p.c) && ['changed', 'added', 'removed'].includes(p.did) && ['lacks', 'differs', 'gone', 'unknown'].includes(p.option) ? [{ ...(text(p.n) && p.n ? { n: p.n } : {}), c: p.c, ...(text(p.z) && p.z ? { z: p.z } : {}), did: p.did, option: p.option }] : [] }),
    ...(l.moved ? { moved: true as const } : {}), ...(l.cut ? { cut: true as const } : {}),
  }
  return Object.keys(out).length ? out : undefined
}
