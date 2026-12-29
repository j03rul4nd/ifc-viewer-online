// ─── The texts of the company ────────────────────────────────────────────────
// Its conditions, its confidentiality, its foot, its signature and its legal
// notice: always its own words. We bring the empty places and never a text. What
// is between braces fills itself; without a value its line is left out and it is
// said before, so nobody ever reads a pair of braces.

import { DOCS, type Doc } from './look'

export const TEXT_KINDS = ['conditions', 'confidentiality', 'foot', 'signature', 'legal'] as const
export type TextKind = (typeof TEXT_KINDS)[number]
export interface OwnText { id: string; kind: TextKind; /** '' in any language. */ lang: string; /** '' in any paper. */ doc: Doc | ''; text: string }
export const MAX_TEXT = 4000, MAX_TEXTS = 60

export function readTexts(v: unknown): OwnText[] {
  if (!Array.isArray(v)) return []
  return v.flatMap((x: unknown): OwnText[] => {
    const o = (x ?? {}) as Record<string, unknown>, kind = TEXT_KINDS.find((k) => k === o.kind), text = typeof o.text === 'string' ? o.text.replace(/\r\n?/g, '\n').slice(0, MAX_TEXT) : ''
    return kind && text.trim() ? [{ id: typeof o.id === 'string' ? o.id.slice(0, 40) : `${kind}-${text.length}`, kind, lang: typeof o.lang === 'string' && /^[a-z]{2}$/.test(o.lang) ? o.lang : '', doc: DOCS.find((d) => d === o.doc) ?? '', text }] : []
  }).slice(0, MAX_TEXTS)
}

/** The one for that paper in that language: the most exact wins. Null when there is none, or only in another language. */
export function textFor(l: readonly OwnText[], kind: TextKind, doc: Doc, lang: string): OwnText | null {
  const fits = l.filter((t) => t.kind === kind && (!t.doc || t.doc === doc) && (!t.lang || t.lang === lang.slice(0, 2)))
  return fits.sort((a, b) => Number(!!b.lang) * 2 + Number(!!b.doc) - Number(!!a.lang) * 2 - Number(!!a.doc))[0] ?? null
}

export const FIELDS = ['project', 'client', 'version', 'date', 'who', 'company', 'document'] as const
export type FieldKey = (typeof FIELDS)[number]
/** en|es|ca|fr|de|it|pt|ja|zh|th. Any of them is understood in any language. */
const SHEET: Record<FieldKey, string> = {
  project: 'project|proyecto|projecte|projet|Projekt|progetto|projeto|プロジェクト|项目|โครงการ', client: 'client|cliente|client|client|Auftraggeber|cliente|cliente|発注者|客户|ลูกค้า', version: 'version|versión|versió|version|Version|versione|versão|バージョン|版本|เวอร์ชัน',
  date: 'date|fecha|data|date|Datum|data|data|日付|日期|วันที่', who: 'signed by|firma|signa|signé par|Verfasser|firmato da|assinado por|作成者|签字人|ผู้ลงนาม', company: 'company|empresa|empresa|entreprise|Firma|impresa|empresa|会社|公司|บริษัท', document: 'document|documento|document|document|Dokument|documento|documento|文書|文件|เอกสาร',
}
const LANGS = ['en', 'es', 'ca', 'fr', 'de', 'it', 'pt', 'ja', 'zh', 'th'], bare = (s: string): string => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[\s_]+/g, ' ').trim()
/** How a blank is called in a language, as it is written between the braces. */
export const fieldWord = (f: FieldKey, lang: string): string => { const n = LANGS.indexOf(lang.slice(0, 2)); return SHEET[f].split('|')[n < 0 ? 0 : n] }
// "Firma" is the company in German and who signs in Spanish: the language of the person says which.
const byWord = (lang: string): Map<string, FieldKey> => new Map([...FIELDS.flatMap((f) => SHEET[f].split('|').map((w): [string, FieldKey] => [bare(w), f])), ...FIELDS.map((f): [string, FieldKey] => [bare(f), f]), ...FIELDS.map((f): [string, FieldKey] => [bare(fieldWord(f, lang)), f])])
const BLANK = /\{([^{}\n]{1,40})\}/g

/** The blanks of a text: the ones that are known, and the ones that nobody can fill. */
export function blanksOf(text: string, lang: string): Array<{ said: string; field: FieldKey | null }> { const by = byWord(lang); return [...text.matchAll(BLANK)].map((m) => ({ said: m[1], field: by.get(bare(m[1])) ?? null })) }

export interface Filled { text: string; /** Without a value: their lines are not in the text. */ missing: string[] }
export function fill(text: string, values: Partial<Record<FieldKey, string>>, lang: string, /** Written by hand for one paper, by what is between the braces. */ typed: Readonly<Record<string, string>> = {}): Filled {
  const by = byWord(lang), missing: string[] = []
  const lines = text.split('\n').flatMap((l) => {
    let gone = false
    const said = l.replace(BLANK, (_, w: string) => { const f = by.get(bare(w)), v = (typed[bare(w)] ?? (f && values[f]) ?? '').trim(); if (!v) { gone = true; if (!missing.includes(w)) missing.push(w) } return v })
    return gone ? [] : [said]
  })
  return { text: lines.join('\n').replace(/\n{3,}/g, '\n\n').trim(), missing }
}
export const typedKey = bare
