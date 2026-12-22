// ─── command-search/intents ──────────────────────────────────────────────────
// The questions that carry their own data: "hide the doors on level 2", "sun at
// 18:00 on 21 June", "41.38, 2.17", a pasted address. The catalogue search
// finds a tool; this fills it in. Rules, not a language model: what is not
// understood is simply not offered.
//
// Pure: `now` comes in, nothing is read from the app.

import { ELEMENT_KINDS, type ElementKind } from './ifc-words'
import { fold, tokens, wordMatch } from './match'

export type ElementOp = 'isolate' | 'hide' | 'show' | 'count'

export type Intent =
  | { type: 'elements'; op: ElementOp | null; kinds: ElementKind[] }
  | { type: 'sun'; date: string | null; time: string | null }
  | { type: 'place'; lat: number; lon: number }
  | { type: 'url'; target: 'ifc' | 'layer' | 'map'; url: string }
  | { type: 'rename'; name: string }

const set = (s: string): ReadonlySet<string> => new Set(s.split(/\s+/).filter(Boolean))

const OPS: ReadonlyArray<{ op: ElementOp; words: ReadonlySet<string>; cjk: RegExp }> = [
  { op: 'hide', words: set('hide ocultar oculta ocultame oculte esconda esconder esconde quitar quita amagar amaga treure ausblenden verstecken verstecke masquer masque cacher cache nascondere nascondi remove'), cjk: /非表示|隠|隐藏|ซ่อน/ },
  { op: 'count', words: set('many count cuantos cuantas cuanto contar quants quantes viele anzahl zahlen combien compter quanti quante contare quantos quantas'), cjk: /いくつ|何個|数え|多少|几个|กี่|จำนวน/ },
  { op: 'isolate', words: set('isolate only just aislar aisla aislame solo solamente aillar nomes isolieren isoliere nur isoler isole seulement uniquement isolare isola soltanto isolar isole apenas somente'), cjk: /だけ|のみ|隔离|只|เฉพาะ/ },
  { op: 'show', words: set('show display see mostrar muestra muestrame ensenar ensena ver mostra mostrar zeigen zeige anzeigen einblenden montrer montre afficher affiche mostrare mostre exibir'), cjk: /表示|見せ|显示|แสดง/ },
]

const SUN = set('sun sunlight shadow shadows sol sombra sombras ombra ombres sonne schatten soleil ombre sole sonnenstand')
const SUN_CJK = /太陽|日影|影|太阳|阴影|日照|แดด|เงา|ดวงอาทิตย์/
const SOLSTICE: ReadonlyArray<[RegExp, string]> = [
  [/summer solstice|solsticio de verano|solstici d.?estiu|sommersonnenwende|solstice d.?ete|solstizio d.?estate|solsticio de verao|夏至|ครีษมายัน/, '06-21'],
  [/winter solstice|solsticio de invierno|solstici d.?hivern|wintersonnenwende|solstice d.?hiver|solstizio d.?inverno|solsticio de inverno|冬至|เหมายัน/, '12-21'],
]

const LANGS = ['en', 'es', 'ca', 'de', 'fr', 'it', 'pt', 'th']
let months: Map<string, number> | null = null
/** Month names of every language the app speaks, from the platform's own tables. */
function monthNames(): Map<string, number> {
  if (months) return months
  months = new Map()
  for (const lang of LANGS) {
    for (const month of ['long', 'short'] as const) {
      const f = new Intl.DateTimeFormat(lang, { month, timeZone: 'UTC' })
      for (let m = 0; m < 12; m++) {
        const name = tokens(f.format(Date.UTC(2024, m, 15))).filter((w) => w !== 'de' && w !== 'd').join(' ')
        if (name.length >= 3 && !months.has(name)) months.set(name, m + 1)
      }
    }
  }
  return months
}

const pad = (n: number): string => String(n).padStart(2, '0')
const monthDay = (m: number, d: number): string | null => (m >= 1 && m <= 12 && d >= 1 && d <= 31 ? `${pad(m)}-${pad(d)}` : null)

function readDate(q: string): string | null {
  for (const [re, d] of SOLSTICE) if (re.test(q)) return d
  const iso = /\b(\d{4})-(\d{2})-(\d{2})\b/.exec(q)
  if (iso) return iso[0]
  const cjk = /(\d{1,2})月(\d{1,2})[日号]/.exec(q)
  if (cjk) return monthDay(+cjk[1], +cjk[2])
  // Thai writes no spaces and is split into pairs by tokens(): read it whole.
  const thai = /(\d{1,2})\s*([\u0e00-\u0e7f.]+)/.exec(q.replace(/วันที่/g, ''))
  if (thai) {
    for (let m = 0; m < 12; m++) {
      const name = new Intl.DateTimeFormat('th', { month: 'long', timeZone: 'UTC' }).format(Date.UTC(2024, m, 15))
      if (fold(thai[2]).startsWith(fold(name))) return monthDay(m + 1, +thai[1])
    }
  }
  // Day first, as in nine of the ten languages.
  const slash = /\b(\d{1,2})\/(\d{1,2})\b/.exec(q)
  if (slash) return monthDay(+slash[2], +slash[1]) ?? monthDay(+slash[1], +slash[2])
  const words = tokens(q)
  for (let i = 0; i < words.length; i++) {
    const m = monthNames().get(words[i])
    if (!m) continue
    for (const j of [i - 1, i + 1, i - 2]) {
      const d = /^(\d{1,2})(?:st|nd|rd|th|er)?$/.exec(words[j] ?? '')
      if (d) return monthDay(m, +d[1])
    }
  }
  return null
}

