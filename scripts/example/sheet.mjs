// The sheet of a floor as a PDF of lines, without a word: its scale is 1:100 on an
// A3. It is made of the lines that the program itself cuts (./project linesOf).

const MM = 72 / 25.4, W = 420, H = 297, K = 10 // millimetres of paper in a metre, at 1:100
export const SHEET = { left: 135, top: 210 }

/** `pairs`: two corners of the building on the paper, in widths of the sheet, and in metres. */
export function sheetOf({ origin, lines, classes }) {
  const at = (x, y) => [(SHEET.left + x * K) * MM, (H - SHEET.top + y * K) * MM], n = (v) => v.toFixed(1), by = new Map(), out = []
  for (let i = 0; i < lines.length; i += 4) { const w = /WALL|COLUMN/.test(classes[i / 4]) ? 0.9 : 0.35, a = at(lines[i] + origin[0], lines[i + 1] + origin[1]), b = at(lines[i + 2] + origin[0], lines[i + 3] + origin[1]); if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.4) continue; const l = by.get(w) ?? []; l.push(`${n(a[0])} ${n(a[1])} m ${n(b[0])} ${n(b[1])} l`); by.set(w, l) }
  for (const [w, l] of by) out.push(`${w} w`, ...l, 'S')
  // The frame, the box of the title, and the axes of the columns.
  out.push('0.8 w', `${n(10 * MM)} ${n(10 * MM)} ${n((W - 20) * MM)} ${n((H - 20) * MM)} re S`, '0.4 w', `${n((W - 130) * MM)} ${n(10 * MM)} ${n(120 * MM)} ${n(32 * MM)} re S`)
  for (const x of [0, 5.2, 9.8, 15]) { const [a, b] = at(x, -1.6), [, c] = at(x, 13.4); out.push('[6 3 1 3] 0 d 0.25 w', `${n(a)} ${n(b)} m ${n(a)} ${n(c)} l S`, '[] 0 d') }
  const body = out.join('\n'), objs = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n(W * MM)} ${n(H * MM)}] /Contents 4 0 R /Resources << >> >>`, `<< /Length ${body.length} >>\nstream\n${body}\nendstream`]
  let pdf = '%PDF-1.4\n'; const from = objs.map((o, i) => { const k = pdf.length; pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; return k }), x = pdf.length
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${from.map((k) => `${String(k).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF\n`
  const on = (px, py) => ({ from: { x: (SHEET.left + px * K) / W, y: -(SHEET.top - py * K) / W }, to: { x: px, y: py } })
  return { pdf, pairs: [on(0, 0), on(15, 0), on(0, 12)] }
}
