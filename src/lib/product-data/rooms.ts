// ─── Room schedule ────────────────────────────────────────────────────────────
// Pure: parsed IfcSpace records → one row per room, grouped by storey, with
// net / gross floor area, height and totals, plus bedroom / bathroom counts
// guessed from the room names. What a house-plan product page lists.
//
// Area cascade (first that gives a positive number):
//   Qto_SpaceBaseQuantities (IFC4) / BaseQuantities (IFC2x3) NetFloorArea
//   → GrossFloorArea → pset areas (Pset_SpaceCommon NetPlannedArea /
//   GrossPlannedArea, Revit / Archicad "Area") → the footprint of the space's
//   geometry box (flagged `areaSource: 'geometry'`, an upper bound).
// Bedroom / bathroom counts are inferred from names in 10 languages and are
// flagged `inferred: true`; a merchant's metafield always wins over them.

import type { IFCItemData, IFCValue, ProjectUnits } from '../ifc-item-data'
import { siFactor, type MeasureKind } from '../quantity-units'
import { parseNumeric } from '../steel/takeoff'

export type RoomAreaSource = 'net' | 'gross' | 'pset' | 'geometry'
export type RoomKind = 'bedroom' | 'bathroom' | null

export interface Room {
  modelId: string | null
  expressId: number | null
  globalId: string | null
  /** The space's Name (often the number in Revit / Archicad). */
  name: string | null
  longName: string | null
  /** Room number: Name when a LongName exists, else a "Number" / "Reference" property. */
  number: string | null
  /** LongName, else Name: what the table shows. */
  label: string
  /** m²: the first of net → gross → pset → geometry. */
  area: number | null
  areaSource: RoomAreaSource | null
  /** m², only from NetFloorArea / NetPlannedArea. */
  netArea: number | null
  /** m², only from GrossFloorArea / GrossPlannedArea. */
  grossArea: number | null
  /** metres */
  height: number | null
  storey: string | null
  kind: RoomKind
}

export interface RoomTotals { count: number; area: number | null; netArea: number | null; grossArea: number | null }

export interface RoomStorey extends RoomTotals {
  name: string | null
  /** metres, null when the model does not say. */
  elevation: number | null
  rooms: Room[]
}

export interface RoomSchedule {
  storeys: RoomStorey[]
  totals: RoomTotals
  bedrooms: number
  bathrooms: number
  /** Always true: the counts are guessed from the room names. */
  inferred: true
  /** True when some room's area came from its geometry box. */
  geometryAreas: boolean
  truncated: boolean
  /** True when a length unit of the model could not be read: those values were left out, never taken as metres. */
  unknownUnits: boolean
  units: { area: 'm2'; length: 'm' }
}

/** Metres per unit; undefined for a unit we do not know (never assumed to be metres). */
export function lengthFactor(unit: string | null | undefined): number | undefined {
  return siFactor('length', unit) ?? undefined
}
const norm = (s: string): string => s.toLowerCase().replace(/[\s_-]+/g, '')

function toSI(kind: MeasureKind, value: IFCValue | undefined, unit: string | undefined, projectUnit: string | undefined): number | null {
  const p = parseNumeric(value)
  if (!p) return null
  const u = p.unit ?? unit ?? projectUnit
  if (!u) return p.n
  const f = siFactor(kind, u)
  return f === null ? null : p.n * f
}

interface Prop { set: string; name: string; value: IFCValue; unit?: string }
function allProps(item: IFCItemData): Prop[] {
  const sets = item.effectivePropertySets?.length ? item.effectivePropertySets : [...(item.propertySets ?? []), ...(item.typeProperties ?? [])]
  const out: Prop[] = []
  for (const s of sets) for (const p of s.properties) out.push({ set: s.name, name: p.name, value: p.value, unit: p.unit })
  return out
}

function qto(item: IFCItemData, kind: 'Area' | 'Length', names: string[], mk: MeasureKind, pu: string | undefined): number | null {
  const sets = (item.quantitySets ?? []).filter((s) => /^(Qto_.*|BaseQuantities)$/i.test(s.name))
  for (const n of names) for (const s of sets) {
    const q = s.quantities.find((x) => norm(x.name) === norm(n) && x.value !== null && (x.quantityType === kind || x.quantityType === 'Unknown'))
    const v = q ? toSI(mk, q.value, q.unit, pu) : null
    if (v !== null && v > 0) return v
  }
  return null
}

