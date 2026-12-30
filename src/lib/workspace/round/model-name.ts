// ─── What a file name says: which delivery, which model, which project ───────
// Pure. "BW_FAC_RVT25_PHASE3" and "BW_INT_RVT25_PHASE3" are two models of one
// project delivered together; "…PHASE4" is the next delivery of each. Offices
// invent their own codes, so a code is not looked up in a list: it is the word
// that changes between names that are otherwise the same.

import { fileStem, isRevision, isStatusLike } from '../../requirements/iso-naming'
import { shortTrades } from '../projects/discipline-words'

const DATE = /\d{4}[-_.]?\d{2}[-_.]?\d{2}(?!\d)|(?<!\d)\d{2}[-_.]\d{2}[-_.]\d{4}/g
/** A delivery with its number, stuck or apart: "PHASE3", "Entrega 2", "rev_03". */
const DELIVERY = /(?<![\p{L}\d])(phase|fase|etapa|stage|entrega|entrega?da|lliurament|delivery|lieferung|livraison|consegna|versi[oó]n?|versione|versão|vers|ver|v|revisi[oó]n?|rev|r)[\s._-]*(\d{1,4})(?:\.(\d{1,2}))?[a-z]?(?![\p{L}\d])/giu
/** The program and the schema it was written with: the same for every file of the office. */
const TOOL = /^(?:rvt|revit|ac|archicad|tekla|allplan|ifc|r)?(?:20)?\d{2}$|^(?:rvt|revit|archicad|tekla|allplan|vectorworks|ifc|ifc\d.*|2x3|4x3|cv\d.*|rv\d.*)$/i
const NOISE = /^(?:copy|copia|kopie|copie|final|def|definitivo|new|nuevo|nueva|old|model|modelo|modell|modèle|modello|export|exported|ok)$/i

/** All the services in one model: it is not the architecture, nor only the air conditioning. */
export const SERVICES = /^(?:mep|mepf|tga|inst|instal\p{L}*|services|impiant\p{L}*|haustechnik)$/iu
/** Different ways to write one discipline are one word. Heating and ventilation are not: those are two models. */
const TRADES: ReadonlyArray<[RegExp, string]> = [
  [/^(?:arq|arqui\w*|arch|archi\w*|arc|ark)$/i, '@A'],
  [/^(?:est|estr|estru\w*|str|strut|struct\w*|tragwerk\w*|twp|statik)$/i, '@S'],
  [/^(?:ele|elc|elec\w*|el[eé]c\w*|elek\w*|elt|elett\w*)$/i, '@E'],
  [/^(?:hvac|mec|mec[aá]n\w*|mech\w*|clima|climatiz\w*)$/i, '@M'],
  [/^(?:plumb\w*|fon|fontaner\w*|san|sanea\w*|sanit\w*)$/i, '@P'],
  [SERVICES, '@I'],
]
/** Codes offices use for a model, and the discipline it is of. */
const CODES: Readonly<Record<string, string>> = {
  FAC: 'A', FAS: 'A', INT: 'A', ARC: 'A', ARK: 'A', EST: 'S', ESTR: 'S', STR: 'S', TWP: 'S', HZG: 'M', HEI: 'M', LFT: 'M', RLT: 'M', KLT: 'M', MEC: 'M', TGA: 'M',
  // Written whole: of that discipline, and each one its own model.
  HEIZUNG: 'M', LÜFTUNG: 'M', KLIMA: 'M', KÄLTE: 'M', CHAUFFAGE: 'M', VENTILATION: 'M', CLIMATISATION: 'M', HLK: 'M', HKLS: 'M', CVCA: 'M',
  SAN: 'P', FON: 'P', PLB: 'P', ELE: 'E', ELC: 'E', ELT: 'E', LAN: 'L', LND: 'L', PAI: 'L', PCI: 'F', SPR: 'F',
}
/** Discipline of a word that is a code; '' when it is not one we know. */
export const codeTrade = (word: string): string => CODES[word.toUpperCase()] ?? ''

