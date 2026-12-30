// ─── A noun changed, and what agrees with it ────────────────────────────────
// Spanish, Catalan, French, Italian and Portuguese. When the new noun has another
// gender, the article and the adjectives that are certainly its own change too. If
// a word is left that could belong to it or to another noun, it answers null and
// our sentence stays as it was: an old word is better than a mistake.
import type { G2 } from './forms'
import { formOf } from './forms'
import { NOUNS } from './nouns'

export interface Tok { s: string; /** A noun of ours: the new one is put here. */ to?: { s: string; g: G2; was: G2; many: boolean }; word: boolean }
const VOWEL = /^h?[aeiouyàáâèéêëìíîïòóôùúûœæ]/i
const groups = (w: string): number => (w.match(/[aeiouàáèéíïòóúü]+/gi) ?? []).length
/** A feminine whose first a is the strong one: el acta, el área. */
const strongA = (w: string): boolean => { const x = w.split(' ')[0]!; return /^h?á/i.test(x) || (/^h?a/i.test(x) && !/[áéíóú]/i.test(x) && groups(x) === 2) }
const caLa = (w: string): boolean => /^h?[iu]/i.test(w) && !(/[àèéíòóú]/i.test(w) ? /^h?[íú]/i.test(w) : groups(w) <= 2)
const itLo = (w: string): boolean => /^(s[^aeiou]|z|gn|ps|pn|x|y|i[aeou])/i.test(w)

const IT_PREP: Record<string, string> = { di: 'de', a: 'a', da: 'da', in: 'ne', su: 'su' }
const IT_ART: Record<string, string> = { il: 'l', lo: 'llo', la: 'lla', 'l’': 'll’', i: 'i', gli: 'gli', le: 'lle' }
/** What each language joins: "de" + "el". An empty one is not joined. */
const JOIN: Record<string, Record<string, string>> = {
  es: { 'de el': 'del', 'a el': 'al' },
  ca: { 'de el': 'del', 'a el': 'al', 'per el': 'pel', 'de els': 'dels', 'a els': 'als', 'per els': 'pels' },
  fr: { 'de le': 'du', 'à le': 'au', 'de les': 'des', 'à les': 'aux' },
  pt: Object.fromEntries(['o', 'a', 'os', 'as'].flatMap((x) => [[`de ${x}`, `d${x}`], [`em ${x}`, `n${x}`], [`por ${x}`, `pel${x}`], [`a ${x}`, { o: 'ao', a: 'à', os: 'aos', as: 'às' }[x]!]])),
  it: Object.fromEntries(Object.entries(IT_PREP).flatMap(([p, a]) => Object.entries(IT_ART).map(([d, b]) => [`${p} ${d}`, a + b]))),
}
const SPLIT: Record<string, Record<string, [string, string]>> = Object.fromEntries(Object.entries(JOIN).map(([l, m]) => [l, Object.fromEntries(Object.entries(m).map(([k, v]) => [v, k.split(' ') as [string, string]]))]))
const ARTS: Record<string, RegExp> = { es: /^(el|la|los|las)$/, ca: /^(el|la|l’|els|les)$/, fr: /^(le|la|l’|les)$/, it: /^(il|lo|la|l’|i|gli|le)$/, pt: /^(o|a|os|as)$/ }
const article = (lang: string, g: G2, many: boolean, next: string, nounNext: boolean): string => {
  if (lang === 'es') return many ? (g === 'm' ? 'los' : 'las') : g === 'm' || (nounNext && strongA(next)) ? 'el' : 'la'
  if (lang === 'pt') return (g === 'm' ? 'o' : 'a') + (many ? 's' : '')
  if (lang === 'fr') return many ? 'les' : VOWEL.test(next) ? 'l’' : g === 'm' ? 'le' : 'la'
  if (lang === 'ca') return many ? (g === 'm' ? 'els' : 'les') : VOWEL.test(next) && !(g === 'f' && caLa(next)) ? 'l’' : g === 'm' ? 'el' : 'la'
  if (many) return g === 'f' ? 'le' : VOWEL.test(next) || itLo(next) ? 'gli' : 'i'
  return VOWEL.test(next) && !itLo(next) ? 'l’' : g === 'f' ? 'la' : itLo(next) ? 'lo' : 'il'
}
/** Between the article and the noun, or after it: they show no gender and may be passed over. */
const PASS: Record<string, RegExp> = {
  es: /^(\d+|cada|dos|tres|cuatro|cinco|su|sus|tu|tus|mi|mis|qué|más|grandes?|siguientes?|mejor(es)?|posibles?)$/,
  ca: /^(\d+|cada|dos|dues|tres|cap|quatre|cinc|més|grans?|següents?|possibles?)$/,
  fr: /^(\d+|chaque|deux|trois|quatre|cinq|sa|son|ses|ta|ton|tes|ma|mon|mes|votre|vos|notre|nos|leur|leurs|même|mêmes|autres?|quelques|plusieurs|grandes?|des|d’|\p{L}+ième|autres|autre|deux|trois|mêmes?)$/u,
  it: /^(\d+|ogni|due|tre|quattro|cinque|loro|grandi?|quali|quale|seguenti?|possibili)$/,
  pt: /^(\d+|cada|três|quatro|cinco|mais|grandes?|seguintes?|possíveis|que|quais|qual)$/,
}
const AFTER: Record<string, RegExp> = {
  es: /^(no|ya|aún|más|muy|todavía|recién|y|o|e|ni|bien|mal|sin|anterior(es)?|actual(es)?|siguientes?|pendientes?|bcf|ifc|está|están|esté|estén|es|son|sea|sean|fue|fueron|ha|han|haya|sido|sigue|siguen|queda|quedan|quedará|vuelve|estar|estaba|estaban|parece|parecen|estará|estarán|puede|debe|será|ser|quedar)$/,
  ca: /^(no|ja|encara|més|molt|i|o|ni|ben|mal|sense|anteriors?|actuals?|següents?|pendents?|bcf|ifc|està|estan|estigui|estiguin|és|són|sigui|siguin|ha|han|hagi|estat|continua|continuen|segueix|segueixen|queda|queden|quedarà|serà|ser|estar|estava|estaven|sembla|semblen|estarà|estaran|va|van|pot)$/,
  fr: /^(ne|n’|pas|déjà|encore|plus|très|et|ou|ni|bien|mal|bcf|ifc|est|sont|était|étaient|soit|soient|a|ont|été|reste|restent|sera|seront|être|semble|semblent|rester|toujours|jamais|non|peut|doit|vient|viennent)$/,
  it: /^(non|già|ancora|più|molto|e|o|né|ben|mal|precedent[ei]|attual[ei]|seguent[ei]|bcf|ifc|è|sono|sia|siano|era|erano|stat[oaie]|resta|restano|rimane|rimangono|sarà|saranno|essere|viene|vengono|sembra|sembrano|risulta|risultano|può|deve)$/,
  pt: /^(não|já|ainda|mais|muito|e|ou|nem|bem|mal|anterior(es)?|atual|atuais|seguintes?|pendentes?|bcf|ifc|está|estão|esteja|estejam|é|são|seja|sejam|foi|foram|sido|continua|continuam|fica|ficam|ficará|será|serão|ser|estar|estava|estavam|parece|parecem|volta|pode|deve)$/,
}
const PRON: Record<string, RegExp | null> = { es: /^(.*(?:[aei]r|[áéíó]\p{L}*[aeinsz]))(l[oa]s?)$/iu, ca: null, fr: null, it: /^(.*(?:ar|er|ir|[aei]))(l[oaie])$/i, pt: null }
const FLIP: Record<string, string> = { la: 'lo', lo: 'la', las: 'los', los: 'las', li: 'le', le: 'li' }
const PREP = /^(de|d’|des|del|dels|dal|di|du|do|dos|da|das|dell’|della|dello|dei|degli|delle|en|em|in|no|na|nos|nas|nel|nella|dans|sur|a|à|al|ao|au|con|amb|avec|com|par|por|per|para|pour|pela|pelo|entre|sin|sense|sans|senza|sem|desde|depuis)$/i

