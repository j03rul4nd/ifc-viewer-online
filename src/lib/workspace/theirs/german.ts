// ─── German: four cases and three genders ───────────────────────────────────
// The case is read from the article we wrote and, where that is not enough, from
// the word before. Where it cannot be told, null: our sentence stays.
import type { Tok } from './romance'
import type { Gender } from './terms'

type K = 'n' | 'a' | 'd' | 'g'
type T = Omit<Tok, 'to'> & { to?: { s: string; more: string; g: Gender; was: Gender; many: boolean; ours: string } }
/** der-words by case: masculine, feminine, neuter, several. */
const DER: Record<K, readonly [string, string, string, string]> = { n: ['er', 'ie', 'as', 'ie'], a: ['en', 'ie', 'as', 'ie'], d: ['em', 'er', 'em', 'en'], g: ['es', 'er', 'es', 'er'] }
const DIES: typeof DER = { n: ['er', 'e', 'es', 'e'], a: ['en', 'e', 'es', 'e'], d: ['em', 'er', 'em', 'en'], g: ['es', 'er', 'es', 'er'] }
const EIN: typeof DER = { n: ['', 'e', '', 'e'], a: ['en', 'e', '', 'e'], d: ['em', 'er', 'em', 'en'], g: ['es', 'er', 'es', 'er'] }
const col = (g: Gender, many: boolean): 0 | 1 | 2 | 3 => (many ? 3 : g === 'm' ? 0 : g === 'f' ? 1 : 2)
const ACC = /^(durch|für|gegen|ohne|um|pro)$/, DAT = /^(aus|bei|mit|nach|seit|von|zu|ab)$/, TWO = /^(in|an|auf|vor|unter|über|neben|zwischen|hinter)$/
const FUSED: Record<string, [string, K]> = { im: ['in', 'd'], am: ['an', 'd'], zum: ['zu', 'd'], zur: ['zu', 'd'], vom: ['von', 'd'], beim: ['bei', 'd'], ins: ['in', 'a'], ans: ['an', 'a'], fürs: ['für', 'a'], aufs: ['auf', 'a'] }
const fuse = (prep: string, k: K, g: Gender): string => {
  if (k === 'd') return g === 'f' ? (prep === 'zu' ? 'zur' : `${prep} der`) : ({ in: 'im', an: 'am', zu: 'zum', von: 'vom', bei: 'beim' } as Record<string, string>)[prep] ?? `${prep} dem`
  return g === 'n' ? `${prep}s` : `${prep} ${g === 'm' ? 'den' : 'die'}`
}
const SAME = /^(d)(er|ie|as|em|en|es)(selb)(e|en)$/i
const STEM = /^(d|dies|jed|welch|kein|ein|mein|ihr|unser|sein|jen|all|manch|solch|viel|wenig|beid|einig|mehrer)(e|er|es|en|em|ie|as)?$/i
/** An ending on an adjective: weak after der, mixed after ein, strong with nothing. */
function adj(k: K, c: 0 | 1 | 2 | 3, kind: 'der' | 'ein' | ''): string {
  if (kind === 'der') return c === 3 || k === 'd' || k === 'g' || (k === 'a' && c === 0) ? 'en' : 'e'
  if (kind === 'ein') return c === 3 || k === 'd' || k === 'g' || (k === 'a' && c === 0) ? 'en' : ['er', 'e', 'es', 'en'][c]!
  return c === 3 ? { n: 'e', a: 'e', d: 'en', g: 'er' }[k] : k === 'g' ? (c === 1 ? 'er' : 'en') : { n: ['er', 'e', 'es'], a: ['en', 'e', 'es'], d: ['em', 'er', 'em'] }[k][c]!
}
/** Their noun in its case. */
export function inCase(one: string, more: string, g: Gender, many: boolean, k: K): string {
  if (many) return k === 'd' && !/(n|s)$/.test(more) ? `${more}n` : more
  if (g === 'm' && k !== 'n') { if (/herr$/i.test(one)) return `${one}n`; if (/e$/.test(one) && /en$/.test(more)) return k === 'g' && false ? one : `${one}n` }
  if (k === 'g' && g !== 'f' && !/en$/.test(more)) return /(s|ß|x|z)$/.test(one) ? `${one}es` : `${one}s`
  return k === 'g' && g !== 'f' ? `${one}s` : one
}
const cap = (like: string, s: string): string => (/^\p{Lu}/u.test(like) ? s[0]!.toUpperCase() + s.slice(1) : s)
const endOf = (stem: string): typeof DER | null => (/^d$/i.test(stem) ? DER : /^(dies|jed|welch|jen|all|manch|solch|viel|wenig|beid|einig|mehrer)$/i.test(stem) ? DIES : EIN)
/** Not adjectives, though they end as one. */
const SMALL = /^(hier|wieder|immer|oder|aber|weiter|unter|über|später|außer|bitte|heute|ohne|gerne|beide|werden|haben|können|müssen|sollen|gegen|neben|zwischen|seiner|einander|voneinander|zueinander|lieber|leider|sicher|unten|oben|außen|innen|wegen|eben|selber|bisher|vorher|nachher|daher|woher|einer|eine|einen|keine|keinen|diese|dieser|dieses|[a-zäöü]+(ieren))$/
const PRON = /^(es|ihn|ihm|dessen|deren|ihr|ihre|ihren|ihrem|ihrer|sein|seine|seinen|seinem|seiner|er|sie|dieses|dieser|diese|eines|eine|einen|keines|keine|keinen|jedes|welches|selbst|erstes|letztes)$/

