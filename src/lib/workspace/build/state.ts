// ─── How each piece is on a day ───────────────────────────────────────────────
// The handle asks this sixty times a second, with tens of thousands of pieces:
// numbers in a row, and only what changes goes to the 3D. Pure.

import { weekOf, type Day } from './days'
import { OPEN_END, type Build, type Piece } from './pieces'

export const NOT_YET = 0, GOING = 1, DONE = 2, /** Being taken down. */ TAKING = 3, GONE = 4
export type State = 0 | 1 | 2 | 3 | 4

export function stateOf(p: Pick<Piece, 'b0' | 'b1' | 'd0' | 'd1' | 'stood'>, day: Day): State {
  // Taken down, and put up again later.
  const again = p.d0 >= 0 && p.b0 > p.d1
  if (p.d0 >= 0 && day >= p.d0 && !(again && day >= p.b0)) return day <= p.d1 ? TAKING : GONE
  if (again && day < p.d0) return DONE
  if (p.b0 < 0) return DONE
  return day < p.b0 ? (p.stood ? DONE : NOT_YET) : day <= p.b1 ? GOING : DONE
}

export interface Counts { not: number; going: number; done: number; taking: number; gone: number }
export function countsOf(states: ArrayLike<number>): Counts {
  const n = [0, 0, 0, 0, 0]; for (let i = 0; i < states.length; i++) n[states[i]]++
  return { not: n[0], going: n[1], done: n[2], taking: n[3], gone: n[4] }
}

/** The state of each piece on the day of the last call, and the ones that have changed since the one before. */
export class Sweep {
  readonly states: Uint8Array; private fresh = true
  constructor(private readonly pieces: readonly Piece[]) { this.states = new Uint8Array(pieces.length) }
  /** By the state they have now: places in `pieces`. */
  to(day: Day): [number[], number[], number[], number[], number[]] {
    const out: [number[], number[], number[], number[], number[]] = [[], [], [], [], []], { pieces, states } = this
    for (let i = 0; i < pieces.length; i++) { const s = stateOf(pieces[i], day); if (this.fresh || s !== states[i]) { states[i] = s; out[s].push(i) } }
    this.fresh = false
    return out
  }
}

export interface Week { /** Its Monday. */ at: Day; going: number }
/** How many pieces are being worked on in each week, from the first to the last. */
export function weeksOf(b: Build): Week[] {
  if (b.first > b.last) return []
  const from = weekOf(b.first), n = (weekOf(b.last) - from) / 7 + 1, up = new Int32Array(n + 1)
  const put = (s: Day, e: Day): void => { const i = Math.max(0, (weekOf(s) - from) / 7), k = Math.min(n - 1, (weekOf(Math.min(e, b.last)) - from) / 7); if (k >= i) { up[i]++; up[k + 1]-- } }
  for (const p of b.pieces) {
    if (p.b0 >= 0 && p.d0 >= 0 && weekOf(p.d0) <= weekOf(Math.min(p.b1, b.last)) && weekOf(p.b0) <= weekOf(p.d1)) put(Math.min(p.b0, p.d0), Math.max(p.b1, p.d1))
    else { if (p.b0 >= 0) put(p.b0, p.b1); if (p.d0 >= 0) put(p.d0, p.d1) }
  }
  let sum = 0
  return Array.from({ length: n }, (_, i) => ({ at: from + i * 7, going: (sum += up[i]) }))
}

/** What begins and what ends in some days, both of them included: places in `pieces`. */
export function between(b: Build, from: Day, to: Day): { begins: number[]; ends: number[]; down: number[] } {
  const inside = (d: Day): boolean => d >= from && d <= to, out = { begins: [] as number[], ends: [] as number[], down: [] as number[] }
  for (const [i, p] of b.pieces.entries()) { if (p.b0 >= 0 && inside(p.b0)) out.begins.push(i); if (p.b1 >= 0 && p.b1 < OPEN_END && inside(p.b1)) out.ends.push(i); if (p.d0 >= 0 && inside(p.d0)) out.down.push(i) }
  return out
}

/** In the place of the first day: nothing says when. */
export const UNSAID = 2e9
/** It is there, whole, and does not go with the days; and it is not seen at all. */
export const STILL = 1.6e9, AWAY = 1.2e9
/** The days of some things as the 3D takes them (lib/build/look): four numbers from `base`, −1 the ones there are not. */
export function packed(pieces: readonly Piece[], order: readonly number[], base: Day): Float32Array {
  const out = new Float32Array(order.length * 4).fill(UNSAID), at = (d: Day): number => (d < 0 ? -1 : d - base), by = new Map(pieces.map((p) => [p.t, p]))
  for (const [i, t] of order.entries()) { const p = by.get(t); if (p) { out[i * 4] = at(p.b0) + (p.stood && p.b0 >= 0 ? 0.5 : 0); out[i * 4 + 1] = at(p.b1); out[i * 4 + 2] = at(p.d0); out[i * 4 + 3] = at(p.d1) } }
  return out
}
