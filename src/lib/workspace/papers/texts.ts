// What a paper says, whole, to look for a word in it (./seek). A PDF by its pages,
// a table by its sheets, a Word and a text in one piece. It is made in the thread
// of the faces, and kept beside them: with it lost, the paper is read again.

import { NotTable } from '../tables/sheet'
import { textOf } from '../tables/read-csv'
import { openPdf, paragraphsOf, shapeOf, type NoFace } from './face'
import { wordsOf, type Word } from './pdf-words'
import { phrasesOf, sameLine } from './phrases'

/** Raise it when what is read changes: the ones kept are read again. */
export const TEXT_LOOK = 1
/** As far as it is read: the rest is said, and not looked in. */
export const TEXT_PAGES = 300, TEXT_LETTERS = 1_500_000
export interface Text { look: number; pages: string[]; names?: string[]; /** Pages, sheets or parts that it has. */ of: number; /** Not all of it was read. */ cut?: true; /** Nothing of it can be read: `letters` is a picture, or a kind that has none. */ none?: 'letters' | NoFace }

const none = (why: Text['none']): Text => ({ look: TEXT_LOOK, pages: [], of: 0, none: why })
/** A page in lines, as somebody reads it. */
export function lettersOf(words: readonly Word[]): string {
  let out = ''; const l = phrasesOf([words]); l.forEach((r, i) => { out += (i ? (sameLine(l[i - 1], r) ? '  ' : '\n') : '') + r.t }); return out
}
/** Kept down to what is said it is read. */
export function textWith(pages: readonly string[], of: number, names?: readonly string[]): Text {
  const out: string[] = []; let left = TEXT_LETTERS
  for (const p of pages.slice(0, TEXT_PAGES)) { if (left <= 0) break; out.push(p.slice(0, left)); left -= p.length }
  if (!out.some((p) => p.trim())) return none('letters')
  return { look: TEXT_LOOK, pages: out, of, ...(names ? { names: names.slice(0, out.length) } : {}), ...(out.length < of || left < 0 ? { cut: true as const } : {}) }
}
async function pdfText(b: Blob): Promise<Text> {
  let task: Awaited<ReturnType<typeof openPdf>>
  try { task = await openPdf(new Uint8Array(await b.arrayBuffer())) } catch { return none('net') }
  try {
    const doc = await task.promise, pages: string[] = []; let size = 0
    for (let i = 1; i <= Math.min(doc.numPages, TEXT_PAGES) && size < TEXT_LETTERS; i++) { const p = await doc.getPage(i), t = lettersOf(await wordsOf(p)); pages.push(t); size += t.length; p.cleanup() }
    return textWith(pages, doc.numPages)
  } catch (e) { return none((e as { name?: string }).name === 'PasswordException' ? 'password' : 'broken') } finally { void task.destroy() }
}
async function tableText(b: Blob, name: string): Promise<Text> {
  const { readTable } = await import('../tables/read')
  try {
    const t = readTable(new Uint8Array(await b.arrayBuffer()), name, true), short = t.sheets.some((s) => s.total > s.rows.length) || t.more > 0
    const x = textWith(t.sheets.map((s) => s.rows.filter((r) => r.some(Boolean)).map((r) => r.filter(Boolean).join('  ')).join('\n')), t.sheets.length + t.more, t.sheets.map((s) => s.name)); return short && !x.none ? { ...x, cut: true } : x
  } catch (e) { return none(e instanceof NotTable ? (e.why === 'locked' ? 'password' : e.why === 'old' ? 'old' : e.why === 'big' ? 'big' : 'broken') : 'broken') }
}
export async function makeText(b: Blob, name: string): Promise<Text> {
  const s = shapeOf(name); if (!b.size) return none('empty')
  try {
    if (s === 'pdf') return await pdfText(b)
    if (s === 'table') return await tableText(b, name)
    if (s === 'word') { const l = await paragraphsOf(b); return typeof l === 'string' ? none(l) : textWith([l.map((p) => p.text).join('\n')], 1) }
    if (s === 'text') {
      let bytes = new Uint8Array(await b.slice(0, TEXT_LETTERS * 2).arrayBuffer()); const all = bytes.length === b.size
      // Cut in the middle of a letter it would be taken for a text of another kind: it ends in a whole line.
      if (!all) bytes = bytes.subarray(0, bytes.lastIndexOf(10) + 1 || undefined)
      const x = textWith([textOf(bytes)], 1); return all || x.none ? x : { ...x, cut: true }
    }
    return none('letters')
  } catch { return none('broken') }
}
