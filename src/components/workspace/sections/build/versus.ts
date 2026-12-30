// What the days in sight are compared with, and the ink of each piece then.

import { daysOf, type Against } from '../../../../lib/workspace/build/against'
import type { Build } from '../../../../lib/workspace/build/pieces'
import type { Job } from '../../../../lib/workspace/build/join'
import type { BuildFile } from '../../../../lib/workspace/build/types'
import { CHOSEN_INK, EARLIER_INK, LATER_INK } from './inks'

export interface Versus {
  /** What it is called: "the plan", a schedule, a version. */
  name: string
  a: Against
  there: Build
  /** All of it as the other one says, with the same models. */
  job: Job
  /** The file of the other one: of another version it is not the same. */
  file: BuildFile
  /** Another version: what it has alone is not here any more. Of the same file it is only said there. */
  older?: true
}
/** Four numbers for each thing that is drawn: colour and strength (lib/build/look). */
export function inksOf(n: number, place: ReadonlyMap<number, number>, build: Build, v: Versus | null, chosen: readonly number[]): Uint8Array | null {
  if (!v && !chosen.length) return null
  const out = new Uint8Array(n * 4), put = (t: number, ink: readonly number[]): void => { const i = place.get(t); if (i !== undefined) out.set(ink, i * 4) }
  for (const s of v?.a.shifts ?? []) { const d = daysOf(s); if (d) put(build.pieces[s.p].t, d > 0 ? LATER_INK : EARLIER_INK) }
  for (const t of chosen) put(t, CHOSEN_INK)
  return out
}
