// ─── tunnel-tour ──────────────────────────────────────────────────────────────
// Travelling a tunnel by its own line: where one stands at so many metres, how that
// place is written (PK 12+340), where the camera goes, and which system of the tunnel
// an element belongs to. A tunnel comes as one file or as one per trade, and in many
// of them everything is an IfcBuildingElementProxy: then the name of the file says it.
//
// PURE: scene metres, y up.

import { axisLength, offAxis, type AxisPoint } from './tunnel-axis'

export type TunnelSystem = 'structure' | 'road' | 'electrical' | 'ventilation' | 'safety' | 'water'
export const TUNNEL_SYSTEMS: readonly TunnelSystem[] = ['structure', 'road', 'electrical', 'ventilation', 'safety', 'water']

/** First the trades with classes of their own; what is left is what holds the mountain. */
const CLASSES: ReadonlyArray<[TunnelSystem, RegExp]> = [
  ['ventilation', /^IFC(FAN|DUCT|DAMPER|AIRTERMINAL|AIRTOAIR|UNITARYEQUIPMENT|COIL|FILTER|HUMIDIFIER|COMPRESSOR|CHILLER)/],
  ['safety', /^IFC(SIGN|SIGNAL|ALARM|FIRESUPPRESSION|SENSOR|COMMUNICATIONSAPPLIANCE|AUDIOVISUAL|PROTECTIVEDEVICE$|UNITARYCONTROL|CONTROLLER|ACTUATOR|IMPACTPROTECTIONDEVICE)/],
  ['electrical', /^IFC(LIGHTFIXTURE|LAMP|CABLE|ELECTRIC|TRANSFORMER|JUNCTIONBOX|OUTLET|SWITCHINGDEVICE|MOTORCONNECTION|SOLARDEVICE|CONVEYORSEGMENT|PROTECTIVEDEVICETRIPPINGUNIT|DISTRIBUTIONBOARD|MOBILETELECOMMUNICATIONSAPPLIANCE)/],
  ['water', /^IFC(PIPE|WASTETERMINAL|VALVE|PUMP|TANK|INTERCEPTOR|DISTRIBUTIONCHAMBER|SANITARYTERMINAL|STACKTERMINAL|FLOWSTORAGE|LIQUIDTERMINAL)/],
  ['road', /^IFC(PAVEMENT|KERB|COURSE|SURFACEFEATURE|ROAD|RAIL$|TRACKELEMENT|ALIGNMENT|REFERENT|VEHICLE|GEOGRAPHICELEMENT)/],
  ['structure', /^IFC(WALL|SLAB|ROOF|COLUMN|BEAM|MEMBER|PLATE|COVERING|FOOTING|PILE|DEEPFOUNDATION|CAISSON|TENDON|REINFORCING|EARTHWORKS|BUILDINGELEMENTPART|FACILITYPART|STAIR|RAMP|DOOR|WINDOW|CHIMNEY|BEARING|CURTAINWALL|ELEMENTASSEMBLY)/],
]
const NAMES: ReadonlyArray<[TunnelSystem, RegExp]> = [
  ['ventilation', /ventil|lüftung|luftung|aeraul|\bfan|jet.?fan|hvac|通風|换气|換気|通风|ระบายอากาศ/i],
  ['electrical', /elec|elek|eléct|élect|elèct|elétr|elettr|light|ilumina|illumina|éclair|eclair|beleucht|cable|kabel|\bbt\b|\bmt\b|電気|照明|电气|ไฟฟ้า/i],
  ['safety', /safety|seguri|sicherheit|sécurit|securit|sicurezza|segurança|\bsos\b|fire|incend|brand|signal|señal|senyal|防災|安全|ปลอดภัย/i],
  ['water', /drain|drenaj|drenatg|drenagg|entwäss|entwass|water|agua|aigua|acqua|água|eau|排水|ระบายน้ำ/i],
  ['road', /road|carretera|calzada|calçada|strass|straße|chauss|route|strada|estrada|pavement|firme|alignment|trazado|道路|舗装|路面|ถนน/i],
  ['structure', /struct|estruct|estrut|strutt|tragwerk|lining|revesti|portal|geotech|geotec|excav|構造|覆工|结构|โครงสร้าง/i],
]

