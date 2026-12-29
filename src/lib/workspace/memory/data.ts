// ─── The memory of a project: what it is read from ───────────────────────────
// Pure (docs/SITE_EVIDENCE.md, "One day for the whole project"). Nothing new is
// kept: these are the records that there are, put together. Null in one of them
// is "it could not be read", which is never the same as "there is nothing".

import { heightSaid, saidOf } from '../../evidence/facts'
import type { Row } from '../../evidence/rows'
import type { Proof, SiteMap } from '../../evidence/types'
import { localDayOf } from '../../site/local-date'
import type { Decision } from '../decide/types'
import type { Issue } from '../issues/model'
import type { Project } from '../projects/model'

/** In the order they are told of one day. */
export const EVERY = ['version', 'removed', 'built', 'walk', 'photo', 'scan', 'plan', 'document', 'issue', 'decision'] as const
export type Kind = (typeof EVERY)[number]
export interface FloorName { key: string; name: string }

export interface Memory {
  project: Project
  /** The day of now, for whoever is looking: what is dated after it has not come. */
  today: string
  log: readonly Decision[] | null
  /** What somebody deleted, version or issue. Only of what was deleted since it is written down. */
  removed?: ReadonlyArray<{ at: string; type: string; by: string; label?: string; projectId?: string }>
  /** All the ones there are: only those of the project are read. */
  issues: readonly Issue[] | null
  /** Photos, videos and panoramas. */
  proofs: readonly Proof[] | null
  /** Documents and scans. */
  papers: readonly Proof[] | null
  /** Null: there is none. When it could not be read, neither could the photos. */
  map: SiteMap | null
  rows: readonly Row[] | null
  /** The floor that a record names; '' when it names none. Null: nobody knows which one. */
  floorOf: (text: string, level?: string) => FloorName | null
  /** The floor under a height, for the photos that are laid over the model. */
  under?: (z: number) => FloorName | null
  /** Floors with something half built, by their key: there is work there. */
  half?: ReadonlySet<string>
  /** The day of an instant. The clock of whoever is looking, but in the tests. */
  dayOf?: (iso: string) => string
}
export const dayOfIn = (m: Pick<Memory, 'dayOf'>): ((iso: string) => string) => m.dayOf ?? localDayOf

/** A floor with work and no photo for this many days is told. */
export const LAST_PHOTO_DAYS = 7
/** Days of the calendar from one to another: the hour that changes in March does not count. */
export const daysFrom = (a: string, b: string): number => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000)
export const dayAfter = (day: string, n = 1): string => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10)

/** The floor of a photo: under its place over the model, or the one somebody said. */
export function floorOfPhoto(m: Pick<Memory, 'floorOf' | 'under'>, p: Pick<Proof, 'said'>): FloorName | null {
  const z = heightSaid(p), s = saidOf(p, 'storey')
  return (z === null ? null : m.under?.(z)) ?? m.floorOf(s?.value ?? '', s?.level)
}
