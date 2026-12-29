// The two papers of the example that have words: a delivery note as a PDF and the
// minutes of a visit as a document. They are written when the example is opened,
// in the language of whoever opens it and with the days of now.

import { strToU8, zipSync } from 'fflate'

/** The letters every PDF reader has: enough for the languages that `words` gives the note in. */
const bytes = (s: string): Uint8Array => Uint8Array.from(s, (c) => (c.charCodeAt(0) < 256 ? c.charCodeAt(0) : 63))
const safe = (s: string): string => s.replace(/[\\()]/g, (c) => `\\${c}`)
type Line = readonly [x: number, y: number, size: number, text: string, bold?: true]

function pdf(lines: readonly Line[], rules: readonly number[]): Blob {
  const body = [...rules.map((y) => `0.5 w 56 ${y} m 539 ${y} l S`), ...lines.map(([x, y, n, t, b]) => `BT /${b ? 'B' : 'F'} ${n} Tf ${x} ${y} Td (${safe(t)}) Tj ET`)].join('\n'), font = (n: string): string => `<< /Type /Font /Subtype /Type1 /BaseFont /${n} /Encoding /WinAnsiEncoding >>`
  const objs = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F 5 0 R /B 6 0 R >> >> >>', `<< /Length ${body.length} >>\nstream\n${body}\nendstream`, font('Helvetica'), font('Helvetica-Bold')]
  let out = '%PDF-1.4\n'; const at = objs.map((o, i) => { const k = out.length; out += `${i + 1} 0 obj\n${o}\nendobj\n`; return k }), x = out.length
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${at.map((k) => `${String(k).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF\n`
  return new Blob([bytes(out)], { type: 'application/pdf' })
}

/** `day`: yyyy-mm-dd. */
export function deliveryNote(w: (key: string) => string, day: string): File {
  const money = (n: number): string => n.toFixed(2).replace('.', ','), row = (y: number, name: string, n: number, each: number): Line[] => [[56, y, 11, name], [360, y, 11, String(n)], [420, y, 11, money(each)], [490, y, 11, money(n * each)]]
  const name = w('note')
  return new File([pdf([[56, 770, 18, 'Example Bricks Ltd', true], [56, 752, 10, 'VAT GB 000 0000 00'], [56, 700, 16, name, true], [56, 672, 11, `${w('note.number')}: AL-2041`], [56, 654, 11, `${w('note.day')}: ${day.split('-').reverse().join('/')}`],
    ...row(600, w('note.brick'), 6, 184), ...row(580, w('note.mortar'), 24, 5.5), [420, 540, 11, 'Total', true], [490, 540, 11, `${money(6 * 184 + 24 * 5.5)} EUR`, true]], [620, 562])], `${name} AL-2041.pdf`, { type: 'application/pdf' })
}

const xml = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
export function minutes(w: (key: string) => string, day: string): File {
  const p = (t: string, title = false): string => `<w:p>${title ? '<w:pPr><w:pStyle w:val="Title"/></w:pPr>' : ''}<w:r>${title ? '<w:rPr><w:b/><w:sz w:val="36"/></w:rPr>' : ''}<w:t>${xml(t)}</w:t></w:r></w:p>`
  const head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', name = w('minutes'), z = zipSync({
    '[Content_Types].xml': strToU8(`${head}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`),
    '_rels/.rels': strToU8(`${head}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="r1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`),
    'word/document.xml': strToU8(`${head}<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${p(name, true)}${p(day)}${p(w('minutes.who'))}${['1', '2', '3'].map((n) => p(w(`minutes.${n}`))).join('')}</w:body></w:document>`),
  }, { mtime: '1980-01-01' })
  return new File([z as BlobPart], `${name}.docx`, { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' })
}