/** Things of the file that are not a piece of the tunnel: rooms, lines, types. */
const NO_PIECE = /TYPE$|^IFC(SPACE|OPENING|SPATIALZONE|GRID|ANNOTATION|VIRTUAL|SITE|PROJECT|BUILDING$|BUILDINGSTOREY|FACILITY|ALIGNMENT|REFERENT|REL|PORT|DISTRIBUTIONPORT|DISTRIBUTIONSYSTEM|SYSTEM|BUILTSYSTEM|GROUP|ZONE|BRIDGE|RAILWAY$|ROAD$|ROADPART|TUNNEL)/

const byClass = (ifcClass: string): TunnelSystem | null => {
  const c = ifcClass.toUpperCase()
  return NO_PIECE.test(c) ? null : CLASSES.find(([, r]) => r.test(c))?.[0] ?? null
}

/**
 * The trade of a whole file, where it is one trade's: its name says so and its elements do
 * not say otherwise. The bracket of a fan and the pipe of a hydrant then stay with theirs.
 * "Road tunnel.ifc" with everything in it is nobody's, and goes class by class.
 */
export function tradeOf(classes: ReadonlyMap<string, number>, fileName: string): TunnelSystem | null {
  const said = NAMES.find(([, r]) => r.test(fileName.replace(/[_.-]+/g, ' ')))?.[0]
  if (!said) return null
  const n = new Map<TunnelSystem, number>()
  for (const [c, k] of classes) { const s = byClass(c); if (s && s !== 'structure') n.set(s, (n.get(s) ?? 0) + k) }
  const most = [...n].sort((a, b) => b[1] - a[1])[0]
  return !most || most[0] === said ? said : null
}

/** The system of a tunnel an element belongs to; `trade` is that of its file, if it is one trade's. */
export function systemOf(ifcClass: string, trade: TunnelSystem | null = null): TunnelSystem | null {
  // Materials, properties and the like are also classes of a file: only what can stand in a tunnel counts.
  const own = byClass(ifcClass) ?? (/^IFC(BUILDINGELEMENTPROXY|BUILTELEMENT|CIVILELEMENT|ELEMENT|PROXY|DISCRETEACCESSORY|FASTENER|MECHANICALFASTENER|FURNITURE|FLOW\w+|DISTRIBUTION(CONTROL|FLOW)?ELEMENT)$/.test(ifcClass.toUpperCase()) ? 'structure' : null)
  return own && trade && (trade !== 'structure' || byClass(ifcClass) === null) ? trade : own
}

export interface Station { p: AxisPoint; /** The way one travels, level unit vector. */ dir: { x: number; z: number } }

/** The place so many metres along the line. */
export function atMetre(points: ReadonlyArray<AxisPoint>, m: number): Station {
  let left = Math.max(0, m)
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], l = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), flat = Math.hypot(b.x - a.x, b.z - a.z) || 1
    if (left <= l || i === points.length - 1) {
      const t = l > 0 ? Math.min(1, left / l) : 0
      return { p: { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t }, dir: { x: (b.x - a.x) / flat, z: (b.z - a.z) / flat } }
    }
    left -= l
  }
  return { p: points[0] ?? { x: 0, y: 0, z: 0 }, dir: { x: 1, z: 0 } }
}

/** `12+340`, as it stands on the plates of a road. */
export function chainage(pkM: number): string {
  const v = Math.round(pkM), a = Math.abs(v)
  return `${v < 0 ? '\u2212' : ''}${Math.floor(a / 1000)}+${String(a % 1000).padStart(3, '0')}`
}

/** Marks under the slider: a round step that leaves five to nine of them. */
export function marks(lengthM: number, startPkM: number | null): Array<{ m: number; text: string }> {
  const step = [10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000].find((s) => lengthM / s <= 8) ?? 10_000
  const from = startPkM ?? 0, out: Array<{ m: number; text: string }> = []
  for (let v = Math.ceil(from / step) * step; v <= from + lengthM + 1e-6; v += step) out.push({ m: v - from, text: startPkM === null ? String(Math.round(v)) : chainage(v) })
  return out
}

export type TourView = 'inside' | 'open'
const EYE_M = 1.65, AHEAD_M = 14, SIDE_M = 24, UP_M = 15
export type GroundAt = (x: number, z: number) => number | null

