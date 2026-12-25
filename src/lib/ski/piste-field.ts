// ─── piste-field ──────────────────────────────────────────────────────────────
// The groomed ground of a ski area as a distance field: for every point of the
// area, how far inside a piste it is, which piste, and how far from its centre line.
//
// A ribbon of triangles laid on a hill floats over the hollows, sinks in the
// bumps, fights the ground for the same pixels and shows a seam wherever two
// ribbons cross. Read by the ground's own shader (ski-ground-shader), a field has none
// of that: the piste IS the ground, soft at its edge, and pistes that meet are one
// surface because the field keeps the deepest of them.
//
// Pure: plain metres (x east, z south), no three.js. Built in slices.

import type { Steps } from '../geo/steps'

export interface FieldPiste {
  /** Centre line, or the outline when `area`. Flat metre pairs x, z. */
  pts: ReadonlyArray<{ x: number; z: number }>
  area: boolean
  holes?: ReadonlyArray<ReadonlyArray<{ x: number; z: number }>>
  /** Full width of a line, metres. Ignored for an area. */
  widthM: number
  /** Colour class, 1..255 (0 = no piste). */
  cls: number
}

export interface PisteField {
  /** Texels per side along x and z. */
  w: number
  h: number
  /** Metres per texel. */
  cell: number
  /** Scene position of the first texel's CORNER, metres. */
  x0: number
  z0: number
  /** Two values per texel: metres inside the edge (negative outside), metres from the centre line. */
  dist: Float32Array
  /** Colour class of the deepest piste at each texel. */
  cls: Uint8Array
  /** Share of the texels that is piste, for the panel and the tests. */
  covered: number
}

/** How far out of a piste the field is known, metres: the soft edge and its poles. */
export const FIELD_REACH_M = 14
/** Untouched texels: far outside. */
export const FAR_M = 64

/** Slow, small changes of width along a run: a groomer's edge is never a ruled line. */
function wander(x: number, z: number): number {
  return Math.sin(x * 0.021 + z * 0.013) * 0.5 + Math.sin(x * -0.0083 + z * 0.0171 + 1.7) * 0.5
}

export interface FieldBox { minX: number; minZ: number; maxX: number; maxZ: number }

/** Texel size that keeps the long side within `maxTexels`, never finer than 1.5 m. */
export function fieldCell(box: FieldBox, maxTexels: number): number {
  return Math.max(1.5, Math.max(box.maxX - box.minX, box.maxZ - box.minZ) / maxTexels)
}

/** Points of a mapped line rounded once (Chaikin): OSM's corners are not a groomer's. */
export function roundLine(pts: ReadonlyArray<{ x: number; z: number }>, times = 2): Array<{ x: number; z: number }> {
  let out = pts.slice()
  for (let t = 0; t < times && out.length > 2; t++) {
    const next = [out[0]]
    for (let i = 0; i + 1 < out.length; i++) {
      const a = out[i], b = out[i + 1]
      if (i > 0) next.push({ x: a.x * 0.75 + b.x * 0.25, z: a.z * 0.75 + b.z * 0.25 })
      if (i + 2 < out.length) next.push({ x: a.x * 0.25 + b.x * 0.75, z: a.z * 0.25 + b.z * 0.75 })
    }
    next.push(out[out.length - 1])
    out = next
  }
  return out
}

