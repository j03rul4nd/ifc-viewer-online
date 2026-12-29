// ─── What is seen, on paper ──────────────────────────────────────────────────
// Pure. A page of paper at a scale that a ruler can check, and the PDF that has
// it. The drawing itself is of the screen (sections/site/print.ts).

export interface Page {
  /** Millimetres of the paper. */
  wide: number; high: number; name: 'A4' | 'A3'
  /** 100 is 1:100. */
  scale: number
  /** The part for the plan, in millimetres from the top left corner. */
  box: { x: number; y: number; w: number; h: number }
}
const SCALES = [10, 20, 25, 50, 75, 100, 125, 150, 200, 250, 300, 400, 500, 750, 1000, 1250, 1500, 2000, 2500, 5000, 7500, 10000, 15000, 20000, 25000, 50000, 100000, 200000, 250000, 500000, 1000000]
const SIDE = 10, HEAD = 16, FOOT = 30

/** `w` and `h`: metres that have to be on it. The page lies down when they do. The scale is always one of the usual ones, and nothing of what was asked is left out. */
export function pageFor(w: number, h: number, name: Page['name'] = 'A4'): Page {
  const [short, long] = name === 'A4' ? [210, 297] : [297, 420], sizes: Array<[number, number]> = [[short, long], [long, short]]
  const all = sizes.map(([wide, high]): Page => { const box = { x: SIDE, y: SIDE + HEAD, w: wide - 2 * SIDE, h: high - 2 * SIDE - HEAD - FOOT }, need = Math.max((w * 1000) / box.w, (h * 1000) / box.h); return { wide, high, name, box, scale: SCALES.find((s) => s >= need - 1e-9) ?? Math.ceil(need / 1e6) * 1e6 } })
  return all[1].scale <= all[0].scale ? all[1] : all[0]
}

/** One JPEG that fills a page of its real size. */
export function pdfOf(jpeg: Uint8Array, px: { w: number; h: number }, page: Pick<Page, 'wide' | 'high'>, title: string): Blob {
  const text = new TextEncoder(), pt = (mm: number): string => ((mm * 72) / 25.4).toFixed(3), draw = `q ${pt(page.wide)} 0 0 ${pt(page.high)} 0 0 cm /I Do Q`
  // In UTF-16, so that no language loses its letters.
  const hex = `<FEFF${[...Array(title.length).keys()].map((i) => title.charCodeAt(i).toString(16).padStart(4, '0')).join('').toUpperCase()}>`
  const parts: Uint8Array[] = [], at: number[] = []; let size = 0
  const put = (s: string | Uint8Array): void => { const b = typeof s === 'string' ? text.encode(s) : s; parts.push(b); size += b.length }, open = (n: number): void => { at[n] = size; put(`${n} 0 obj\n`) }
  put('%PDF-1.4\n')
  open(1); put('<</Type/Catalog/Pages 2 0 R>>\nendobj\n')
  open(2); put('<</Type/Pages/Kids[3 0 R]/Count 1>>\nendobj\n')
  open(3); put(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${pt(page.wide)} ${pt(page.high)}]/Resources<</XObject<</I 4 0 R>>>>/Contents 5 0 R>>\nendobj\n`)
  open(4); put(`<</Type/XObject/Subtype/Image/Width ${px.w}/Height ${px.h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpeg.length}>>\nstream\n`); put(jpeg); put('\nendstream\nendobj\n')
  open(5); put(`<</Length ${draw.length}>>\nstream\n${draw}\nendstream\nendobj\n`)
  open(6); put(`<</Title ${hex}>>\nendobj\n`)
  const xref = size
  put(`xref\n0 7\n0000000000 65535 f \n${[1, 2, 3, 4, 5, 6].map((n) => `${String(at[n]).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<</Size 7/Root 1 0 R/Info 6 0 R>>\nstartxref\n${xref}\n%%EOF\n`)
  return new Blob(parts as BlobPart[], { type: 'application/pdf' })
}
