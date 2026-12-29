// ─── How good a trial picture is ──────────────────────────────────────────────
// Each direction is drawn small, with a number for each element instead of a
// colour, and counted. Pure: the numbers come from the worker or from a test.

export interface Trial {
  width: number; height: number
  /** By pixel: 0 = nothing, n = element n − 1. */
  ids: ArrayLike<number>
  /** By pixel, which way the surface looks, in few steps (any number that changes with it). */
  faces?: ArrayLike<number>
}
export interface Look {
  /** Share of the picture that has something. */
  fill: number
  /** Edges between one thing and another, by filled pixel. */
  detail: number
  /** Different elements that can be told apart. */
  seen: number
  /** Share of what is filled that belongs to the biggest one. */
  biggest: number
  /** Share of what is filled that is a window, a door, a stair: what tells a front from a back. */
  rich: number
  /** Share of the side less lit by the camera among the two that are seen: 0.5 is a three quarters, 0 a flat front. */
  sides: number
}

/** Fewer pixels than this is dust. */
const SPECK = 3

export function lookAt(t: Trial, isRich: (element: number) => boolean = () => false): Look {
  const { width: w, height: h, ids, faces } = t, count = new Map<number, number>(), face = new Map<number, number>()
  let filled = 0, edges = 0
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, id = ids[i]
    if (!id) continue
    filled++; count.set(id, (count.get(id) ?? 0) + 1)
    if (faces) face.set(faces[i], (face.get(faces[i]) ?? 0) + 1)
    if (x + 1 < w && (ids[i + 1] !== id || (faces && faces[i + 1] !== faces[i]))) edges++
    if (y + 1 < h && (ids[i + w] !== id || (faces && faces[i + w] !== faces[i]))) edges++
  }
  if (!filled) return { fill: 0, detail: 0, seen: 0, biggest: 1, rich: 0, sides: 0 }
  let biggest = 0, seen = 0, rich = 0
  for (const [id, n] of count) { biggest = Math.max(biggest, n); if (n >= SPECK) seen++; if (isRich(id - 1)) rich += n }
  const upright = [...face.values()].sort((a, b) => b - a)
  return { fill: filled / (w * h), detail: edges / filled, seen, biggest: biggest / filled, rich: rich / filled, sides: upright.length > 1 ? upright[1] / filled : 0 }
}

/** The best of several, by comparing them with each other: what is "a lot of detail" depends on the model. */
export function rank(looks: readonly Look[]): number[] {
  const top = (f: (l: Look) => number): number => Math.max(1e-9, ...looks.map(f))
  const fill = top((l) => l.fill), detail = top((l) => l.detail), seen = top((l) => l.seen), rich = top((l) => l.rich)
  return looks.map((l) => (l.fill ? 0.34 * (l.fill / fill) + 0.18 * (l.detail / detail) + 0.2 * Math.sqrt(l.seen / seen) + 0.18 * (rich > 0.004 ? l.rich / rich : 0.5) + 0.1 * Math.min(1, l.sides / 0.25) - 0.3 * Math.max(0, l.biggest - 0.5) : -1))
}
export const best = (scores: readonly number[]): number => scores.reduce((b, s, i) => (s > scores[b] ? i : b), 0)

/** How much of what was asked for is seen, against what would be seen with nothing around. */
export function uncovered(alone: ArrayLike<number>, all: ArrayLike<number>, asked: (element: number) => boolean): { share: number; /** What covers it, the one that covers most first. */ by: Array<[number, number]> } {
  let a = 0, b = 0
  const by = new Map<number, number>()
  for (let i = 0; i < alone.length; i++) {
    if (!alone[i] || !asked(alone[i] - 1)) continue
    a++
    if (all[i] && asked(all[i] - 1)) b++
    else if (all[i]) by.set(all[i] - 1, (by.get(all[i] - 1) ?? 0) + 1)
  }
  return { share: a ? b / a : 0, by: [...by].sort((p, q) => q[1] - p[1]) }
}