export function* pisteFieldSteps(pistes: ReadonlyArray<FieldPiste>, box: FieldBox, maxTexels: number): Steps<PisteField> {
  const cell = fieldCell(box, maxTexels)
  const w = Math.max(4, Math.ceil((box.maxX - box.minX) / cell)), h = Math.max(4, Math.ceil((box.maxZ - box.minZ) / cell))
  const x0 = box.minX, z0 = box.minZ
  const n = w * h
  const dist = new Float32Array(n * 2)
  dist.fill(-FAR_M)
  yield
  for (let i = 1; i < n * 2; i += 2) dist[i] = FAR_M
  // Texels looked at since the last pause: the unit of work here, whatever the shape.
  let work = 0
  const cls = new Uint8Array(n)
  const reach = FIELD_REACH_M + cell
  yield

  // Areas first: a line that runs down the middle of its own area then only lends
  // it its direction, its colour, and its width where it runs out over the edge.
  const insideArea = new Uint8Array(n)
  for (const p of pistes) {
    if (!p.area || p.pts.length < 3) continue
    const rings = [p.pts, ...(p.holes ?? [])]
    let ax = Infinity, az = Infinity, bx = -Infinity, bz = -Infinity
    for (const q of p.pts) { ax = Math.min(ax, q.x); az = Math.min(az, q.z); bx = Math.max(bx, q.x); bz = Math.max(bz, q.z) }
    const i0 = Math.max(0, Math.floor((ax - reach - x0) / cell)), i1 = Math.min(w - 1, Math.ceil((bx + reach - x0) / cell))
    const j0 = Math.max(0, Math.floor((az - reach - z0) / cell)), j1 = Math.min(h - 1, Math.ceil((bz + reach - z0) / cell))
    if (i1 < i0 || j1 < j0) continue
    const bw = i1 - i0 + 1, bh = j1 - j0 + 1
    // Distance to the outline: only near it, segment by segment; deep inside it is "far in".
    const near = new Float32Array(bw * bh).fill(FAR_M)
    for (const ring of rings) for (let k = 0; k < ring.length; k++) {
      if (work > PAUSE_TEXELS) { work = 0; yield }
      stampSegment(ring[k], ring[(k + 1) % ring.length], reach, (i, j, d) => {
        const at = (j - j0) * bw + (i - i0)
        if (d < near[at]) near[at] = d
      }, i0, i1, j0, j1)
    }
    // Inside or outside by crossing rows of the outline (even-odd, holes included).
    const xs: number[] = []
    for (let j = j0; j <= j1; j++) {
      const z = z0 + (j + 0.5) * cell
      work += bw + rings[0].length
      if (work > PAUSE_TEXELS) { work = 0; yield }
      xs.length = 0
      for (const ring of rings) for (let k = 0; k < ring.length; k++) {
        const a = ring[k], b = ring[(k + 1) % ring.length]
        if ((a.z > z) !== (b.z > z)) xs.push(a.x + ((z - a.z) / (b.z - a.z)) * (b.x - a.x))
      }
      xs.sort((a, b) => a - b)
      let s = 0
      for (let i = i0; i <= i1; i++) {
        const x = x0 + (i + 0.5) * cell
        while (s < xs.length && xs[s] <= x) s++
        const inside = s % 2 === 1
        const d = near[(j - j0) * bw + (i - i0)]
        const at = j * w + i, signed = inside ? d : -d
        if (inside) insideArea[at] = 1
        if (signed > dist[at * 2]) { dist[at * 2] = signed; cls[at] = p.cls }
      }
    }
    yield
  }

  function stampSegment(
    a: { x: number; z: number }, b: { x: number; z: number }, r: number, put: (i: number, j: number, d: number) => void,
    i0 = 0, i1 = w - 1, j0 = 0, j1 = h - 1,
  ): void {
    const ia = Math.max(i0, Math.floor((Math.min(a.x, b.x) - r - x0) / cell)), ib = Math.min(i1, Math.ceil((Math.max(a.x, b.x) + r - x0) / cell))
    const ja = Math.max(j0, Math.floor((Math.min(a.z, b.z) - r - z0) / cell)), jb = Math.min(j1, Math.ceil((Math.max(a.z, b.z) + r - z0) / cell))
    const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz
    // A slanting segment only touches a strip of its box: walk that part of each row.
    const slope = Math.abs(dz) > 1e-6 ? dx / dz : 0, strip = Math.abs(dz) > 1e-6 ? (r * Math.sqrt(l2)) / Math.abs(dz) : Infinity
    for (let j = ja; j <= jb; j++) {
      const pz = z0 + (j + 0.5) * cell - a.z, mid = pz * slope
      const from = Math.max(ia, Math.floor((a.x + mid - strip - x0) / cell) - 1), to = Math.min(ib, Math.ceil((a.x + mid + strip - x0) / cell))
      work += Math.max(0, to - from) + 4
      for (let i = from; i <= to; i++) {
        const px = x0 + (i + 0.5) * cell - a.x
        const t = l2 > 0 ? Math.max(0, Math.min(1, (px * dx + pz * dz) / l2)) : 0
        const ex = px - dx * t, ez = pz - dz * t, d = Math.sqrt(ex * ex + ez * ez)
        if (d <= r) put(i, j, d)
      }
    }
  }

  for (const p of pistes) {
    if (p.area || p.pts.length < 2) continue
    const half = p.widthM / 2
    if (half <= 0) continue
    for (let k = 1; k < p.pts.length; k++) {
      const a = p.pts[k - 1], b = p.pts[k]
      stampSegment(a, b, half * 1.15 + reach, (i, j, d) => {
        const at = j * w + i
        if (insideArea[at] === 1 && d < dist[at * 2 + 1] && d < half) cls[at] = p.cls
        // Inside an area too: where a run leaves its own outline, the outline is no edge. Left
        // out, the two met at "0 m inside" and the seam was drawn as a row of saw teeth.
        // The noise is the dear part: only where it can change anything.
        const signed = half * 1.13 - d > dist[at * 2] ? half * (1 + 0.13 * wander(x0 + i * cell, z0 + j * cell)) - d : -FAR_M
        if (signed > dist[at * 2]) { dist[at * 2] = signed; cls[at] = p.cls }
        if (d < dist[at * 2 + 1]) dist[at * 2 + 1] = d
      })
      if (work > PAUSE_TEXELS) { work = 0; yield }
    }
  }

  // Two mapped shapes that share a border are one surface, but each measures to its own
  // edge: along the seam both say "0 m inside". So the way out is measured again over
  // the whole union, and where that is further, the seam is not an edge.
  const out = new Float32Array(n), side = cell, slant = cell * Math.SQRT2
  for (let i = 0; i < n; i++) out[i] = dist[i * 2] > -SEAM_M ? FAR_M : 0
  yield
  for (let pass = 0; pass < 2; pass++) {
    const step = pass === 0 ? 1 : -1, first = pass === 0 ? 1 : h - 2, last = pass === 0 ? h : -1
    for (let j = first; j !== last; j += step) {
      const row = j * w, back = row - step * w
      for (let q = 1; q < w - 1; q++) {
        const i = pass === 0 ? q : w - 1 - q, at = row + i
        if (out[at] === 0) continue
        out[at] = Math.min(out[at], out[at - step] + side, out[back + i] + side, out[back + i - 1] + slant, out[back + i + 1] + slant)
      }
      if (j % 200 === 0) yield
    }
  }
  // The texel count is coarser than the outline's own distance: it only speaks where it is sure.
  for (let i = 0; i < n; i++) if (out[i] > 0 && out[i] - cell * 1.25 > dist[i * 2]) dist[i * 2] = out[i] - cell * 1.25
  yield

  // An area no line crosses is combed along its edge.
  let covered = 0
  for (let i = 0; i < n; i++) {
    if (dist[i * 2] > 0) covered++
    if (dist[i * 2 + 1] >= FAR_M && dist[i * 2] > -FAR_M) dist[i * 2 + 1] = Math.abs(dist[i * 2])
    if (i % 500_000 === 499_999) yield
  }
  return { w, h, cell, x0, z0, dist, cls, covered: covered / n }
}

