// The table as a file, to send it: first which models and which versions, and
// what was not compared; then a row for each piece, with what the screen says.

import type { Against } from '../../../../lib/compare/any/many'
import type { Column, PartMany, Row } from '../../../../lib/compare/any/many-run'
import type { Project } from '../../../../lib/workspace/projects/model'
import { downloadBlob, stamp } from '../../ui'
import type { useRevisionText } from '../../useRevisionText'
import { unreadText } from '../said'
import type { At } from '../strings'
import { toldText } from './look'
import { cellText } from './Rows'
import { headline, leftLines, sumsOfParts } from './Said'
import { told } from '../../../../lib/compare/any/many'
import type { M } from './strings'

export interface SheetOf { m: M; a: At; text: ReturnType<typeof useRevisionText>; cols: readonly Column[]; names: readonly string[]; parts: readonly PartMany[]; rows: readonly Row[]; others: readonly Row[]; against: Against; project?: Project }
export function sheetRows(x: SheetOf): { first: string[][]; head: string[]; body: string[][] } {
  const { m, a, text, cols, names, parts, project: p } = x, { t } = m, several = parts.length > 1
  const first = [
    [t('Versions compared'), p?.name ?? ''], [t('Made on'), a.day(new Date().toISOString())], [`${headline(m, text, sumsOfParts(parts), cols.length)}.`], [t('Each one compared with'), x.against === 'first' ? names[0] : x.against === 'before' ? t('the one before') : names[x.against]], [],
    ['', ...names], ...parts.map((q) => [q.name || t('File'), ...cols.map((c) => { const v = c.of[q.stream]; return v ? `${v.of ? `${v.name} · ` : ''}${v.fileName}` : t('not there') })]), [],
    ...parts.flatMap((q) => q.unread.map((u) => [unreadText(a, u.v.name, u.why)])),
    ...((l) => (l.length ? [[a('Not compared')], ...l.map((y) => [`${y.text}${y.names.length ? ` (${y.names.join(', ')}${y.names.length === 8 ? '…' : ''})` : ''}`])] : []))(leftLines(m, a, text, parts, several)),
  ]
  const line = (r: Row): string[] => [r.part.name, r.el.n, text.className(r.el.c), r.el.storey ?? '', [...r.ids].reverse().find(Boolean) ?? '', toldText(m, told({ mark: r.whole, ...(r.little ? { little: r.little } : {}) }), 1, names), ...cols.map((_, c) => { const y = cellText(m, a, text, r, c, x.against); return y.full ?? y.text })]
  return { first, head: [t('Model'), t('Piece'), t('Kind'), t('Storey'), 'GlobalId', t('What happens to it'), ...names], body: [...x.rows, ...x.others].map(line) }
}
/** A row is one piece: its number says nothing there. */
const ONE = /^1\s*(?:個は|个|ชิ้น)?\s*/u
export async function saveSheet(x: SheetOf): Promise<void> {
  const { Workbook } = await import('exceljs'), wb = new Workbook(), { first, head, body } = sheetRows(x), one = wb.addWorksheet(x.m.t('Summary').slice(0, 31)), two = wb.addWorksheet(x.m.t('Pieces').slice(0, 31))
  wb.creator = 'IFC Viewer Online'; wb.created = new Date()
  // A name that begins with = is a name: exceljs writes text as text.
  first.forEach((r) => one.addRow(r)); one.getRow(1).font = { bold: true, size: 14 }; one.columns.forEach((c, i) => { c.width = i ? 32 : 44 })
  two.addRow(head).font = { bold: true }; body.forEach((r) => two.addRow(r)); two.views = [{ state: 'frozen', ySplit: 1 }]; two.columns.forEach((c, i) => { c.width = [18, 30, 18, 16, 26, 40][i] ?? 32 }); two.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: head.length } }
  downloadBlob(new Blob([await wb.xlsx.writeBuffer() as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `${stamp()}_${(x.project?.name ?? x.names[0] ?? 'ifc').replace(/[^\p{L}\p{N}._-]+/gu, '_').slice(0, 60)}_${x.names.length}.xlsx`)
}
