// ─── Federation scan: the coordination facts of one IFC file ─────────────────
// Reads the STEP text (never the geometry) for what a coordinator checks when
// files from several disciplines are put together: length unit, authoring
// application, IfcMapConversion, IfcSite (lat/long and its placement = the
// project base point), true north, storey elevations, the first IfcGrid and
// element counts per class.
//
// Pure and streaming: the bytes are decoded in chunks and only the few entity
// kinds that matter are kept, so a 300 MB file never becomes one string. A
// first pass collects the small entities; later passes fetch only the ids they
// reference (placements → points/directions, grid axes → polylines). Runs in
// federation-scan.worker; the unit tests call it directly.

export type V3 = [number, number, number]

export interface MapConversionFacts {
  eastings: number; northings: number; height: number
  xAxisAbscissa: number; xAxisOrdinate: number; scale: number
  crs: string | null
}

export interface GridAxisFacts { tag: string; p0: [number, number]; p1: [number, number] }

export interface ScanFacts {
  schema: string | null
  /** Length unit as written, e.g. "MILLIMETRE", "FOOT". */
  unitName: string | null
  /** Metres per file length unit (1 when unknown). */
  toMetres: number
  app: string | null
  /** Organisation behind the authoring app / owner history (a discipline hint). */
  organization: string | null
  mapConversion: MapConversionFacts | null
  site: { lat: number | null; lon: number | null; elevation: number | null; location: V3 | null } | null
  /** Angle of true north from the model's +Y axis, degrees counter-clockwise. */
  trueNorthDeg: number | null
  /** Elevations in metres. */
  storeys: Array<{ name: string; elevation: number }>
  /** First IfcGrid, axes already in model coordinates (metres). */
  grid: GridAxisFacts[]
  counts: Record<string, number>
  elements: number
  bytes: number
}

// ── STEP argument parser ────────────────────────────────────────────────────

export type StepArg = number | string | null | { ref: number } | { enum: string } | { typed: string; value: StepArg } | StepArg[]

/** Parse the inside of `TYPE( … )` into values. Tolerant: never throws. */
export function parseStepArgs(s: string): StepArg[] {
  let i = 0
  const n = s.length
  const ws = () => { while (i < n && (s[i] === ' ' || s[i] === '\n' || s[i] === '\r' || s[i] === '\t')) i++ }
  const value = (): StepArg => {
    ws()
    const c = s[i]
    if (c === '(') { i++; return list() }
    if (c === "'") {
      i++
      let out = ''
      while (i < n) {
        if (s[i] === "'") { if (s[i + 1] === "'") { out += "'"; i += 2; continue } i++; break }
        out += s[i++]
      }
      return out
    }
    if (c === '#') { i++; const st = i; while (i < n && s[i] >= '0' && s[i] <= '9') i++; return { ref: Number(s.slice(st, i)) } }
    if (c === '.') {
      const st = ++i
      while (i < n && s[i] !== '.') i++
      const e = s.slice(st, i); i++
      return { enum: e }
    }
    if (c === '$' || c === '*') { i++; return null }
    if (c !== undefined && /[A-Za-z]/.test(c)) {
      const st = i
      while (i < n && /[A-Za-z0-9_]/.test(s[i])) i++
      const typed = s.slice(st, i).toUpperCase()
      ws()
      if (s[i] === '(') { i++; const inner = list(); return { typed, value: inner.length === 1 ? inner[0] : inner } }
      return { enum: typed }
    }
    const st = i
    while (i < n && s[i] !== ',' && s[i] !== ')') i++
    const num = Number(s.slice(st, i).trim())
    return Number.isFinite(num) ? num : null
  }
  const list = (): StepArg[] => {
    const out: StepArg[] = []
    ws()
    if (s[i] === ')') { i++; return out }
    while (i < n) {
      out.push(value())
      ws()
      if (s[i] === ',') { i++; continue }
      if (s[i] === ')') { i++; break }
      break
    }
    return out
  }
  const out: StepArg[] = []
  while (i < n) {
    out.push(value())
    ws()
    if (s[i] === ',') { i++; continue }
    break
  }
  return out
}

