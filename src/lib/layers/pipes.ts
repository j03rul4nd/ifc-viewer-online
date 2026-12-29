// ─── pipes ─────────────────────────────────────────────────────────────
// A line of a data layer drawn as the pipe it is: a tube as wide as its record
// says, at the levels its record says.
//
// Water, sewer, gas and district-heating registers publish lines in plan with the
// diameter in millimetres and, for what runs by gravity, the invert level (the
// inside bottom) of both ends. Drawn as a ribbon on the street all of that is lost,
// and it is the whole question when a building has to connect: how deep, how wide,
// does it fall.
//
// Nothing is made up. Without both levels a feature is NOT a pipe here and stays a
// ribbon on the ground; with one level only it is held level at that one.
//
// PURE: numbers in, numbers out. vector-runner reads the fields, vector-mesh draws.

import type { FlatProp } from '../twin/flatten-props'

export interface TubeStyle {
  /** Field with the inside width (diameter). */
  widthField: string | null
  /** Field with the inside height, for egg-shaped and box sections. Null = round. */
  heightField: string | null
  /** Metres in one unit of those two fields (0.001 for millimetres). */
  unitM: number
  /** Fields with the invert level at the line's first and last point, metres over the national datum. */
  startField: string | null
  endField: string | null
}

export interface Tube {
  widthM: number
  heightM: number
  /** Invert levels, metres over the datum. */
  startM: number
  endM: number
}

/** A point drawn as the pit it is: a manhole, a gully, a well. */
export interface ShaftStyle {
  widthField: string | null
  /** From the cover down. */
  depthField: string | null
  /** Metres in one unit of those two fields. */
  unitM: number
  /** Level of the cover, metres over the national datum. */
  topField: string | null
}

export interface Shaft { widthM: number; depthM: number; topM: number }

export interface PipePoint { x: number; y: number; z: number }

/** A pipe is not thinner than a hose nor wider than a metro: outside it is a wrong unit or an empty field. */
const MIN_M = 0.02, MAX_M = 12
/** No register holds a pipe out of this: 9999 and -999 stand for "not known" in many. */
const LEVEL_MIN = -450, LEVEL_MAX = 5000

function numberOf(row: FlatProp[], field: string | null): number {
  if (!field) return NaN
  const p = row.find((q) => q.field === field && q.value !== null && !q.joined)
  if (!p || p.value === '' || typeof p.value === 'boolean') return NaN
  return Number(typeof p.value === 'string' ? p.value.trim().replace(',', '.') : p.value)
}

function levelOf(row: FlatProp[], field: string | null): number {
  const v = numberOf(row, field)
  return v > LEVEL_MIN && v < LEVEL_MAX && Math.abs(v) !== 999 && Math.abs(v) !== 99.99 ? v : NaN
}

/** What a point's record says of its pit, or null when it does not say enough. */
export function shaftOf(row: FlatProp[], s: ShaftStyle): Shaft | null {
  const widthM = numberOf(row, s.widthField) * s.unitM, depthM = numberOf(row, s.depthField) * s.unitM
  const topM = levelOf(row, s.topField)
  if (!(widthM >= MIN_M && widthM <= MAX_M && depthM > 0 && depthM < 200) || Number.isNaN(topM)) return null
  return { widthM, depthM, topM }
}

/** What a feature's record says of its pipe, or null when it does not say enough. */
export function tubeOf(row: FlatProp[], s: TubeStyle): Tube | null {
  const w = numberOf(row, s.widthField) * s.unitM
  if (!(w >= MIN_M && w <= MAX_M)) return null
  const h = numberOf(row, s.heightField) * s.unitM
  const a = levelOf(row, s.startField), b = levelOf(row, s.endField)
  if (Number.isNaN(a) && Number.isNaN(b)) return null
  return {
    widthM: w,
    heightM: h >= MIN_M && h <= MAX_M ? h : w,
    startM: Number.isNaN(a) ? b : a,
    endM: Number.isNaN(b) ? a : b,
  }
}

// ── Which field is which ───────────────────────────────────────────────────────

/** A field of the layer with some of its values, as the editor lists them. */
export interface FieldSample { field: string; numeric: boolean; values: readonly number[] }

const WIDTH = /(diam|breedte|width|largeur|breite|ancho|anch|larghezza|largura|nennweite|\bdn\b|^dn|^ø)/i
const LEVEL = /(invert|\bbob|sohle|sohlh|radier|solera|rasante|cota|scorrimento|soleira|level|z_|niv)/i
const START = /(begin|start|from|von|ober|amont|upstream|\bup|_us|inicio|inici|_ini|monte|montante|1$)/i
const END = /(eind|end|_to|bis|unt|aval|down|_ds|fin|valle|jusante|2$)/i
const DEPTH = /(depth|hoogte|diepte|tiefe|profond|profun|hauteur)/i
const TOP = /(maaiveld|cover|rim|ground|deckel|gel[aä]nde|tampon|tapa|terreno|terrain|top)/i

