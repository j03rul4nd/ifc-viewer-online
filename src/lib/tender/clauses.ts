// ─── Tender Compliance TC-5: clauses out of a tender PDF, locally ────────────
// Rule-based, no AI, nothing uploaded: pdf.js reads the text in the browser and
// this splitter keeps the sentences that oblige someone (shall / must / deberá
// / doit / muss / deve / ha de / deverá / しなければならない / 必须 / ต้อง …),
// either inside a numbered clause or mentioning BIM delivery vocabulary. Each
// becomes a *proposed* record with page and quote; a person accepts it.

import { nextRecordId } from './register'
import type { RequirementCategory, RequirementRecord, RequirementRegister } from './types'

export interface ClauseCandidate { ref?: string; text: string; page: number; category: RequirementCategory }

// \b is ASCII-only in JS ('deberá' would never match): Unicode-aware edges.
const edge = (alts: string[]) => new RegExp(`(?<![\\p{L}\\p{N}])(?:${alts.join('|')})(?![\\p{L}\\p{N}])`, 'iu')
const MODAL_WORDS = edge([
  'shall', 'must', '(?:is|are) required(?: to)?',
  'deber[áa]n?', 'deben?', 'se exigir[áa]', 'ha(?:n)? de', 'haur[àa]n? de', 'caldr[àa]',
  'doi(?:t|vent)', 'devr(?:a|ont)', 'exig[ée]e?s?',
  'm[üu]ssen', 'muss', 'ist zu', 'sind zu', 'verpflichtet',
  'dev(?:e|ono)', 'dovr(?:à|anno)', 'dever(?:á|ão)', 'obrigat[óo]ri[oa]s?', 'obbligatori[oa]', 'obligatori[oa]s?',
])
const MODAL_CJK = /しなければならない|ものとする|すること|必须|应当|须|ต้อง/
const MODAL = { test: (s: string) => MODAL_WORDS.test(s) || MODAL_CJK.test(s) }

const BIM = /(?<![\p{L}\p{N}])(?:IFC\d?|BIM|IDS|COBie|LOD|LOI|LOIN|BEP|EIR|ISO\s?19650|BCF|model[oe]?s?|maquettes?|Modelle?)(?![\p{L}])|モデル|模型|โมเดล/iu

const CLAUSE_START = /^\s*(?:(?:clause|cl[áà]usula|article|art[íi]culo|artikel|articolo|artigo|art\.)\s+)?((?:\d{1,2}\.){1,4}\d{0,2}|\d{1,2}\)|(?<=(?:clause|cl[áà]usula|article|art[íi]culo|artikel|articolo|artigo|art\.)\s+)\d{1,3})\s+(?=\S)/iu

const CATEGORY: Array<[RegExp, RequirementCategory]> = [
  [/\b(?:naming|nomenclatur|file ?name|nombre de archivo|dateiname|nom de fichier|nome (?:del )?file)\w*/i, 'naming'],
  [/\b(?:clash|colisi|interferenc|kollision|conflit)\w*/i, 'coordination'],
  [/\b(?:deliver|entreg|lliura|liefer|livr|consegn|handover|milestone|hito)\w*/i, 'delivery'],
  [/\b(?:propert|pset|atribut|attribut|IFC|LOI|LOD|classif)\w*/i, 'model_data'],
  [/\b(?:quality|calidad|qualit|qualität|validat)\w*/i, 'quality'],
  [/\b(?:document|plan|BEP|report|informe)\w*/i, 'document'],
]
const categoryOf = (s: string): RequirementCategory => CATEGORY.find(([re]) => re.test(s))?.[1] ?? 'other'

function sentences(s: string): string[] {
  return s.split(/(?<=[.;:!?])\s+(?=[A-ZÁÉÍÓÚÀÈÌÒÙÄÖÜÇ0-9("“])|(?<=[。！？])/u).map((x) => x.trim()).filter(Boolean)
}

/** Pages of plain text (lines separated by \n) → candidate requirements, deduplicated. */
export function extractClauses(pages: readonly string[], max = 300): ClauseCandidate[] {
  const out: ClauseCandidate[] = []
  const seen = new Set<string>()
  pages.forEach((pageText, i) => {
    const page = i + 1
    // Glue lines into paragraphs; a numbered line starts a new clause.
    const blocks: Array<{ ref?: string; body: string }> = []
    let cur: { ref?: string; body: string } | null = null
    for (const raw of pageText.split(/\n/)) {
      const line = raw.replace(/\s+/g, ' ').trim()
      // A blank line ends a paragraph only once its sentence has ended: many PDFs
      // space every line apart.
      if (!line) { if (cur && /[.;:!?。]\s*$/.test(cur.body)) cur = null; continue }
      const m = CLAUSE_START.exec(line)
      if (m) { cur = { ref: m[1].replace(/[.)]$/, ''), body: line.slice(m[0].length) }; blocks.push(cur); continue }
      if (cur) cur.body += (/-$/.test(cur.body) ? '' : ' ') + line
      else { cur = { body: line }; blocks.push(cur) }
    }
    for (const b of blocks) {
      for (const s of sentences(b.body)) {
        if (s.length < 15 || s.length > 1200 || !MODAL.test(s)) continue
        if (!b.ref && !BIM.test(s)) continue
        const key = s.toLowerCase().replace(/\W+/g, ' ')
        if (seen.has(key)) continue
        seen.add(key)
        out.push({ ...(b.ref ? { ref: b.ref.slice(0, 40) } : {}), text: s, page, category: categoryOf(s) })
        if (out.length >= max) return
      }
    }
  })
  return out.slice(0, max)
}

/** Candidates → proposed manual records, linked to the source document. */
export function recordsFromClauses(reg: RequirementRegister, cands: readonly ClauseCandidate[], sourceDoc: string): RequirementRegister {
  let next = reg
  for (const c of cands) {
    const rec: RequirementRecord = {
      id: nextRecordId(next), text: c.text.slice(0, 2000), category: c.category, method: { kind: 'manual' },
      status: 'open', evidence: [], origin: 'proposed', ...(c.ref ? { ref: c.ref } : {}),
      source: { doc: sourceDoc, page: c.page, quote: c.text.slice(0, 400) },
    }
    next = { ...next, records: [...next.records, rec] }
  }
  return next
}