// ─── What the finished picture says ───────────────────────────────────────────
// The trials choose; this looks at the photo itself, once it is made. It is the
// same for the exam (scripts/covers/exam.mjs) and for the camera, that tries
// again when the note is bad.

/** The size at which it is judged, and the one of a cover in a row (60 dots high). */
export const NOTE = { w: 288, h: 180 }, ROW = { w: 96, h: 60 }

export interface Note {
  /** Share of the picture that has something. */
  fill: number
  /** Share that is what was asked for, as it is seen. */
  size: number
  /** The same in the small one of a row, in dots. */
  dots: number
  /** What is seen of it, against what would be seen with nothing in front. */
  open: number
  /** What of it is inside the frame. */
  inside: number
  /** How different it is from what touches it, 0–1 (OKLab; 0.1 is told apart easily). */
  contrast: number
  /** The same for who does not tell red from green. */
  blind: number
  /** The least seen of its colours, in dots of the small one: the two sides of a clash. */
  least: number
  /** It is known where it is: 1 most of the building or its little plan, 0.5 only its room, 0 nothing. */
  place: number
  /** 0–10, all together. */
  mark: number
}

const lin = (x: number): number => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)
type RGB = readonly [number, number, number]
export function oklab([r, g, b]: RGB, eye: 'all' | 'protan' | 'deutan' = 'all'): RGB {
  let R = lin(r), G = lin(g), B = lin(b)
  // Machado, Oliveira and Fernandes, 2009, at full strength.
  if (eye === 'protan') [R, G, B] = [0.152286 * R + 1.052583 * G - 0.204868 * B, 0.114503 * R + 0.786281 * G + 0.099216 * B, -0.003882 * R - 0.048116 * G + 1.051998 * B]
  if (eye === 'deutan') [R, G, B] = [0.367322 * R + 0.860646 * G - 0.227968 * B, 0.280085 * R + 0.672501 * G + 0.047413 * B, -0.01182 * R + 0.04294 * G + 0.968881 * B]
  const l = Math.cbrt(Math.max(0, 0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B)), m = Math.cbrt(Math.max(0, 0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B)), s = Math.cbrt(Math.max(0, 0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B))
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s]
}
export const apart = (a: RGB, b: RGB, eye: 'all' | 'protan' | 'deutan' = 'all'): number => { const p = oklab(a, eye), q = oklab(b, eye); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) }

export interface Seen {
  w: number; h: number
  /** The photo at this size, r g b a, 0–255, from the top. */
  rgba: ArrayLike<number>
  /** What is in front in each dot, without what is seen through; 0 = nothing, n = element n − 1. */
  ids: ArrayLike<number>
  /** The same with only what was asked for. */
  alone: ArrayLike<number>
  /** The same from the same place with a wider lens (twice as wide), to know what stays out. */
  wide?: ArrayLike<number>
  /** Its colour group, or −1 if nobody asked for it. */
  group: (element: number) => number
  /** Where it is, already known by who made it. */
  place: number
  /** The colour of the line around it: with one, what is as dark as its wall is still told from it. */
  line?: RGB
  /** There is a circle around it: it is found however small it is. */
  circled?: boolean
  /** Nobody asked for anything: it is a picture of the whole. */
  whole?: boolean
}
const clamp = (x: number): number => Math.max(0, Math.min(1, x))