function readTime(q: string): string | null {
  const full = /\b(\d{1,2})[:h.](\d{2})\s*(am|pm)?\b/.exec(q) ?? /\b(\d{1,2})()\s*(am|pm)\b/.exec(q)
    ?? /\b(\d{1,2})()()\s*(?:h|hs|horas|hores|uhr|heures|ore|o'?clock)\b/.exec(q) ?? /(\d{1,2})()()\s*(?:時|点|นาฬิกา)/.exec(q)
    ?? /\b(?:a las|a les|at|um|a|alle|as)\s+(\d{1,2})()()(?!\s*(?:de|\/|-|\d))\b/.exec(q)
  if (!full) return null
  let h = +full[1]
  const min = full[2] ? +full[2] : 0
  if (full[3] === 'pm' && h < 12) h += 12
  if (full[3] === 'am' && h === 12) h = 0
  return h > 23 || min > 59 ? null : `${pad(h)}:${pad(min)}`
}

const RENAME = /^\s*(?:rename|renombrar?|renombra|cambiar? (?:el )?nombre|reanomena(?:r)?|canvia(?:r)? (?:el )?nom|umbenennen|renommer|rinomina(?:re)?|renomear|renomeie|重命名|改名|เปลี่ยนชื่อ)\s*(?:.{0,20}?\s)?(?:to|as|a|por|como|com|en|zu|in|para|为|เป็น)\s+["«“']?(.+?)["»”']?\s*$/iu

const LAYER_FILE = /\.(geojson|json|gpkg|kml|kmz|gpx|csv|zip|shp|gml|xml|jsonl)(?:[?#]|$)/i

function readUrl(q: string): Extract<Intent, { type: 'url' }> | null {
  const m = /https?:\/\/\S+/i.exec(q)
  if (!m) return null
  const url = m[0]
  if (/\{-?[xyzsq]\}|\{bbox|[?&]service=wms\b|\/wms\b/i.test(url)) return { type: 'url', target: 'map', url }
  if (/\.(ifc|ifczip)(?:[?#]|$)/i.test(url)) return { type: 'url', target: 'ifc', url }
  if (LAYER_FILE.test(url)) return { type: 'url', target: 'layer', url }
  return null
}

function readPlace(q: string): Extract<Intent, { type: 'place' }> | null {
  // Two decimals with a separator. A bare "3, 4" is not a place.
  const m = /(-?\d{1,2}\.\d{2,})\s*°?\s*([ns])?\s*[,; ]\s*(-?\d{1,3}\.\d{2,})\s*°?\s*([ewo])?(?![\d.])/i.exec(q)
  if (!m) return null
  const lat = +m[1] * (m[2]?.toLowerCase() === 's' ? -1 : 1)
  const lon = +m[3] * (/[wo]/i.test(m[4] ?? '') ? -1 : 1)
  return Math.abs(lat) <= 85 && Math.abs(lon) <= 180 ? { type: 'place', lat, lon } : null
}

/** Element kinds named in the text, in the order they are named. */
export function kindsIn(query: string): ElementKind[] {
  const q = fold(query)
  const words = tokens(q).filter((w) => w.length > 2)
  const direct = new Set(q.match(/ifc[a-z]+/g) ?? [])
  const out: Array<{ kind: ElementKind; at: number }> = []
  for (const kind of ELEMENT_KINDS) {
    let at = -1
    for (const w of kind.words) {
      if (/[^\u0000-\u024f]/.test(w)) { const i = q.indexOf(w); if (i >= 0) { at = i; break } continue }
      // A typo is accepted from five letters up, and never in a word that is
      // another kind's exact name ("porte" is doors; it is not a bad "poste").
      const i = words.findIndex((x) => x === w || (x.length >= 5 && w.length >= 5 && x[0] === w[0] && wordMatch(x, w) >= 0.65 && !isExactKindWord(x)))
      if (i >= 0) { at = q.indexOf(words[i]); break }
    }
    if (at < 0 && kind.classes.some((c) => direct.has(c.toLowerCase()))) at = 0
    if (at >= 0) out.push({ kind, at })
  }
  return out.sort((a, b) => a.at - b.at).map((o) => o.kind)
}

let exactWords: Set<string> | null = null
function isExactKindWord(w: string): boolean {
  exactWords ??= new Set(ELEMENT_KINDS.flatMap((k) => k.words))
  return exactWords.has(w)
}

export function opIn(query: string): ElementOp | null {
  const words = new Set(tokens(query))
  return OPS.find((o) => [...o.words].some((w) => words.has(w)) || o.cjk.test(query))?.op ?? null
}

export function readIntents(query: string): Intent[] {
  const url = readUrl(query)
  if (url) return [url]
  const place = readPlace(query)
  if (place) return [place]
  const out: Intent[] = []
  const rename = RENAME.exec(query)
  if (rename) out.push({ type: 'rename', name: rename[1] })
  const q = fold(query)
  if (tokens(q).some((w) => SUN.has(w)) || SUN_CJK.test(q)) {
    const date = readDate(q), time = readTime(q)
    if (date || time) out.push({ type: 'sun', date, time })
  }
  const kinds = kindsIn(query)
  const op = opIn(query)
  if (kinds.length || op) out.push({ type: 'elements', op, kinds })
  return out
}
