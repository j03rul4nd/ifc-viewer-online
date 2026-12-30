// What looks like a day or like hours and may be another thing: "mar" is tuesday
// and the sea, "Sun" the day and the sun, "8 h of crane" is what is ordered and
// not what the task takes. Pure: it weighs, and ./understand.ts does.

import type { Hit } from './when'

/** What to do with it: it is that; it is asked and its words stay; or it is a word and nothing more. */
export type Weight = 'sure' | 'ask' | 'word'
interface Line { line: string; /** Without accents and small, letter for letter. */ text: string; lang: string; /** Nothing goes on after this place. */ quiet: (k: number) => boolean }

/** After these it is the sea or the game: "vistas al mar", "la mer". */
const WORDS_BEFORE = new Set('the a al del de la las los du des au en d un una une nel sul dal della do da na no ao um uma'.split(' '))
/** "Côté mer", "lato mar": the side that looks at it. */
const SIDE = new Set('cote lato lado costat vista vistas vue bord front frente fronte cara facade fachada alto alta'.split(' '))
const CALLS = new Set('call phone ring ask tell appeler rappeler demander prevenir contacter chiamare avvisare sentire llamar ligar avisar'.split(' '))

/** A short name of a day counts with its dot, with a number, or alone at one end where nothing else fits. */
export function weighDay(h: Hit, { line, text, lang, quiet }: Line): Weight {
  const l = h.loose; if (!l) return 'sure'
  const name = /^\p{L}+/u.exec(text.slice(l.at))?.[0] ?? '', big = /^\p{Lu}/u.test(line.slice(l.at)), first = l.at === 0, led = text.slice(h.at, l.at).trim(), lead = /(\S+) $/.exec(text.slice(0, l.at))?.[1] ?? ''
  const rest = line.slice(l.at + name.length + (l.dot ? 1 : 0)), last = !rest.trim(), nextBig = /^ \p{Lu}/u.test(rest), stop = quiet(h.to)
  if ((led.length < 4 && WORDS_BEFORE.has(lead)) || (lang === 'en' && lead === 'the') || CALLS.has(lead)) return 'word'
  // "Jeu de clés", "Sun of the south": a thing, and not a day.
  if (first && !l.dot && (l.also || lang === 'en') && /^ (?:de |d['’]|du |des |di |of )/.test(rest)) return 'word'
  if (lang === 'en' || lang === 'de') {
    const sure = big && !first
    // "Fr. Müller" is not a friday.
    if (l.dot) return name === 'fr' && nextBig ? 'ask' : big || !last ? 'sure' : 'ask'
    if (sure) return led || stop ? 'sure' : lang === 'de' ? 'ask' : 'word'
    if (first) return /^[,:;]/.test(rest) ? 'sure' : 'ask'
    return led ? (stop ? 'sure' : 'ask') : stop && name !== 'so' ? 'ask' : 'word'
  }
  if (l.dot) return l.also && (last || nextBig) ? 'ask' : 'sure'
  // In Portuguese "ter" is to have: a sentence begins with it, and hardly ever a tuesday.
  if (name === 'ter' && first && !/^[,:;]/.test(rest)) return 'word'
  if (l.also || (big && !first)) return !led && SIDE.has(lead) ? 'word' : led || stop || first ? 'ask' : 'word'
  return led || stop || first ? 'sure' : 'ask'
}

const OF = /^ (?:de |del |d['’]|des |du |di |della |of |von |da |do )(\p{L}+)|^(?:の|的)(.*)/u
const WORK = /^(?:trabajo|mano|labor|work|labour|travail|main|arbeit|lavoro|manodopera|trabalho|mao|feina|treball)|^(?:作業|仕事|工作|人工)/
/** What is hired by the hour: "rent a crane 8h". */
const HIRE = /(^|\P{L})(?:alquil|llog|rent |rental|hire |hiring|louer|location|miet|leih|noleggi|affitt|alug)|mieten|レンタル|リース|借り|租|เช่า/u
/** Words that go on with the sentence, and are not what the hours are of. */
const LITTLE = new Set('y e i et and und then a al an to the el la los las le les il lo gli o os as en in on at with con amb avec mit com para per for pour fur por par in im am bei antes before avant vor prima despues con sin max maximo como about'.split(' '))

/** Hours of a thing are how much of it, and not what the task takes. */
export function weighHours(h: Hit, { line, text, lang, quiet }: Line, starts: (k: number) => boolean): Weight {
  const rest = text.slice(h.to), of = OF.exec(rest)
  if (of && !starts(h.to + 1)) return WORK.test(of[1] ?? of[2] ?? '') ? 'ask' : 'word'
  if (HIRE.test(text)) return 'ask'
  if (quiet(h.to)) return 'sure'
  // Chinese and Japanese put the thing behind, without a word between.
  if (/^[\u3040-\u30ff\u3400-\u9fff]/.test(rest)) return 'ask'
  const next = /^ (\p{Script=Latin}+)/u.exec(rest)?.[1] ?? '', big = /^ \p{Lu}/u.test(line.slice(h.to)); if (!next || LITTLE.has(next)) return 'sure'
  if (lang === 'de') return big ? 'ask' : 'sure'
  // "2h measure the wall" and "2h Olga" are what it takes; "8h crane" may be not.
  return big || (lang !== 'en' && /(?:[aei]r|re)$/.test(next)) ? 'sure' : 'ask'
}
