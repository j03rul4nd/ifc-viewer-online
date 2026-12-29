// ─── A table to fill in ───────────────────────────────────────────────────────
// The pieces of the model by their name and their floor, with two empty days.
// Brought back, each row is for the pieces of that name on that floor (./table).

import { strToU8, zipSync } from 'fflate'
import type { BuildFile } from './types'

export interface FillRow { name: string; floor: string; n: number }
/** `nameless`: pieces that have no name, and no row can be of them. */
export function fillRows(f: BuildFile, shown: (name: string) => string): { rows: FillRow[]; nameless: number } {
  const whole = (n: string): string => n.replace(/\s*:\s*\d{4,}$/, '').trim(), of = new Map<string, Set<string>>(), its = f.things.filter((t) => t.shape); let nameless = 0
  for (const t of its) if (t.n.trim()) { const s = shown(t.n), l = of.get(s); if (l) l.add(whole(t.n)); else of.set(s, new Set([whole(t.n)])) }
  const rows = new Map<string, FillRow>()
  for (const t of its) {
    if (!t.n.trim()) { nameless++; continue }
    // "750x2200" of a door and of a window are two things: then it goes with its family.
    const s = shown(t.n), name = of.get(s)!.size > 1 ? whole(t.n) : s, k = `${name}\n${t.at}`, r = rows.get(k); if (r) r.n++; else rows.set(k, { name, floor: t.at, n: 1 })
  }
  return { rows: [...rows.values()], nameless }
}
/** A name that a table can say, for whoever does not know which ones there are: the one that most pieces have. */
export const nameToSay = (f: BuildFile, shown: (name: string) => string): string => [...fillRows(f, shown).rows].sort((a, b) => b.n - a.n)[0]?.name ?? ''

const xml = (s: string): string => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;') // eslint-disable-line no-control-regex -- a sheet with one of them does not open
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', PACK = 'http://schemas.openxmlformats.org/package/2006', KIND = 'application/vnd.openxmlformats-officedocument.spreadsheetml'
/** An Excel with one sheet: a text is only a text, whatever it begins with, and the two last columns wait for a day. */
export function fillBook(rows: readonly FillRow[], heads: readonly [string, string, string, string, string], sheet: string): Uint8Array {
  const t = (ref: string, s: string, style = 0): string => `<c r="${ref}" t="inlineStr"${style ? ` s="${style}"` : ''}><is><t xml:space="preserve">${xml(s)}</t></is></c>`
  const body = rows.map((r, i) => { const n = i + 2; return `<row r="${n}">${t(`A${n}`, r.name)}${t(`B${n}`, r.floor)}<c r="C${n}"><v>${r.n}</v></c><c r="D${n}" s="2"/><c r="E${n}" s="2"/></row>` }).join('')
  const files: Record<string, string> = {
    '[Content_Types].xml': `<Types xmlns="${PACK}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${KIND}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${KIND}.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${KIND}.styles+xml"/></Types>`,
    '_rels/.rels': `<Relationships xmlns="${PACK}/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `<workbook xmlns="${MAIN}" xmlns:r="${REL}"><sheets><sheet name="${xml(sheet.replace(/[[\]:*?/\\]/g, ' ').slice(0, 31))}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `<Relationships xmlns="${PACK}/relationships"><Relationship Id="rId1" Type="${REL}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${REL}/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': `<styleSheet xmlns="${MAIN}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf xfId="0"/><xf fontId="1" applyFont="1" xfId="0"/><xf numFmtId="14" applyNumberFormat="1" xfId="0"/></cellXfs></styleSheet>`,
    'xl/worksheets/sheet1.xml': `<worksheet xmlns="${MAIN}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="1" width="44" customWidth="1"/><col min="2" max="2" width="24" customWidth="1"/><col min="3" max="3" width="10" customWidth="1"/><col min="4" max="5" width="14" customWidth="1"/></cols><sheetData><row r="1">${heads.map((h, i) => t(`${'ABCDE'[i]}1`, h, 1)).join('')}</row>${body}</sheetData></worksheet>`,
  }
  return zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, strToU8(HEAD + v)])))
}
