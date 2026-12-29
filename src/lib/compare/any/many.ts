// ─── Several versions of a model, all at once ────────────────────────────────
// One row for each piece, one letter for each version: the same letter, the same
// piece. Each two versions are compared by themselves with the engine of the
// rounds, so what is said from the first to the last is of those two files and
// is never the sum of the steps: a column that goes 3 mm each week is the same
// from one to the next and is not where it began. Pure. docs/SEVERAL_AT_ONCE.md.

import { isPiece } from '../../workspace/round/parts'
import type { ModelComparison, RoundChange } from '../../workspace/round/types'
import type { ChangeKind } from '../revision-types'
import type { ModelSnapshot, SnapElement } from '../types'
import type { Pair } from './chain'

export const MOST_AT_ONCE = 4
/** Not there · not known · its model is not in that version. */
export const AWAY = '-', DARK = '?', NO_MODEL = '.'

export interface ManyRow {
  key: string
  /** Its GlobalId in each version; null: it is not there. */
  ids: Array<string | null>
  /** As it is in the last version that has it. */
  el: { n: string; c: string; storey?: string }
  /** A letter for each version. */
  mark: string
  /** Nothing from one version to the next, and yet it is not where it began. */
  little?: true
  /** It is built. The others are the frame: rooms, storeys, openings. */
  piece: boolean
}
export interface ManyLeft {
  /** The same in all that can be looked at, without a shape that can be measured: it is not said that they are the same. */
  shapeless: ManyRow[]
  /** Two versions could not say what became of it. */
  unknown: ManyRow[]
  /** Without an identifier, or with one that is repeated: at most in one version. */
  noId: number
  /** Lines of the files that could not be read. */
  unreadable: number
  /** Same size, drawn in another way. */
  redrawn: number
}
export interface Many {
  n: number
  /** Pieces in all, and the ones that are the same in every version. */
  all: number; same: number
  /** The pieces of each version. */
  each: number[]
  /** Those that are not, pieces first. */
  rows: ManyRow[]
  left: ManyLeft
  pair(i: number, j: number): Pair | null
  /** Two that are not versions of one model: nothing is counted. */
  apart: Array<[number, number]>
  /** Any piece, also one that is the same in all. */
  row(version: number, id: string): ManyRow | null
}

/** Compares `i` with `j`, i < j. `known`: identifiers that the versions in between follow. */
export type PairMaker = (i: number, j: number, known: ReadonlyMap<string, string>) => Pair

const measured = (e: SnapElement | undefined): boolean => !!e?.geo?.s && e.geo.v != null
/** Without a shape of their own, and that is no doubt. */
const FRAME = /^IFC(PROJECT|SITE|BUILDING|BUILDINGSTOREY|FACILITY|FACILITYPART.*|BRIDGE|BRIDGEPART|ROAD|ROADPART|RAILWAY|RAILWAYPART|MARINEFACILITY|MARINEPART|ZONE|OPENINGELEMENT|OPENINGSTANDARDCASE|(DISTRIBUTION)?PORT|ANNOTATION|GRID)$/i
/** Not a row: the frame that every version has, and the holes, that are seen in the wall they cut. */
const SKIP = /^IFC(PROJECT|SITE|BUILDING|OPENINGELEMENT|OPENINGSTANDARDCASE|(DISTRIBUTION)?PORT|GRID|ANNOTATION)$/i

/** Two of the versions in this order, the nearer ones first: what they say of new identifiers serves the ones that are farther. */
export function pairsOf(n: number): Array<[number, number]> {
  const out: Array<[number, number]> = []
  for (let gap = 1; gap < n; gap++) for (let i = 0; i + gap < n; i++) out.push([i, i + gap])
  return out
}