/** Diameters are written in millimetres nearly everywhere: only small numbers are metres. */
export function guessUnitM(values: readonly number[]): number {
  const v = values.filter((x) => x > 0).sort((a, b) => a - b)
  return !v.length || v[v.length >> 1] > 12 ? 0.001 : 1
}

/** A first proposal from the names of the fields, in the languages registers are written in. The person decides. */
export function guessTube(fields: readonly FieldSample[]): TubeStyle {
  const n = fields.filter((f) => f.numeric), w = n.find((f) => WIDTH.test(f.field)), level = n.filter((f) => LEVEL.test(f.field) && f !== w)
  return {
    widthField: w?.field ?? null, heightField: null, unitM: guessUnitM(w?.values ?? []),
    startField: level.find((f) => START.test(f.field))?.field ?? level[0]?.field ?? null,
    endField: level.find((f) => END.test(f.field) && !START.test(f.field))?.field ?? null,
  }
}

export function guessShaft(fields: readonly FieldSample[]): ShaftStyle {
  const n = fields.filter((f) => f.numeric), w = n.find((f) => WIDTH.test(f.field)), d = n.find((f) => DEPTH.test(f.field) && f !== w)
  return { widthField: w?.field ?? null, depthField: d?.field ?? null, unitM: guessUnitM(d?.values ?? w?.values ?? []), topField: n.find((f) => TOP.test(f.field) && f !== w && f !== d)?.field ?? null }
}

/** The invert along the line: its parts run on from one another, and the fall is even over the whole length. */
export function invertLine(parts: ReadonlyArray<ReadonlyArray<PipePoint>>, y0: number, y1: number): PipePoint[][] {
  let total = 0
  for (const p of parts) for (let i = 1; i < p.length; i++) total += Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z)
  let run = 0
  return parts.map((p) => p.map((q, i) => {
    if (i > 0) run += Math.hypot(q.x - p[i - 1].x, q.z - p[i - 1].z)
    return { x: q.x, y: y0 + (y1 - y0) * (total > 0 ? run / total : 0), z: q.z }
  }))
}

/** Sides of a tube: a wide one is seen from closer. */
export const sidesOf = (widthM: number): number => (widthM < 0.35 ? 8 : widthM < 1 ? 12 : 18)

/**
 * A tube along `invert`: rings of `sides` points in the upright plane that halves each
 * bend, so two lengths meet without a gap. Triangles are wound outwards.
 */
export function tubeGeometry(invert: ReadonlyArray<PipePoint>, widthM: number, heightM: number, sides = sidesOf(widthM)): { pos: number[]; idx: number[] } {
  const line = invert.filter((p, i) => i === 0 || Math.hypot(p.x - invert[i - 1].x, p.z - invert[i - 1].z) > 1e-3)
  const pos: number[] = [], idx: number[] = []
  if (line.length < 2) return { pos, idx }
  const dir = (i: number): [number, number] => {
    const dx = line[i + 1].x - line[i].x, dz = line[i + 1].z - line[i].z, l = Math.hypot(dx, dz)
    return [dx / l, dz / l]
  }
  for (let i = 0; i < line.length; i++) {
    const b = dir(Math.min(i, line.length - 2)), a = i > 0 ? dir(i - 1) : b
    // Right of the way travelled is (-dz, dx) in the scene's plan (x east, z south).
    let rx = -(a[1] + b[1]), rz = a[0] + b[0]
    const l = Math.hypot(rx, rz)
    if (l < 1e-3) { rx = -b[1]; rz = b[0] } else { rx /= l; rz /= l }
    const k = Math.min(2, 1 / Math.max(1e-3, rx * -b[1] + rz * b[0]))
    const p = line[i], cy = p.y + heightM / 2
    for (let s = 0; s < sides; s++) {
      const t = (s / sides) * Math.PI * 2, r = Math.cos(t) * (widthM / 2) * k
      pos.push(p.x + rx * r, cy + Math.sin(t) * (heightM / 2), p.z + rz * r)
    }
    if (i === 0) continue
    const o = (i - 1) * sides
    for (let s = 0; s < sides; s++) {
      const n = (s + 1) % sides
      idx.push(o + s, o + sides + s, o + n, o + n, o + sides + s, o + sides + n)
    }
  }
  return { pos, idx }
}

/** An upright pit of `sides` sides from its cover down to its floor, closed at the floor. Wound outwards. */
export function shaftGeometry(x: number, z: number, topY: number, bottomY: number, widthM: number, sides = 20): { pos: number[]; idx: number[] } {
  const pos: number[] = [], idx: number[] = []
  for (const y of [topY, bottomY]) for (let s = 0; s < sides; s++) {
    const t = (s / sides) * Math.PI * 2
    pos.push(x + Math.cos(t) * widthM / 2, y, z + Math.sin(t) * widthM / 2)
  }
  for (let s = 0; s < sides; s++) {
    const n = (s + 1) % sides
    idx.push(s, n, sides + s, n, sides + n, sides + s)
    if (s > 0 && s < sides - 1) idx.push(sides, sides + s, sides + s + 1)
  }
  return { pos, idx }
}
