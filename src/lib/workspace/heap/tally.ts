// The numbers of the summary. Each thing is counted once, and all of them add up
// to what came: `adds` is that sum, and the tests look at it.

import type { IdsWrong } from '../../ids/ids-open'
import type { Closed } from './gather'
import type { Row, Why } from './work'

export interface Tally {
  came: number
  /** In as a version, and still on their way. */
  models: number; going: number
  photos: number; pdf: number; drawings: number; rules: number; issues: number
  pictures: number; tables: number; videos: number; scans: number; papers: number; unknown: number; zips: number
  /** The same file twice in the heap. */
  same: number
  /** Of the system. */
  junk: number
  /** They were in the project before. */
  had: number
  /** Stopped before their turn. */
  left: number
  /** Taken out by somebody. */
  out: number
  no: Array<{ name: string; why: Why | { said: string } }>
  closed: Array<{ name: string; why: Closed | 'packed' }>
  /** Drawings that nobody can look at here. */ blind: string[]
  wrong: Array<{ name: string; why: IdsWrong }>
}

export function tallyOf({ rows, junk }: { rows: readonly Row[]; junk: number }): Tally {
  const t: Tally = { came: rows.length + junk, models: 0, going: 0, photos: 0, pdf: 0, drawings: 0, rules: 0, issues: 0, pictures: 0, tables: 0, videos: 0, scans: 0, papers: 0, unknown: 0, zips: 0, same: 0, junk, had: 0, left: 0, out: 0, no: [], closed: [], blind: [], wrong: [] }
  for (const r of rows) {
    if (r.of) { t.same++; continue }
    if (r.out) { t.out++; continue }
    if (r.left) { t.left++; continue }
    if (r.no) { t.no.push({ name: r.name, why: r.no }); continue }
    if (r.place === 'version') {
      if (r.version && 'said' in r.version) t.no.push({ name: r.name, why: r.version })
      else if (r.version?.had) t.had++; else if (r.version) t.models++; else t.going++
      continue
    }
    if (r.put && !r.put.fresh) { t.had++; continue }
    if (!r.put) continue
    if (r.place === 'photo') { t.photos++; continue }
    if (r.closed) t.closed.push({ name: r.name, why: r.closed }); else if (r.kind === 'packed') t.closed.push({ name: r.name, why: 'packed' })
    if (r.wrong) t.wrong.push({ name: r.name, why: r.wrong })
    switch (r.kind) {
      case 'pdf': t.pdf++; break
      case 'drawing': t.drawings++; if (/\.dwg$/i.test(r.name)) t.blind.push(r.name); break
      case 'rules': t.rules++; break
      case 'issues': t.issues++; break
      // A photo that somebody put with the documents is a picture there.
      case 'picture': case 'photo': t.pictures++; break
      case 'table': t.tables++; break
      case 'video': t.videos++; break
      case 'scan': t.scans++; break
      case 'zip': case 'packed': t.zips++; break
      case 'unknown': t.unknown++; break
      default: t.papers++
    }
  }
  return t
}
/** The documents that are not a plan, nor rules, nor issues. */
export const othersOf = (t: Tally): number => t.pictures + t.tables + t.videos + t.scans + t.papers + t.unknown + t.zips
export const adds = (t: Tally): number => t.models + t.going + t.photos + t.pdf + t.drawings + t.rules + t.issues + othersOf(t) + t.same + t.junk + t.had + t.left + t.out + t.no.length