/** The side of the line where the hill is lower, 1 for the right: from there the cut lies open to the eye. */
export function openSide(points: ReadonlyArray<AxisPoint>, groundAt: GroundAt): 1 | -1 {
  let more = 0
  for (let i = 0; i < 12; i++) {
    const { p, dir } = atMetre(points, (axisLength(points) * (i + 0.5)) / 12)
    const r = groundAt(p.x - dir.z * SIDE_M, p.z + dir.x * SIDE_M), l = groundAt(p.x + dir.z * SIDE_M, p.z - dir.x * SIDE_M)
    if (r !== null && l !== null) more += r - l
  }
  return more > 0 ? -1 : 1
}

/** Eye and target: on the right-hand lane looking ahead, or beside the tunnel looking down into the open hill. */
export function tourCamera(points: ReadonlyArray<AxisPoint>, m: number, view: TourView, side: 1 | -1 = 1, groundAt?: GroundAt): { eye: AxisPoint; target: AxisPoint } {
  const total = axisLength(points), here = atMetre(points, Math.min(m, total)), right = { x: -here.dir.z, z: here.dir.x }
  if (view === 'open') {
    const x = here.p.x + right.x * SIDE_M * side - here.dir.x * 10, z = here.p.z + right.z * SIDE_M * side - here.dir.z * 10
    const ground = groundAt?.(x, z) ?? null, least = here.p.y + UP_M
    // Not with the grass at the eyes; deep in the hill one stays in the cut, near the tunnel.
    const y = ground !== null && ground > least - 4 && ground < least + 14 ? ground + 4 : least
    return { eye: { x, y, z }, target: { x: here.p.x + here.dir.x * 6, y: here.p.y + 2.5, z: here.p.z + here.dir.z * 6 } }
  }
  const lane = 1.5, ahead = atMetre(points, m + AHEAD_M)
  // At the end of the line one goes on looking the same way.
  const over = Math.max(0, m + AHEAD_M - total)
  return {
    eye: { x: here.p.x + right.x * lane, y: here.p.y + EYE_M, z: here.p.z + right.z * lane },
    target: { x: ahead.p.x + right.x * lane * 0.6 + ahead.dir.x * over, y: ahead.p.y + EYE_M + 0.35, z: ahead.p.z + right.z * lane * 0.6 + ahead.dir.z * over },
  }
}

/**
 * Whether a model belongs to a tunnel: it stands on its line, or a good part of the line
 * runs through it. The file of the lamps has no road and no walls, and yet it is the tunnel's.
 */
export function alongTunnel(points: ReadonlyArray<AxisPoint>, box: { center: { x: number; z: number }; size: { x: number; z: number } }): boolean {
  const { center: c, size: s } = box
  if (offAxis(points, c.x, c.z) < 25) return true
  const inside = points.filter((p) => Math.abs(p.x - c.x) <= s.x / 2 + 5 && Math.abs(p.z - c.z) <= s.z / 2 + 5)
  return inside.length > points.length * 0.3
}

/** One strong colour for each system, told apart also by lightness. */
export const SYSTEM_COLOUR: Record<TunnelSystem, string> = { // theme-allow-color: 3D materials, the same in both themes
  structure: '#8d97a3', road: '#4b5563', electrical: '#e08600', ventilation: '#0a6fd1', safety: '#d1242f', water: '#0b8f8a',
}
const PALE = '#c3cad2', FAINT = '#8f98a3' // theme-allow-color: 3D materials

/**
 * How a piece is painted. From inside, the walls and the road keep their own look and the other
 * systems step back; from outside the lining is a veil, and the road stays as what the rest hangs over.
 * null: its own colours.
 */
export function tourPaint(system: TunnelSystem | null, view: TourView, only: TunnelSystem | null): { color: string; opacity: number } | null {
  if (only === null) return view === 'open' && system === 'structure' ? { color: FAINT, opacity: 0.1 } : null
  // Signs and signals say what they are with their own colours.
  if (system === only) return only === 'structure' || only === 'road' || only === 'safety' ? null : { color: SYSTEM_COLOUR[only], opacity: 1 }
  if (view === 'inside') return system === 'structure' || system === 'road' ? null : { color: FAINT, opacity: 0.12 }
  // The drains lie under the road: there it is a veil too.
  return system === 'road' ? { color: PALE, opacity: only === 'water' ? 0.22 : 1 } : { color: FAINT, opacity: system === 'structure' ? 0.1 : 0.06 }
}