/** `same[i]` is a version that is the same file as i: two of them have nothing to be compared. A step for each pair, so that whoever calls can let the page breathe. */
export function* manySteps(models: readonly ModelSnapshot[], make: PairMaker, sameFile: (i: number, j: number) => boolean = () => false): Generator<[done: number, of: number], Many> {
  const n = models.length, pairs = new Map<string, Pair>(), order = pairsOf(n), at = (i: number, j: number): Pair | null => pairs.get(`${i}-${j}`) ?? null
  const next: Array<Map<string, string>> = []
  for (const [k, [i, j]] of order.entries()) {
    yield [k, order.length]
    const known = new Map<string, string>()
    // What the steps say of an identifier that was made again. Only that: whether it changed is asked of the two files.
    if (j - i > 1) for (const e of models[i].elements) {
      let g: string | undefined = e.globalId ?? undefined
      const from = g
      for (let s = i; g && s < j; s++) g = next[s].get(g)
      if (from && g && g !== from) known.set(from, g)
    }
    const p = make(i, j, known)
    pairs.set(`${i}-${j}`, p)
    if (j - i === 1) next[i] = new Map(models[i].elements.flatMap((e) => { const x = e.globalId ? p.now(e.globalId) : null; return x?.at === 'here' && x.ids.length === 1 ? [[e.globalId!, x.ids[0]] as const] : [] }))
  }
  return tableOf(models, at, order, sameFile)
}
export function manyOf(models: readonly ModelSnapshot[], make: PairMaker, sameFile?: (i: number, j: number) => boolean): Many {
  const g = manySteps(models, make, sameFile)
  for (;;) { const r = g.next(); if (r.done) return r.value }
}

function tableOf(models: readonly ModelSnapshot[], at: (i: number, j: number) => Pair | null, order: ReadonlyArray<[number, number]>, sameFile: (i: number, j: number) => boolean): Many {
  const n = models.length, apart = order.filter(([i, j]) => at(i, j)?.model.failure)
  const left: ManyLeft = { shapeless: [], unknown: [], noId: 0, unreadable: 0, redrawn: 0 }
  // ── Which one is which ─────────────────────────────────────────────────────
  const by: Array<Map<string, SnapElement>> = [], rows: Array<Array<string | null>> = [], where: Array<Map<string, number>> = [], wholes: Array<Set<number>> = []
  for (let v = 0; v < n; v++) {
    const m = new Map<string, SnapElement>(), twice = new Set<string>()
    let lost = 0
    for (const e of models[v].elements) {
      if (SKIP.test(e.ifcClass)) continue
      if (!e.globalId) { lost++; continue }
      if (m.has(e.globalId)) twice.add(e.globalId)
      m.set(e.globalId, e)
    }
    for (const g of twice) m.delete(g)
    left.noId = Math.max(left.noId, lost + twice.size); left.unreadable = Math.max(left.unreadable, models[v].unreadable)
    by.push(m); where.push(new Map())
    wholes.push(new Set(models[v].elements.flatMap((e) => (e.partOf ?? []).filter((p) => p.relation === 'IFCRELAGGREGATES').map((p) => p.parentExpressId))))
    // From the version before, and only for who is not in it, from the ones before that one: a piece that came back.
    let rest = [...m.keys()]
    for (let w = v - 1; w >= 0 && rest.length; w--) {
      const p = at(w, v), still: string[] = []
      if (!p || p.model.failure) continue
      for (const h of rest) {
        const x = p.was(h), r = x.at === 'was' ? where[w].get(x.ids[0]) : undefined
        // Its row has another one of this version already: each piece is in one row only.
        if (r === undefined || rows[r][v] !== null) { still.push(h); continue }
        rows[r][v] = h; where[v].set(h, r)
      }
      rest = still
    }
    for (const h of rest) { const r: Array<string | null> = new Array(n).fill(null); r[v] = h; where[v].set(h, rows.length); rows.push(r) }
  }
  // ── And whether it is the same ─────────────────────────────────────────────
  type Eq = 'same' | 'other' | 'shape' | 'dark'
  const eq = (ids: ReadonlyArray<string | null>, i: number, j: number): Eq => {
    const a = ids[i], b = ids[j]
    if (a === null && b === null) return 'same'
    if (sameFile(i, j)) return 'same'
    const p = at(i, j)
    if (!p || p.model.failure) return 'dark'
    if (b === null) return p.now(a!).at === 'gone' ? 'other' : 'dark'
    if (a === null) return p.was(b).at === 'added' ? 'other' : 'dark'
    const x = p.now(a)
    // These two files alone do not say that they are the same one, and the ones in between do.
    if (x.at !== 'here' || !x.ids.includes(b)) return x.at === 'gone' ? 'other' : 'dark'
    const k = p.kindOf(b)
    if (k && k !== 'unchanged') return 'other'
    const e = by[i].get(a), h = by[j].get(b)
    if (FRAME.test(e?.ifcClass ?? '') || (measured(e) && measured(h))) return 'same'
    return e && h && !e.geo && !h.geo && wholes[i].has(e.expressId) ? 'same' : 'shape'
  }
  const out: ManyRow[] = [], each = new Array<number>(n).fill(0)
  let all = 0, same = 0
  for (const ids of rows) {
    const last = ids.reduce((l, g, v) => (g === null ? l : v), 0), e = by[last].get(ids[last]!)!, piece = isPiece(e.ifcClass)
    if (piece) { all++; ids.forEach((g, v) => { if (g !== null) each[v]++ }) }
    const is = new Map(order.map(([i, j]) => [`${i}-${j}`, eq(ids, i, j)] as const)), says = [...is.values()], get = (i: number, j: number): Eq => (i === j ? 'same' : is.get(i < j ? `${i}-${j}` : `${j}-${i}`)!)
    if (says.every((x) => x === 'same')) { if (piece) same++; continue }
    const first: number[] = [], letters = ids.map((g, v): string => {
      if (g === null) return AWAY
      const k = first.findIndex((w) => get(w, v) === 'same')
      if (k >= 0) return LETTERS[k]
      // Nobody can say that it is another one either.
      if (ids.some((x, w) => w < v && x !== null && ['shape', 'dark'].includes(get(w, v)))) return DARK
      first.push(v); return LETTERS[first.length - 1]
    })
    const row: ManyRow = { key: `${last}:${ids[last]}`, ids, el: { n: e.name ?? '', c: e.ifcClass, ...(e.storey ? { storey: e.storey } : {}) }, mark: letters.join(''), piece }
    if (order.some(([i, j]) => { const x = get(i, j); return (x === 'same' && letters[i] !== letters[j]) || (x === 'other' && letters[i] === letters[j] && letters[i] !== DARK) })) row.little = true
    if (says.includes('other')) out.push(row)
    else if (piece) (says.includes('dark') ? left.unknown : left.shapeless).push(row)
  }
  left.redrawn = order.reduce((m, [i, j]) => (j - i === 1 ? Math.max(m, at(i, j)?.model.notCompared.meshOnly ?? 0) : m), 0)
  const rowAt = new Map([...out, ...left.shapeless, ...left.unknown].map((r) => [r.ids, r]))
  return {
    n, all, same, each, rows: out.sort((a, b) => Number(b.piece) - Number(a.piece)), left, apart, pair: at,
    row: (v, id) => {
      const r = where[v]?.get(id), ids = r === undefined ? null : rows[r]
      if (!ids) return null
      const last = ids.reduce((l, g, w) => (g === null ? l : w), 0), e = by[last].get(ids[last]!)!
      return rowAt.get(ids) ?? { key: `${last}:${ids[last]}`, ids, el: { n: e.name ?? '', c: e.ifcClass, ...(e.storey ? { storey: e.storey } : {}) }, mark: 'A'.repeat(n), piece: isPiece(e.ifcClass) }
    },
  }
}
const LETTERS = 'ABCDEFGH'

