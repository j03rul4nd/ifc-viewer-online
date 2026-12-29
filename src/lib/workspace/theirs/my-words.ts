// ─── The words they wrote ───────────────────────────────────────────────────
import { cell, change, loadCells, oneLine, type Cells } from './store'
import { GENDERS, ONE_FORM, TERMS, type Gender, type Word, type Words } from './terms'
import type { Turner } from './turn'
import { setTurn } from './words'

export const wordKey = (term: string, lang: string): string => `word/${term}/${lang.slice(0, 2)}`
export function readWord(v: unknown, lang: string): Word | null {
  const o = (v ?? {}) as { one?: unknown; more?: unknown; g?: unknown }, one = oneLine(o.one), more = oneLine(o.more) || one
  return one ? { one, more: ONE_FORM.has(lang) ? one : more, g: GENDERS[lang]?.includes(o.g as Gender) ? (o.g as Gender) : '' } : null
}
export function wordsOf(c: Cells = loadCells()): Words {
  const out: Words = {}
  for (const k of Object.keys(c)) {
    const [is, term, lang] = k.split('/'); if (is !== 'word' || !term || !lang || !TERMS.some((t) => t.id === term)) continue
    const w = readWord(cell(c, k), lang), ours = TERMS.find((t) => t.id === term)!.said[lang]?.[0]
    if (w && ours && !(w.one.toLowerCase() === ours[0].toLowerCase() && w.more.toLowerCase() === ours[1].toLowerCase())) (out[term] ??= {})[lang] = w
  }
  return out
}
export const hasWords = (w: Words): boolean => Object.keys(w).length > 0
/** Their word for one thing: to look for it, to head a column. */
export const theirWord = (term: string, lang: string): Word | undefined => wordsOf()[term]?.[lang.slice(0, 2)]
export const saveWord = (term: string, lang: string, w: Word | null): boolean => change({ [wordKey(term, lang)]: w && readWord(w, lang.slice(0, 2)) })

/** What agrees the words, that comes apart. Null: it has not arrived. */
export const bringTurner = (): Promise<Turner | null> => import('./turn').then((m) => m.turner, () => null)

let last = '', wanted = ''
/** The words of the company start to be used. What agrees them comes only when there are some. */
export async function useTheirWords(on: boolean): Promise<void> {
  const words = on ? wordsOf() : {}, key = JSON.stringify(words)
  wanted = key
  if (key === last) return
  if (!hasWords(words)) { last = key; setTurn(null); return }
  const turner = await bringTurner()
  // They may have changed while it came.
  if (!turner || wanted !== key) return
  last = key; setTurn(turner(words))
}

/** Two different things called the same: it is said, and not forbidden. */
export function alike(words: Words, lang: string, term: string, one: string): string | null {
  const w = oneLine(one).toLowerCase(); if (!w) return null
  for (const t of TERMS) { if (t.id === term) continue; const x = words[t.id]?.[lang]?.one ?? t.said[lang]?.[0]?.[0]; if (x?.toLowerCase() === w) return t.id }
  return null
}

