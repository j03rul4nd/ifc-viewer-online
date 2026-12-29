// ─── The table of the folder, and its sums ───────────────────────────────────
import { csvCell } from '../../meeting/minutes'
import type { Tr } from './words'

export interface Filed {
  path: string
  /** What it was called; of a page, its title. */
  name: string
  kind: string
  /** 2026-12-24, with its hour when it is known. */
  date?: string
  discipline?: string
  place?: string
  linked?: string
  /** Of an issue: the option it is of, when that option does not count. */
  option?: string
  size: number
  sha: string
}
/** Never a formula, also with the signs that a keyboard in Japanese writes. */
export const cellOf = (v: string): string => csvCell(/^[＝＋－＠\n]/.test(v) ? `'${v}` : v)
/** Where the comma is of the decimals, the spreadsheet waits for a semicolon: with a comma, all of it falls in one column. */
export const sepOf = (lang: string): string => (/^(en|ja|zh|th)/.test(lang) ? ',' : ';')

export function csvOf(files: readonly Filed[], lang: string, t: Tr): string {
  // Its column is there when there is something to say in it: most jobs never had two solutions.
  const sep = sepOf(lang), some = files.some((f) => f.option), rows = files.map((f) => [f.path, f.name, f.kind, f.date ?? '', f.discipline ?? '', f.place ?? '', f.linked ?? '', String(f.size), f.sha, ...(some ? [f.option ?? ''] : [])])
  const head = [t('Path'), t('Name'), t('Kind'), t('Date'), t('Discipline'), t('Place'), t('Linked to'), t('Size in bytes'), 'SHA-256', ...(some ? [t('Of an option that does not count')] : [])]
  // The mark at the start is for Excel: without it, the accents come out wrong.
  return `\uFEFF${[head, ...rows].map((r) => r.map((c) => cellOf(c)).join(sep)).join('\r\n')}\r\n`
}
/** As `sha256sum -c` and `shasum -c` read it. */
export const sumsOf = (files: ReadonlyArray<Pick<Filed, 'path' | 'sha'>>): string => files.map((f) => `${f.sha}  ${f.path}\n`).join('')
