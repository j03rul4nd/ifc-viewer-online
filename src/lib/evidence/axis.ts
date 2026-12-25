// ─── Along an axis ──────────────────────────────────────────────────────────
// Where something is on a road, a track, a bridge or a trench: how far along and
// how far to the side. The number painted on the ground is not the distance: it
// starts where it starts, jumps where the road was made longer, begins again and
// may go backwards, and all of that is declared. Pure. Metres of the project,
// x east and y north; how far along is measured on the plan, as roads are.

export type Vertex = readonly [x: number, y: number, z: number | null]
/** From `m` on, the ground says `says`, and goes up or down. `tag`: the stretch it belongs to, where two say the same. */
export interface Station { m: number; says: number; dir: 1 | -1; tag?: string }
export interface Axis { name: string; path: Vertex[]; /** Where one goes when the metres of the path go up: "Valencia", "the sea side". Left and right are said looking there. */ facing: string; stations: Station[] }

/** Of an axis: how far along (`m`), and to the right (+) or left (−) of it, looking where it goes. */
export interface Along { m: number; off: number; z: number | null; /** Past one of its ends: the metres go on in a straight line, and it is said. */ past?: 'start' | 'end' }

const TINY = 1e-9
/** Metres to the start of each point of the path. The last one is its length. */
export function metresOf(path: readonly Vertex[]): number[] {
  const out = [0]; for (let i = 1; i < path.length; i++) out.push(out[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]))
  return out
}
export const lengthOf = (a: Pick<Axis, 'path'>): number => metresOf(a.path).at(-1) ?? 0
/** It has a length, and numbers in order. What is not is not used. */
export const isAxis = (a: Partial<Axis> | null | undefined): a is Axis =>
  !!a && Array.isArray(a.path) && a.path.length > 1 && a.path.every((p) => Number.isFinite(p[0]) && Number.isFinite(p[1])) && lengthOf(a as Axis) > TINY
  && Array.isArray(a.stations) && a.stations.length > 0 && a.stations.every((s, i, l) => Number.isFinite(s.m) && Number.isFinite(s.says) && (s.dir === 1 || s.dir === -1) && (i === 0 || s.m > l[i - 1].m))

const heightAt = (a: Vertex, b: Vertex, t: number): number | null => (a[2] === null || b[2] === null ? null : a[2] + (b[2] - a[2]) * t)

/** The place of the project that is `m` along and `off` to its side. */
export function pointAt({ path }: Pick<Axis, 'path'>, m: number, off = 0): [x: number, y: number, z: number | null] {
  const at = metresOf(path); let i = 0
  // Of the stretches without length none says where it goes.
  for (let k = 0; k < path.length - 1; k++) if (at[k + 1] - at[k] > TINY && (at[i + 1] - at[i] <= TINY || at[k] <= m)) i = k
  const a = path[i], b = path[i + 1], len = at[i + 1] - at[i], t = (m - at[i]) / len, u = [(b[0] - a[0]) / len, (b[1] - a[1]) / len]
  return [a[0] + (b[0] - a[0]) * t + u[1] * off, a[1] + (b[1] - a[1]) * t - u[0] * off, heightAt(a, b, Math.min(1, Math.max(0, t)))]
}

/**
 * Where a point is along it: the nearest stretch, and any other that is about as
 * near (`within` metres more). A road that crosses itself has two, and nobody
 * chooses for the person which one it is.
 */
export function alongOf({ path }: Pick<Axis, 'path'>, [x, y]: readonly [number, number], within = 0): Along[] {
  const at = metresOf(path), all: Array<Along & { d: number }> = [], first = at.findIndex((v) => v > TINY) - 1, last = at.reduce((k, v, i) => (i && v - at[i - 1] > TINY ? i - 1 : k), 0)
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i], b = path[i + 1], len = at[i + 1] - at[i]; if (len <= TINY) continue
    const u = [(b[0] - a[0]) / len, (b[1] - a[1]) / len], v = [x - a[0], y - a[1]], raw = v[0] * u[0] + v[1] * u[1], past = i === first && raw < 0 ? 'start' as const : i === last && raw > len ? 'end' as const : undefined
    const s = past ? raw : Math.min(len, Math.max(0, raw)), dx = x - (a[0] + u[0] * s), dy = y - (a[1] + u[1] * s), side = v[0] * u[1] - v[1] * u[0], d = Math.hypot(x - (a[0] + u[0] * Math.min(len, Math.max(0, raw))), y - (a[1] + u[1] * Math.min(len, Math.max(0, raw))))
    all.push({ m: at[i] + s, off: (side < 0 ? -1 : 1) * Math.hypot(dx, dy) + 0, z: heightAt(a, b, Math.min(1, Math.max(0, s / len))), d, ...(past ? { past } : {}) })
  }
  all.sort((p, q) => p.d - q.d || p.m - q.m)
  const out: typeof all = []
  // Two stretches that follow each other are one place, seen from both sides of a corner.
  for (const p of all) if (p.d <= all[0].d + within + TINY && !out.some((q) => Math.abs(q.m - p.m) <= 2 * (p.d + q.d) + TINY)) out.push(p)
  return out.map(({ d: _d, ...p }) => p)
}

