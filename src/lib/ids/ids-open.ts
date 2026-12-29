// ─── A file of requirements from outside ─────────────────────────────────────
// "It cannot be read" sends a person back to whoever made it with nothing to
// say. What is wrong is told: it is another kind of file, it is cut or badly
// written (and where), or it asks for nothing.

import { parseIds } from './ids-parser'
import type { IdsDocument } from './ids-types'

export type IdsWrong =
  | { why: 'empty' | 'zip' | 'pdf' | 'ifc' | 'web' | 'text' | 'no-rules' | 'unknown' }
  /** Another XML: how its first word is called. */
  | { why: 'other-xml'; root: string }
  /** Not well written. `line`: where, when the browser says. */
  | { why: 'broken'; line?: number }
export type IdsOpened = { ok: true; xml: string; doc: IdsDocument; /** Of its rules, the ones that ask in a way that is not understood here: they are never said to be met. */ unread: string[] } | ({ ok: false } & IdsWrong)

/** In the letters it says it is written with: a file saved by Windows may not be UTF-8. */
export function decode(bytes: Uint8Array): string {
  const [a, b] = bytes, said = /^<\?xml[^>]*encoding=["']([\w.-]+)["']/.exec(new TextDecoder('latin1').decode(bytes.subarray(0, 200)))?.[1]
  const as = a === 0xff && b === 0xfe ? 'utf-16le' : a === 0xfe && b === 0xff ? 'utf-16be' : said ?? 'utf-8'
  try { return new TextDecoder(as).decode(bytes) } catch { return new TextDecoder().decode(bytes) }
}

export function openIds(bytes: Uint8Array): IdsOpened {
  const no = (w: IdsWrong): IdsOpened => ({ ok: false, ...w }), xml = decode(bytes), text = xml.replace(/^\uFEFF/, '').trimStart()
  if (!text.trim()) return no({ why: 'empty' })
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) return no({ why: 'zip' })
  if (text.startsWith('%PDF')) return no({ why: 'pdf' })
  if (text.startsWith('ISO-10303-21')) return no({ why: 'ifc' })
  if (/^(<!doctype html|<html)/i.test(text) || /^<\?xml[^>]*>\s*(<!doctype html|<html)/i.test(text)) return no({ why: 'web' })
  if (text[0] !== '<') return no({ why: 'text' })
  try {
    const doc = parseIds(text)
    return { ok: true, xml: text, doc, unread: doc.specifications.filter((s) => s.unread).map((s) => s.name) }
  } catch {
    if (typeof DOMParser === 'undefined') return no({ why: 'unknown' })
    const x = new DOMParser().parseFromString(text, 'application/xml'), bad = x.getElementsByTagName('parsererror')[0]
    if (bad) { const line = Number(/(?:line|línea|ligne|Zeile|riga|linha)\D{0,12}(\d+)|^\s*(\d+):\d+/i.exec(bad.textContent ?? '')?.slice(1).find(Boolean)); return no({ why: 'broken', ...(line ? { line } : {}) }) }
    const root = x.documentElement?.localName ?? ''
    return no(root === 'ids' ? { why: 'no-rules' } : root ? { why: 'other-xml', root: root.slice(0, 60) } : { why: 'unknown' })
  }
}