// ── What a row of letters means, in a word ───────────────────────────────────

export type Way = 'little' | 'dark' | 'new' | 'gone' | 'only' | 'missing' | 'other' | 'changes' | 'each' | 'several'
  /** It came later and changed after; it changed and went. `at`: first the one and then the other, in order. */
  | 'born' | 'ended'
/** `at`: the versions that it speaks of, from 0. */
export interface Told { way: Way; at: number[]; /** Afterwards it does not change any more. */ stays?: true }
export function told(r: Pick<ManyRow, 'mark' | 'little'>): Told {
  // The versions where its model was not there yet say nothing of the piece.
  const l = [...r.mark].flatMap((c, v) => (c === NO_MODEL ? [] : [{ c, v }])), n = l.length
  if (l.some((x) => x.c === DARK)) return { way: 'dark', at: l.flatMap((x) => (x.c === DARK ? [x.v] : [])) }
  if (r.little) return { way: 'little', at: [] }
  const turns = l.flatMap((x, k) => (k && x.c !== l[k - 1].c ? [k] : [])), at = turns.map((k) => l[k].v), there = l.filter((x) => x.c !== AWAY)
  // Of a last version that could not be read nobody knows that it stayed so.
  const stays = turns.length === 1 && turns[0] < n - 1 && !r.mark.endsWith(NO_MODEL) ? { stays: true as const } : {}
  if (there.length === 1 && n > 2) return { way: l[n - 1].c !== AWAY ? 'new' : l[0].c !== AWAY ? 'gone' : 'only', at: l[0].c !== AWAY ? at : [there[0].v] }
  if (turns.length === 1) return { way: l[0].c === AWAY ? 'new' : l[n - 1].c === AWAY ? 'gone' : 'changes', at, ...stays }
  if (turns.length === 2 && l[0].c === l[n - 1].c) { const mid = l.slice(turns[0], turns[1]); return { way: mid[0].c === AWAY ? 'missing' : l[0].c === AWAY ? 'only' : 'other', at: mid.map((x) => x.v) } }
  // To appear is not to change, and to go is not either.
  const whole = there.length === there[there.length - 1].v - there[0].v + 1
  if (whole && l[0].c === AWAY) return l[n - 1].c === AWAY ? { way: 'only', at: there.map((x) => x.v) } : { way: 'born', at }
  if (whole && l[n - 1].c === AWAY) return { way: 'ended', at }
  return turns.length === n - 1 && there.length === n && new Set(there.map((x) => x.c)).size === n ? { way: 'each', at } : { way: 'several', at }
}

