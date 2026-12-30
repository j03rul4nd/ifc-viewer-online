// ─── What a tender asks in its sentences ─────────────────────────────────────
// Most tenders have no table a program can read: of 77 published PDFs, none gave
// a rule that way. They ask in sentences, always for the same things. So the
// text is searched for those things, and each one is shown with the sentence and
// the page, for a person to tick. A mention is a proposal, never a rule: the
// document may say that something is NOT needed, and only a reader sees it.
//
// Pure. Works on text in Spanish, Catalan, English, French, German, Italian,
// Portuguese, Dutch, Norwegian and Danish; words.ts adds Hebrew, Polish, Swedish,
// Czech, Finnish and Japanese.

import { DATA_MORE, MORE, MUST_MORE, near, NOT_MORE } from './words'

export type Topic =
  /** The same names as the requests of asks.ts. */
  | 'code' | 'storeys' | 'rooms' | 'areas' | 'zones' | 'outside' | 'bearing' | 'fire' | 'heat' | 'escape' | 'quantities' | 'budget' | 'material' | 'own' | 'phase' | 'systems' | 'upkeep' | 'certified'
  /** What an IDS cannot say. */
  | 'files' | 'position' | 'size' | 'schema' | 'clashes' | 'issues'

/** `asked`: the sentence demands it, or gives the name it has in the file. `named`: it only speaks of it. `no`: it says it is not needed. */
export type Level = 'asked' | 'named' | 'no'
export interface Quote { page: number; before: string; hit: string; after: string; level: Level }
export interface Mention { topic: Topic; /** The most any of its sentences says. */ level: Level; count: number; quotes: Quote[]; /** What was read next to it: "GuBIMClass", "25830", "250". */ value?: string; values?: string[] }

// Searched in lower case and without accents.
const THING = 'element|objet|objec|objek|entidad|entita|component|bauteil|parametr|propiedad|propriet|propriedad|propert|eigenschap|eigenschaft|egenskap|atribut|attribut|modelo|modell|model\\b'
const MODEL = 'model|bim|ifc|parametr|propiedad|propriet|propert|eigenschap|eigenschaft'