const refOf = (a: StepArg | undefined): number | null => (a && typeof a === 'object' && 'ref' in a ? a.ref : null)
const numOf = (a: StepArg | undefined): number | null => {
  if (typeof a === 'number') return a
  if (a && typeof a === 'object' && 'typed' in a) return numOf(a.value)
  return null
}
const strOf = (a: StepArg | undefined): string | null => {
  if (typeof a === 'string') return a
  if (a && typeof a === 'object' && 'typed' in a) return strOf(a.value)
  return null
}
const enumOf = (a: StepArg | undefined): string | null => (a && typeof a === 'object' && 'enum' in a ? a.enum : null)
const nums = (a: StepArg | undefined): number[] => (Array.isArray(a) ? a.map((x) => numOf(x) ?? 0) : [])

// ── Line streaming ──────────────────────────────────────────────────────────

type LineFn = (id: number, type: string, args: string) => void

const ENTITY_RE = /^#(\d+)\s*=\s*([A-Za-z0-9_]+)\s*\(/

/**
 * Feed every entity instance (joined across physical lines) to `fn`.
 * `want(id, type)` filters before the arguments are cut out.
 */
export function forEachEntity(bytes: Uint8Array, fn: LineFn, want: (id: number, type: string) => boolean, onHeader?: (line: string) => void): void {
  const CHUNK = 4 * 1024 * 1024
  const dec = new TextDecoder('utf-8', { fatal: false })
  let carry = ''
  let pending = ''
  const handle = (raw: string) => {
    const line = pending ? pending + raw : raw
    const trimmed = line.trimEnd()
    if (!trimmed.endsWith(';')) {
      // A statement split over lines; cap so a broken file can't grow it forever.
      pending = line.length < 1_000_000 ? line : ''
      return
    }
    pending = ''
    const t = trimmed.trimStart()
    if (t.charCodeAt(0) !== 35 /* # */) { if (onHeader) onHeader(t); return }
    const m = ENTITY_RE.exec(t)
    if (!m) return
    const id = Number(m[1])
    const type = m[2].toUpperCase()
    if (!want(id, type)) return
    const start = m[0].length
    const end = t.lastIndexOf(')')
    fn(id, type, end > start ? t.slice(start, end) : '')
  }
  for (let off = 0; off < bytes.length; off += CHUNK) {
    const text = carry + dec.decode(bytes.subarray(off, Math.min(bytes.length, off + CHUNK)), { stream: off + CHUNK < bytes.length })
    let s = 0
    for (let k = text.indexOf('\n'); k !== -1; k = text.indexOf('\n', s)) { handle(text.slice(s, k)); s = k + 1 }
    carry = text.slice(s)
  }
  if (carry) handle(carry)
}

// ── Facts ───────────────────────────────────────────────────────────────────

/** Classes counted as elements (what a coordinator would call "objects"). */
export const COUNTED = /^IFC(WALL|WALLSTANDARDCASE|SLAB|BEAM|COLUMN|MEMBER|PLATE|DOOR|WINDOW|STAIR|STAIRFLIGHT|RAMP|RAMPFLIGHT|ROOF|RAILING|COVERING|CURTAINWALL|FOOTING|PILE|BUILDINGELEMENTPROXY|FURNISHINGELEMENT|FURNITURE|DUCTSEGMENT|DUCTFITTING|PIPESEGMENT|PIPEFITTING|CABLECARRIERSEGMENT|CABLECARRIERFITTING|CABLESEGMENT|FLOWTERMINAL|FLOWSEGMENT|FLOWFITTING|FLOWCONTROLLER|FLOWMOVINGDEVICE|ENERGYCONVERSIONDEVICE|AIRTERMINAL|LIGHTFIXTURE|SANITARYTERMINAL|VALVE|PUMP|FAN|DISTRIBUTIONELEMENT|DISTRIBUTIONFLOWELEMENT|DISTRIBUTIONCONTROLELEMENT|ELECTRICAPPLIANCE|OUTLET|SWITCHINGDEVICE|ALARM|SENSOR|ACTUATOR|FIRESUPPRESSIONTERMINAL|MECHANICALFASTENER|REINFORCINGBAR|REINFORCINGMESH|TENDON|ELEMENTASSEMBLY|TRANSPORTELEMENT|BEARING|COURSE|PAVEMENT|KERB|EARTHWORKSFILL|EARTHWORKSCUT|GEOGRAPHICELEMENT|CIVILELEMENT|SPACE)$/