export interface Pattern extends Told { key: string; mark: string; rows: ManyRow[] }
/** The rows that go the same way, the most of them first. */
export function patternsOf(rows: readonly ManyRow[]): Pattern[] {
  const by = new Map<string, ManyRow[]>()
  for (const r of rows) { const k = r.little ? 'little' : r.mark, l = by.get(k); if (l) l.push(r); else by.set(k, [r]) }
  return [...by].map(([key, l]) => ({ key, mark: l[0].mark, rows: l, ...told(l[0]) })).sort((a, b) => b.rows.length - a.rows.length || (a.key < b.key ? -1 : 1))
}

// ── One version against another ──────────────────────────────────────────────

export type Cell =
  | { is: 'base' } | { is: 'same' } | { is: 'away' } | { is: 'no-model' }
  /** It is there, and nobody could measure it, or say if it is the same one. */
  | { is: 'dark'; why: 'shape' | 'unknown' }
  | { is: 'new' } | { is: 'gone' }
  /** `change`: absent when there were too many to keep their detail. */
  | { is: 'other'; kind: ChangeKind; change?: RoundChange }
/** Against which: the first, the one before, or one that is chosen. */
export type Against = 'first' | 'before' | number
export const baseOf = (against: Against, v: number): number => (against === 'before' ? Math.max(0, v - 1) : against === 'first' ? 0 : against)

const index = new WeakMap<ModelComparison, Map<string, RoundChange>>()
const changeOf = (p: Pair, id: string): RoundChange | undefined => {
  let m = index.get(p.model)
  if (!m) { m = new Map(p.model.changes.map((c) => [c.el.g, c])); index.set(p.model, m) }
  return m.get(id)
}
/** `reversed`: the same two compared the other way round, for a version that goes before the one it is measured against. */
export function cellOf(m: Many, r: ManyRow, v: number, against: Against, reversed?: (i: number, j: number) => Pair | null): Cell {
  const b = baseOf(against, v), g = r.ids[v], was = r.ids[b]
  if (r.mark[v] === NO_MODEL) return { is: 'no-model' }
  if (b === v) return g === null ? { is: 'away' } : { is: 'base' }
  if (g === null && was === null) return { is: 'away' }
  const p = b < v ? m.pair(b, v) : reversed?.(b, v) ?? m.pair(v, b)
  if (!p || p.model.failure) return { is: 'dark', why: 'unknown' }
  const back = b > v && !reversed
  if (g === null) return (back ? p.was(was!).at === 'added' : p.now(was!).at === 'gone') ? { is: 'gone' } : { is: 'dark', why: 'unknown' }
  if (was === null) return (back ? p.now(g).at === 'gone' : p.was(g).at === 'added') ? { is: 'new' } : { is: 'dark', why: 'unknown' }
  const id = back ? was : g, k = p.kindOf(id)
  if (k && k !== 'unchanged') return { is: 'other', kind: k, ...((c) => (c && !back ? { change: c } : {}))(changeOf(p, id)) }
  // The table already asked it of the two files.
  return r.mark[v] === DARK || r.mark[b] === DARK ? { is: 'dark', why: 'shape' } : { is: 'same' }
}

/** The versions that have it as it is in `v`, this one with them. */
export const alikeOf = (r: Pick<ManyRow, 'mark'>, v: number): number[] => [...r.mark].flatMap((c, w) => (c === r.mark[v] && (c !== DARK || w === v) ? [w] : []))
