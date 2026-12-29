// ─── From the names of the records to the levels, and back ───────────────────
// Pure. On the page a floor is the id of its level; on the disk it is the name
// that the code of before reads, with the id beside it. What nobody touched goes
// back as it was: no saved record is written again.

import type { Levels } from './levels'
import type { Proof, Said, SiteMap } from './types'

type Resolve = Levels['resolve']
const at = (resolve: Resolve, text: string, level?: string): string => { const k = resolve({ text, level }); return k === 'two' ? text : k }

/** Every old name that a record has, also the ones that were undone; and the ones that count now, by their level when they have it. */
export function usedTexts(proofs: ReadonlyArray<Pick<Proof, 'said'>>, map: SiteMap | null): { all: Set<string>; live: Set<string> } {
  const all = new Set<string>(), live = new Set<string>(), add = (text: string, level: string | undefined, now: boolean): void => { all.add(text); if (now) live.add(level ?? text) }
  // Of each photo the last one counts: one that was corrected does not hold the floor of before.
  for (const p of proofs) { const last = (what: string): Said | undefined => p.said.filter((s) => s.what === what && !s.undone).pop(), floor = last('storey'), walk = last('walk'); for (const s of p.said) { if (s.what === 'storey') add(s.value, s.level, s === floor); else if (s.what === 'walk' && s.value?.storey) add(s.value.storey, s.value.level, s === walk) } }
  for (const x of [...(map?.over ?? []), ...(map?.zones ?? [])]) add(x.storey, x.level, true)
  return { all, live }
}

export function proofIn(p: Proof, resolve: Resolve): Proof {
  if (!p.said.some((s) => s.what === 'storey' || s.what === 'walk')) return p
  return { ...p, said: p.said.map((s): Said => (s.what === 'storey' ? { ...s, value: at(resolve, s.value, s.level) } : s.what === 'walk' && s.value ? { ...s, value: { ...s.value, storey: at(resolve, s.value.storey, s.value.level) } } : s)) }
}
export const mapIn = (m: SiteMap, resolve: Resolve): SiteMap => ({ ...m, ...(m.over ? { over: m.over.map((o) => ({ ...o, storey: at(resolve, o.storey, o.level) })) } : {}), ...(m.zones ? { zones: m.zones.map((z) => ({ ...z, storey: at(resolve, z.storey, z.level) })) } : {}) })

/** What is going to be said, for the disk. `text`: the old name of a level, or null when it is not one. */
export function saidOut<T extends { what: string; value: unknown }>(s: T, text: (level: string) => string | null): T {
  if (s.what === 'storey') { const n = text(s.value as string); return n === null ? s : { ...s, value: n, level: s.value } }
  if (s.what === 'walk') { const v = s.value as { storey: string }, n = text(v.storey); return n === null ? s : { ...s, value: { ...v, storey: n, level: v.storey } } }
  return s
}
/** `was`: the map as it is on the disk. */
export function mapOut(was: SiteMap, next: Partial<SiteMap>, resolve: Resolve, text: (level: string) => string | null): Partial<SiteMap> {
  const back = <T extends { id: string; storey: string; level?: string }>(l: T[], old: readonly T[] | undefined): T[] => l.map((x) => {
    const o = old?.find((y) => y.id === x.id)
    if (o && at(resolve, o.storey, o.level) === x.storey) { const { level: _l, ...rest } = x; return { ...rest, storey: o.storey, ...(o.level ? { level: o.level } : {}) } as T }
    const n = text(x.storey); return n === null ? x : { ...x, storey: n, level: x.storey }
  })
  return { ...next, ...(next.over ? { over: back(next.over, was.over) } : {}), ...(next.zones ? { zones: back(next.zones, was.zones) } : {}) }
}
