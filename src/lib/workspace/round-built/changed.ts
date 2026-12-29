// ─── What is built, and this version changes ─────────────────────────────────
// Pure. Each version in which something was said to be built is compared with the
// one being looked at, and not with the one just before: what moved in v2 and
// stayed in v3 is still in another place than where it was built.

import type { GeoDelta } from '../../compare/revision-types'
import type { Elements } from '../round/elements'
import type { CompareFailure, RoundElement } from '../round/types'
import type { ProblemPrint } from '../decide/types'
import type { Piece } from './pieces'
import { builtOf, isBuilt, type BuiltLine, type BuiltOne } from './said'

/** The rule its question is kept with in the log of decisions. No check has it. */
export const BUILT_CHANGED = 'BUILT_CHANGED'
/** Less than this is not a move that anybody can see on a site. Metres. */
export const MOVED_M = 0.01

export type BuiltKind = 'gone' | 'moved' | 'shape' | 'type'
export interface BuiltChange { el: RoundElement; kind: BuiltKind; delta?: GeoDelta; built: BuiltOne }
export interface BuiltCheck {
  /** By version it was said on: metres that the whole model has moved since, already taken off. */
  shift: Map<string, NonNullable<Elements['model']['originShift']>>
  /** What counts today of each piece, by its id in the version being looked at. */
  of: Map<string, BuiltOne>
  /** Built, and the version has it out, in another place or with another shape. The clearest first. */
  changed: BuiltChange[]
  /** Built, and only what is written of it is another. */
  data: BuiltChange['el'][]
  /** Built and as it was. */
  same: number
  /** Said once, and nobody can find them in this version. */
  lost: BuiltOne[]
  /** Versions that could not be compared: nobody can say if what was built then has changed. `n`: pieces. */
  blind: Array<{ d: string; n: number; why: Exclude<CompareFailure, null> | 'version-gone'; /** They are here, by their identifier, and they count: what nobody can say is if they have changed. */ found?: true }>
  /** Built before the whole model was moved, and by how much, in metres. What stands did not go with it. */
  whole: { n: number; by: number } | null
  /** Built, and this version does not have them: they still stand, and nobody would find them in its list. As they were called. */
  away?: Away[]
  /** What the ones of `lost` and of `blind` were called, when it is known. */
  names?: string[]
}
export interface Away extends Piece { floor: string }

/** A version something was said on, already compared with the one of now. `els` null: it is the very same one. */
export interface Against { els: Elements | null; why?: BuiltCheck['blind'][number]['why']; /** The version it was said on was deleted: the identifiers of this one, which is all there is to look for them by. */ only?: ReadonlySet<string>; /** Which piece is which is known, and not if it has changed. */ unsure?: true; /** Metres that the whole model had already moved before `els` begins. */ moved?: [number, number, number] }

const ORDER: readonly BuiltKind[] = ['gone', 'moved', 'shape', 'type']

export function builtCheck(lines: readonly BuiltLine[], against: ReadonlyMap<string, Against>): BuiltCheck {
  const blindOf = (d: string): BuiltCheck['blind'][number]['why'] | null => { const a = against.get(d); return !a ? 'version-gone' : a.why ?? a.els?.model.failure ?? null }
  const blind = new Map<string, BuiltCheck['blind'][number]>()
  // What is gone keeps the id it had: two versions said it with the same one.
  const { of, lost: away } = builtOf(lines, (d, g) => {
    if (blindOf(d)) return null
    const els = against.get(d)!.els
    const only = against.get(d)!.only; if (only) return only.has(g) ? g : null
    if (!els) return g
    const x = els.now(g)
    return x.at === 'here' ? x.ids[0] : x.at === 'gone' ? g : null
  })
  const lost: BuiltOne[] = []
  for (const o of away) {
    const why = blindOf(o.d)
    if (!isBuilt(o)) continue
    if (!why) { lost.push(o); continue }
    const b = blind.get(o.d); if (b) b.n++; else blind.set(o.d, { d: o.d, n: 1, why })
  }
  const listed = new Map([...against].map(([d, a]) => [d, new Map((a.els?.model.changes ?? []).map((c) => [c.el.g, c]))]))
  const changed: BuiltChange[] = [], data: RoundElement[] = []
  const found: typeof blind = new Map()
  let same = 0
  for (const [g, o] of of) {
    if (!isBuilt(o)) continue
    const { els, only, unsure } = against.get(o.d)!
    if (only || unsure) { const b = found.get(o.d); if (b) b.n++; else found.set(o.d, { d: o.d, n: 1, why: 'version-gone', found: true }); continue }
    if (!els) { same++; continue }
    const c = listed.get(o.d)!.get(g), kind = els.now(o.g).at === 'gone' ? 'removed' : c?.kind ?? els.kindOf(g)
    // Of the thousands that change, the list keeps some: the rest is said without its measure.
    const el = c?.el ?? els.describe(g, kind === 'removed' ? o.g : null, { c: '' }, '')
    const put = (k: BuiltKind): void => { changed.push({ el, kind: k, ...(c?.delta ? { delta: c.delta } : {}), built: o }) }
    if (kind === 'removed') put('gone')
    else if (kind === 'reshaped') put('shape')
    else if (kind === 'moved') { if ((c?.delta?.moveDistance ?? 1) < MOVED_M) same++; else put('moved') }
    else if (kind === 'type_changed') put('type')
    else if (kind === 'properties_changed' || kind === 'relations_changed') data.push(el)
    else same++
  }
  const far = (x: BuiltChange): number => x.delta?.moveDistance ?? 0
  changed.sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || far(b) - far(a) || (a.el.g < b.el.g ? -1 : 1))
  const shift: BuiltCheck['shift'] = new Map([...against].flatMap(([d, a]) => { const s = a.els?.model.originShift, m = a.moved; return s && m ? [[d, [s[0] + m[0], s[1] + m[1], s[2] + m[2]] as [number, number, number]] as const] : s || m ? [[d, (s ?? m)!] as const] : [] }))
  const went = [...of.values()].flatMap((o) => { const s = isBuilt(o) ? shift.get(o.d) : undefined, by = s ? Math.hypot(...s) : 0; return by >= MOVED_M ? [by] : [] }), whole = went.length ? { n: went.length, by: went.reduce((a, b) => Math.max(a, b)) } : null
  return { shift, of, changed, data, same, lost, blind: [...blind.values(), ...found.values()], whole }
}

const cm = (n: number): string => (Math.round(n * 100) / 100 + 0).toFixed(2)
/**
 * How it differs from what was built, to be kept with what is decided: the same
 * words, the same thing; if it moves again, others. For the screen, `BuiltChange`.
 */
export function printOfBuilt(x: BuiltChange): ProblemPrint {
  const { delta: d, el } = x, move = d?.move && x.kind !== 'gone' ? ` ${d.move.map(cm).join(' ')} m` : '', size = x.kind === 'shape' && d?.sizeAfter ? ` ${d.sizeAfter.map(cm).join(' x ')} m` : ''
  return { k: 'problem', rule: BUILT_CHANGED, key: `${BUILT_CHANGED}|${el.g}`, g: el.g, n: el.n, c: el.c, m: `${x.kind}${move}${size}` }
}