/** The pronoun has another owner: it does not fit the gender of ours, or a "Sie" of courtesy. */
const free = (toks: T[], w: string, j: number): boolean => {
  const g = toks.filter((t) => t.to && !t.to.many && t.to.g !== t.to.was).map((t) => t.to!.was)
  if (toks.slice(0, j).every((t) => !t.to)) return true
  if (/^(es|sein|seine|seinen|seinem|seiner|dessen|ihm)$/.test(w)) return !g.includes('n') && !(w !== 'es' && g.includes('m'))
  if (/^(sie|ihre?|ihren|ihrem|ihrer|deren)$/.test(w)) return !g.includes('f')
  if (/^(er|ihn)$/.test(w)) return !g.includes('m')
  return false
}
/** One and several are written in one text, with a bar between: each is a sentence. */
export function agreeDe(toks: T[]): string[] | null {
  const cut = toks.findIndex((t, i) => /^\/$/.test(t.s.trim()) && !/^[^{]*$/.test(toks.map((x) => x.s).join('')) && i > 0)
  if (cut < 0) return one(toks)
  const a = one(toks.slice(0, cut)), b = agreeDe(toks.slice(cut + 1))
  return a && b ? [...a, toks[cut]!.s, ...b] : null
}
function one(toks: T[]): string[] | null {
  const out = toks.map((t) => t.s), words = toks.map((_, i) => i).filter((i) => toks[i]!.word), taken = new Set<number>()
  const near = (p: number): boolean => toks.slice(words[p]! + 1, words[p + 1]!).every((t) => /^\s*$/.test(t.s))
  for (let p = 0; p < words.length; p++) {
    const i = words[p]!, to = toks[i]!.to
    if (!to) continue
    taken.add(i)
    const c0 = col(to.was, to.many), c1 = col(to.g, to.many), adjs: number[] = []
    let q = p - 1, det = -1
    for (; q >= 0 && near(q); q--) {
      const j = words[q]!, w = toks[j]!.s
      if (toks[j]!.to) break
      if (STEM.test(w) || SAME.test(w) || FUSED[w.toLowerCase()]) { det = j; break }
      if (/^\{\{|^\d/.test(w)) continue
      // "die ihm zugewiesenen Probleme"
      if (adjs.length && /^(ihm|ihr|ihnen|Ihnen|uns|mir)$/.test(w)) continue
      if (/^\p{Ll}.{2,}(e|er|es|en|em)$/u.test(w) && !/^(oder|aber|unter|über|hinter|einer|jeder|wieder|weiter|immer|sowie|wegen|neben|gegen|zwischen|ohne|heute|nach|sehen|haben|werden|sollen|können|wurden|waren|öffnen|ansehen|machen|kommen|gehen|bleiben|zeigen|alle)$/.test(w) || (p > 0 && /^\p{Lu}.{2,}(es|er|e)$/u.test(w) && q === 0 && /^(Neu|Offen|Nächst|Letzt|Erst|Weiter|Geschlossen|Eigen|Ander|Viel|All)/.test(w))) { adjs.push(j); continue }
      break
    }
    const before = det >= 0 ? words[q - 1] : words[q], prev = before !== undefined && (det >= 0 ? q > 0 && near(q - 1) : near(q)) ? toks[before]!.s.toLowerCase() : ''
    const prevNoun = before !== undefined && prev && /^\p{Lu}/u.test(toks[before]!.s) && before !== words[0]
    // Which cases does what we wrote allow?
    let ks: K[] = ['n', 'a', 'd', 'g'], table: typeof DER | null = null, stem = '', fused: [string, K] | undefined
    if (det >= 0) {
      const w = toks[det]!.s.toLowerCase(); fused = FUSED[w]
      if (fused) ks = [fused[1]]
      else if (SAME.test(w)) { const m = SAME.exec(w)!; stem = 'd'; table = DER; ks = ks.filter((k) => DER[k][c0] === m[2] && adj(k, c0, 'der') === m[4]) }
      else { const m = STEM.exec(w)!; stem = m[1]!; table = endOf(stem); ks = ks.filter((k) => table![k][c0] === (m[2] ?? '')) }
    }
    const kind = det < 0 ? '' : fused || table !== EIN ? 'der' : to.many && /^ein$/.test(stem) ? '' : 'ein'
    if (adjs.length) ks = ks.filter((k) => adjs.every((j) => new RegExp(`${adj(k, c0, kind)}$`).test(toks[j]!.s) && (adj(k, c0, kind) !== 'e' || /e$/.test(toks[j]!.s))))
    if (!ks.length) return null
    const only = (l: K[]): void => { const n = ks.filter((k) => l.includes(k)); if (n.length) ks = n }
    if (ACC.test(prev)) only(['a']); else if (DAT.test(prev)) only(['d']); else if (/^(gleicht|entspricht|folgt)$/.test(prev) && ks.includes('d')) ks = ['d']; else if (TWO.test(prev)) only(ks.includes('d') ? ['d'] : ['a'])
    else if (prevNoun && det >= 0 && ks.includes('g')) only(['g'])
    else if (ks.includes('g') && det < 0 && !adjs.length) only(['n', 'a'])
    else only(['n', 'a', 'g'])
    if (/s$/.test(toks[i]!.s) && toks[i]!.s === `${to.ours}s` && !to.many) only(['g'])
    else if (!prevNoun && ks.length > 1) only(['n', 'a'])
    const say = (k: K): string => [det >= 0 ? (fused ? fuse(fused[0], k, to.g) : stem + table![k][c1] + (SAME.test(toks[det]!.s) ? `selb${adj(k, c1, 'der')}` : '')) : '', ...adjs.map((j) => toks[j]!.s.replace(/(e|er|es|en|em)$/, adj(k, c1, kind))), inCase(to.s, to.more, to.g, to.many, k)].join('|')
    if (new Set(ks.map(say)).size > 1) { const k = guess(toks, words, p, det >= 0 ? det : adjs.length ? adjs[adjs.length - 1]! : i, det < 0); if (!k || !ks.includes(k)) return null; ks = [k] }
    const [d, ...more] = say(ks[0]!).split('|')
    if (det >= 0) { out[det] = cap(toks[det]!.s, d!); taken.add(det) }
    // "in der Version" is "im Stand", not "in dem Stand".
    if (det >= 0 && !fused && /^der$/i.test(toks[det]!.s) && out[det]!.toLowerCase() === 'dem' && before !== undefined && /^(in|an|zu|von|bei)$/.test(prev)) { out[before] = cap(toks[before]!.s, { in: 'im', an: 'am', zu: 'zum', von: 'vom', bei: 'beim' }[prev]!); for (let x = before + 1; x <= det; x++) out[x] = '' }
    adjs.forEach((j, n) => { out[j] = more[n]!; taken.add(j) })
    out[i] = more[more.length - 1]!
  }
  // "einer der Pläne", "das mit Ihnen geteilte Projekt": the article is far from its noun.
  for (let p = 0; p + 1 < words.length; p++) {
    const w = toks[words[p]!]!.s, next = toks[words[p + 1]!]!.s, far = (n: number): boolean => { for (let k = words[p + 1]! + 1; k < words[p + 1]! + n && k < toks.length; k++) { if (/[.,;:]/.test(toks[k]!.s)) return false; if (toks[k]!.to) return toks[k]!.to!.g !== toks[k]!.to!.was } return false }
    if (/^(k?ein(er|em|en|es|s|e)|jede[rsnm]?|welche[rsnm]?)$/i.test(w) && /^(der|dieser|Ihrer|seiner|von|aller|beiden)$/.test(next) && far(8)) return null
    if (/^(k?ein(e[rmns]?)?|der|die|das|den|dem)$/i.test(w) && /^(mit|von|vom|in|im|an|am|auf|für|zu|aus|bei|beim|durch|unter)$/.test(next) && far(14) && !toks.slice(words[p + 1]! + 1, words[p + 1]! + 14).some((t) => /^(ist|sind|wird|werden|hat|haben|war|kann|soll)$/.test(t.s))) return null
  }
  // "ist jetzt eine andere", "jede nur einmal", "Es steht offen": alone, for the noun that was said.
  const all = toks.filter((t) => t.to && t.to.g !== t.to.was)
  if (all.length) for (let p = 1; p < words.length; p++) {
    const j = words[p]!, w = toks[j]!.s, next = toks[words[p + 1] ?? -1]?.s ?? '', bare = !next || /[.,;:!?/]/.test(toks[j + 1]?.s ?? '') || !/^\p{Lu}|^\{\{|^\p{Ll}+(e|en|er|es|em)$/u.test(next)
    if (taken.has(j) || !toks.slice(0, j).some((t) => all.includes(t))) continue
    if (/^(ander|neu|weiter|eigen|einzig|letzt|erst)e[nrs]?$/.test(w) && bare && /^(k?ein(e[nrs]?)?|k?ein)$/.test(toks[words[p - 1]!]!.s)) return null
    // Several of them are "welche" whatever they are.
    if (/^(jede[rsn]?|k?eine[rs]|welche[rs]?|dieser|dieses)$/i.test(w) && bare && !(w.toLowerCase() === 'welche' && all.every((t) => t.to!.many))) return null
    if (all.some((t) => !t.to!.many && t.to!.was === 'n') && w === 'Es' && !/^(gibt|sind|fehlt|fehlen|geht|dauert|ist|wird|werden|kann|waren|war|braucht|lohnt|reicht|genügt|haben|hat|konnte|konnten|lässt)$/.test(next)) return null
    if (all.some((t) => !t.to!.many && t.to!.was === 'f') && w === 'Sie' && /^(ist|wird|hat|war|kann|bleibt|steht|geht|liegt|zählt|gehört|kommt|enthält|passt)$/.test(next)) return null
    if (all.some((t) => !t.to!.many && t.to!.was === 'm') && w === 'Er') return null
  }
  // A pronoun may stand for the noun: with another gender we cannot be sure.
  const turned = toks.filter((t) => t.to && !t.to.many && t.to.g !== t.to.was)
  if (turned.length) for (let p = 0; p < words.length; p++) {
    const j = words[p]!, w = toks[j]!.s, next = toks[words[p + 1] ?? -1]?.s ?? ''
    if (taken.has(j)) continue
    // "Projekt angelegt. Laden Sie seine Lieferanten ein": whose they are.
    if (/^(sein|ihr)(e[nmrs]?)?$/.test(w) && /^\p{Lu}/u.test(next) && toks.slice(0, j).some((t) => t.to && !t.to.many && (/^s/.test(w) ? t.to.was !== 'f' && t.to.g === 'f' : t.to.was === 'f' && t.to.g !== 'f'))) return null
    if (/^es$/.test(w) && /^(gibt|ist|sind|fehlt|fehlen|war|waren|hat|geht|dauert|wird|werden|kann|bleibt|bleiben)$/.test(`${next}`) ) continue
    if (/^es$/.test(w) && /^(gibt|sind|fehlen|geht|dauert|bleiben)$/.test(toks[words[p - 1] ?? -1]?.s ?? '')) continue
    if (PRON.test(w) && !/^\p{Lu}/u.test(next) && (!/^\p{Ll}+(e|en|er|es)$/u.test(next) || SMALL.test(next)) && !free(toks, w, j)) return null
    // "die vorige", "einer der Pläne": the noun is left out.
    const then = toks.slice(j + 1).filter((t) => t.word).slice(0, 2).map((t) => t.s), before = toks.slice(0, j).some((t) => t.to && t.to.g !== t.to.was)
    if (/^(das|die|der|den|dem|des|zum|zur|beim|vom|im|am)$/.test(w) && /^(vorig|vorherig|nächst|letzt|erst|ander|neu|alt|gleich|früher|zweit|aktuell|jetzig|heutig|ursprünglich|folgend)(e[nrsm]?)?$/.test(next) && (!/^\p{Lu}|^\{\{|^\p{Ll}+(e|en|er|es)$/u.test(then[1] ?? '') || /[.,;:]/.test(toks[words[p + 1]! + 1]?.s ?? '')) && before) return null
    if (/^(das|die|der|den|dem|dessen|deren)$/.test(w) && /,\s*(\p{Ll}+\s+)?$/u.test(toks.slice(0, j).map((t) => t.s).join('')) && !/^\p{Lu}|^\{\{/u.test(next)) return null
  }
  return out
}

/** Nominative or accusative, by where it stands. */
function guess(toks: T[], words: number[], p: number, start: number, bare: boolean): K | null {
  const tail = toks.slice(words[p]! + 1).map((t) => t.s).join('').split(/[.;:!?·„“]/)[0]!, head = toks.slice(0, start).map((t) => t.s).join('')
  const clause = head.split(/[.;:!?·„“]\s*/).pop()!.replace(/\{\{[^}]*\}\}/g, 'N'), part = clause.split(/,\s*/).pop()!
  if (/\bes gibt\b|\bgibt es\b|\bgab es\b|\bes gab\b/i.test(clause)) return 'a'
  if (/(^|\s)(ist|sind|war|waren|heißt|bleibt)\s+((es|sie|das|dies|er|nur|noch|schon|auch|bereits|N|„N“)\s+)*$/i.test(part)) return 'n'
  if (/(^|\s)(das|dies|es) (ist|war) .*$/i.test(part) && !/\bdass\b/.test(part)) return 'n'
  if (/(^|\s)(wird|werden)\s+$/.test(part) && /^\s*$/.test(tail)) return 'n'
  // The subject was already said, or the person is asked to do it.
  if (/(^|\s)(Sie|wir|man|ich|du|Ihr Team|jemand|niemand|wer|er|er)\b/i.test(part)) return 'a'
  if (/^[A-ZÄÖÜ]\p{Ll}+(e|en|ern|eln)?\s+(N\s+)?$/u.test(part) && /^(Lege|Lade|Wähle|Öffne|Ziehe|Gib|Zeige|Nimm|Prüfe|Sieh|Teile|Mach|Schreibe|Suche|Erstelle|Beginne|Ändere)\s/.test(part)) return 'a'
  if (/(^|\s)(hat|haben|enthält|braucht|brauchen|zeigt|zeigen|öffnet|schließt|nennt|trifft|betrifft|verlangt|behebt|bekommt|erhält|sieht|verlässt|nimmt|ergibt|bringt|trägt|erstellt|findet|bildet)\s+((sich|nur|auch|noch|schon|bereits|dann|dafür|dort|hier|N)\s+)*$/.test(part) && /\p{L}+\s+(hat|haben|enthält|braucht|brauchen|zeigt|zeigen|öffnet|schließt|nennt|trifft|betrifft|verlangt|behebt|bekommt|erhält|sieht|verlässt|nimmt|ergibt|bringt|trägt|erstellt|findet|bildet)\s/u.test(part)) return 'a'
  // "wenn die neue Version kommt", "ob das Modell", "wie jedes Modell": the first of its part.
  const first = /^\s*((wenn|sobald|dass|ob|weil|da|bis|bevor|nachdem|während|solange|damit|wie|wo|wann|warum|und|oder|aber|denn|als|wohin|woher|dieses mal|dann|danach|hier|jetzt|noch|auch|nur|zuerst|N|\d+)\s+)*$/i.test(part)
  if (!first) {
    // "Damit wird kein Issue geschlossen": the verb comes first, and then who does it.
    if (/^\s*(\p{L}+\s+){1,3}(wird|wurde|ist|war|kommt|kam|fehlt|entsteht|bleibt|geht|passt|steht|liegt|erscheint|gehört|gilt|beginnt|endet|reicht)\s+((sich|hier|dort|noch|schon|auch|dann|nur|N)\s+)*$/iu.test(part)) return 'n'
    if (/^[A-ZÄÖÜ]\p{Ll}+(t|st)\s+$/u.test(part)) return 'n'
    return infinitive(tail) && !/\b(ist|hat|wird|kann|soll|muss|darf|wurde)\b/.test(part + tail) ? 'a' : null
  }
  const verb = /^\s*(N\s+|\{\{[^}]*\}\}\s+)?((\p{L}+\s+){0,1}?)(ist|hat|wird|war|wurde|kann|muss|soll|darf|will|hatte|konnte|musste|sagt|\p{Ll}{2,}[^e\W]?t|kam|ging|sah|fiel|lief)(\s|$)/u.exec(tail)
  const sub = /(^|\s)(wenn|sobald|dass|ob|weil|bis|bevor|nachdem|während|solange|damit|wie|wo|wann|warum|als)\s/i.test(part)
  if (sub) return /\b(ist|hat|wird|war|wurde|kann|muss|soll|darf|sagt|\p{Ll}{2,}t)\s*(,|$)/u.test(tail) && !/\b(Sie|wir|man)\b/.test(tail) ? 'n' : /\b(Sie|wir|man)\b/.test(tail) ? null : null
  if (verb && !/\b(Sie|wir|man)\b/.test(tail.slice(0, verb.index + verb[0].length + 6))) return 'n'
  if (verb) return 'a'
  if (infinitive(tail)) return 'a'
  if (/^\s*$/.test(tail) || /^\s*(\(|\{\{|–|-|—|ohne|mit|in|im|auf|aus|von|für|zum|zur|am|an|bei|nach|nicht|und|oder|noch|wurde|gelöscht|erstellt|erledigt|geschlossen|geöffnet|hinzugefügt|geprüft|gespeichert|gesendet)/.test(tail)) return 'n'
  return bare || !/(^|\s)(ist|hat|wird|war|wurde|kann|soll|muss|haben|sind|\p{Ll}{2,}t)(\s|$)/u.test(tail) ? 'n' : null
}
const infinitive = (tail: string): boolean => /(^|\s)(zu\s+)?\p{Ll}+(en|ern|eln)\s*(\(.*\)|…)?\s*$/u.test(tail) && !/(^|\s)(werden|worden|können|sollen|müssen|haben|sind|wurden|\p{Ll}*ge\p{Ll}+en|verboten|enthalten|angegeben|vorhanden|neuen|einen|den|anderen|allen|ihnen)\s*$/u.test(tail)