/** After these a participle does not agree: "ha cambiado", "ont disparu". */
const HAVE: Record<string, RegExp> = {
  es: /^(he|has|ha|hemos|habéis|han|haya|hayas|hayan|había|habían|hubiera|hubiese|haber|habrá|habrán)$/, ca: /^(he|has|ha|hem|heu|han|hagi|hagin|havia|havien|haver|haurà)$/,
  fr: /^(ai|as|a|avons|avez|ont|ait|aient|avait|avaient|avoir|aura|auront|j’ai)$/, it: /^(ho|hai|ha|abbiamo|avete|hanno|abbia|abbiano|aveva|avevano|avere|avrà)$/, pt: /^(tem|têm|tenha|tinha|tinham|ter|terá)$/,
}
const ADV = /^(no|ya|aún|solo|también|ja|encara|pas|déjà|encore|non|già|ancora|não|já|ainda|plus|jamais|bien|nunca)$/
const had = (lang: string, toks: Tok[], words: number[], p: number): boolean => { for (let q = p - 1; q >= 0 && q >= p - 3; q--) { const w = toks[words[q]!]!.s.toLowerCase(); if (HAVE[lang]!.test(w)) return true; if (!ADV.test(w)) return false } return false }
/** Forms that stand for nothing in particular: "todo lo que", "qué es nuevo", "aquí mismo". */
const NEUTRAL: Record<string, RegExp> = {
  es: /^(todo|solo|mucho|poco|cuánto|medio|claro|cierto|largo|alto|primero|segundo|listo|hecho|dicho|visto|uno|una|debido|cuarto|lado|cuidado|dado|adjunto|junto|activo|distinto|secreto|seguro)$/, ca: /^(tot|sol|molt|poc|quant|massa|clar|cert|primer|segon|fet|dit|vist|un|una|dret|junt|llarg|alt|pres|secret|unit|segur)$/,
  fr: /^(tout|ce|seul|fait|un|une|quel|plein|droit|même|tel|petit|vide|suivant|vu|pris|compris|suivi|secret|parti|produit|gratuit|récent|certain|normal|présent|complet|bon|prêt)$/,
  it: /^(tutto|solo|molto|poco|quanto|altro|certo|primo|fatto|detto|visto|un|una|uno|sotto|stato|lato|letto|subito|dato|preciso|proprio|prima|quello|vero|giusto|sicuro|pronto|stesso|questo)$/, pt: /^(tudo|só|muito|pouco|quanto|certo|primeiro|feito|visto|um|uma|lado|dado|pronto|junto|gratuito|direito|preciso|seguro|claro)$/,
}
const WHAT: Record<string, RegExp> = {
  es: /^(qué|que|lo|todo|algo|nada|esto|eso|ello|aquí|ahora|así|hoy)$/, ca: /^(què|que|tot|res|això|allò|ho|aquí|ara|així|avui)$/, fr: /^(que|ce|cela|ça|rien|tout|quoi|on|c’|qu’|ici)$/,
  it: /^(ciò|che|cosa|tutto|niente|nulla|qui|così|oggi|ora)$/, pt: /^(que|tudo|isso|isto|nada|aqui|assim|hoje|agora)$/,
}