const KEEP = new Set([
  'IFCSIUNIT', 'IFCCONVERSIONBASEDUNIT', 'IFCUNITASSIGNMENT', 'IFCPROJECT', 'IFCAPPLICATION', 'IFCORGANIZATION',
  'IFCMAPCONVERSION', 'IFCPROJECTEDCRS', 'IFCSITE', 'IFCBUILDINGSTOREY', 'IFCGEOMETRICREPRESENTATIONCONTEXT',
  'IFCGRID', 'IFCGRIDAXIS',
])
const FOLLOW = new Set(['IFCLOCALPLACEMENT', 'IFCAXIS2PLACEMENT3D', 'IFCAXIS2PLACEMENT2D', 'IFCCARTESIANPOINT', 'IFCDIRECTION', 'IFCPOLYLINE', 'IFCMEASUREWITHUNIT'])
const MAX_STOREYS = 400
const MAX_AXES = 400

const PREFIX: Record<string, number> = { EXA: 1e18, PETA: 1e15, TERA: 1e12, GIGA: 1e9, MEGA: 1e6, KILO: 1e3, HECTO: 100, DECA: 10, DECI: 0.1, CENTI: 0.01, MILLI: 0.001, MICRO: 1e-6, NANO: 1e-9 }
const IMPERIAL: Record<string, number> = { FOOT: 0.3048, FEET: 0.3048, 'US SURVEY FOOT': 1200 / 3937, INCH: 0.0254, YARD: 0.9144, MILE: 1609.344 }

interface Ent { type: string; args: StepArg[] }

/** Affine placement: 3×3 rotation (columns x, y, z) + translation. */
interface Frame { r: [V3, V3, V3]; t: V3 }
const IDENTITY: Frame = { r: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], t: [0, 0, 0] }
const norm = (v: V3): V3 => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l] }
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const apply = (f: Frame, p: V3): V3 => [
  f.t[0] + f.r[0][0] * p[0] + f.r[1][0] * p[1] + f.r[2][0] * p[2],
  f.t[1] + f.r[0][1] * p[0] + f.r[1][1] * p[1] + f.r[2][1] * p[2],
  f.t[2] + f.r[0][2] * p[0] + f.r[1][2] * p[1] + f.r[2][2] * p[2],
]
const rotate = (f: Frame, v: V3): V3 => [
  f.r[0][0] * v[0] + f.r[1][0] * v[1] + f.r[2][0] * v[2],
  f.r[0][1] * v[0] + f.r[1][1] * v[1] + f.r[2][1] * v[2],
  f.r[0][2] * v[0] + f.r[1][2] * v[1] + f.r[2][2] * v[2],
]
const compose = (outer: Frame, inner: Frame): Frame => ({ r: [rotate(outer, inner.r[0]), rotate(outer, inner.r[1]), rotate(outer, inner.r[2])], t: apply(outer, inner.t) })

