// ─── A table, as text ─────────────────────────────────────────────────────────
// What it is is known by its bytes and not by its name: many ".xls" are web
// pages, and many ".csv" are of an Excel.

import { csvSheet } from './read-csv'
import { xlsxTable } from './read-xlsx'
import { NotTable } from './sheet'
import type { Table } from './types'

const starts = (b: Uint8Array, ...x: number[]): boolean => x.every((v, i) => b[i] === v)

/** `comma`: how the person writes a decimal. The numbers of an Excel have no writing of their own; the ones of a text stay as they are written. */
export function readTable(bytes: Uint8Array, name: string, comma = false): Table {
  if (starts(bytes, 0xd0, 0xcf, 0x11, 0xe0)) throw new NotTable(/\.xls[xm]$/i.test(name) ? 'locked' : 'old')
  if (starts(bytes, 0x50, 0x4b, 3, 4)) return xlsxTable(bytes, comma)
  if (/^\s*<(?:!doctype|html|\?xml|table)/i.test(new TextDecoder('latin1').decode(bytes.subarray(0, 200)).replace(/^\u00ef\u00bb\u00bf/, '')) || /\.(xls[xmb]?|ods)$/i.test(name)) throw new NotTable('other')
  return { sheets: [csvSheet(bytes)], hidden: [], more: 0, macros: false }
}
