// ─── model-kind ───────────────────────────────────────────────────────────────
// What a file is a model OF, as a city would say it, with the evidence.
//
// To IFC a metro entrance, a car park, a mall and a house are all IfcBuilding,
// and to the map they are not: one replaces a mapped mouth, another nothing but
// a kerb. So the file is asked for more than its class: the names people gave to
// the building, its storeys and rooms, what it is made of, and how much of it is
// under the street. A name alone is a guess, so it comes with a confidence and
// the reasons, and the user can put it right.
//
// PURE.

import { storeyNumber } from './host-building'
import { facilityKindFromTree, type FacilityKind, type SpatialNodeLike } from './context-suppression'

export interface KindNode extends SpatialNodeLike {
  name?: string
  longName?: string
  description?: string
  children?: KindNode[]
  containedElements?: ReadonlyArray<{ ifcClass?: string }>
}
export type KindReason =
  | { code: 'class'; what: string }
  | { code: 'name'; what: string }
  | { code: 'storeys'; what: string }
  | { code: 'rooms'; what: string }
  | { code: 'elements'; what: string }
  | { code: 'depth' }
  | { code: 'user' }
export interface ModelKind { kind: FacilityKind; confidence: number; reasons: KindReason[] }

/** The kinds a person can choose from, in the order they are offered. */
export const CHOOSABLE_KINDS: readonly FacilityKind[] = [
  'building', 'flat', 'station', 'metro-entrance', 'car-park', 'mall', 'underground', 'tunnel', 'bridge', 'road', 'railway', 'ski-station',
]

/** Lower case, no accents, separators as spaces: `Estació_L3-ACCÉS` → `estacio l3 acces`. */
export const plain = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[_\-./\\,;:()[\]]+/g, ' ').trim()

// Words in the languages the viewer speaks. Whole words for the alphabets that
// have them; the East Asian ones and Thai write no spaces.
const W = (latin: string, other: string): RegExp => new RegExp(`(?:^|[^a-z])(?:${latin})(?:[^a-z]|$)|${other}`)
const WORDS = {
  tunnel: W('tunnel|tunnels|tunel|tuneles|tunels|strassentunnel|souterrain routier|galleria stradale', '隧道|トンネル|อุโมงค์'),
  ski: W('ski|esqui|telecabina|telesilla|teleferic|teleferico|telecabine|telesiege|teleski|gondola|chairlift|seilbahn|sesselbahn|gondelbahn|talstation|bergstation|funivia|seggiovia|cabinovia|telecadira|skigebiet|skistation|ropeway', '滑雪|缆车|索道|スキー|ゴンドラ|リフト乗|สกี'),
  metro: W('metro|metropolita|metropolitano|metropolitana|subway|u bahn|ubahn|tube station|underground station|mrt|bts', '地铁|地鐵|地下鉄|メトロ|รถไฟฟ้า|รถไฟใต้ดิน'),
  station: W('station|stations|estacio|estacion|gare|bahnhof|hauptbahnhof|stazione|estacao|haltestelle|railway station|train station', '车站|車站|火车站|駅|สถานี'),
  platform: W('platform|platforms|andana|andanes|anden|andenes|quai|quais|bahnsteig|bahnsteige|banchina|banchine|plataforma|plataformas', '站台|月台|ホーム|ชานชาลา'),
  entrance: W('entrance|entrances|entry|access|acces|acceso|accessos|accesos|boca|bouche|eingang|zugang|ingresso|accesso|entrada|entree', '出入口|入口|出口|ทางเข้า'),
  hall: W('vestibul|vestibulo|vestibule|concourse|mezzanine|ticket hall|salle des billets|schalterhalle|verteilerebene|atrio|mezzanino', '站厅|站廳|コンコース|改札'),
  parking: W('parking|parkings|aparcament|aparcamiento|aparcamientos|car park|carpark|garage|garatge|garaje|tiefgarage|parkhaus|parkdeck|parkebene|parkplatz|parcheggio|autorimessa|estacionamento|garagem|stationnement|plaza de garaje', '停车|停車|駐車|ที่จอดรถ|ลานจอด'),
  mall: W('mall|shopping|shopping cent(?:er|re)|centre comercial|centro comercial|centre commercial|einkaufszentrum|centro commerciale|galeria comercial|galerie marchande|outlet|retail park', '商场|商場|购物|購物|ショッピング|商業施設|ห้างสรรพสินค้า|ศูนย์การค้า'),
  flat: W('pis|piso|apartment|apartament|apartamento|apartamentos|appartement|appartamento|flat|condo|wohnung|eigentumswohnung|dwelling unit|studio apartment|logement', 'マンション|住戸|専有部|公寓|单元房|套房|ห้องชุด|คอนโด'),
  home: W('vivienda|habitatge|dwelling|habitacao|alloggio|unit|unitat|unidad|reforma|renovation|renovierung|umbau|refurbishment|ristrutturazione|remodelacao|renovacao|fit out|interiors?', 'リフォーム|改修|装修|รีโนเวท'),
  house: W('unifamiliar|unifamiliars|unifamiliares|single family|detached|einfamilienhaus|reihenhaus|villa|chalet|maison individuelle|casa aislada|casa pareada|townhouse|villetta', '戸建|一戸建て|别墅|บ้านเดี่ยว'),
  living: W('dormitori|dormitorio|habitacio|habitacion|bedroom|bany|bano|bathroom|cuina|cocina|kitchen|sala|salon|living|living room|chambre|cuisine|salle de bains?|schlafzimmer|kuche|bad|wohnzimmer|camera|cucina|bagno|soggiorno|quarto|cozinha|banheiro|casa de banho', '寝室|洋室|和室|浴室|キッチン|リビング|卧室|厨房|卫生间|客厅|ห้องนอน|ห้องครัว|ห้องน้ำ'),
  shop: W('shop|shops|store|local comercial|locals comercials|botiga|botigues|tienda|tiendas|boutique|magasin|laden|ladenlokal|negozio|negozi|loja|lojas|retail|food court', '店铺|商铺|店舗|ร้านค้า'),
  unit: W('shop|shop unit|retail unit|store unit|local comercial|botiga|tienda|boutique|magasin|ladenlokal|negozio|loja', '店铺|商铺|店舗|ร้านค้า'),
}
type Word = keyof typeof WORDS
/** «unit b 03», «local 12», «lot 4a»: how a centre numbers what it lets. */
const UNIT_NUMBER = /^(?:unit|local|lot|lokal|locale|tienda|botiga) (?:[a-z] ?)?\d{1,4}[a-z]?(?= |$)/