const cap = (like: string, s: string): string => (/^\p{Lu}/u.test(like) && !/^\p{Lu}/u.test(s) ? s[0]!.toUpperCase() + s.slice(1) : s)
const SINGLE: Record<string, readonly (readonly [RegExp, string])[]> = { es: [[/ciones$/, 'ción'], [/es$/, ''], [/s$/, '']], ca: [[/cions$/, 'ció'], [/es$/, 'a'], [/s$/, '']], fr: [[/aux$/, 'al'], [/s$/, '']], it: [[/i$/, 'o'], [/i$/, 'e'], [/e$/, 'a']], pt: [[/ções$/, 'ção'], [/s$/, '']] }
const known = (lang: string, w: string): G2 | undefined => {
  const n = NOUNS[lang]!, x = w.toLowerCase(), at = (y: string): G2 | undefined => (n.f.has(y) ? 'f' : n.m.has(y) ? 'm' : undefined)
  const g = at(x); if (g || x.length < 5) return g
  for (const [re, end] of SINGLE[lang]!) if (re.test(x)) { const h = at(x.replace(re, end)); if (h) return h }
  return undefined
}
const DET = /^(un|una|uno|une|unos|unas|uns|unes|um|uma|est[ea]s?|es[ea]s?|aquest[as]?|aquesta|ce|cet|cette|ces|son|sa|ses|votre|vos|notre|leur|sua?|tua?|sus?|tus?|questa?|ogni|cada|chaque|cap|aucune?|ningún|ninguna|nessuna?|nenhuma?|otra?|otro|autre|altra?|outra?|cuya|cuyo|toute|dernière|première|prochaine|nouvelle|nueva|última|\d+)$|’$/
const SOLID = /^(recorridos?|puestos|llocs|postos|recorreguts?|certificados?|certificats?|certificati?|resultados?|resultats?|partie|propriétés?|données?|score)$/i
/** A noun that we know at that place. "arrivée", "prise": only a noun after an article. */
const nounAt = (lang: string, toks: Tok[], words: number[], p: number): G2 | undefined => {
  const w = toks[words[p]!]!.s, g = known(lang, w)
  const back = toks[words[p - 1] ?? -1]?.s.toLowerCase() ?? ''
  if (g && VERB[lang]!.test(w) && !DET.test(back) && !ARTS[lang]!.test(back) && !SPLIT[lang]?.[back] && !PREP.test(back)) return undefined
  if (!g || !formOf(lang, w) || SOLID.test(w)) return g
  return DET.test(back) || ARTS[lang]!.test(back) || SPLIT[lang]?.[back] || (p > 0 && /^\p{Lu}/u.test(w)) ? g : undefined
}
/** Adverbs that look like adjectives: "solo se ha", "todo lo que". */
const ALL = /^(tod[oa]s?|tot|tota|tots|totes|tout|toute|tous|toutes|tutt[oaie]|ambos|ambas)$/, ALLS: Record<string, string> = { tot: 'tota', tota: 'tot', todo: 'toda', toda: 'todo', tout: 'toute', toute: 'tout', tutto: 'tutta', tutta: 'tutto', tutti: 'tutte', tutte: 'tutti' }
/** "un solo proyecto": here it is no adverb. */
const SOLE: Record<string, string> = { solo: 'sola', sola: 'solo', sol: 'sola', solos: 'solas', solas: 'solos' }
const ADVERB = /^(solo|todo|mucho|poco|medio|tot|sol|molt|poc|tout|seul|tutto|solo|molto|poco|tudo|só|muito|pouco)$/
/** "ninguno de sus elementos", "una de las dos": it agrees with what follows. */
const SOME = /^(ningun[oa]|algun[oa]s?|un[oa]?|otr[oa]s?|tod[oa]s|much[oa]s|poc[oa]s|cap|algun[as]?|altr[aeio]s?|aucune?|une?|certain[e]?s|toute?s|lequel|laquelle|nessun[oa]|alcun[ie]|uno|una|nenhuma?|algum[a]?s?|uma?|outr[oa]s?|cuál|quale)$/

/** "clos", "pris": in French one and several are written the same. */
const fit = (lang: string, w: string, many: boolean): ReturnType<typeof formOf> => { const f = formOf(lang, w); return f && lang === 'fr' && many && f.g === 'm' && !f.many && /[sx]$/.test(w) ? { g: 'm', many: true, other: `${f.other}s` } : f }