/** The plural and the gender we would guess, to be corrected in the same line. */
export function guess(lang: string, one: string): { more: string; g: Gender } {
  const w = oneLine(one), l = w.toLowerCase()
  if (!w || ONE_FORM.has(lang)) return { more: w, g: '' }
  if (/^[A-Z]{2,6}$/.test(w)) return { more: lang === 'en' || lang === 'de' ? `${w}s` : w, g: GENDERS[lang]?.[0] ?? '' }
  // With several words the first one is the noun: "maître d’ouvrage", "punto de revisión". In English and German it is the last.
  const cut = /^(en|de)$/.test(lang) ? -1 : w.search(/\s/)
  const noun = cut < 0 ? w : w.slice(0, cut), after = cut < 0 ? '' : w.slice(cut), stop = after.search(/\s(de|del|des|du|di|da|do|dos|das|della|dello|delle|dei|à|au|aux|en|in|em|na|no|a|al|para|per|pour|por|con|com|amb|avec|sin|sem|sense|sans|senza|sobre|sur|su|y|i|e|et|que|qui)(?=\s|$)|\s(d|l|dell|all)[’']/i)
  // Its adjectives too, and nothing after "de" or "con".
  const adj = stop < 0 ? after : after.slice(0, stop), rest = stop < 0 ? '' : after.slice(stop)
  const g = genderOf(lang, noun.toLowerCase())
  return { more: oneLine(many(lang, noun) + adj.replace(/\S+/g, (x) => many(lang, x)) + rest), g: lang === 'de' ? genderOf(lang, l) : g }
}
function genderOf(lang: string, w: string): Gender {
  if (lang === 'es') return /(ción|sión|dad|tad|tud|umbre|ez|triz|a)$/.test(w) && !/(ma|día|mapa)$/.test(w) ? 'f' : 'm'
  if (lang === 'ca') return /(ció|sió|tat|tut|a)$/.test(w) && !/(ma|dia|mapa)$/.test(w) ? 'f' : 'm'
  if (lang === 'fr') return /(tion|sion|té|ure|ette|ance|ence|ée|ie|ise|ade|ine|elle|esse|ude|ve|che|gne|lle|nte|che)$/.test(w) ? 'f' : 'm'
  if (lang === 'it') return /(zione|sione|tà|tù|trice|a)$/.test(w) && !/ma$/.test(w) ? 'f' : 'm'
  if (lang === 'pt') return /(ção|são|dade|tude|gem|a)$/.test(w) && !/(ma|mapa)$/.test(w) ? 'f' : 'm'
  if (lang === 'de') return /(ung|heit|keit|schaft|ion|tät|ik|ei|e|liste)$/.test(w) ? 'f' : /(chen|lein|ment|um|ma|blatt|bild|modell|projekt|teil)$/.test(w) ? 'n' : 'm'
  return ''
}
function many(lang: string, w: string): string {
  const z = w.slice(0, -1)
  switch (lang) {
    case 'en': return /[^aeiou]y$/i.test(w) ? `${z}ies` : /(s|x|z|ch|sh)$/i.test(w) ? `${w}es` : `${w}s`
    case 'es': return /[áéíóú]n$/i.test(w) ? `${w.slice(0, -2)}${{ á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u' }[w.slice(-2, -1).toLowerCase()]}nes` : /z$/i.test(w) ? `${z}ces` : /[aeiouáéó]$/i.test(w) ? `${w}s` : /[^áéíóúaeiou]?[aei]s$/i.test(w) && w.length > 5 ? w : /en$/i.test(w) && w.length > 5 ? w.replace(/([aeiou])([^aeiou]*en)$/i, (_, a: string, r: string) => `${{ a: 'á', e: 'é', i: 'í', o: 'ó', u: 'ú' }[a.toLowerCase()]}${r}es`) : `${w}es`
    case 'ca': return /a$/i.test(w) ? (/ca$/i.test(w) ? `${w.slice(0, -2)}ques` : /ga$/i.test(w) ? `${w.slice(0, -2)}gues` : `${z}es`) : /[àéèíóòú]$/i.test(w) ? `${z}${{ à: 'a', é: 'e', è: 'e', í: 'i', ó: 'o', ò: 'o', ú: 'u' }[w.slice(-1).toLowerCase()]}ns` : /(s|ç|x)$/i.test(w) ? `${w}os` : `${w}s`
    case 'fr': return /[sxz]$/i.test(w) ? w : /(eau|eu)$/i.test(w) ? `${w}x` : /al$/i.test(w) ? `${z}ux` : `${w}s`
    case 'it': return /[àèìòù]$/i.test(w) || !/[aeio]$/i.test(w) ? w : /ca$/i.test(w) ? `${z}he` : /ga$/i.test(w) ? `${z}he` : /a$/i.test(w) ? `${z}e` : /io$/i.test(w) ? z : /[cg]o$/i.test(w) ? `${z}hi` : `${z}i`
    case 'pt': return /ão$/i.test(w) ? `${w.slice(0, -2)}ões` : /m$/i.test(w) ? `${z}ns` : /[aeo]l$/i.test(w) ? `${z}is` : /[rz]$/i.test(w) ? `${w}es` : /s$/i.test(w) ? w : `${w}s`
    case 'de': return /(ung|heit|keit|schaft|ion|tät|ei)$/i.test(w) ? `${w}en` : /e$/i.test(w) ? `${w}n` : /(chen|lein|el|er)$/i.test(w) ? w : /(um|a|o|i|y)$/i.test(w) ? `${w}s` : `${w}e`
    default: return w
  }
}
