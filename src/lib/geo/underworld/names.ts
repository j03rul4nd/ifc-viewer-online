// ─── names ────────────────────────────────────────────────────────────────────
// Names of stations, lines, streets and exits in the reader's language, where the
// map has them (`name:es`, `name:en`). Never translated and never transliterated
// here: what nobody mapped stays as it is written on the wall.

export type NameBook = Record<string, Record<string, string>>

/** Who runs each line, by its local name: a platform then answers to its own company's station. */
export type Operators = Record<string, string>

const LANGS = ['ca', 'de', 'en', 'es', 'fr', 'it', 'ja', 'pt', 'th', 'zh'] as const

/** Every other-language name of what one meets under a street, by its local one. */
export function readNames(elements: ReadonlyArray<unknown>): NameBook {
  const out: NameBook = Object.create(null)
  for (const raw of elements) {
    const t = (raw as { tags?: Record<string, string> })?.tags, name = t?.name
    if (!t || !name || out[name] || !(t.railway || t.public_transport || t.highway)) continue
    const found: Record<string, string> = {}
    for (const l of LANGS) { const v = t[`name:${l}`]; if (v && v !== name) found[l] = v }
    if (Object.keys(found).length > 0) out[name] = found
  }
  return out
}

export function readOperators(elements: ReadonlyArray<unknown>): Operators {
  const out: Operators = Object.create(null)
  for (const raw of elements) {
    const e = raw as { type?: string; tags?: Record<string, string> } | null, t = e?.tags
    if (e?.type === 'way' && t?.railway && t.name && t.operator && !out[t.name]) out[t.name] = t.operator
  }
  return out
}

/** Letters of another script: an English name is then easier to read than the local one. */
const foreign = (s: string): boolean => /[\u0370-\u1fff\u2e80-\uffef]/.test(s)

export function nameIn(book: NameBook, local: string, lang: string): { main: string; local?: string } {
  const own = book[local], l = lang.slice(0, 2)
  const reads = l === 'ja' || l === 'zh' ? /[\u2e80-\uffef]/ : l === 'th' ? /[\u0e00-\u0e7f]/ : null
  const main = own?.[l] ?? (reads?.test(local) || !foreign(local) ? local : own?.en ?? local)
  return main === local ? { main } : { main, local }
}