interface Read { titles: string[]; /** Names of the works themselves: a site or a note may speak of the tunnel next door. */ works: string[]; storeys: string[]; rooms: string[]; elements: Map<string, number> }
function read(nodes: ReadonlyArray<KindNode> | null | undefined, out: Read): Read {
  for (const n of nodes ?? []) {
    const c = (n.ifcClass ?? '').toUpperCase(), name = plain([n.name, n.longName, n.description].filter(Boolean).join(' '))
    if (c === 'IFCBUILDINGSTOREY' || c === 'IFCFACILITYPART') out.storeys.push(name)
    else if (c === 'IFCSPACE' || c === 'IFCSPATIALZONE' || c === 'IFCZONE') out.rooms.push(name)
    else if (name && /^IFC(PROJECT|SITE|BUILDING|FACILITY|RAILWAY|RAILWAYPART|ROAD|BRIDGE|TUNNEL)$/.test(c)) out.titles.push(name)
    if (/^IFC(FACILITY|ROAD|TUNNEL|FACILITYPART|FACILITYPARTCOMMON|ROADPART)$/.test(c)) out.works.push(plain([n.name, n.longName].filter(Boolean).join(' ')))
    for (const e of n.containedElements ?? []) { const k = (e.ifcClass ?? '').toUpperCase(); out.elements.set(k, (out.elements.get(k) ?? 0) + 1) }
    read(n.children, out)
  }
  return out
}

/** Plain names of the storeys that hold anything; all of them when the file does not say. */
function usedStoreys(nodes: ReadonlyArray<KindNode> | null | undefined): string[] {
  const all: string[] = [], used: string[] = []
  const walk = (list: ReadonlyArray<KindNode>): void => {
    for (const n of list) {
      if ((n.ifcClass ?? '').toUpperCase() === 'IFCBUILDINGSTOREY') {
        const name = plain([n.name, n.longName].filter(Boolean).join(' '))
        all.push(name)
        if (n.containedElements?.length) used.push(name)
      }
      walk(n.children ?? [])
    }
  }
  walk(nodes ?? [])
  return used.length ? used : all
}

/** How the model lies in the ground, where the map has measured it (model-ground). */
export interface KindGround { topM: number; bottomM: number; mouths: ReadonlyArray<unknown> }

