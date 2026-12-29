// A PDF written by hand, only for the exam: pages with words where they are put,
// lines, and pictures of one bit as a scanner of an office makes them.

import { zlibSync } from 'fflate'

export interface Put { text: string; x: number; /** From the top. */ y: number; size?: number; bold?: boolean; /** x is its right end. */ right?: boolean; /** In pieces, as some programs write each few letters. */ cut?: number }
export interface Sheet { puts: Put[]; rules?: Array<[number, number, number, number]>; /** Grey boxes: x, y, wide, high. */ boxes?: Array<[number, number, number, number]>; /** All of it is a picture. */ scan?: boolean; wide?: number; high?: number; turn?: number }

const W = 595, H = 842
const latin = (s: string): Uint8Array => Uint8Array.from(Array.from(s, (c) => ({ '€': 0x80, '–': 0x96, '’': 0x92, '·': 0xb7 } as Record<string, number>)[c] ?? c.charCodeAt(0)))
const esc = (s: string): string => Array.from(latin(s), (b) => (b < 32 || b > 126 || b === 40 || b === 41 || b === 92 ? `\\${b.toString(8).padStart(3, '0')}` : String.fromCharCode(b))).join('')
/** Near enough to put something at the right: the letters are the ones of Helvetica. */
export const wideOf = (s: string, size: number): number => Array.from(s).reduce((n, c) => n + (/[ijl.,:;'|!]/.test(c) ? 0.25 : /[A-ZÀ-ÝmwMW&%€]/.test(c) ? 0.7 : /[ frt/()-]/.test(c) ? 0.31 : 0.556), 0) * size

/** 5 × 7, by columns, the lowest bit on top. */
const DOTS: Record<string, string> = {
  '0': '3e5149453e', '1': '00427f4000', '2': '4261514946', '3': '2141454b31', '4': '1814127f10', '5': '2745454539', '6': '3c4a494930', '7': '0171090503', '8': '3649494936', '9': '064949291e',
  A: '7e1111117e', B: '7f49494936', C: '3e41414122', D: '7f4141221c', E: '7f49494941', F: '7f09090901', G: '3e4149497a', H: '7f0808087f', I: '00417f4100', J: '2040413f01', K: '7f08142241', L: '7f40404040', M: '7f020c027f', N: '7f0408107f', O: '3e4141413e', P: '7f09090906', Q: '3e4151215e', R: '7f09192946', S: '4649494931', T: '01017f0101', U: '3f4040403f', V: '1f2040201f', W: '3f4038403f', X: '6314081463', Y: '0708700807', Z: '6151494543',
  '.': '0060600000', ',': '0050300000', ':': '0036360000', '/': '2010080402', '-': '0808080808', '%': '2313086462', '€': '143e555541', '&': '3649552250', '(': '001c224100', ')': '0041221c00',
}
function scanned(s: Sheet, w: number, h: number): { bits: Uint8Array; w: number; h: number } {
  const k = 1.6, pw = Math.round((w * k) / 8) * 8, ph = Math.round(h * k), row = pw / 8, bits = new Uint8Array(row * ph).fill(255)
  const ink = (x: number, y: number): void => { if (x >= 0 && y >= 0 && x < pw && y < ph) bits[y * row + (x >> 3)] &= ~(128 >> (x & 7)) }
  for (const p of s.puts) {
    const dot = Math.max(1, Math.round(((p.size ?? 9) * k) / 9)), text = p.text.normalize('NFD').replace(/\p{M}/gu, '').toUpperCase(); let x = Math.round((p.right ? p.x - text.length * 6 * dot / k : p.x) * k)
    // The sheet went in a little turned.
    for (const c of text) { const d = DOTS[c]; if (d) for (let i = 0; i < 5; i++) { const col = parseInt(d.slice(i * 2, i * 2 + 2), 16); for (let j = 0; j < 7; j++) if (col & (1 << j)) for (let a = 0; a < dot; a++) for (let b = 0; b < dot; b++) { const px = x + i * dot + a, py = Math.round(p.y * k - 7 * dot + px * 0.008) + j * dot + b; ink(px, py) } } x += 6 * dot }
  }
  for (const [x0, y0, x1, y1] of s.rules ?? []) { const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * k); for (let i = 0; i <= n; i++) { const x = Math.round((x0 + ((x1 - x0) * i) / n) * k); ink(x, Math.round((y0 + ((y1 - y0) * i) / n) * k + x * 0.008)) } }
  for (let i = 0; i < 900; i++) ink((i * 7919) % pw, (i * 104729) % ph)
  return { bits, w: pw, h: ph }
}

export function pdfOf(sheets: readonly Sheet[], more: { /** Asks for a password: the letters are not really hidden, but a reader has to stop there. */ locked?: boolean } = {}): Uint8Array {
  const parts: Uint8Array[] = [], at: number[] = []; let size = 0
  const out = (x: string | Uint8Array): void => { const b = typeof x === 'string' ? latin(x) : x; parts.push(b); size += b.length }
  const obj = (n: number, body: string, stream?: Uint8Array): void => { at[n] = size; out(`${n} 0 obj\n${stream ? body.replace(/>>$/, `/Length ${stream.length}>>`) : body}\n`); if (stream) { out('stream\n'); out(stream); out('\nendstream\n') } out('endobj\n') }
  out('%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n')
  obj(3, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>'); obj(4, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica-Bold/Encoding/WinAnsiEncoding>>')
  const kids: number[] = []; let n = 5
  for (const s of sheets) {
    const w = s.wide ?? W, h = s.high ?? H, page = n++, body = n++; let c = '', x = ''
    if (s.scan) { const p = scanned(s, w, h), im = n++; obj(im, `<</Type/XObject/Subtype/Image/Width ${p.w}/Height ${p.h}/ColorSpace/DeviceGray/BitsPerComponent 1/Filter/FlateDecode>>`, zlibSync(p.bits)); x = `/XObject<</I ${im} 0 R>>`; c = `q ${w} 0 0 ${h} 0 0 cm /I Do Q` }
    else {
      for (const [bx, by, bw, bh] of s.boxes ?? []) c += `.92 g ${bx} ${h - by - bh} ${bw} ${bh} re f 0 g\n`
      for (const [x0, y0, x1, y1] of s.rules ?? []) c += `.6 w ${x0} ${h - y0} m ${x1} ${h - y1} l S\n`
      for (const p of s.puts) {
        const z = p.size ?? 9, x0 = p.right ? p.x - wideOf(p.text, z) : p.x
        const t = p.cut ? `[${(p.text.match(new RegExp(`[\\s\\S]{1,${p.cut}}`, 'g')) ?? []).map((q) => `(${esc(q)})`).join(' -12 ')}] TJ` : `(${esc(p.text)}) Tj`
        c += `BT /${p.bold ? 'B' : 'F'} ${z} Tf 1 0 0 1 ${x0.toFixed(2)} ${(h - p.y).toFixed(2)} Tm ${t} ET\n`
      }
    }
    obj(body, '<</Filter/FlateDecode>>', zlibSync(latin(c))); kids.push(page)
    obj(page, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${w} ${h}]${s.turn ? `/Rotate ${s.turn}` : ''}/Contents ${body} 0 R/Resources<</Font<</F 3 0 R/B 4 0 R>>${x}>>>>`)
  }
  obj(2, `<</Type/Pages/Count ${kids.length}/Kids[${kids.map((k) => `${k} 0 R`).join(' ')}]>>`); obj(1, '<</Type/Catalog/Pages 2 0 R>>')
  const lock = more.locked ? n++ : 0, hex = 'ab'.repeat(32); if (lock) obj(lock, `<</Filter/Standard/V 1/R 2/Length 40/P -44/O<${hex}>/U<${hex}>>>`)
  const x = size; out(`xref\n0 ${n}\n0000000000 65535 f \n`); for (let i = 1; i < n; i++) out(`${String(at[i]).padStart(10, '0')} 00000 n \n`)
  out(`trailer\n<</Size ${n}/Root 1 0 R${lock ? `/Encrypt ${lock} 0 R/ID[<${'0'.repeat(32)}><${'0'.repeat(32)}>]` : ''}>>\nstartxref\n${x}\n%%EOF\n`)
  const all = new Uint8Array(size); let o = 0; for (const p of parts) { all.set(p, o); o += p.length } return all
}
