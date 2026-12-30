// ─── Reading a logo: its ground, its edges and its colours ───────────────────
// Pure, over the points of a picture. The ground is only taken out when it is one
// colour all round and not the brand's own box; the colours are the ones it was
// painted with, and not the greys that a small letter leaves on its edges.

import { GREY } from './accent'

export interface Points { data: Uint8ClampedArray; w: number; h: number }
export interface Ink { hex: string; /** Of what is painted, 0 to 1. */ share: number }
export interface LogoRead {
  /** Cut to what is painted; without its ground when that was safe. */
  picture: Points
  /** From the most painted to the least. */
  inks: Ink[]
  /** Nothing behind it: it can go on any colour. */
  clear: boolean
  /** The ground that was taken out, or that it came without ('none'), or that stayed: a box of the brand, or a photo. */
  ground: { was: 'none' | 'taken' | 'box' | 'busy'; hex?: string }
}

type Lab = readonly [number, number, number]
const lin = Float64Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 })
export function labOf(r: number, g: number, b: number): Lab {
  const x = lin[r], y = lin[g], z = lin[b], l = Math.cbrt(0.4122214708 * x + 0.5363325363 * y + 0.0514459929 * z), m = Math.cbrt(0.2119034982 * x + 0.6806995451 * y + 0.1073969566 * z), s = Math.cbrt(0.0883024619 * x + 0.2817188376 * y + 0.6299787005 * z)
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]
}
export const far = (a: Lab, b: Lab): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
const hexOf = (r: number, g: number, b: number): string => `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`
const middle = (l: number[]): number => { l.sort((a, b) => a - b); return l[l.length >> 1] }

/** How far a point may be from the ground and still be ground: what a JPEG dirties. */
const DIRT = 0.045
const SOLID = 230, SEEN = 12

function edgeOf({ data, w, h }: Points): { clear: number; hex: [number, number, number]; even: number } {
  const at: number[] = []
  for (let x = 0; x < w; x++) at.push(x, (h - 1) * w + x)
  for (let y = 1; y < h - 1; y++) at.push(y * w, y * w + w - 1)
  const painted = at.filter((i) => data[i * 4 + 3] >= SOLID), c = [0, 1, 2].map((k) => middle(painted.map((i) => data[i * 4 + k])) ?? 0) as [number, number, number], lab = labOf(...c)
  return { clear: 1 - painted.length / at.length, hex: c, even: painted.length ? painted.filter((i) => far(labOf(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]), lab) < DIRT).length / painted.length : 0 }
}

/** Groups of the same colour. Edges are left out: they are a mixture of what is at each side. A drawing of thin lines is all edge, and then all of it counts. */
export function inksOf(p: Points, skip?: Lab): Ink[] {
  const { data, w, h } = p, labs: Array<Lab | null> = new Array(w * h)
  for (let i = 0; i < w * h; i++) labs[i] = data[i * 4 + 3] >= SOLID ? labOf(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]) : null
  const inside: number[] = [], solid: number[] = []
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, c = labs[i]
    if (!c || (skip && far(c, skip) < DIRT * 1.6)) continue
    solid.push(i)
    if (x && y && x < w - 1 && y < h - 1 && [i - 1, i + 1, i - w, i + w].every((j) => labs[j] && far(labs[j]!, c) < 0.03)) inside.push(i)
  }
  const thin = inside.length < Math.max(40, solid.length * 0.08), of = thin ? solid : inside, bins = new Map<number, number[]>()
  for (const i of of) { const [l, a, b] = labs[i]!, k = Math.round(l * 25) * 10000 + Math.round((a + 0.5) * 25) * 100 + Math.round((b + 0.5) * 25), had = bins.get(k); if (had) had.push(i); else bins.set(k, [i]) }
  const groups: Array<{ lab: Lab; n: number; big: number[] }> = []
  for (const l of [...bins.values()].sort((a, b) => b.length - a.length)) {
    const c = [0, 1, 2].map((k) => l.reduce((s, i) => s + labs[i]![k], 0) / l.length) as unknown as Lab, near = groups.filter((g) => far(g.lab, c) < 0.055).sort((x, y) => far(x.lab, c) - far(y.lab, c))[0]
    if (near) near.n += l.length; else groups.push({ lab: c, n: l.length, big: l })
  }
  let list = groups
  // Of thin lines, the colours in between are the way to nothing: the furthest from the ground is the real one.
  if (thin && skip) { const top = Math.max(...groups.map((g) => far(g.lab, skip))); list = groups.filter((g) => far(g.lab, skip) > top * 0.72) }
  const all = list.reduce((s, g) => s + g.n, 0)
  return list.map((g) => ({ hex: hexOf(...([0, 1, 2].map((k) => middle(g.big.map((i) => data[i * 4 + k]))) as [number, number, number])), share: g.n / all })).filter((x) => x.share >= 0.025).sort((a, b) => b.share - a.share)
}

