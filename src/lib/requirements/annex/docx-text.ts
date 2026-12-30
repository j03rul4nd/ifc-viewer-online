// ─── The text and the tables of a Word document ──────────────────────────────
import { strFromU8, unzipSync } from 'fflate'

const un = (s: string): string => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n))).replace(/&amp;/g, '&')
const words = (xml: string): string => { let s = ''; for (const m of xml.matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<w:(tab|br|cr)\b[^>]*>|<\/w:p>/g)) s += m[1] !== undefined ? un(m[1]) : ' '; return s.replace(/\s+/g, ' ').trim() }

/** Word keeps no pages: the whole text is one, and each table goes apart. Throws when it is not a Word document. */
export function docxText(bytes: Uint8Array): { lines: string[]; tables: Array<{ name: string; rows: string[][] }> } {
  const zip = unzipSync(bytes, { filter: (f) => { if (f.name !== 'word/document.xml') return false; if (f.originalSize > 200e6) throw new Error('too big'); return true } })
  if (!zip['word/document.xml']) throw new Error('not a document')
  const xml = strFromU8(zip['word/document.xml'])
  // A deleted text of the change tracking is not asked any more.
  const live = xml.replace(/<w:del\s[\s\S]*?<\/w:del>/g, '')
  const tables = [...live.matchAll(/<w:tbl>([\s\S]*?)<\/w:tbl>/g)].map((t, i) => ({
    name: String(i + 1),
    rows: [...t[1].matchAll(/<w:tr[\s>]([\s\S]*?)<\/w:tr>/g)].map((r) => [...r[1].matchAll(/<w:tc>([\s\S]*?)<\/w:tc>/g)].map((c) => words(c[1]))),
  }))
  return { lines: [...live.matchAll(/<w:p[\s>][\s\S]*?<\/w:p>/g)].map((p) => words(p[0])).filter(Boolean), tables }
}