const LOOK: Record<Topic, string> = {
  code: `gubimclass|gvaclass|\\bscfclass|uniclass|omniclass|unifor?mat\\b|nl ?/? ?sfb|\\bns ?3451|nbr ?15965|${near('(sistema|codigo|codi|code|tabla|codice|systeme) (?:d[ei] )?(clasificacion|classificacio|classification|classificacao|classificazione)|classification (system|code)|klassifikationssystem|klassifizierung|classificatie(code|systeem)', THING, 90)}`,
  storeys: `ifcbuildingstore?y|${near('nombre de (las? )?plantas?|codigo de (la )?planta|nivel(es)? del edificio|nombres? de (los )?niveles|storey name|level name|bouwlaagnaam|benaming.{0,12}bouwla|etageschema|geschossbezeichnung|etasje(navn|nummer)|nome dos? (pavimento|nivei?)', MODEL, 90)}`,
  rooms: `ifcspace|${near('(nombre|nombres|codigo|codigos|numero|denominacion|nomenclatura|abreviatura) (de )?(los |las |cada |del )?(espacio|estancia|recinto|local|sala|dependencia)s?|ruimte(nummer|naam|benaming)|room (name|number)|raum(nummer|name|bezeichnung)|numero (de |du )?(piece|local)|codice (locale|vano)|nome (dos? )?ambiente', MODEL, 120)}`,
  areas: `netfloorarea|grossfloorarea|${near('superficies? (util|utiles|construida|construidas)|area (util|construida)|gebruiksoppervlak|room area|floor area|superficie (netta|lorda)|surface (utile|habitable)|nettogrundflach|nettoraumflach|ruimteoppervlak', MODEL, 90)}`,
  zones: `ifczone\\b|ifcspatialzone`,
  outside: `is ?external\\b|${near('es exterior|uso en exterior|elemento exterior|buitengevel|\\bafwijkend extern', MODEL)}`,
  bearing: `loadbearing|load[- ]bearing|${near('\\bportantes?\\b|dragend|tragend|estructural o no|funcion estructural', THING)}`,
  fire: `firerating|fire[ -]rating|${near('resistencia al fuego|resistencia ao fogo|resistenza al fuoco|resistance au feu|reaccion al fuego|brandwerendheid|\\bwbdbo|feuerwiderstand|brannmotstand|brandmodstand|clase? de fuego|clas\\. ?fuego', THING, 110)}`,
  heat: `thermaltransmittance|${near('transmitancia|trasmittanza|transmitancia termica|warmtedoorgang|warmedurchgang|u-value|coefficient de transmission', THING, 110)}`,
  escape: `handicapaccessible|fireexit|${near('accesibilidad|accessibilidade|itinerario accesible|salidas? de (emergencia|evacuacion)', '\\bifc|parametr|propiedad|comprob', 70)}`,
  quantities: `basequantit|\\bqto_|${near('mediciones|cantidades|cubicaciones|cubicacion|quantitativos|computo metrico|metrados|hoeveelheden|mengenermittlung|quantity take ?-?off|quantities|metres quantitatifs|amidaments', `${MODEL}|extra(er|ccion|ct)`, 60)}`,
  budget: `${near('codigo (de )?(la )?partida|cod\\.? ?partida|partidas? (del |de )?(presupuest|obra)|partida presupuestaria|unidad(es)? de obra|codigo eap|voce di (elenco prezzi|computo)|base de precios', THING, 90)}`,
  material: `ifcmaterial\\b|${near('materiaal|\\bmateriales?\\b|\\bmateriali?\\b|materiaux', 'parametr|propiedad|eigenschap|propert|proprieta|atribut|attribut', 45)}`,
  own: `(?:\\b\\d{2}_[a-z]{2,5}_[a-z][a-z_.]{3,}|\\bifc_obra\\b|\\bgva_[a-z]{4,}|\\bets_[a-z]{3,}|\\bpset_(?!\\w*common\\b)[a-z]{4,})`,
  phase: `${near('nuevos?[ ,/oye]+(existentes?|demol)|existentes?[ ,/oye]+(nuevos?|demol|a demoler)|novos?, existentes|bestaand.{0,12}nieuw|nieuw.{0,12}bestaand|bestand.{0,10}neubau|existing.{0,14}(new|demol)|existant.{0,16}(neuf|projet|demol)', THING, 90)}`,
  systems: `ifcsystem\\b|ifcdistributionsystem|${near('agrupad[oa]s? (por|en) sistemas?|por sistemas? (de|y)|installatietechnische (systemen|objecten)|nach (anlagen|systemen)|grouped (by|into) system', MODEL, 90)}`,
  upkeep: `\\bcobie\\b|${near('fabricante|fabbricante|fabrikant|hersteller\\b|manufacturer|numero de serie|serial number|fichas? tecnicas?|periodicidad', 'mantenimiento|manutencao|manutenzione|onderhoud|wartung|maintenance|parametr|propiedad|as[ -]?built', 100)}`,
  certified: `${near('certificad[oa]s?|certificacion(es)?|ejecutad[oa]s?|avance de (la )?obra|porcentaje (de )?(ejecucion|certific)', 'parametr|propiedad|elementos? (del )?model|elementos bim|pset', 70)}`,
  files: `nomenclatura de (los |las )?(archivo|fichero|modelo|documento|entregable)|codificacion de (los |las )?(archivo|fichero|documento|entregable)|nomenclatura d(os|as|e|elle|ei) (arquivo|ficheiro|documento|file)|file ?-?naming|naming convention|naamgeving|naamvoering|bestandsnaam|dateibenennung|dateinamen|namenskonvention|filnavn|navngiv?ning|nommage|(codifica|denominazione) dei file|nomenclatura para os ficheiros`,
  position: `\\bepsg\\b|georr?eferen|geolocali[sz]|geodesic|etrs ?-?89|sirgas ?2000|rijksdriehoek|\\brd-?(coordina|stelsel)|\\bnap\\b[^.]{0,30}peil|\\blv ?95|gauss-?kruger|\\butm\\b|sistema de coordenadas|origen de coordenadas|punto (de )?(base|origen)|nulpunt|projektnullpunkt|gemeinsamer (nullpunkt|referenzpunkt)|punto di origine|survey point|coordinate (system|reference)|sistema di coordinate|origine commun`,
  size: `\\d{2,4} ?(?:mb|megabytes?|megas)\\b`,
  schema: `\\bifc ?-?\\(?(?:2 ?x ?3|4x3|4\\.3|4)\\b`,
  clashes: `interferenci|interferenz|\\bclash|colision|colisoes|kollision|botsing|kollisjon|conflitti geometrici|detection des conflits`,
  issues: `\\bbcf\\b`,
}

