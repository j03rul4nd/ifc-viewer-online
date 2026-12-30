// Which version an option was drawn from. The order in which files arrive does
// not say it: somebody can open v1, draw for two weeks and send it when v2 is
// already the current one. It is told by its elements: what the versions have
// different from each other, the option has as in one of them. When two are just
// as near, nobody can tell, and it is said.

import type { ModelSnapshot, SnapElement } from '../../compare/types'
import { official, officialOf } from '../projects/lines'
import { streamOf, type Delivery, type Project } from '../projects/model'

/** Each identifier with what its element is, in one number. */
export type Prints = ReadonlyMap<string, string>
/** Over this share of its elements unlike every version, it does not look like any of them. */
const TOO_FAR = 0.5

const print = (s: string): string => {
  let a = 0xdeadbeef, b = 0x41c6ce57
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677) }
  return `${(a >>> 0).toString(36)}.${(b >>> 0).toString(36)}`
}
const sorted = (_: string, v: unknown): unknown => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) : v)
/** `still`: without where it is, for a file that went out from another origin. */
export function printsOf(m: ModelSnapshot, still = false): Prints {
  const out = new Map<string, string>()
  for (const e of m.elements as readonly SnapElement[]) {
    if (!e.globalId) continue
    const g = e.geo, had = out.get(e.globalId), p = print(JSON.stringify([e.ifcClass, e.name, e.storey, e.typeName, g ? (still ? [g.s, g.v] : [g.h, g.s, g.v, g.m]) : null, e.attributes, e.psets], sorted))
    out.set(e.globalId, had ? [had, p].sort().join() : p)
  }
  return out
}

export interface Drawn {
  /** Which of the versions it was made from. Null: two that are not the same are just as near. */
  from: number | null
  /** The last one of the nearest. */
  near: number
  /** The oldest one whose elements it still has: what changed after it has to be looked at. */
  since: number
}
/** Pure. The versions, the first one first. Null when it does not look like any of them. */
export function drawnFrom(versions: readonly Prints[], option: Prints): Drawn | null {
  if (!versions.length || !option.size) return null
  const far = versions.map((v) => { let n = 0; for (const [g, p] of option) if (v.get(g) !== p) n++; for (const g of v.keys()) if (!option.has(g)) n++; return n })
  const least = Math.min(...far), near = far.flatMap((n, i) => (n === least ? [i] : [])), last = near[near.length - 1]
  let like = 0; for (const [g, p] of option) if (versions[last].get(g) === p) like++
  if (like < option.size * TOO_FAR) return null
  const same = (a: Prints, b: Prints): boolean => a.size === b.size && [...a].every(([g, p]) => b.get(g) === p)
  const from = near.every((i) => same(versions[i], versions[last])) ? last : null
  // An element that is there as an older version had it, and as no later one does. One that is not there says nothing: an option takes things out too.
  let since = from ?? near[0]
  for (const [g, p] of option) { let k = versions.length - 1; while (k >= 0 && versions[k].get(g) !== p) k--; if (k >= 0 && k < since) since = k }
  return { from, near: last, since }
}

export interface Origin { from?: Delivery; /** The one it looks most like, among the ones that are here: it may not be the one it was made from. */ near?: Delivery; since?: Delivery; /** Versions whose model is not here: it may be one of them. */ unread: Delivery[]; /** Right before the one it looks like there was another, which was deleted: it may be that one. */ hole?: true }
const nth = (d: Delivery | undefined): number => Number(/^v(\d+)$/.exec(d?.label ?? '')?.[1] ?? 0)
/** One model at a time. `upTo`: only the versions that had arrived before this one. */
export async function originOf(p: Project, stream: string, option: ModelSnapshot | null, o: { read: (d: Delivery) => Promise<ModelSnapshot | null>; upTo?: string; signal?: AbortSignal }): Promise<Origin> {
  const at = o.upTo ? p.deliveries.findIndex((d) => d.id === o.upTo) : -1, list = at < 0 ? p.deliveries : p.deliveries.slice(0, at)
  const chain = official({ deliveries: list }).filter((d) => streamOf(d) === officialOf(stream)), here: Delivery[] = [], near: Prints[] = [], still: Prints[] = [], unread: Delivery[] = []
  if (!option || !chain.length) return { unread: chain }
  for (const d of chain) {
    const m = await o.read(d)
    if (o.signal?.aborted) return { unread: chain }
    if (m) { here.push(d); near.push(printsOf(m)); still.push(printsOf(m, true)) } else unread.push(d)
    await new Promise((r) => { setTimeout(r, 0) })
  }
  const got = drawnFrom(near, printsOf(option)) ?? drawnFrom(still, printsOf(option, true))
  if (!got) return { unread }
  const hole = (i: number): boolean => nth(here[i]) - nth(chain[chain.indexOf(here[i]) - 1]) > 1
  return { ...(got.from !== null && !unread.length && !hole(got.from) ? { from: here[got.from] } : {}), near: here[got.near], since: here[got.since], unread, ...(hole(got.since) ? { hole: true as const } : {}) }
}
