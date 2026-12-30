// ─── A table that somebody brought ───────────────────────────────────────────
// docs/DOCUMENTS_BCF_IDS.md, 3. The file is only read: no formula is worked out,
// no macro is run, and what is not read of it is said.

import type { TableJoin } from '../../evidence/types'

export type By = TableJoin['by']

export interface Sheet {
  /** '' in a CSV. */
  name: string
  /** As text, each row in its place: `rows[0]` is the row 1 of the file. An empty one is []. */
  rows: string[][]
  /** The last row of the file with something in it: more than `rows.length` when it was cut. */
  total: number
  /** Columns that were read, and the ones there are. */
  wide: number
  columns: number
  /** Formulas whose value the file does not have: row and column, from 0. Their text is ''. */
  unsaved: Array<[row: number, column: number]>
}
export interface Table {
  sheets: Sheet[]
  /** Names of the sheets that the book hides. They are not read. */
  hidden: string[]
  /** Sheets that were left out for being too many. */
  more: number
  /** It has a program inside, that is never run. */
  macros: boolean
}

/** Where its headings are (row from 1; 0: it has none) and which column names the elements, from 0. */
export interface Key { head: number; column: number; by: By }