function prop(props: Prop[], names: string[], mk: MeasureKind, pu: string | undefined): number | null {
  for (const n of names) {
    const p = props.find((x) => norm(x.name) === norm(n) && x.value !== null && x.value !== '')
    const v = p ? toSI(mk, p.value, p.unit, pu) : null
    if (v !== null && v > 0) return v
  }
  return null
}

const NET_PSET = ['NetFloorArea', 'NetPlannedArea', 'Net Area']
const GROSS_PSET = ['GrossFloorArea', 'GrossPlannedArea', 'Gross Area']
const ANY_PSET = ['Area', 'FloorArea', 'Fläche', 'Surface', 'Superficie', 'Área', 'Area netta']
const HEIGHT = ['Height', 'FinishCeilingHeight', 'ClearHeight', 'Unbounded Height']

// ─── Bedrooms / bathrooms from names ─────────────────────────────────────────
// Conservative: only words that mean that room and little else. Latin scripts
// match whole words; CJK and Thai have no spaces, so they match as substrings.
const WORD = (words: string[]): RegExp =>
  new RegExp(`(?:^|[^\\p{L}])(?:${words.join('|')})(?=$|[^\\p{L}])`, 'iu')

const BEDROOM_LATIN = WORD([
  'bedrooms?', 'bed ?rooms?', 'master ?bed(?:room)?', // en
  'dormitorios?', 'rec[aá]maras?', // es
  'dormitoris?', 'habitaci[oó] doble', // ca
  'schlafzimmer', 'schlafraum', 'kinderzimmer', 'elternschlafzimmer', // de
  'chambres?', // fr
  'camera da letto', 'camere da letto', 'camera matrimoniale', 'camera singola', // it
  'quartos?', 'dormit[oó]rios?', 'su[ií]tes?', // pt
  'master ?suites?', // en
])
const BEDROOM_CJK = /寝室|ベッドルーム|主寝室|卧室|臥室|主卧|次卧|ห้องนอน/u
const BATHROOM_LATIN = WORD([
  'bathrooms?', 'bath', 'shower ?rooms?', 'en-?suite', 'ensuite', 'toilets?', 'wc', 'w\\.c\\.', 'lavatory', 'restrooms?', // en
  'baños?', 'banos?', 'aseos?', // es
  'banys?', 'lavabos?', // ca
  'bad', 'badezimmer', 'duschbad', 'g[aä]ste-?wc', // de
  'salle de bains?', "salle d'eau", 'toilettes', // fr
  'bagni', 'bagno', // it
  'banheiros?', 'casa de banho', 'lavabo', // pt
])
const BATHROOM_CJK = /浴室|バスルーム|トイレ|洗面所|卫生间|衛生間|厕所|廁所|洗手间|ห้องน้ำ|ห้องส้วม/u

// Service, storage and technical spaces that carry a room word ("Bath store",
// "WC riser", "Chambre froide", "Quarto técnico", "Suite lobby"): never counted.
const NOT_A_ROOM_LATIN = WORD([
  'stores?', 'storage', 'storerooms?', 'cabinets?', 'cupboards?', 'closets?', 'risers?', 'shafts?', 'ducts?', 'plant', 'plantroom',
  'technical', 'cold', 'lobby', 'lobbies', 'corridors?', 'cleaners?', "cleaner's", 'cleaning', 'janitor', 'services?', 'mechanical',
  'electrical', 'voids?', 'maintenance', 'cores?', // en
  'almac[eé]n', 'almacenes', 'trasteros?', 'armarios?', 'patinillos?', 'conductos?', 't[eé]cnicos?', 't[eé]cnicas?', 'fr[ií]os?',
  'vest[ií]bulos?', 'pasillos?', 'limpieza', 'instalaciones', 'mantenimiento', // es
  'magatzems?', 'armaris?', 'patinets?', 't[eè]cnics?', 't[eè]cnica', 'freds?', 'vest[ií]buls?', 'passad[ií]s', 'neteja',
  'instal·lacions', // ca
  'lagers?', 'schr[aä]nke?', 'sch[aä]chte?', 'kan[aä]le?', 'technik', 'flure?', 'korridore?', 'foyer', // de
  'stockage', 'r[eé]serves?', 'placards?', 'gaines?', 'conduits?', 'techniques?', 'froides?', 'froids?', 'halls?', 'couloirs?',
  'd[eé]gagements?', 'm[eé]nage', 'locaux', 'local', // fr
  'depositi', 'deposito', 'magazzini?', 'armadi', 'armadio', 'cavedi', 'cavedio', 'condotti', 'condotto', 'tecnici', 'tecnico',
  'tecnica', 'fredda', 'freddo', 'atrio', 'corridoi', 'corridoio', 'pulizie', 'ripostiglio', // it
  'dep[oó]sitos?', 'armaz[eé]ns?', 'arm[aá]rios?', 'dutos?', 'condutas?', 'corredor(?:es)?', 'limpeza', 'arrumos?', // pt
])
// German compounds and unspaced scripts (ja / zh / th): substrings.
const NOT_A_ROOM_SUBSTR = /lager|schacht|technik|k[uü]hlraum|putzraum|倉庫|収納|物置|シャフト|ダクト|機械室|電気室|廊下|ロビー|冷蔵|仓库|储藏|储物|柜|管井|竖井|风井|管道|设备|機房|机房|冷库|大堂|走廊|清洁|ห้องเก็บ|คลัง|ตู้|ช่องท่อ|ท่อ|ห้องเครื่อง|ห้องเย็น|ล็อบบี้|ทางเดิน/iu
const ENSUITE = /(?:^|[^\p{L}])en-?suite(?=$|[^\p{L}])/giu

