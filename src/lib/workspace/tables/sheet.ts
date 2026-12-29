// What the readers of a table share: how much is read, and how a sheet is closed.

import type { Sheet } from './types'

/** The most that is read of one sheet, and of one book. */
export const MAX_ROWS = 100_000, MAX_COLUMNS = 200, MAX_SHEETS = 60

export class NotTable extends Error {
  /** `old`: an .xls of before 2007. `locked`: with a password. `other`: something else, whatever its name says. */
  constructor(readonly why: 'old' | 'locked' | 'broken' | 'big' | 'other') { super(why); this.name = 'NotTable' }
}
/** `total`: the last row with something in it; `columns`: the last column, also when it was not read. */
export function finish(name: string, rows: string[][], total: number, columns: number, unsaved: Array<[number, number]> = []): Sheet {
  let wide = 0; for (const r of rows) if (r.length > wide) wide = r.length
  return { name, rows, total, wide, columns: Math.max(columns, wide), unsaved }
}
