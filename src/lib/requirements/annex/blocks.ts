// ─── The other way of writing the table: one block per object ───────────────
// "IfcDoor", under it "PropertySet: IFC_DBSUA", and under it one line per
// property with its type. It has no headings and no repeated class, so the
// reader of tables passes over it (read-table.ts). Only what has the three
// parts counts: an object, a set and a line with a type.
//
// Pure.

import { ifcClassNameFromUpper } from '../../ifc-class-names'

type Pages = Array<{ name: string; rows: string[][] }>
/** One set of one object. `entity` '' = every element. */
export interface Block { entity: string; set: string; /** What it says next to the set: "Solo en fase de obra". */ when: string; properties: string[]; attributes: string[]; from: { sheet: string; row: number } }

const CLASS = /^\(?(Ifc[A-Z][A-Za-z]{2,})\)?$/, ALL = /^Ifc\s*(\(\s*\*\s*\)|\*)|^IfcElement$/
const SET = /^(?:property ?set|pset|conjunto de propiedades|set de propiedades|conjunt de propietats|jeu de propri[eé]t[eé]s|gruppo di propriet[aà]|merkmalsgruppe|eigenschaftensatz)\s*:\s*([\p{L}\d_.-]{3,60})\s*(?:\(([^)]{3,120})\))?\s*$/iu
const TYPE = /^(textos?|text|texte|testo|string|cadena|label|n[uú]mero|number|numeric|nombre entier|numero|numerico|zahl|entero|enter|integer|entier|intero|inteiro|ganzzahl|real|decimal|longitud|llargada|length|longueur|lunghezza|comprimento|l[aä]nge|[aá]rea|fl[aä]che|volumen|volume|s[ií] ?\/ ?no|yes ?\/ ?no|oui ?\/ ?non|ja ?\/ ?nein|sim ?\/ ?n[aã]o|bool(?:ean|eano|[eé]en)?|url|enlace|fecha|date|datum|data|ifc(?:label|text|boolean|integer|real|identifier|lengthmeasure|areameasure|volumemeasure|date))\b/iu
const NAME = /^[\p{L}\d][\p{L}\d_ ./²³%-]{1,70}$/u
/** The two a set cannot hold: a space has them of its own. */
const OWN: Record<string, string> = { name: 'Name', longname: 'LongName' }

export function readBlocks(pages: Pages): Block[] {
  const out: Block[] = []
  let entity: string | null = null, now: Block | null = null, half = ''
  for (const p of pages) p.rows.forEach((row, i) => {
    const cells = row.map((c) => c.replace(/\s+/g, ' ').trim()).filter(Boolean), first = cells[0] ?? ''
    if (!first) return
    const cls = CLASS.exec(first), known = cls && ifcClassNameFromUpper(cls[1].toUpperCase())
    if ((known && cells.length === 1) || (ALL.test(first) && cells.length <= 2)) { entity = ALL.test(first) ? '' : known as string; now = null; half = ''; return }
    const set = SET.exec(cells.join(' '))
    if (set) { if (entity !== null) { now = { entity, set: set[1], when: (set[2] ?? '').trim(), properties: [], attributes: [], from: { sheet: p.name, row: i + 1 } }; out.push(now) } half = ''; return }
    // The next numbered part of the document: the table is over.
    if (/^\d{1,2}(\.\d{1,2})+\.?\s+\p{L}/u.test(cells.join(' '))) { entity = null; now = null; return }
    if (!now) return
    if (cells.length < 2 || !TYPE.test(cells[1])) { half = cells.length === 1 && first.includes('_') && NAME.test(first) ? first : ''; return }
    const name = `${half && /^\p{Ll}/u.test(first) ? `${half} ` : ''}${first}`.replace(/_\s+/g, '_'); half = ''
    // As many data sheets as an element has: how many is not said, so it cannot be asked for.
    if (!NAME.test(name) || (/^(url|enlace)/i.test(cells[1]) && /_(\d+|N)$/.test(name))) return
    const own = OWN[name.toLowerCase()], l = own ? now.attributes : now.properties
    if (!l.includes(own ?? name)) l.push(own ?? name)
  })
  return out.filter((b) => b.properties.length + b.attributes.length > 0)
}

/**
 * Fields for a link to a file, as many as an element has ("OBR_Ficha_1", "OBR_Ficha_N"):
 * the document does not say how many, so they are not rules. They are said by name.
 */
export function fileLinks(pages: Pages): Array<{ name: string; page: number }> {
  const out = new Map<string, number>()
  pages.forEach((p, i) => { for (const row of p.rows) {
    const cells = row.map((c) => c.replace(/_\s+/g, '_').trim()).filter(Boolean), at = cells.findIndex((c) => /^\p{L}[\p{L}\d_]{2,60}_(?:\d{1,2}|N)\s*(?:…|\.{2,3})?$/u.test(c))
    if (at < 0 || !/^(?:url|enlace|enlla[cç]|link|lien|collegamento|hyperlink|verkn[uü]pfung)\b/i.test(cells[at + 1] ?? '')) continue
    const name = cells[at].replace(/_(?:\d{1,2}|N)\s*(?:…|\.{2,3})?$/u, '')
    if (!out.has(name)) out.set(name, Number(p.name) || i + 1)
  } })
  return [...out].map(([name, page]) => ({ name, page }))
}

/** Pages with a table that speaks of several IFC classes, of which nothing was taken. They are said: silence would pass for "it asks for nothing". */
export function unreadTables(pages: Pages, read: ReadonlySet<string>): number[] {
  return pages.flatMap((p, i) => {
    if (read.has(p.name)) return []
    const rows = p.rows.filter((r) => r.filter((c) => c.trim()).length >= 3), classes = rows.flatMap((r) => r.flatMap((c) => c.match(/\bIfc[A-Z][A-Za-z]{2,}/g) ?? []))
    return rows.length >= 5 && classes.length >= 3 ? [Number(p.name) || i + 1] : []
  })
}
