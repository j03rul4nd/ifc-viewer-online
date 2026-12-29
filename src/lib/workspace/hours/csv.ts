// The hours that are on the screen, as a table for Excel: a line for each
// booking, or two when a part of it was done twice.

import { sepOf } from '../end/table'
import { sheetCsv } from '../work/csv'
import type { Fate, Part } from './count'

export interface HoursColumns {
  /** Day, person, company, project, task, hours, what they became, note, written by. */
  head: string[]
  firm: (who: string) => string
  project: (id: string) => string
  fate: (f: Fate) => string
  lang: string
}
export function hoursCsv(parts: readonly Part[], c: HoursColumns): string {
  const sep = sepOf(c.lang), number = (n: number): string => (sep === ';' ? String(n).replace('.', ',') : String(n))
  const rows = [...parts].sort((a, b) => (a.b.day < b.b.day ? -1 : a.b.day > b.b.day ? 1 : a.b.who.localeCompare(b.b.who)))
    .map((p) => [p.b.day, p.b.who, c.firm(p.b.who), c.project(p.project), p.entry?.title ?? p.b.title, number(p.hours), c.fate(p.fate), p.b.note, p.b.by])
  return sheetCsv([c.head, ...rows], sep)
}