export function modelKind(tree: ReadonlyArray<KindNode> | null | undefined, ground?: KindGround | null, fileName = ''): ModelKind {
  const cls = facilityKindFromTree(tree), r = read(tree, { titles: [], works: [], storeys: [], rooms: [], elements: new Map() })
  if (fileName) { const f = plain(fileName.replace(/\.[a-z]+$/i, '')); r.titles.push(f); r.works.push(f) }
  const reasons: KindReason[] = []
  const share = (list: string[], w: Word): number => (list.length ? list.filter((s) => WORDS[w].test(s)).length / list.length : 0)
  /** The word that was found, as written, for the user to read. */
  const said = (list: string[], w: Word): string | null => {
    for (const s of list) { const m = WORDS[w].exec(s); if (m) return m[0].trim() }
    return null
  }
  const title = (w: Word): boolean => { const s = said(r.titles, w); if (s) reasons.push({ code: 'name', what: s }); return s !== null }
  const inside = (w: Word, from: number): boolean => {
    if (share(r.storeys, w) >= from) { reasons.push({ code: 'storeys', what: said(r.storeys, w)! }); return true }
    if (r.rooms.length >= 3 && share(r.rooms, w) >= from) { reasons.push({ code: 'rooms', what: said(r.rooms, w)! }); return true }
    return false
  }
  const count = (...c: string[]): number => c.reduce((n, k) => n + (r.elements.get(k) ?? 0), 0)
  const deep = !!ground && ground.bottomM < -2.5
  const low = !!ground && ground.topM < 4.5
  const sure = (kind: FacilityKind, confidence: number): ModelKind => ({ kind, confidence: Math.min(0.95, confidence), reasons })

  // IFC 4.3 has no class for a tunnel: it is written as a facility or as a road, and only its name says so.
  const bore = (cls === 'unknown' || cls === 'road') && !said(r.works, 'station') && !said(r.titles, 'metro') ? said(r.works, 'tunnel') : null
  if (bore) { reasons.push({ code: 'name', what: bore }); return sure('tunnel', cls === 'road' || deep ? 0.9 : 0.75) }
  if (cls === 'bridge' || cls === 'tunnel' || cls === 'road') { reasons.push({ code: 'class', what: cls }); return sure(cls, 0.95) }

  if (title('ski')) return sure('ski-station', 0.8)
  const platform = said([...r.storeys, ...r.rooms], 'platform')
  const metro = title('metro'), station = title('station')
  if (metro || station || platform) {
    if (platform) reasons.push({ code: 'storeys', what: platform })
    // A stair and a hall and no platform: the way in, not the station.
    const way = said(r.titles, 'entrance'), under = r.storeys.length
    if (!platform && metro && (way || (under > 0 && under <= 2 && count('IFCSTAIR', 'IFCSTAIRFLIGHT', 'IFCTRANSPORTELEMENT') > 0))) {
      if (way) reasons.push({ code: 'name', what: way })
      return sure('metro-entrance', way ? 0.85 : 0.65)
    }
    if (cls === 'railway' && !platform && !station) { reasons.push({ code: 'class', what: cls }); return sure('railway', 0.9) }
    if (platform || station || metro) return sure('station', 0.5 + (platform ? 0.25 : 0) + (station ? 0.15 : 0) + (metro ? 0.15 : 0))
  }
  if (cls === 'railway') { reasons.push({ code: 'class', what: cls }); return sure('railway', 0.95) }

  // One floor of a house that stands: said by its name, or by being an upper storey of nothing but rooms to live in.
  const only = usedStoreys(tree)
  if (only.length === 1 && !said(r.titles, 'house') && !(ground && ground.topM - ground.bottomM > 9)) {
    const n = storeyNumber(only[0]), home = share(r.rooms, 'living') >= 0.3 || said(r.titles, 'home') !== null
    if (title('flat')) return sure('flat', n !== null && n > 0 ? 0.9 : 0.75)
    if (n !== null && n > 0 && home) { reasons.push({ code: 'storeys', what: only[0] }); return sure('flat', 0.7) }
  }

  // One shop, said by its name: it stands in a street or in a centre that stays, and its file may name the centre too.
  if (only.length <= 2 && !said(r.titles, 'house') && !said(r.titles, 'parking') && said(r.titles, 'unit') && title('unit')) return sure('flat', 0.8)

  // Nothing read of the file yet: a name that opens with the number of a unit is one unit, and what stands round it stays.
  const numbered = r.titles.length === 1 && fileName && only.length === 0 ? UNIT_NUMBER.exec(r.titles[0]) : null
  if (numbered) { reasons.push({ code: 'name', what: numbered[0].trim() }); return sure('flat', 0.6) }

  if (title('mall') || (r.rooms.length >= 8 && inside('shop', 0.4))) return sure('mall', 0.75)
  if (title('parking')) return sure('car-park', inside('parking', 0.4) ? 0.9 : 0.75)
  if (inside('parking', 0.6)) return sure('car-park', 0.7)
  if (deep && low) { reasons.push({ code: 'depth' }); return sure('underground', 0.7) }
  if (cls === 'building') { reasons.push({ code: 'class', what: cls }); return sure('building', 0.7) }
  return { kind: cls, confidence: 0.3, reasons }
}
