// What tells two papers of the same name apart, read from the file itself: its
// first page small, how many it has, and the day that it says it was made.

import { loadPdfJs } from '../drawing/pdfjs'

export interface Facts { pages: number | null; /** ISO; null: it does not say. */ made: string | null; /** Its first page, small. '' when there is none. */ url: string }
const SMALL = 200

/** "D:20261227104200+01'00'", with as much of it as there is. */
export function pdfDay(s: unknown): string | null {
  const m = typeof s === 'string' ? /^(?:D:)?(\d{4})(\d\d)?(\d\d)?(\d\d)?(\d\d)?(\d\d)?(?:([+\-Z])(\d\d)?'?(\d\d)?)?/.exec(s.trim()) : null
  if (!m || Number(m[1]) < 1990) return null
  const n = (k: number, not = 0): number => (m[k] ? Number(m[k]) : not), off = m[7] === '+' || m[7] === '-' ? (m[7] === '+' ? 1 : -1) * (n(8) * 60 + n(9)) : 0
  const parts = [n(1), n(2, 1) - 1, n(3, 1), n(4), n(5), n(6)] as const, t = m[7] ? Date.UTC(...parts) - off * 60_000 : new Date(...parts).getTime()
  return Number.isFinite(t) ? new Date(t).toISOString() : null
}

/** Null: it could not be read. */
export async function pdfFacts(b: Blob): Promise<Facts | null> {
  let task: { promise: Promise<unknown>; destroy: () => unknown } | null = null
  try {
    const pdfjs = await loadPdfJs(), t = pdfjs.getDocument({ data: new Uint8Array(await b.arrayBuffer()), isEvalSupported: false, useSystemFonts: true }); task = t
    const doc = await t.promise, info = (await doc.getMetadata().catch(() => null))?.info as { CreationDate?: unknown; ModDate?: unknown } | undefined, page = await doc.getPage(1), one = page.getViewport({ scale: 1 }), viewport = page.getViewport({ scale: SMALL / one.width }), canvas = document.createElement('canvas')
    canvas.width = Math.ceil(viewport.width); canvas.height = Math.min(Math.ceil(viewport.height), SMALL * 2)
    const ctx = canvas.getContext('2d'); if (ctx) await page.render({ canvasContext: ctx, viewport }).promise
    const url = ctx ? canvas.toDataURL('image/png') : ''; canvas.width = 0
    return { pages: doc.numPages, made: pdfDay(info?.ModDate) ?? pdfDay(info?.CreationDate), url }
  } catch { return null } finally { void task?.destroy() }
}