/** Takes the ground out from the outside in; of a drawing in one ink, from the holes of its letters too. The edge keeps its softness, and loses the colour of the ground. */
function takeOut(p: Points, g: [number, number, number], ground: Lab, one: [number, number, number] | null): Points {
  const { w, h } = p, data = new Uint8ClampedArray(p.data), out = new Uint8Array(w * h), line: number[] = [], is = (i: number): boolean => data[i * 4 + 3] < SEEN || far(labOf(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]), ground) < DIRT
  if (one) {
    // How much of the ink there is between one and the other, by the channel that tells them apart best.
    const d = one.map((c, k) => c - g[k]), len = d.reduce((s, x) => s + x * x, 0)
    for (let i = 0; i < w * h; i++) {
      const a = Math.min(1, Math.max(0, d.reduce((s, x, k) => s + x * (data[i * 4 + k] - g[k]), 0) / len)), t = a < 0.09 ? 0 : a > 0.93 ? 1 : a
      for (let k = 0; k < 3; k++) data[i * 4 + k] = one[k]
      data[i * 4 + 3] = Math.round(t * 255)
    }
    return { data, w, h }
  }
  const put = (i: number): void => { if (!out[i] && is(i)) { out[i] = 1; line.push(i) } }
  for (let x = 0; x < w; x++) { put(x); put((h - 1) * w + x) }
  for (let y = 0; y < h; y++) { put(y * w); put(y * w + w - 1) }
  while (line.length) { const i = line.pop()!, x = i % w; if (x) put(i - 1); if (x < w - 1) put(i + 1); if (i >= w) put(i - w); if (i < w * (h - 1)) put(i + w) }
  const src = p.data
  for (let i = 0; i < w * h; i++) {
    if (out[i]) { data[i * 4 + 3] = 0; continue }
    const x = i % w, y = (i / w) | 0, edge = (x && out[i - 1]) || (x < w - 1 && out[i + 1]) || (y && out[i - w]) || (y < h - 1 && out[i + w])
    if (!edge) continue
    // The colour of the ink beside it, two steps in: how much of it there is says how solid the edge is.
    let best = i, most = 0
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const j = Y * w + X; if (out[j]) continue; const f = far(labOf(src[j * 4], src[j * 4 + 1], src[j * 4 + 2]), ground); if (f > most) { most = f; best = j } }
    const d = [0, 1, 2].map((k) => src[best * 4 + k] - g[k]), len = d.reduce((s, v) => s + v * v, 0) || 1, a = Math.min(1, Math.max(0, d.reduce((s, v, k) => s + v * (src[i * 4 + k] - g[k]), 0) / len))
    for (let k = 0; k < 3; k++) data[i * 4 + k] = src[best * 4 + k]
    data[i * 4 + 3] = Math.round(a * 255)
  }
  return { data, w, h }
}

/** Only what is painted, with a hair of air: with none, the soft edge of the last letter goes and it looks cut. Only the air that the file has. */
export function crop(p: Points): Points {
  let x0 = p.w, y0 = p.h, x1 = -1, y1 = -1
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (p.data[(y * p.w + x) * 4 + 3] >= SEEN) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
  if (x1 < 0) return p
  const air = Math.max(1, Math.round(Math.min(x1 - x0, y1 - y0) * 0.02))
  x0 = Math.max(0, x0 - air); y0 = Math.max(0, y0 - air); x1 = Math.min(p.w - 1, x1 + air); y1 = Math.min(p.h - 1, y1 + air)
  const w = x1 - x0 + 1, h = y1 - y0 + 1, data = new Uint8ClampedArray(w * h * 4)
  for (let y = 0; y < h; y++) data.set(p.data.subarray(((y + y0) * p.w + x0) * 4, ((y + y0) * p.w + x0 + w) * 4), y * w * 4)
  return { data, w, h }
}

const channels = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number]

/** Null: there is nothing painted in it. */
export function readLogo(p: Points): LogoRead | null {
  const edge = edgeOf(p)
  if (edge.clear > 0.05) {
    const picture = crop(p), inks = inksOf(picture)
    if (inks.length) return { picture, inks, clear: true, ground: { was: 'none' } }
    // So thin that no point of it is solid: it is read as it would be on paper.
    const some = picture.data.some((v, i) => i % 4 === 3 && v >= SEEN); if (!some) return null
    const best = strongest(picture); return { picture, inks: [{ hex: best, share: 1 }], clear: true, ground: { was: 'none' } }
  }
  const ground = labOf(...edge.hex), hex = hexOf(...edge.hex)
  if (edge.even < 0.97) return { picture: p, inks: inksOf(p), clear: false, ground: { was: 'busy' } }
  // A colour that fills it to the edge is the brand's own box.
  if (Math.hypot(ground[1], ground[2]) > GREY * 2.2) { const rest = inksOf(p); return { picture: p, inks: rest, clear: false, ground: { was: 'box', hex } } }
  const inks = inksOf(p, ground); if (!inks.length) return null
  const only = inks[0].share > 0.93 ? channels(inks[0].hex) : null, picture = crop(takeOut(p, edge.hex, ground, only))
  return { picture, inks: only ? [{ ...inks[0], share: 1 }] : inks, clear: true, ground: { was: 'taken', hex } }
}

function strongest({ data }: Points): string { let at = 0, a = -1; for (let i = 0; i < data.length; i += 4) if (data[i + 3] > a) { a = data[i + 3]; at = i } return hexOf(data[at], data[at + 1], data[at + 2]) }