/**
 * Bedroom, bathroom or neither, from the room's names. Bedroom wins a tie
 * ("Bedroom 1 en-suite"); "En-suite" alone is a bathroom, not a "suite".
 * Any service / storage / technical word makes it neither.
 */
export function roomKind(...names: Array<string | null | undefined>): RoomKind {
  const text = names.filter(Boolean).join(' ')
  if (!text) return null
  if (NOT_A_ROOM_LATIN.test(text) || NOT_A_ROOM_SUBSTR.test(text)) return null
  if (BEDROOM_LATIN.test(text.replace(ENSUITE, ' ')) || BEDROOM_CJK.test(text)) return 'bedroom'
  if (BATHROOM_LATIN.test(text) || BATHROOM_CJK.test(text)) return 'bathroom'
  return null
}

type Raw = Record<string, unknown>
const isObj = (v: unknown): v is Raw => !!v && typeof v === 'object' && !Array.isArray(v)
const asList = (v: unknown): Raw[] => (Array.isArray(v) ? v.filter(isObj) : isObj(v) ? [v] : [])
const val = (a: unknown): unknown => (isObj(a) && 'value' in a ? a.value : a)

/** Storey of a space: fragments resolves Decomposes (IfcRelAggregates) to the storey itself. */
export function spaceStorey(item: IFCItemData, units: ProjectUnits = {}): { name: string | null; elevation: number | null; unknownUnit?: true } {
  for (const s of asList(item.raw?.Decomposes)) {
    const name = val(s.Name)
    const cat = String(val(s._category) ?? '')
    if (cat && !/STOREY/i.test(cat)) continue
    const e = val(s.Elevation)
    // No project unit: IFC's default is metres. A unit we cannot read: no elevation, flagged.
    const f = units.LENGTHUNIT ? lengthFactor(units.LENGTHUNIT) : 1
    if (typeof name === 'string' && name) {
      const has = typeof e === 'number' && Number.isFinite(e)
      return { name, elevation: has && f !== undefined ? Math.round(e * f * 1000) / 1000 : null, ...(has && f === undefined ? { unknownUnit: true as const } : {}) }
    }
  }
  return { name: item.storey ?? null, elevation: null }
}

const r2 = (n: number | null): number | null => (n === null ? null : Math.round(n * 100) / 100)