/** `bare`: the noun is not in the sentence, it is what the sentence speaks of. */
export function agree(lang: string, toks: Tok[], bare = false): string[] | null {
  const out = toks.map((t) => t.to?.s ?? t.s), taken = new Set<number>()
  const words = toks.map((_, i) => i).filter((i) => toks[i]!.word)
  const pass = PASS[lang]!, after = AFTER[lang]!, arts = ARTS[lang]!, split = SPLIT[lang] ?? {}, join = JOIN[lang] ?? {}
  const near = (p: number, q: number): boolean => { if (p < 0 || q < 0 || p >= words.length || q >= words.length) return false; const between = toks.slice(Math.min(words[p]!, words[q]!) + 1, Math.max(words[p]!, words[q]!)); return between.every((t) => /^\s*$/.test(t.s)) }
  const nounsChanged = words.filter((i) => toks[i]!.to && toks[i]!.to!.g !== toks[i]!.to!.was)

  words.forEach((i, p) => {
    const to = toks[i]!.to
    if (!to) return
    taken.add(i)
    const diff = to.g !== to.was
    // To the left: the adjectives, and at the end the article with its preposition.
    let q = p - 1, first = i
    for (; q >= 0 && near(q, q + 1); q--) {
      const j = words[q]!, t = toks[j]!, w = t.s.toLowerCase()
      if (t.to || arts.test(w) || split[w]) break
      const f = /^\{\{/.test(w) ? undefined : (/^(un|una|uno|l’|el|la|los|las|il)$/.test(toks[words[q - 1] ?? -1]?.s.toLowerCase() ?? '') && SOLE[w] ? { g: /as?$/.test(w) ? 'f' as const : 'm' as const, many: /s$/.test(w), other: SOLE[w]! } : formOf(lang, w))
      if (f && f.g === to.was && (f.many === to.many || w === 'dos')) { if (diff) out[j] = cap(t.s, f.other); taken.add(j); first = j }
      else if (pass.test(w) || /^\{\{/.test(w)) { taken.add(j); first = j }
      else break
    }
    sound(lang, toks, out, words, p, first, to.g)
    if (q >= 0 && near(q, q + 1)) {
      const j = words[q]!, w = toks[j]!.s.toLowerCase(), next = out[first]!, own = first === i
      if (arts.test(w) && !(lang === 'pt' && w === 'a' && !own)) {
        const prev = q > 0 && near(q - 1, q) ? words[q - 1]! : -1, prep = prev >= 0 ? toks[prev]!.s.toLowerCase() : ''
        const art = article(lang, to.g, to.many, next, own)
        const one = join[`${prep} ${art}`]
        taken.add(j)
        if (one && /^(de|a|à|per|di|da|in|su|em|por)$/.test(prep)) { out[prev] = cap(toks[prev]!.s, one); out[j] = ''; blank(toks, out, prev, j) }
        else { out[j] = cap(toks[j]!.s, art) }
        // "todo el modelo", "tout le projet".
        if (prev >= 0 && diff && ALL.test(prep)) { const all = formOf(lang, prep) ?? { other: ALLS[prep] }; if (all.other) { out[prev] = cap(toks[prev]!.s, all.other); taken.add(prev) } }
        glue(toks, out, j, first)
      } else if (split[w]) {
        const [prep] = split[w]!
        const art = article(lang, to.g, to.many, next, own), one = join[`${prep} ${art}`]
        out[j] = cap(toks[j]!.s, one ?? `${prep} ${art}`); taken.add(j)
        glue(toks, out, j, first)
      } else if ((lang === 'fr' || lang === 'ca') && /^(de|d’|que|qu’)$/.test(w)) {
        const v = VOWEL.test(next)
        out[j] = cap(toks[j]!.s, v ? (w[0] === 'd' ? 'd’' : lang === 'fr' ? 'qu’' : 'que') : w[0] === 'd' ? 'de' : 'que')
        glue(toks, out, j, first)
      }
    }
    // To the right: what is said of it.
    for (let r = p + 1; r < words.length && near(r - 1, r); r++) {
      const j = words[r]!, t = toks[j]!, w = t.s.toLowerCase()
      if (t.to || arts.test(w) || SOLID.test(w) || /^(un|una|uno|une|unos|unas|um|uma|est[ea]s?|aquest[as]?|aquesta|cette|ce|cet|quest[oaie]|otr[oa]s?|altr[aeio]|outr[oa]s?)$/.test(w)) break
      const f = fit(lang, w, to.many)
      if (f && (had(lang, toks, words, r) || ADVERB.test(w))) { if (!(lang === 'fr' && (f.g === 'f' || f.many))) taken.add(j); continue }
      if (f && f.g === to.was && f.many === to.many) { if (diff) out[j] = cap(t.s, f.other); taken.add(j) } else if (!after.test(w)) break
    }
  })
  if (lang === 'es') conj(toks, out, words)
  if (!nounsChanged.length) return out
  return rest(lang, toks, out, words, taken, near, bare) ? out : null
}

/** "e" before the sound i, "u" before the sound o: "láminas e imágenes". */
function conj(toks: Tok[], out: string[], words: number[]): void {
  for (let p = 0; p + 1 < words.length; p++) {
    const j = words[p]!, w = toks[j]!.s.toLowerCase(), k = words[p + 1]!
    if (!/^[yeou]$/.test(w) || out[k] === toks[k]!.s) continue
    out[j] = cap(toks[j]!.s, /^[ye]$/.test(w) ? (/^h?[ií](?!e)/i.test(out[k]!) ? 'e' : 'y') : /^h?[oó]/i.test(out[k]!) ? 'u' : 'o')
  }
}
/** French and Italian change the word before a vowel: ce/cet, nouveau/nouvel, un/uno. */
function sound(lang: string, toks: Tok[], out: string[], words: number[], p: number, first: number, g: G2): void {
  for (let q = p - 1; q >= 0 && words[q]! >= first; q--) {
    const j = words[q]!, next = out[words[q + 1]!]!, v = VOWEL.test(next), w = out[j]!.toLowerCase(), many = toks[words[p]!]!.to!.many
    let n = w
    if (lang === 'fr' && !many) {
      if (/^(ce|cet)$/.test(w)) n = v ? 'cet' : 'ce'
      else if (/^nouve(au|l)$/.test(w)) n = v ? 'nouvel' : 'nouveau'
      else if (/^(son|sa|ton|ta|mon|ma)$/.test(w)) n = g === 'm' || v ? w[0] + 'on' : w[0] + 'a'
    } else if (lang === 'it' && !many) {
      if (/^(un|uno|una|un’)$/.test(w)) n = g === 'f' ? (v ? 'un’' : 'una') : itLo(next) ? 'uno' : 'un'
      else if (/^nessun/.test(w)) n = g === 'f' ? (v ? 'nessun’' : 'nessuna') : itLo(next) ? 'nessuno' : 'nessun'
    } else if (lang === 'es' && !many && g === 'f' && q === p - 1 && strongA(next)) n = w.replace(/^(alg|ning)una$/, '$1ún').replace(/^una$/, 'un')
    if (n !== w) { out[j] = cap(toks[j]!.s, n); glue(toks, out, j, words[q + 1]!) }
  }
}
/** The space after a word that ends in ’ goes; the one it needs comes. */
function glue(toks: Tok[], out: string[], j: number, next: number): void {
  if (next === j + 1) { if (!/’$/.test(out[j]!) && /’$/.test(toks[j]!.s)) out[j] += ' '; return }
  if (/’$/.test(out[j]!) && next === j + 2) out[j + 1] = ''
}
function blank(_toks: Tok[], out: string[], prev: number, j: number): void { for (let k = prev + 1; k < j; k++) out[k] = '' }

/** The words that are left: each must have an owner. */
function rest(lang: string, toks: Tok[], out: string[], words: number[], taken: Set<number>, near: (p: number, q: number) => boolean, bare = false): boolean {
  const arts = ARTS[lang]!, pass = PASS[lang]!, after = AFTER[lang]!
  // Another noun that we know keeps its own words.
  let lost = false
  words.forEach((i, p) => {
    if (taken.has(i) || (bare && formOf(lang, toks[i]!.s) && !SOLID.test(toks[i]!.s) && !ARTS[lang]!.test(toks[words[p - 1] ?? -1]?.s.toLowerCase() ?? ''))) return
    const g = nounAt(lang, toks, words, p), t0 = toks[i]!.s.toLowerCase()
    if (!g) return
    taken.add(i)
    for (const step of [-1, 1]) for (let q = p + step; q >= 0 && q < words.length && near(q, q - step); q += step) {
      const j = words[q]!, w = toks[j]!.s.toLowerCase(), f = formOf(lang, w)
      if (taken.has(j)) break
      if (arts.test(w) || SPLIT[lang]?.[w]) {
        if (step < 0) { taken.add(j); const a = words[q - 1]; if (a !== undefined && near(q - 1, q) && /^(tod|tot|tout|tutt|tod)/i.test(toks[a]!.s)) taken.add(a) }
        break
      }
      if (f && lang !== 'it' && step > 0 && f.many !== /[sx]$/.test(t0)) break
      // "la regla de la casa activada": of the rule, or of the house?
      if (f && f.g === g && step > 0 && toks.some((x, k) => x.to && k < i && x.to.g !== x.to.was && x.to.was === g && x.to.many === f.many && toks.slice(k + 1, i).filter((y) => y.word).length <= 2 && toks.slice(k + 1, i).some((y) => /^(de|del|dels|des|du|d’|di|do|da)$/i.test(y.s)))) return void (lost = true)
      if (f ? f.g === g : (step < 0 ? pass : after).test(w)) { if (f) taken.add(j) } else break
    }
  })
  if (lost) return false
  const fwdOf = (p: number): string => toks[words[p + 1] ?? -1]?.s.toLowerCase() ?? ''
  /** After "une des deux maquettes", what is one goes with it. */
  let oneOf: G2 | undefined
  const turned = (g: G2, many: boolean | null, before = Infinity): boolean => toks.some((x, k) => x.to && k < before && x.to.g !== x.to.was && x.to.was === g && (many === null || x.to.many === many))
  for (let p = 0; p < words.length; p++) {
    const i = words[p]!, t = toks[i]!, w = t.s.toLowerCase()
    if (taken.has(i)) continue
    if (bare && arts.test(w) && near(p, p + 1)) {
      const n = toks[words[p + 1]!]!.s, far = /^(plus|moins|más|menos|més|menys|più|meno|mais)$/.test(n) ? toks[words[p + 2] ?? -1]?.s ?? '' : n, fn = formOf(lang, far), mine = toks.find((x) => x.to && x.to.g !== x.to.was && x.to.was === fn?.g && x.to.many === fn?.many)
      if (mine && !known(lang, far)) { out[i] = cap(t.s, article(lang, mine.to!.g, mine.to!.many, far === n ? fn!.other : n, false)); continue }
      // "sigue abierta hasta que la cierre", "ver las {{n}}", "la que falta".
      const many = lang === 'it' ? /^(i|gli|le)$/.test(w) : /s$/.test(w), g: G2 = /^(la|las|a|as)$/.test(w) || (lang === 'it' && w === 'le') || (lang === 'ca' && w === 'les') ? 'f' : 'm'
      if (w !== 'l’' && !(lang === 'fr' && w === 'les') && !known(lang, n) && !/^\{\{(?!n\}|count)|^(vez|fois|volta|vegada|mano|main)/.test(n)) { const to = toks.find((x) => x.to && x.to.g !== x.to.was && x.to.was === g && x.to.many === many); if (to) out[i] = cap(t.s, lang !== 'fr' && /^\p{L}/u.test(n) && !/^(que|de|del|dels|di|d’|do|da)$/.test(n) ? FLIP[w] ?? article(lang, to.to!.g, many, n, false) : article(lang, to.to!.g, many, n, false)); continue }
    }
    // "que la anterior", "les dernières": the noun is left out, and nothing says which one it was.
    if (!bare && (arts.test(w) || w === 'l’')) {
      const n = toks[words[p + 1] ?? -1]?.s.toLowerCase() ?? '', after2 = toks[words[p + 2] ?? -1]?.s ?? '', fn = formOf(lang, n)
      if (LEFT_OUT.test(n) && !(near(p + 1, p + 2) && (toks[words[p + 2] ?? -1]?.to || (known(lang, after2) && !verbNext(lang, after2)) || /^(fois|vez|veces|vegada|vegades|volta|volte|vezes|personne|persona|pessoa|personas)$/i.test(after2))) && turned(fn?.g ?? (/^(la|las)$/.test(w) ? 'f' : 'm'), null)) return false
    }
    // "de la plus ancienne à la plus récente": far from its noun, the article and the adjective would have to change together.
    if (!bare && arts.test(w) && /^(plus|moins|más|menos|més|menys|più|meno|mais)$/.test(toks[words[p + 1] ?? -1]?.s.toLowerCase() ?? '') && toks.some((x) => x.to && x.to.g !== x.to.was && x.to.was === (/^l[ae]?s?$|^as?$/.test(w) && w !== 'le' && w !== 'les' ? 'f' : lang === 'it' && w === 'le' ? 'f' : 'm'))) return false
    if (/^(la|las|el|los)$/.test(w) && lang === 'es' && fwdOf(p) === 'que' && turned(/^la/.test(w) ? 'f' : 'm', /s$/.test(w), i)) return false
    if (/^(la|les|els|el|quelli|quelle|a|as|o|os|celle|celui)$/.test(w) && /^(ca|pt)$/.test(lang) && fwdOf(p) === 'que' && turned(/^(la|a|as)$/.test(w) ? 'f' : 'm', /s$/.test(w), i)) return false
    // "quel que soit le projet", "les projets auxquels il est invité": far from the noun.
    if (lang === 'fr' && ((/^quels?$/.test(w) && fwdOf(p) === 'que' && toks.slice(i).some((x) => x.to && x.to.g !== x.to.was)) || (/^(aux|des)quel(le)?s$/.test(w) && turned(/le/.test(w) ? 'f' : 'm', true, i)))) return false
    let f = fit(lang, w, toks.some((x) => x.to?.many) && !toks.some((x) => x.to && !x.to.many))
    const pron = PRON[lang]?.exec(w)
    if (lang === 'fr' && /^(lui|eux)$/.test(w) && PREP.test(toks[words[p - 1] ?? -1]?.s ?? '')) f = { g: 'm', many: w === 'eux', other: w === 'eux' ? 'elles' : 'elle' }
    if (!f && pron && !known(lang, w)) f = { g: /a/.test(pron[2]!) || pron[2] === 'le' ? 'f' : 'm', many: /s$|[ie]$/.test(pron[2]!), other: pron[1]! + FLIP[pron[2]!]! }
    if (!f && arts.test(w) && !(lang === 'pt' && w === 'a') && w !== 'l’' && !(lang === 'fr' && w === 'les') && !(lang === 'es' && (w === 'el' || /^(que|de|más|cual|cuales|dos|tres)$/.test(toks[words[p + 1] ?? -1]?.s.toLowerCase() ?? '')))) {
      const g: G2 = /^(la|las|le|les|a|as)$/.test(w) && !(lang === 'fr' && w === 'le') ? 'f' : 'm', other = (lang === 'fr' ? { le: 'la', la: 'le' } : lang === 'ca' ? { la: 'el', el: 'la', les: 'els', els: 'les' } : lang === 'pt' ? { o: 'a', a: 'o', os: 'as', as: 'os' } : FLIP)[w as 'la']
      if (other) f = { g, many: /s$/.test(w) || (lang === 'it' && /^(i|gli|le)$/.test(w)), other }
      // "la" and a word that is not a noun we know: it stands for something, or for a noun we do not know.
      if (f && !verbNext(lang, toks[words[p + 1] ?? -1]?.s ?? '') && !(p > 0 && toks.slice(words[p - 1]! + 1, i).some((x) => x.s.includes('-')))) { if (toks.some((x) => x.to && x.to.g !== x.to.was && x.to.was === f!.g && x.to.many === f!.many)) { if (!maybeNoun(toks, words, p)) return false } continue }
    }
    if (!f) continue
    const back = toks[words[p - 1] ?? -1]?.s.toLowerCase() ?? '', fwd = toks[words[p + 1] ?? -1]?.s.toLowerCase() ?? ''
    if (lang === 'fr' && w === 'il' && (/^(en|y)$/.test(fwd) && /^(faut|a|en|manque|reste|avait)$/.test(toks[words[p + 2] ?? -1]?.s ?? ''))) continue
    // "et refaites la copie": what is asked for.
    if (lang === 'fr' && /^(re)?(faites|dites)$/.test(w) && !BE.test(back) && (arts.test(fwd) || /^(une?|des|votre|vos)$/.test(fwd))) continue
    if (lang === 'fr' && ((w === 'un' && /^quelqu/.test(back)) || back === 'ayant')) continue
    if (had(lang, toks, words, p)) {
      // "le problème que vous avez fermé": in French it agrees with what stands before.
      if (lang !== 'fr') continue
      if (f.g === 'm' && !f.many) { const own = toks.findIndex((x) => x.to && x.to.was === 'm' && x.to.g === 'f' && !x.to.many); if (own >= 0 && own < i && toks.slice(own, i).some((x) => /^(que|qu’|qu'|l’|l')$/i.test(x.s))) return false; continue }
    }
    // "el trazado", "el añadido": a noun made from a participle.
    if (!bare && !pron && p > 0 && near(p - 1, p) && (arts.test(back) || SPLIT[lang]?.[back] || /^(un|una|uno|une)$/.test(back)) && !known(lang, fwd) && !ALL.test(w) && !/^(un|una|uno|une)$/.test(w) && !(/^(un|una|uno|une)$/.test(back) && out[words[p - 1]!] !== toks[words[p - 1]!]!.s)) continue
    if (/^(a|en|por)$/.test(back) && /^(medias|solas|oscuras|todas|entier|entero|sencer|intero|inteiro)$/.test(w)) continue
    if (lang === 'fr' && w === 'il' && !(/^reste$/.test(fwd) && (formOf(lang, toks[words[p + 2] ?? -1]?.s ?? '') || /^(ici|là|dans|en|sur|tel)$/.test(toks[words[p + 2] ?? -1]?.s ?? ''))) && /^(y|lui|faut|faudrait|faudra|reste|manque|existe|s’|suffit|vaut|est|semble|arrive|n’)$/.test(fwd) && /^(y|a|lui|possible|faut|faudrait|faudra|agit|existe|reste|manque|que|temps)$/.test(toks[words[p + (/^(s’|n’|est|lui)$/.test(fwd) ? 2 : fwd === 'y' ? 2 : 1)] ?? -1]?.s.toLowerCase() ?? '')) continue
    if (SOME.test(w) && /^(de|di|des|d’|dels|dei|degli|delle|dos|das|del)$/.test(fwd)) {
      const k = words.slice(p + 2, p + 6).find((x) => toks[x]!.to || known(lang, toks[x]!.s))
      if (k !== undefined && toks.slice(i, k).every((x) => !/[.;:,]/.test(x.s))) { const g = toks[k]!.to?.g ?? known(lang, toks[k]!.s)!; if (g !== f.g) { out[i] = cap(t.s, whole(lang, f.other)); oneOf = f.g } continue }
    }
    // "un escaneo": the article of a noun that we do not know.
    if (!pron && !(bare && /^(autre|otra|otro|altra|altro|outra|outro)$/.test(fwd)) && /^(un|una|une|um|uma|uno|est[ea]|es[ea]|aquest|aquesta|ce|cet|cette|quest[oa]|otr[oa]|ningún|ninguna|cada)$/.test(w) && near(p, p + 1) && /^\p{L}{4,}$/u.test(fwd) && !formOf(lang, fwd) && !after.test(fwd) && !verbNext(lang, fwd) && !WHAT[lang]!.test(fwd)) continue
    // "lo construido", "poco a poco", "todo lo demás", "todo queda aquí": of nothing in particular, for sure.
    if (!f.many && f.g === 'm' && (/^(lo|ho|ce)$/.test(back) && formOf(lang, w) && !pron || (/^(poco|poc|peu|petit|pouco)$/.test(w) && (/^a$|^à$/.test(back) || /^a$|^à$/.test(fwd))) || (/^(todo|tot|tout|tutto|tudo)$/.test(w) && (/^(lo|ce|ciò|o|el|queda|funciona|va|sigue|está|es|se|est|reste|se|fonctionne|passe|è|resta|funziona)$/.test(fwd) && !(fwd === 'el' && lang === 'es') || !/^(ha|a)$/.test(back) && p > 0 && /^(encuentra|trouve|con|avec|en|dans|de)$/.test(back))))) continue
    if (!f.many && f.g === 'm' && !pron && (NEUTRAL[lang]!.test(w) || (/^(mismo|mateix|même|stesso|mesmo|nuevo|nou|nouveau|nuovo|novo)$/.test(w) && (/^(de|del|d’|di|à)$/.test(back) || WHAT[lang]!.test(back) || back === 'es' || back === 'és' || back === 'è' || back === 'é')))) { if (turned('m', false, i)) return false; continue }
    if (!f.many && f.g === 'm' && [1, 2, 3, 4, 5, 6, 7].some((n) => p >= n && !/[.;:]/.test(toks.slice(words[p - n]!, i).map((x) => x.s).join('')) && WHAT[lang]!.test(toks[words[p - n] ?? -1]?.s.toLowerCase() ?? '') && !toks.slice(words[p - n]!, i).some((x) => x.to))) { if (turned('m', false, i)) return false; continue }
    // "ninguna es igual", "de la que se dijo", "l’une sur l’autre": alone, for the noun that was said.
    if (!bare && ALONE.test(w) && turned(f.g, null, i) && (!near(p, p + 1) || !known(lang, fwd))) return false
    if (lang === 'fr' && /^une?$/.test(w) && back === 'l’' && turned(f.g, null, i)) return false
    if ((pron || PRO.test(w) || arts.test(w)) && turned(f.g, f.many, i) && toks.some((x, k) => x.to && k < i && x.to.was === f!.g && x.to.many === f!.many && x.to.g === f!.g)) return false
    const mine = toks.flatMap((x, k) => (x.to && x.to.was === f!.g && x.to.many === f!.many ? [k] : []))
    if (oneOf === f.g && !f.many && !mine.length) {
      if (words.some((k, n) => k < i && !toks[k]!.to && nounAt(lang, toks, words, n) === f!.g && !led(toks, k))) return false
      out[i] = cap(t.s, whole(lang, f.other, back)); continue
    }
    if (!mine.some((k) => toks[k]!.to!.g !== f!.g)) continue
    const others = words.filter((k, n) => !toks[k]!.to && nounAt(lang, toks, words, n) === f!.g)
    const head = [...mine, ...others].filter((k) => k < i).sort((a, b) => b - a).find((k) => !led(toks, k)) ?? (others.length === 0 && mine.length === 1 ? mine[0] : undefined)
    if (head === undefined) return false
    if (!mine.includes(head)) {
      if (BE.test(back) && turned(f.g, f.many, i)) return false
      // "elle", "ouvrez-la": of the noun just before it, or of ours? Not known.
      if (mine.some((k) => k < i && (k > head || ((pron || PRO.test(w) || arts.test(w)) && toks[k]!.to!.g !== f!.g)))) return false
      continue
    }
    if (others.some((k) => k > head && k < i && !led(toks, k))) return false
    if (toks[head]!.to!.g === f.g) continue
    // "la précédente", with its noun left out: the article would have to change too.
    if (!bare && !pron && p > 0 && near(p - 1, p) && (arts.test(back) || SPLIT[lang]?.[back])) return false
    out[i] = cap(t.s, whole(lang, f.other, back))
    if (lang === 'fr' && back === 'si' && /^ils?$/i.test(out[i]!)) { out[words[p - 1]!] = cap(toks[words[p - 1]!]!.s, 's’'); blank(toks, out, words[p - 1]!, i) }
    if (lang === 'fr' && back === 'd’' && /^(lui|eux)$/.test(out[i]!)) out[words[p - 1]!] = 'de '
    if (lang === 'fr' && back === 'de' && /^elles?$/.test(out[i]!)) { out[words[p - 1]!] = 'd’'; blank(toks, out, words[p - 1]!, i) }
  }
  return true
}
/** Alone, without its noun: "uno", "ninguno". */
const whole = (lang: string, w: string, back = ''): string => (lang === 'es' ? w.replace(/^un$/, 'uno').replace(/^(ning|alg)ún$/, '$1uno') : lang === 'fr' ? (PREP.test(back) ? w.replace(/^il$/, 'lui').replace(/^ils$/, 'eux') : w.replace(/^ce$/, 'celui-ci')) : lang === 'it' ? w.replace(/^(ness|alc)un$/, '$1uno').replace(/^un$/, 'uno') : w)
/** The noun hangs from another: "de la versión". */
function led(toks: Tok[], k: number): boolean {
  for (let j = k - 1, n = 0; j >= 0 && n < 4; j--) { if (!toks[j]!.word) { if (/\S/.test(toks[j]!.s)) return false; continue } n++; if (PREP.test(toks[j]!.s)) return true }
  return false
}
const VERB: Record<string, RegExp> = {
  es: /^(ha|han|he|has|hay|puede|puedes|pueden|tiene|tienes|tienen|abre|abres|cierra|cierras|quita|quitas|ve|ves|ven|verá|verán|usa|usan|haya|hayas|dibuja|pone|pones|trae|lee|lees|marca|guarda|guardas|guardó|mueve|cambia|cambias|cuenta|cuentan|crea|creó|cambió|abrió|cerró|borró|hizo|hace|haces|pide|pides|lleva|llevas|recibe|recibió|envía|envió|vuelve|deja|dejó|comprueba|comparte|compartió|aceptó|sigue|encuentra|encontró|toca|borra|elige|elijas|escribe|escribió|enseña|manda|mandó|conoce|necesita|necesitas|pisa|muestra|vio|mira|resuelve|abra|acepta|ejecutan|cierre|haga|mire|mires|rodea|tenía|dejaste|dio|trajo|leen|revoques|\p{L}+(rás|rá|rán|remos|ré))$/iu,
  ca: /^(ha|han|he|pot|pots|poden|té|tens|tenen|obre|obres|tanca|tanques|treu|treus|veu|veus|veuen|usa|hagi|posa|poses|porta|llegeix|marca|desa|deses|mou|canvia|compta|crea|va|fa|fas|demana|rep|envia|torna|deixa|comprova|comparteix|troba|toca|esborra|tria|escriu|mostra|coneix|necessita|van)$/i,
  fr: /^(ouvre|ouvrir|ouvrez|ferme|fermer|voir|voit|voyez|lit|lire|met|mettre|garde|garder|change|changer|supprime|supprimer|retire|retirer|envoie|envoyer|reçoit|recevoir|compte|compter|crée|créer|fait|faire|demande|demander|laisse|laisser|vérifie|vérifier|partage|partager|trouve|trouver|choisit|choisir|écrit|écrire|montre|montrer|connaît|rouvrir|rouvre|remettre|reprendre|prend|prendre|modifier|corriger|rend|dessine|renvoie|résout|résoudre|placer|regarder|remplacer|refaire|comparer|suit|suivre|refuse|déplacer|déplace|livrer|pose|redresser|respecter|tournent|cochez|déplacent|rapprochent|sait|donne|superposer|\p{L}+(erez|irez|rrez|era|erra|eront|erront|iront))$/iu,
  it: /^(ha|hanno|può|puoi|possono|apre|apri|chiude|chiudi|toglie|vede|vedi|vedono|usa|abbia|mette|porta|legge|segna|salva|sposta|cambia|conta|crea|fa|chiede|riceve|invia|lascia|controlla|condivide|trova|tocca|elimina|sceglie|scrive|mostra|conosce|serve)$/i,
  pt: /^(abre|fecha|tira|vê|usa|põe|traz|lê|marca|guarda|move|muda|conta|cria|faz|pede|recebe|envia|deixa|verifica|partilha|encontra|toca|apaga|escolhe|escreve|mostra|conhece|precisa|tem|têm|pode)$/i,
}
const ALONE = /^(ningun[oa]|algun[oa]s?|aucune?|nessun[oa]|alcun[oaie]|nenhuma?|chacune?|lequel|laquelle)$/i
const BE = /^(es|son|está|están|esté|estén|sea|sean|fue|fueron|sido|quedan?|és|són|estan|està|sigui|siguin|estat|est|sont|soit|soient|été|sera|seront|è|sono|sia|siano|stat[oaie]|são|é|estão|seja|sejam|foi|foram)$/i
const PRO = /^(ella|ellas|él|ellos|elles?|ils?|lui|eux|ell|ells|elles|ess[oaie]|eles?|elas?|celles?|celui|ceux|lequel|laquelle|lesquel(le)?s|cette|aquella?s?|ésta|éste|est[ea]s?)$/i
const LEFT_OUT = /^(anterior(es)?|últim[oa]s?|primer[oa]s?|próxim[oa]s?|segund[oa]s?|otr[oa]s|demás|siguientes?|mism[oa]s?|mêmes?|derniers?|dernières?|premiers?|premières?|précédente?s?|suivante?s?|prochaine?s?|deuxième|troisième|quatrième|siens?|siennes?|vôtres?|darrer[as]?|primera|següents?|stess[oaie]|ultim[oaie]|precedenti?|seguinte?s?)$/i
const verbNext = (lang: string, w: string): boolean => VERB[lang]!.test(w)
const maybeNoun = (toks: Tok[], words: number[], p: number): boolean => { const n = toks[words[p + 1] ?? -1]; return !!n && !n.to && /^\p{L}{4,}$|^\{\{|^\d|^\p{Lu}/u.test(n.s) }