/** The words that name the model: without its delivery, status, date, program, or what a download adds. */
export function modelWords(fileName: string): string[] {
  const bare = shortTrades(fileStem(fileName)).replace(/l·l/gi, 'll').replace(/\(\d+\)/g, ' ').replace(DATE, ' ').replace(DELIVERY, ' ')
  const out = bare.split(/[^\p{L}\p{M}\p{N}]+/u).filter((t) => t && !isRevision(t.toUpperCase()) && !isStatusLike(t.toUpperCase()) && !TOOL.test(t) && !NOISE.test(t))
  return [...new Set(out.map((t) => TRADES.find(([re]) => re.test(t))?.[1] ?? t.toUpperCase()))]
}

export type Relation =
  /** The same words: another delivery of it. */
  | 'same'
  /** The same but for a code: two models of one project. */
  | 'sister'
  /** One has a word more. */
  | 'near'
  | 'other'
const isCode = (w: string): boolean => w.startsWith('@') || /^\p{L}{2,6}$/u.test(w)

export function related(a: string, b: string): Relation {
  const x = modelWords(a), y = modelWords(b), onlyA = x.filter((w) => !y.includes(w)), onlyB = y.filter((w) => !x.includes(w)), both = x.filter((w) => y.includes(w))
  if (!x.length || !y.length) return 'other'
  if (!onlyA.length && !onlyB.length) return 'same'
  // What they share has to name something: a number or one letter does not.
  if (!both.some((w) => !w.startsWith('@') && /\p{L}{2}|[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]/u.test(w))) return 'other'
  if (!onlyA.length || !onlyB.length) return 'near'
  return onlyA.every(isCode) && onlyB.every(isCode) && onlyA.length + onlyB.length <= 3 ? 'sister' : 'other'
}

/** Both codes are of the ones offices use: enough to say they are two models without asking. */
export function knownSisters(a: string, b: string): boolean {
  if (related(a, b) !== 'sister') return false
  const x = modelWords(a), y = modelWords(b), known = (w: string): boolean => w.startsWith('@') || !!codeTrade(w)
  return x.filter((w) => !y.includes(w)).every(known) && y.filter((w) => !x.includes(w)).every(known)
}

/** The name of one model and of another of the same project: FAC and INT; or FAC, and FAC with INT inside. */
export function otherModel(a: string, b: string): boolean {
  if (containerLike(a) || containerLike(b)) return false
  if (knownSisters(a, b)) return true
  if (related(a, b) !== 'near') return false
  const x = modelWords(a), y = modelWords(b), code = (w: string): boolean => w.startsWith('@') || !!codeTrade(w), more = [...x.filter((w) => !y.includes(w)), ...y.filter((w) => !x.includes(w))]
  return x.some(code) && y.some(code) && more.every((w) => !!codeTrade(w))
}
/** ISO 19650 names say which model it is with their number, not with a word (./intake, containerCode). */
const containerLike = (n: string): boolean => /(?:^|[-_ ])\d{4,6}(?=[-_ .]|$)/.test(fileStem(n)) && fileStem(n).split(/[-_ ]/).length >= 6

/** What tells each of these names from the others, as it is written: FAC, INT, LAN. '' when nothing does. */
export function codesOf(names: readonly string[]): string[] {
  const all = names.map(modelWords)
  return names.map((n, i) => {
    const own = all[i].filter((w) => !all.every((o) => o.includes(w)))
    return fileStem(n).split(/[^\p{L}\p{M}\p{N}]+/u).filter((t) => own.some((w) => (w.startsWith('@') ? modelWords(`${t}.ifc`)[0] === w : t.toUpperCase() === w))).join(' ')
  })
}

/** Number of a delivery that is not a revision ("PHASE3"): null when the name has none. */
export function deliveryNumber(fileName: string): number | null {
  const m = [...fileStem(fileName).matchAll(DELIVERY)].filter((x) => /^(phase|fase|etapa|stage|entreg|lliur|deliv|liefer|livrai|consegna)/i.test(x[1])).pop()
  return m ? Number(m[2]) * 100 + Number(m[3] ?? 0) : null
}