/** One IfcSpace → a row. `box`: the space's footprint/height from geometry (metres), the last resort. */
export function roomOf(
  item: IFCItemData, units: ProjectUnits = {},
  ref: { modelId?: string | null; expressId?: number | null } = {},
  box: { w: number; d: number; h: number } | null = null,
): Room {
  const props = allProps(item)
  const netQ = qto(item, 'Area', ['NetFloorArea'], 'area', units.AREAUNIT)
  const grossQ = qto(item, 'Area', ['GrossFloorArea'], 'area', units.AREAUNIT)
  const netP = netQ ?? prop(props, NET_PSET, 'area', units.AREAUNIT)
  const grossP = grossQ ?? prop(props, GROSS_PSET, 'area', units.AREAUNIT)
  const anyP = prop(props, ANY_PSET, 'area', units.AREAUNIT)
  let area: number | null = null
  let areaSource: RoomAreaSource | null = null
  if (netQ !== null) { area = netQ; areaSource = 'net' }
  else if (grossQ !== null) { area = grossQ; areaSource = 'gross' }
  else if (netP !== null || grossP !== null || anyP !== null) { area = netP ?? grossP ?? anyP; areaSource = 'pset' }
  else if (box && box.w > 0 && box.d > 0) { area = box.w * box.d; areaSource = 'geometry' }
  const height = qto(item, 'Length', HEIGHT, 'length', units.LENGTHUNIT)
    ?? prop(props, HEIGHT, 'length', units.LENGTHUNIT) ?? (box && box.h > 0 ? box.h : null)
  const name = item.name ? String(item.name).trim() || null : null
  const longName = item.longName ? String(item.longName).trim() || null : null
  const numProp = props.find((p) => /^(number|roomnumber|reference|nummer|numero|número)$/i.test(norm(p.name)) && p.value !== null && p.value !== '')
  const number = longName ? name : numProp ? String(numProp.value) : null
  return {
    modelId: ref.modelId ?? null, expressId: ref.expressId ?? null, globalId: item.globalId ?? null,
    name, longName, number, label: longName ?? name ?? '',
    area: r2(area), areaSource, netArea: r2(netP), grossArea: r2(grossP), height: r2(height),
    storey: spaceStorey(item, units).name, kind: roomKind(longName, name),
  }
}

const add = (a: number | null, b: number | null): number | null => (b === null ? a : (a ?? 0) + b)
function totals(rooms: Room[]): RoomTotals {
  let area: number | null = null; let netArea: number | null = null; let grossArea: number | null = null
  for (const r of rooms) { area = add(area, r.area); netArea = add(netArea, r.netArea); grossArea = add(grossArea, r.grossArea) }
  return { count: rooms.length, area: r2(area), netArea: r2(netArea), grossArea: r2(grossArea) }
}

/** Feed rooms in batches; result() groups and sums them. */
export class RoomScheduleBuilder {
  private rooms: Array<{ room: Room; elevation: number | null }> = []
  private unknownUnits = false
  truncated = false

  add(item: IFCItemData, units: ProjectUnits = {}, ref: { modelId?: string | null; expressId?: number | null } = {}, box: { w: number; d: number; h: number } | null = null): void {
    const st = spaceStorey(item, units)
    if (st.unknownUnit || (units.LENGTHUNIT && lengthFactor(units.LENGTHUNIT) === undefined)) this.unknownUnits = true
    this.rooms.push({ room: roomOf(item, units, ref, box), elevation: st.elevation })
  }

  result(): RoomSchedule {
    const by = new Map<string, RoomStorey>()
    for (const { room, elevation } of this.rooms) {
      const key = room.storey ?? '\u0000'
      let s = by.get(key)
      if (!s) { s = { name: room.storey, elevation, rooms: [], count: 0, area: null, netArea: null, grossArea: null }; by.set(key, s) }
      if (s.elevation === null) s.elevation = elevation
      s.rooms.push(room)
    }
    const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })
    const storeys = [...by.values()].map((s) => {
      s.rooms.sort((a, b) => collator.compare(a.number ?? a.label, b.number ?? b.label))
      return { ...s, ...totals(s.rooms) }
    }).sort((a, b) => (a.elevation ?? Infinity) - (b.elevation ?? Infinity) || collator.compare(a.name ?? '', b.name ?? ''))
    const all = this.rooms.map((x) => x.room)
    return {
      storeys,
      totals: totals(all),
      bedrooms: all.filter((r) => r.kind === 'bedroom').length,
      bathrooms: all.filter((r) => r.kind === 'bathroom').length,
      inferred: true,
      geometryAreas: all.some((r) => r.areaSource === 'geometry'),
      truncated: this.truncated,
      unknownUnits: this.unknownUnits,
      units: { area: 'm2', length: 'm' },
    }
  }
}

export function buildRoomSchedule(items: IFCItemData[], units: ProjectUnits = {}): RoomSchedule {
  const b = new RoomScheduleBuilder()
  for (const it of items) b.add(it, units)
  return b.result()
}