export function judge(s: Seen): Note {
  const { w, h, rgba, ids, alone, group } = s, n = w * h, mine = new Int16Array(n).fill(-1)
  let filled = 0, seen = 0, all = 0
  for (let i = 0; i < n; i++) { if (ids[i]) { filled++; mine[i] = group(ids[i] - 1); if (mine[i] >= 0) seen++ } if (alone[i] && group(alone[i] - 1) >= 0) all++ }
  const fill = filled / n
  if (s.whole) { const mark = 10 * clamp(fill / 0.12); return { fill, size: 0, dots: 0, open: 1, inside: 1, contrast: 1, blind: 1, least: 0, place: 1, mark } }
  // In a row: a dot is of what was asked for when half of it is.
  const kx = w / ROW.w, ky = h / ROW.h, dots = new Map<number, number>()
  for (let y = 0; y < ROW.h; y++) for (let x = 0; x < ROW.w; x++) { const c = new Map<number, number>(); let m = 0; for (let b = Math.floor(y * ky); b < Math.floor((y + 1) * ky); b++) for (let a = Math.floor(x * kx); a < Math.floor((x + 1) * kx); a++) { m++; const g = mine[b * w + a]; if (g >= 0) c.set(g, (c.get(g) ?? 0) + 1) } for (const [g, k] of c) if (k * 2 >= m) dots.set(g, (dots.get(g) ?? 0) + 1) }
  const groups = new Set<number>(); for (let i = 0; i < n; i++) if (alone[i]) { const g = group(alone[i] - 1); if (g >= 0) groups.add(g) }
  const small = [...dots.values()].reduce((a, b) => a + b, 0), least = groups.size ? Math.min(...[...groups].map((g) => dots.get(g) ?? 0)) : 0
  // Its colour against what touches it, three dots around.
  const sum = new Map<number, [number, number, number, number]>(), near = new Map<number, number[]>()
  for (let i = 0; i < n; i++) if (mine[i] >= 0) { const t = sum.get(mine[i]) ?? [0, 0, 0, 0]; t[0] += rgba[i * 4]; t[1] += rgba[i * 4 + 1]; t[2] += rgba[i * 4 + 2]; t[3]++; sum.set(mine[i], t) }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (mine[i] >= 0) continue; let g = -1; for (const [a, b] of [[3, 0], [-3, 0], [0, 3], [0, -3]]) { const X = x + a, Y = y + b; if (X >= 0 && Y >= 0 && X < w && Y < h && mine[Y * w + X] >= 0) g = mine[Y * w + X] } if (g >= 0) { const l = near.get(g); if (l) l.push(i); else near.set(g, [i]) } }
  const told = (eye: 'all' | 'protan' | 'deutan'): number => { let worst = 1; for (const [g, l] of near) { const t = sum.get(g)!, a: RGB = [t[0] / t[3] / 255, t[1] / t[3] / 255, t[2] / t[3] / 255], own = s.line ? apart(a, s.line, eye) : 0, d = l.map((i) => { const c: RGB = [rgba[i * 4] / 255, rgba[i * 4 + 1] / 255, rgba[i * 4 + 2] / 255]; return Math.max(apart(a, c, eye), s.line ? 0.5 * Math.min(own, apart(c, s.line, eye)) : 0) }).sort((p, q) => p - q); worst = Math.min(worst, d[Math.floor(d.length * 0.3)]) } return sum.size ? worst : 0 }
  const contrast = told('all'), blind = Math.min(contrast, told('protan'), told('deutan'))
  let inside = 1
  // The middle half of the wide one is what the photo has.
  if (s.wide) { let a = 0, b = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (s.wide[y * w + x] && group(s.wide[y * w + x] - 1) >= 0) { a++; if (x >= w / 4 && x < (w * 3) / 4 && y >= h / 4 && y < (h * 3) / 4) b++ } inside = a ? b / a : 0 }
  const open = all ? seen / all : 0, size = seen / n
  const mark = !seen ? 0 : 10 * Math.max(s.circled && size > 0.0008 ? 0.6 : 0, clamp((groups.size > 1 ? Math.min(small / 60, least / 14) : small / 60))) ** 0.7 * clamp(open / 0.85) ** 0.6 * clamp((blind - 0.03) / 0.12) ** 0.6 * (0.6 + 0.4 * inside) * (0.55 + 0.45 * s.place) * (size > 0.6 ? 0.7 : 1)
  return { fill, size, dots: small, open, inside, contrast, blind, least, place: s.place, mark }
}