/** A gap this narrow between two mapped shapes is the mapper's hand, not a gap. */
const SEAM_M = 1.2
/** Texels between two pauses: a few milliseconds on a slow laptop. */
const PAUSE_TEXELS = 60_000

export function buildPisteField(pistes: ReadonlyArray<FieldPiste>, box: FieldBox, maxTexels: number): PisteField {
  const steps = pisteFieldSteps(pistes, box, maxTexels)
  for (;;) { const s = steps.next(); if (s.done) return s.value }
}

/** Metres inside the nearest piste's edge (negative outside), bilinear; −FAR_M off the field. */
export function insidePisteM(f: PisteField, x: number, z: number): number {
  const u = (x - f.x0) / f.cell - 0.5, v = (z - f.z0) / f.cell - 0.5
  const i = Math.floor(u), j = Math.floor(v)
  if (i < 0 || j < 0 || i + 1 >= f.w || j + 1 >= f.h) return -FAR_M
  const s = u - i, t = v - j, at = (jj: number, ii: number): number => f.dist[(jj * f.w + ii) * 2]
  return (at(j, i) * (1 - s) + at(j, i + 1) * s) * (1 - t) + (at(j + 1, i) * (1 - s) + at(j + 1, i + 1) * s) * t
}

/** One marker pole beside a piste. */
export interface PistePole {
  x: number; z: number
  /** Direction of travel, radians: 0 = +z. */
  heading: number
  /** Which side, seen going down: −1 left, 1 right. */
  side: -1 | 1
  /** Index of the piste. */
  piste: number
  /** Metres along it, from its mapped start. */
  along: number
}

/**
 * Poles along both edges of the lines, every `everyM`, moved out to where the
 * MERGED surface ends: at a junction the edge of one run is the middle of another,
 * and a pole there would stand in everybody's way, so it is left out.
 */
export function pistePoles(
  f: PisteField, pistes: ReadonlyArray<FieldPiste>, everyM: number, cap: number, focus: { x: number; z: number },
): PistePole[] {
  const out: PistePole[] = []
  pistes.forEach((p, piste) => {
    if (p.area || p.widthM < 12) return
    let walked = 0, next = everyM / 2
    for (let k = 1; k < p.pts.length; k++) {
      const a = p.pts[k - 1], b = p.pts[k], len = Math.hypot(b.x - a.x, b.z - a.z)
      if (len <= 0) continue
      const ux = (b.x - a.x) / len, uz = (b.z - a.z) / len
      while (next <= walked + len) {
        const t = (next - walked) / len
        const cx = a.x + (b.x - a.x) * t, cz = a.z + (b.z - a.z) * t
        for (const side of [-1, 1] as const) {
          // Out from the centre until the field says the groomed ground has ended.
          // The right of a walker heading (ux, uz) with x east and z south is (−uz, ux).
          const sx = -uz * side, sz = ux * side
          let at = -1
          for (let d = 3; d <= 60; d += 1.5) if (insidePisteM(f, cx + sx * d, cz + sz * d) < -0.6) { at = d; break }
          if (at < 0 || at > p.widthM * 1.6) continue
          out.push({ x: cx + sx * at, z: cz + sz * at, heading: Math.atan2(ux, uz), side, piste, along: next })
        }
        next += everyM
      }
      walked += len
    }
  })
  if (out.length <= cap) return out
  const d2 = (q: PistePole): number => (q.x - focus.x) ** 2 + (q.z - focus.z) ** 2
  return out.sort((a, b) => d2(a) - d2(b)).slice(0, cap)
}
