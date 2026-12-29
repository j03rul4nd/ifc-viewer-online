// ─── What the document says that is not in it ────────────────────────────────
// Two silences that would pass for "it asks for nothing else". Nine of 55 tenders
// from abroad send the reader to a table in another file, and one keeps its 31
// sheets as pictures without a letter. Both are said, never guessed.
//
// Pure.

export interface Elsewhere { /** As it is written: "Anlage A3". */ name: string; page: number }

const REF = /(?<!\p{L})(Anexo|Anejo|Annex|Annexe|Appendix|Anlage|Anhang|Allegato|Bilaga|Bijlage|Bilag|Vedlegg|Liite|Apêndice|Załącznik(?:a|u|iem)?|Příloh[ay]|ANEXO|ANEJO|ANNEX|ANNEXE|APPENDIX|ANLAGE|ANHANG|ALLEGATO|BILAGA|BIJLAGE)\s+(?:n(?:[.ºo°]|r\.?)\s*|č\.\s*)?([A-Z]{0,2}\d{1,2}(?:\.\d{1,2})?[a-z]?|[A-Z]|[IVX]{1,4}|LOIN?-\p{L}+)(?![\p{L}\d]|\.\d|[\s,–-]*(?:art\b|del? (?:D\.|[Dd]ecreto|R\.?D|Real|Reglamento|Directiva)|of the (?:Act|Directive|Regulation)|der (?:Verordnung|Richtlinie|HOAI)))/gu
const HE = /נספח\s+(\d{1,2}|[א-ת]{1,2}'?)(?![\p{L}\d])/gu
/** It holds data of the elements, not the insurance or the timetable. */
const DATA = /\bLOIN?\b|\bLOD\b|\bIDS\b|Pset|attribut|atribut|propert|propriet|propiedad|eigenschap|eigenschaft|merkmal|egenskap|param[eèé]t|klassifi|clasifica|classific|requisitos de informaci|information requirement|informationsanforderung|informationsbedarf|wymaga[nń] informac|matri[xzc]|schede informative|interoperab|objektkatalog|BIM[- ]Standards|datenfeld|פרמטר|מאפיינ/i

/** "Ver Anexo I de este documento": it is further on, not in another file. */
const INSIDE = /^[\s,]*(?:de(?:l| este| esta)? (?:presente |mismo )?(?:documento|pliego|gu[ií]a)|d’aquest document|of (?:this|the present) document|du pr[eé]sent document|dieses Dokuments|del presente documento|deste documento|van dit document)/i

const words = (row: string[]): string => row.join(' ').replace(/[\u200e\u200f\u202a-\u202e]/g, '').replace(/\s+/g, ' ').trim()
const key = (kind: string, id: string): string => `${kind.slice(0, 4).toLowerCase()} ${/^LOI/.test(id) ? 'loin' : id}`

/** Annexes with data that the text sends to and that do not begin in any of its pages. */
export function elsewhere(pages: string[][][], title = ''): Elsewhere[] {
  const seen = new Map<string, Elsewhere>(), here = new Set<string>(), own = new Map<string, number>()
  const refs = (t: string): Array<{ k: string; name: string; at: number; end: number }> => [
    ...[...t.matchAll(REF)].map((m) => ({ k: key(m[1], m[2]), name: m[0].replace(/\s+/g, ' '), at: m.index, end: m.index + m[0].length })),
    ...[...t.matchAll(HE)].map((m) => ({ k: key('נספח', m[1]), name: m[0], at: m.index, end: m.index + m[0].length })),
  ]
  for (const x of refs(title.replace(/[_-]+/g, ' '))) here.add(x.k)
  pages.forEach((rows, i) => {
    const lines = rows.map(words).filter(Boolean)
    // An annex begins at the top of a page, or alone in its line; a list of annexes names several, one under another.
    const begins = lines.map((l, n) => ({ n, l, x: refs(l)[0] })).filter((b) => b.x && b.x.at < 3 && !/(\.{3,}|\s)\d{1,3}$/.test(b.l.slice(b.x.end)))
    const list = new Set(begins.map((b) => b.x.k)).size >= 3
    if (!list) for (const b of begins) if (b.n < 6 || b.l.length < b.x.end + 60) here.add(b.x.k)
    // Its own name, at the foot or at the head of its pages: "18 ANEXO VI", "REQUERIMIENTOS BIM   ANEXO VI".
    for (const l of lines) { const x = refs(l).pop(); if (x && x.end >= l.length - 1 && (/^\d{0,3}$/.test(l.slice(0, x.at).trim()) || (i === 0 && x.at < 60 && l.slice(0, x.at) === l.slice(0, x.at).toUpperCase()))) own.set(x.k, (own.get(x.k) ?? 0) + (i === 0 ? 2 : 1)) }
    const text = lines.join(' ')
    for (const x of refs(text)) if (!INSIDE.test(text.slice(x.end, x.end + 40)) && !seen.has(x.k) && DATA.test(text.slice(Math.max(0, x.at - 160), x.end + 160))) seen.set(x.k, { name: x.name, page: i + 1 })
  })
  return [...seen].filter(([k]) => !here.has(k) && (own.get(k) ?? 0) < 2).map(([, v]) => v).slice(0, 6)
}

/** Letters of a page, to tell the ones with next to none. */
export const lettersOf = (rows: string[][]): number => (rows.flat().join('').match(/\p{L}/gu) ?? []).length
/** Under this many letters a page is looked at, to see whether it is a picture. */
export const FEW = 80

/**
 * Pages kept as a picture: a scan, or a table that was pasted, says nothing to a
 * program. `drawn`: the ones, among those with next to no letters, that have
 * something painted; the back of a sheet, blank, has nothing to be read.
 */
export function pictures(pages: string[][][], drawn: ReadonlySet<number>): number[] {
  // A cover is a picture and asks for nothing.
  return pages.flatMap((rows, i) => (i > 0 && i < pages.length - 1 && drawn.has(i + 1) && lettersOf(rows) < FEW ? [i + 1] : []))
}
