// ─── The photos that tell a few days ─────────────────────────────────────────
// Pure. One for each place, and first the ones that have another of before to go
// beside: that is what shows that something moved. A person takes off the rest.

import { saidOf, whenOf } from '../../evidence/facts'
import type { Proof } from '../../evidence/types'
import { floorOfPhoto, type Memory } from './data'
import type { Between } from './between'
import { pairsOf } from './pairs'

export interface Shot { id: string; day: string; floor: string; note: string; /** The last one of before from the same place. */ before?: { id: string; day: string } }
export const MOST_SHOTS = 8

/** `far`: the ones taken somewhere else. They are not of this building, and they are told apart. */
export function shotsOf(m: Memory, b: Between, far: ReadonlySet<string> = new Set()): { shots: Shot[]; /** Photos of those days that are not here. */ rest: number; far: number } {
  const every = b.things.flatMap((t) => (t.kind === 'photo' ? [t.p] : [])), mine = every.filter((p) => !far.has(p.id)), all = (m.proofs ?? []).filter((p) => !far.has(p.id)), dayOf = (p: Proof): string => whenOf(p)?.value.slice(0, 10) ?? ''
  const floor = (p: Proof): string => floorOfPhoto(m, p)?.name ?? '', noteOf = (p: Proof): string => saidOf(p, 'note')?.value.trim() ?? ''
  const cards = mine.map((p) => {
    const day = dayOf(p), pairs = pairsOf(p, all, m), old = pairs.filter((x) => x.day < b.from).pop() ?? pairs.filter((x) => x.day < day).pop()
    return { p, day, floor: floor(p), note: noteOf(p), same: new Set(pairs.map((x) => x.p.id)), old }
  }).sort((x, y) => Number(!!y.old) - Number(!!x.old) || Number(!!y.note) - Number(!!x.note) || (x.day > y.day ? -1 : x.day < y.day ? 1 : x.p.id < y.p.id ? -1 : 1))
  const out: typeof cards = [], used = new Set<string>()
  // First one of each floor, and with room left the others.
  for (const pass of [1, 2]) for (const c of cards) {
    if (out.length >= MOST_SHOTS || out.includes(c) || used.has(c.p.id) || [...c.same].some((id) => out.some((x) => x.p.id === id))) continue
    if (pass === 1 && !c.old && out.some((x) => x.floor === c.floor)) continue
    out.push(c); if (c.old) used.add(c.old.p.id)
  }
  const shown = new Set(out.flatMap((c) => [c.p.id, ...(c.old ? [c.old.p.id] : [])]))
  return {
    shots: out.sort((x, y) => x.floor.localeCompare(y.floor, undefined, { numeric: true }) || (x.day < y.day ? -1 : 1)).map((c) => ({ id: c.p.id, day: c.day, floor: c.floor, note: c.note, ...(c.old ? { before: { id: c.old.p.id, day: c.old.day } } : {}) })),
    rest: mine.filter((p) => !shown.has(p.id)).length, far: every.length - mine.length,
  }
}