const FOLD = new Map<string, string>()
/** Letters whose stroke is not an accent. */
const PLAIN: Record<string, string> = { ł: 'l', Ł: 'l', ø: 'o', Ø: 'o', đ: 'd', Đ: 'd', ð: 'd', ı: 'i' }
/** Lower case and no accents, letter by letter, so that a place in one text is the same place in the other. */
export function fold(s: string): string {
  let out = ''
  for (const c of s) {
    let f = FOLD.get(c)
    if (f === undefined) { const b = (PLAIN[c] ?? c).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); f = b.length === c.length ? b : c; FOLD.set(c, f) }
    out += f
  }
  return out
}

/** The lines of a page as running text: words cut by a hyphen at the end of the line are one again. */
export const runningText = (lines: string[]): string => lines.join('\n').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/(\p{Ll})[-\u2010\u2011\u00ad]\s*\n\s*(\p{Ll})/gu, '$1$2').replace(/[\s\u00a0\u200b]+/g, ' ')

const NEXT: Partial<Record<Topic, RegExp>> = {
  code: /gubimclass|gvaclass|scfclass|uniclass( ?2015)?|omniclass|unifor?mat( ii)?|nl ?\/? ?sfb|ns ?3451|nbr ?15965|\bdin ?276\b|\bakvs(?: ?2014)?\b|\bbsab(?: ?96)?\b|\bcoclass\b|\beccc-?bat\b|masterformat/g,
  position: /epsg[ :]*([0-9]{4,5})/g, size: /(\d{2,4}) ?(?:(?:mb|mo|megabytes?|megas)\b|מגה)/g, schema: /ifc ?-?(?:(?:version|wersj)\S*[^.;]{0,12}?)?\(?(2 ?x ?3|4x3|4\.3|4)\b|\b(4\.3)[\d.]* of the industry/g,
  own: /\b\d{2}_[a-z]{2,5}_[a-z][a-z_.]{3,}|\bifc_obra\b|\bgva_[a-z]{4,}|\bets_[a-z]{3,}|\bpset_(?!\w*common\b)[a-z]{4,}/g,
}
const TIDY: Partial<Record<Topic, (s: string) => string>> = {
  code: (s) => ({ gubimclass: 'GuBIMClass', gvaclass: 'GVAClass', scfclass: 'SCFclass', omniclass: 'OmniClass', coclass: 'CoClass', masterformat: 'MasterFormat' } as Record<string, string>)[s] ?? (s.startsWith('uniclass') ? 'Uniclass 2015' : /sfb/.test(s) ? 'NL-SfB' : /^ns/.test(s) ? 'NS 3451' : /^nbr/.test(s) ? 'NBR 15965' : /^din/.test(s) ? 'DIN 276' : /^akvs/.test(s) ? 'AKVS 2014' : /^bsab/.test(s) ? 'BSAB 96' : /^eccc/.test(s) ? 'eCCC-Bat' : 'Uniformat'),
  schema: (s) => (/2/.test(s) ? 'IFC2X3' : /3/.test(s) ? 'IFC4X3_ADD2' : 'IFC4'),
}
const MAX_QUOTES = 4
const LETTER = /\p{L}/u

// ── Demanded, or only spoken of ──────────────────────────────────────────────
// "Load-bearing objects are modelled from floor to floor" asks for no data. A box
// ticked for it would make the tender say what it does not.
const MUST = new RegExp(/\b(deber|debe\b|deben\b|debera|tendra|tiene que|tienen que|habra de|ha de\b|han de\b|se exig|exigi|obligator|oblig|requer|requier|se incluira|incluira|contendra|se indicara|cumplimentar|se entregara|haura|hauran|cal que|caldra|deura|shall\b|must\b|required|has to\b|have to\b|mandatory|doit\b|doivent|devra|devront|est exige|sont exige|muss\b|mussen|sind (?:[^.;]{0,120} )?(?:zu\b|\w+zu\w+en\b)|ist (?:[^.;]{0,120} )?(?:zu\b|\w+zu\w+en\b)|verpflicht|erforderlich|anzugeben|gefordert|deve\b|devono|dovra|dovranno|obbligat|richiest|devem\b|moet\b|moeten|dient\b|dienen|verplicht|vereist|skal\b|kreves|krav)/.source + `|${MUST_MORE}`)
const NOT = new RegExp(/\b(no (?:se |es |sera |seran |son )?(?:exig|necesari|obligatori|requer|requier|precis|aplica)|no cal\b|no es requereix|not (?:be )?(?:required|necessary|needed|applicable|mandatory)|(?:pas|non) (?:exige|obligatoire|requis|necessaire)|nicht (?:erforderlich|notwendig|gefordert|zu |anzugeben)|kein(?:e|en|er)? [^.;]{0,30}(?:erforderlich|notwendig)|entfallt|entfallen|non (?:e |sono )?(?:richiest|necessari|obbligator)|nao (?:e |sera |sao )?(?:exig|necessari|obrigator|requer)|niet (?:nodig|vereist|verplicht)|ikke (?:kreves|nodvendig|pakrevd))/.source + `|${NOT_MORE}`)
const DATA = new RegExp(/parametr|propiedad|propietat|propriet|propriedad|propert|eigenschap|eigenschaft|merkmal|attribut|atribut|informaci|information|informazion|informac|\bdatos?\b|\bdades\b|\bdata\b|\bdati\b|\bdados\b|donnees|\bdaten\b|angabe|anzugeben|renseign|egenskap|\bcampos?\b|\bvalor|\bvalue|\bwert|gegevens|\bifc|\bpset/.source + `|${DATA_MORE}`)
/** The name it has in the file: nobody writes it by chance. */
const TECHNICAL = /\bpset_|\bqto_|\bifc[a-z]{4,}|isexternal|loadbearing|firerating|thermaltransmittance|basequantit|(?:net|gross)floorarea|handicapaccessible|fireexit|\d{2}_[a-z]{2,5}_|\bepsg/
/** Things that are in every building: speaking of them is not asking for their data. */
const PHYSICAL = new Set<Topic>(['outside', 'bearing', 'fire', 'heat', 'material', 'phase', 'escape', 'systems', 'areas', 'rooms', 'budget'])

function levelOf(topic: Topic, folded: string, from: number, to: number): Level {
  // The sentence it is in. A full stop inside "4.2.1" or "ifc4.3" does not end one.
  const left = folded.slice(Math.max(0, from - 260), from), right = folded.slice(to, to + 260)
  const start = Math.max(...[...left.matchAll(/[.;:](?=\s)|[。•▪●\uf000-\uf0ff]/g)].map((m) => m.index + 1), 0), end = /[.;](?=\s|$)|[。•▪●\uf000-\uf0ff]/.exec(right)?.index ?? right.length
  const s = left.slice(start) + folded.slice(from, to) + right.slice(0, end)
  if (NOT.test(s)) return 'no'
  if (TECHNICAL.test(folded.slice(from, to))) return 'asked'
  return MUST.test(s) && (!PHYSICAL.has(topic) || DATA.test(s)) ? 'asked' : 'named'
}
/** A place on the map with its name says more than "the origin of coordinates". */
const SYSTEM = /epsg|etrs|sirgas|\butm\b|gauss|\blv ?95|dhhn|sweref|s-jtsk|nad ?83|gda ?2020|lambert|rijksdriehoek/i
const RANK: Record<Level, number> = { asked: 0, no: 1, named: 2 }
/** "6.6. Georeferencing 30 7. Technology 32": the index of a document names everything and asks for nothing. */
export const inIndex = (around: string): boolean => /\.{6,}|(\. ){5,}/.test(around) || (around.match(/\d{1,2}(?:\.\d{1,2})*\.?\s+[^\d.;]{4,70}\s\d{1,3}(?=\s)/g)?.length ?? 0) >= 3

/** `pages`: the running text of each page. */
export function mentions(pages: string[]): Mention[] {
  const folded = pages.map(fold), out: Mention[] = []
  for (const topic of Object.keys(LOOK) as Topic[]) {
    const re = new RegExp(MORE[topic] ? `${LOOK[topic]}|${MORE[topic]}` : LOOK[topic], 'g'), quotes: Quote[] = [], tally = new Map<string, number>()
    let count = 0
    folded.forEach((t, i) => {
      const src = pages[i], here: Array<{ from: number; quote: Quote }> = []
      for (const m of t.matchAll(re)) {
        // The index of a document names everything and asks for nothing.
        if (inIndex(t.slice(Math.max(0, m.index - 80), m.index + m[0].length + 80))) continue
        count++
        // Whole words: "kolizj" is how it is looked for, "kolizji" is what they wrote.
        let from = m.index, to = from + m[0].length
        while (from > 0 && m.index - from < 24 && LETTER.test(src[from]) && LETTER.test(src[from - 1])) from--
        while (to < src.length && to - m.index - m[0].length < 24 && LETTER.test(src[to - 1]) && LETTER.test(src[to])) to++
        const level = levelOf(topic, t, from, to), same = quotes.filter((q) => q.level === level).length
        // The first ones of each kind: the sentence that demands may be on page 40, after three that only speak of it.
        const near = here.find((x) => Math.abs(x.from - from) < 260)
        // "Coordinate system: ETRS89. All models must be georeferenced": of two that are together, the one that demands.
        if (near ? RANK[level] < RANK[near.quote.level] : same < MAX_QUOTES) {
          const a = Math.max(0, from - 90), b = Math.min(src.length, to + 110)
          const quote: Quote = { page: i + 1, before: src.slice(a, from).replace(/^\S*\s/, a ? '…' : ''), hit: src.slice(from, to), after: src.slice(to, b).replace(/\s\S*$/, b < src.length ? '…' : ''), level }
          if (near) { quotes[quotes.indexOf(near.quote)] = quote; near.from = from; near.quote = quote } else { quotes.push(quote); here.push({ from, quote }) }
        }
      }
      const next = NEXT[topic]
      if (next) for (const m of t.matchAll(next)) {
        const raw = topic === 'own' ? src.slice(m.index, m.index + m[0].length).replace(/[._]+$/, '') : m[1] ?? m[2] ?? m[0]
        const v = TIDY[topic]?.(raw) ?? raw
        tally.set(v, (tally.get(v) ?? 0) + 1)
      }
    })
    if (!count) continue
    const values = [...tally].sort((a, b) => b[1] - a[1]).map(([v]) => v)
    const known = (q: Quote): number => (topic === 'position' && SYSTEM.test(q.before + q.hit + q.after) ? 0 : 1)
    quotes.sort((a, b) => RANK[a.level] - RANK[b.level] || known(a) - known(b))
    out.push({ topic, level: quotes[0]?.level ?? 'named', count, quotes: quotes.slice(0, MAX_QUOTES), ...(values.length ? { value: values[0], values } : {}) })
  }
  return out
}