export function scanIfc(bytes: Uint8Array): ScanFacts {
  const ents = new Map<number, Ent>()
  const counts: Record<string, number> = {}
  let elements = 0
  let schema: string | null = null
  let storeys = 0, axes = 0

  forEachEntity(bytes, (id, type, args) => {
    if (type === 'IFCBUILDINGSTOREY' && ++storeys > MAX_STOREYS) return
    if (type === 'IFCGRIDAXIS' && ++axes > MAX_AXES) return
    ents.set(id, { type, args: parseStepArgs(args) })
  }, (_id, type) => {
    if (COUNTED.test(type)) { counts[type] = (counts[type] ?? 0) + 1; if (type !== 'IFCSPACE') elements++ }
    return KEEP.has(type)
  }, (line) => {
    if (!schema && line.startsWith('FILE_SCHEMA')) { const m = /'([^']+)'/.exec(line); if (m) schema = m[1].toUpperCase() }
  })

  // Referenced ids to fetch: site/grid placements, context frames, true north,
  // grid axis curves, conversion-based unit measures.
  const wanted = new Set<number>()
  const want = (r: number | null) => { if (r !== null && !ents.has(r)) wanted.add(r) }
  for (const e of ents.values()) {
    if (e.type === 'IFCSITE' || e.type === 'IFCGRID') want(refOf(e.args[5]))
    if (e.type === 'IFCGEOMETRICREPRESENTATIONCONTEXT') { want(refOf(e.args[4])); want(refOf(e.args[5])) }
    if (e.type === 'IFCGRIDAXIS') want(refOf(e.args[1]))
    if (e.type === 'IFCCONVERSIONBASEDUNIT') want(refOf(e.args[3]))
  }
  for (let pass = 0; pass < 6 && wanted.size > 0; pass++) {
    const batch = new Set(wanted)
    wanted.clear()
    forEachEntity(bytes, (id, type, args) => {
      const e = { type, args: parseStepArgs(args) }
      ents.set(id, e)
      if (type === 'IFCLOCALPLACEMENT') { want(refOf(e.args[0])); want(refOf(e.args[1])) }
      else if (type === 'IFCAXIS2PLACEMENT3D' || type === 'IFCAXIS2PLACEMENT2D') for (const a of e.args) want(refOf(a))
      else if (type === 'IFCPOLYLINE' && Array.isArray(e.args[0])) for (const a of e.args[0]) want(refOf(a))
      else if (type === 'IFCMEASUREWITHUNIT') want(refOf(e.args[1]))
    }, (id, type) => batch.has(id) && (FOLLOW.has(type) || KEEP.has(type)))
  }

  const get = (r: number | null): Ent | null => (r === null ? null : ents.get(r) ?? null)
  const point = (r: number | null): V3 | null => {
    const e = get(r)
    if (!e || e.type !== 'IFCCARTESIANPOINT') return null
    const c = nums(e.args[0])
    return [c[0] ?? 0, c[1] ?? 0, c[2] ?? 0]
  }
  const dir = (r: number | null): V3 | null => {
    const e = get(r)
    if (!e || e.type !== 'IFCDIRECTION') return null
    const c = nums(e.args[0])
    return [c[0] ?? 0, c[1] ?? 0, c[2] ?? 0]
  }
  const axisFrame = (r: number | null): Frame => {
    const e = get(r)
    if (!e) return IDENTITY
    const t = point(refOf(e.args[0])) ?? [0, 0, 0]
    if (e.type === 'IFCAXIS2PLACEMENT2D') {
      const x = norm(dir(refOf(e.args[1])) ?? [1, 0, 0])
      return { r: [[x[0], x[1], 0], [-x[1], x[0], 0], [0, 0, 1]], t }
    }
    const z = norm(dir(refOf(e.args[1])) ?? [0, 0, 1])
    let x = dir(refOf(e.args[2])) ?? [1, 0, 0]
    // Project the reference direction onto the plane normal to z.
    const d = x[0] * z[0] + x[1] * z[1] + x[2] * z[2]
    x = norm([x[0] - d * z[0], x[1] - d * z[1], x[2] - d * z[2]])
    if (!Number.isFinite(x[0])) x = [1, 0, 0]
    return { r: [x, cross(z, x), z], t }
  }
  const placement = (r: number | null, depth = 0): Frame => {
    const e = get(r)
    if (!e || e.type !== 'IFCLOCALPLACEMENT' || depth > 32) return IDENTITY
    const own = axisFrame(refOf(e.args[1]))
    const rel = refOf(e.args[0])
    return rel === null ? own : compose(placement(rel, depth + 1), own)
  }

  // Length unit: prefer the project's unit assignment.
  let unitName: string | null = null
  let toMetres = 1
  const project = [...ents.values()].find((e) => e.type === 'IFCPROJECT')
  const assigned = new Set<number>()
  const ua = get(refOf(project?.args[8]))
  if (ua?.type === 'IFCUNITASSIGNMENT' && Array.isArray(ua.args[0])) for (const u of ua.args[0]) { const r = refOf(u); if (r !== null) assigned.add(r) }
  const lengthUnits = [...ents.entries()].filter(([, e]) =>
    (e.type === 'IFCSIUNIT' && enumOf(e.args[1]) === 'LENGTHUNIT') || (e.type === 'IFCCONVERSIONBASEDUNIT' && enumOf(e.args[1]) === 'LENGTHUNIT'))
  const lu = lengthUnits.find(([id]) => assigned.has(id)) ?? lengthUnits[0]
  if (lu) {
    const [, e] = lu
    if (e.type === 'IFCSIUNIT') {
      const prefix = enumOf(e.args[2])
      const name = enumOf(e.args[3]) ?? 'METRE'
      unitName = `${prefix ?? ''}${name}`
      toMetres = prefix ? PREFIX[prefix] ?? 1 : 1
    } else {
      const name = (strOf(e.args[2]) ?? '').toUpperCase()
      unitName = name || 'CONVERTED'
      const mwu = get(refOf(e.args[3]))
      const factor = mwu ? numOf(mwu.args[0]) : null
      const base = mwu ? get(refOf(mwu.args[1])) : null
      const basePrefix = base?.type === 'IFCSIUNIT' ? enumOf(base.args[2]) : null
      toMetres = IMPERIAL[name] ?? (factor !== null ? factor * (basePrefix ? PREFIX[basePrefix] ?? 1 : 1) : 1)
    }
  }

  const app = [...ents.values()].find((e) => e.type === 'IFCAPPLICATION')
  const appName = app ? [strOf(app.args[2]), strOf(app.args[1])].filter(Boolean).join(' ') || null : null
  const org = app ? get(refOf(app.args[0])) : [...ents.values()].find((e) => e.type === 'IFCORGANIZATION') ?? null
  const organization = org?.type === 'IFCORGANIZATION' ? strOf(org.args[1]) : null

  let mapConversion: MapConversionFacts | null = null
  const mc = [...ents.values()].find((e) => e.type === 'IFCMAPCONVERSION')
  if (mc) {
    const crs = get(refOf(mc.args[1]))
    mapConversion = {
      eastings: numOf(mc.args[2]) ?? 0, northings: numOf(mc.args[3]) ?? 0, height: numOf(mc.args[4]) ?? 0,
      xAxisAbscissa: numOf(mc.args[5]) ?? 1, xAxisOrdinate: numOf(mc.args[6]) ?? 0, scale: numOf(mc.args[7]) ?? 1,
      crs: crs ? strOf(crs.args[0]) : null,
    }
  }

  let site: ScanFacts['site'] = null
  const s = [...ents.values()].find((e) => e.type === 'IFCSITE')
  if (s) {
    const dms = (a: StepArg | undefined): number | null => {
      const v = nums(a)
      if (v.length === 0) return null
      const sign = v[0] < 0 || v.slice(1).some((x) => x < 0) ? -1 : 1
      const [d = 0, m = 0, sec = 0, micro = 0] = v.map(Math.abs)
      return sign * (d + m / 60 + (sec + micro / 1e6) / 3600)
    }
    const f = placement(refOf(s.args[5]))
    const elev = numOf(s.args[11])
    site = {
      lat: dms(s.args[9]), lon: dms(s.args[10]),
      elevation: elev === null ? null : elev * toMetres,
      location: refOf(s.args[5]) === null ? null : [f.t[0] * toMetres, f.t[1] * toMetres, f.t[2] * toMetres],
    }
  }

  let trueNorthDeg: number | null = null
  const ctx = [...ents.values()].find((e) => e.type === 'IFCGEOMETRICREPRESENTATIONCONTEXT' && (numOf(e.args[2]) ?? 3) === 3 && e.args[5] !== null)
    ?? [...ents.values()].find((e) => e.type === 'IFCGEOMETRICREPRESENTATIONCONTEXT' && e.args[5] !== null)
  const tn = ctx ? dir(refOf(ctx.args[5])) : null
  if (tn) trueNorthDeg = normDeg(Math.atan2(-tn[0], tn[1]) * 180 / Math.PI)

  const storeyList = [...ents.values()]
    .filter((e) => e.type === 'IFCBUILDINGSTOREY')
    .map((e) => ({ name: strOf(e.args[2]) ?? strOf(e.args[7]) ?? '', elevation: (numOf(e.args[9]) ?? Number.NaN) * toMetres }))
    .filter((x) => Number.isFinite(x.elevation))
    .sort((a, b) => a.elevation - b.elevation)

  const grid: GridAxisFacts[] = []
  const g = [...ents.values()].find((e) => e.type === 'IFCGRID')
  if (g) {
    const f = placement(refOf(g.args[5]))
    const axisRefs = [g.args[7], g.args[8], g.args[9]].flatMap((l) => (Array.isArray(l) ? l.map(refOf) : []))
    for (const r of axisRefs) {
      const ax = get(r)
      if (!ax || ax.type !== 'IFCGRIDAXIS') continue
      const curve = get(refOf(ax.args[1]))
      if (!curve || curve.type !== 'IFCPOLYLINE' || !Array.isArray(curve.args[0])) continue
      const pts = curve.args[0].map(refOf).map(point).filter((p): p is V3 => !!p)
      if (pts.length < 2) continue
      const a = apply(f, pts[0]), b = apply(f, pts[pts.length - 1])
      const tag = strOf(ax.args[0]) ?? ''
      if (!tag) continue
      grid.push({ tag, p0: [a[0] * toMetres, a[1] * toMetres], p1: [b[0] * toMetres, b[1] * toMetres] })
    }
  }

  return {
    schema, unitName, toMetres, app: appName, organization, mapConversion, site, trueNorthDeg,
    storeys: storeyList, grid, counts, elements, bytes: bytes.length,
  }
}

export function normDeg(d: number): number {
  let x = d % 360
  if (x > 180) x -= 360
  if (x <= -180) x += 360
  return Math.abs(x) < 1e-9 ? 0 : x
}