// ── What the ground says ──────────────────────────────────────────────────────

const stretch = (l: readonly Station[], m: number): Station => l.reduce((k, s) => (s.m <= m + TINY ? s : k), l[0])
export function saidAt(a: Pick<Axis, 'stations'>, m: number): { says: number; tag?: string } { const s = stretch(a.stations, m); return { says: s.says + s.dir * (m - s.m), ...(s.tag ? { tag: s.tag } : {}) } }
/** All the places where the ground says that: none in a jump, two where it begins again. `from`, `to`: the whole axis. */
export function whereSays(a: Axis, says: number, tag?: string): number[] {
  const end = lengthOf(a), out: number[] = []
  a.stations.forEach((s, i) => {
    const m = s.m + s.dir * (says - s.says), from = i ? s.m : 0, to = a.stations[i + 1]?.m ?? end
    if ((!tag || s.tag === tag) && m >= from - 1e-6 && m <= to + 1e-6 && !out.some((x) => Math.abs(x - m) < 1e-6)) out.push(Math.min(end, Math.max(0, m)))
  })
  return out
}

/** The round numbers of the ground between two places of the path, each `step`. */
export function signsOf(a: Axis, step: number, from: number, to: number): Array<{ m: number; says: number }> {
  const end = lengthOf(a), out: Array<{ m: number; says: number }> = []; if (!(step > 0)) return out
  a.stations.forEach((s, i) => {
    const lo = Math.max(from, i ? s.m : 0), hi = Math.min(to, a.stations[i + 1]?.m ?? end); if (hi < lo) return
    const p = s.says + s.dir * (lo - s.m), q = s.says + s.dir * (hi - s.m)
    for (let n = Math.ceil((Math.min(p, q) - 1e-6) / step); n * step <= Math.max(p, q) + 1e-6; n++) out.push({ m: s.m + s.dir * (n * step - s.says), says: n * step + 0 })
  })
  return out.sort((x, y) => x.m - y.m)
}
/** From where to where along it something goes, and its middle to the side. Null: nothing of it is drawn. `xy`: x1, y1, x2, y2… */
export function spanOf(a: Pick<Axis, 'path'>, xy: ArrayLike<number>): { from: number; to: number; off: number } | null {
  let from = Infinity, to = -Infinity, x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
  const step = Math.max(2, 2 * Math.ceil(xy.length / 800))
  for (let i = 0; i + 1 < xy.length; i += 2) {
    x0 = Math.min(x0, xy[i]); x1 = Math.max(x1, xy[i]); y0 = Math.min(y0, xy[i + 1]); y1 = Math.max(y1, xy[i + 1]); if (i % step) continue
    const m = alongOf(a, [xy[i], xy[i + 1]])[0]?.m; if (m === undefined) continue; from = Math.min(from, m); to = Math.max(to, m)
  }
  return from > to ? null : { from, to, off: alongOf(a, [(x0 + x1) / 2, (y0 + y1) / 2])[0].off }
}

/** 3240 is "3+240". `digits`: of the metres, after the comma. */
export function stationText(says: number, lang = 'en', digits = 0): string {
  const f = 10 ** digits, v = Math.round(Math.abs(says) * f) / f, km = Math.floor(v / 1000 + 1e-12), m = v - km * 1000
  const [whole, part] = m.toFixed(digits).split('.'), point = part ? (0.5).toLocaleString(lang).replace(/[^.,٫]/g, '')[0] ?? '.' : ''
  return `${says < 0 && v > 0 ? '-' : ''}${km}+${whole.padStart(3, '0')}${part ? point + part : ''}`
}
/** What somebody writes: "3+240", "PK 3+240,5", "K10+350.000", "km 3.24". Null: it is not one. Without a sign or unit nobody knows if they are metres. */
export function readStation(text: string): number | null {
  const t = text.trim().replace(/^(?:p\.?\s?k\.?|k|pk|km|ch\.?|sta\.?|station)\s*(?=[-\d])/i, (x) => (/^km/i.test(x) ? 'km' : '')), plus = /^(-?)(\d{1,4})\s*\+\s*(\d{3})(?:[.,](\d{1,3}))?$/.exec(t)
  if (plus) return (plus[1] ? -1 : 1) * (Number(plus[2]) * 1000 + Number(plus[3]) + (plus[4] ? Number(`0.${plus[4]}`) : 0))
  const km = /^km(-?\d{1,4})(?:[.,](\d{1,6}))?$/i.exec(t) ?? /^(-?\d{1,4})(?:[.,](\d{1,6}))?\s*km$/i.exec(t), m = /^(-?\d{1,7})(?:[.,](\d{1,3}))?\s*m$/i.exec(t), [r, by] = km ? [km, 1000] : [m, 1]
  return r ? Math.round(Number(`${r[1]}.${r[2] ?? 0}`) * by * 1000) / 1000 : null
}
