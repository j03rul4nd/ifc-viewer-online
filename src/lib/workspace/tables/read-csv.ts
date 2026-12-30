// Text cut by commas, semicolons or tabs. The values stay as they are written:
// "0,70" is not turned into another number.

import { finish, MAX_COLUMNS, MAX_ROWS } from './sheet'
import type { Sheet } from './types'

/** With its mark, UTF-16 without it, UTF-8 when all of it is; if not, what Windows writes in the west of Europe. */
export function textOf(b: Uint8Array): string {
  const as = (label: string, fatal = false): string => new TextDecoder(label, { fatal }).decode(b)
  if (b[0] === 0xff && b[1] === 0xfe) return as('utf-16le')
  if (b[0] === 0xfe && b[1] === 0xff) return as('utf-16be')
  let even = 0, odd = 0; const n = Math.min(b.length, 2000); for (let i = 0; i < n; i++) if (!b[i]) { if (i % 2) odd++; else even++ }
  if (odd > n / 8 && odd > even * 4) return as('utf-16le')
  if (even > n / 8 && even > odd * 4) return as('utf-16be')
  try { return as('utf-8', true) } catch { return as('windows-1252') }
}

/** Calls `row` for each one, until it says no. `quotes` false: a quote is one more letter. */
function cut(text: string, sep: string, row: (cells: string[]) => boolean, quotes = true): boolean {
  let at = 0, cells: string[] = []
  const end = text.length
  while (at <= end) {
    let v: string
    if (quotes && text[at] === '"') {
      let i = at + 1, s = ''
      for (;;) { const q = text.indexOf('"', i); if (q < 0) return false; s += text.slice(i, q); if (text[q + 1] === '"') { s += '"'; i = q + 2 } else { i = q + 1; break } }
      // What comes after the quote and before the next one is of the same value.
      let j = i; while (j < end && text[j] !== sep && text[j] !== '\n' && text[j] !== '\r') j++
      v = s + text.slice(i, j); at = j
    } else { let j = at; while (j < end && text[j] !== sep && text[j] !== '\n' && text[j] !== '\r') j++; v = text.slice(at, j); at = j }
    cells.push(v)
    if (text[at] === sep) { at++; continue }
    const last = at >= end
    if (!last || cells.length > 1 || v) { if (!row(cells)) return true }
    if (last) return true
    cells = []; at += text[at] === '\r' && text[at + 1] === '\n' ? 2 : 1
  }
  return true
}

const MARKS = ['\t', ';', ',', '|']
/** The one that cuts most of its first rows in the same number of columns. */
function separatorOf(text: string): string {
  let best = ',', most = 0
  for (const s of MARKS) {
    const sizes: number[] = [], take = (c: string[]): boolean => { if (c.some((x) => x.trim())) sizes.push(c.length); return sizes.length < 60 }
    if (!cut(text, s, take)) { sizes.length = 0; cut(text, s, take, false) }
    const times = new Map<number, number>(); for (const n of sizes) times.set(n, (times.get(n) ?? 0) + 1)
    let score = 0; for (const [n, k] of times) if (n > 1) score = Math.max(score, k / sizes.length)
    if (score > most + 0.1) { most = score; best = s }
  }
  return best
}

export function csvSheet(bytes: Uint8Array): Sheet {
  let text = textOf(bytes).replace(/^\uFEFF/, '')
  const order = /^"?sep=(.)"?\r?\n/i.exec(text); if (order) text = text.slice(order[0].length)
  const sep = order?.[1] ?? separatorOf(text)
  const all = (quotes: boolean): Sheet | null => {
    const rows: string[][] = []; let n = 0, total = 0, columns = 0
    const whole = cut(text, sep, (c) => {
      n++; let full = c.length; while (full && !c[full - 1].trim()) full--
      if (!full) { if (n <= MAX_ROWS) rows.push([]); return true }
      total = n; if (full > columns) columns = full
      if (n <= MAX_ROWS) rows.push(c.length > MAX_COLUMNS ? c.slice(0, MAX_COLUMNS) : c)
      return true
    }, quotes)
    if (!whole) return null
    rows.length = Math.min(rows.length, total)
    return finish('', rows, total, columns)
  }
  // A quote that nobody closed would take all the rest inside it.
  return all(true) ?? all(false)!
}
