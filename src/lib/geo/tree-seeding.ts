// ─── tree-seeding ─────────────────────────────────────────────────────────────
// Growing a canopy on a polygon that OSM only gave us an outline for.
//
// The gap this closes. Until now the only trees in the scene were `natural=tree`
// nodes — individual street trees somebody stood on the pavement and mapped, one
// at a time. A `landuse=forest` or `natural=wood` polygon got a green surface and
// nothing standing on it, so a wooded hillside rendered as baize. On a Kyoto site
// that is 205 greenery polygons against 555 mapped nodes: the slopes east of the
// city were carpet, and no amount of work on the grass shader was ever going to
// fix that, because the thing missing was not the colour of the ground. It was
// the trees.
//
// THREE RULES THE SEEDING OBEYS.
//
//   1. DETERMINISTIC. The same site grows the same forest, tree for tree, every
//      time — the rule the whole feature-variation module already follows, and
//      the reason a screenshot of this can be retaken tomorrow and match.
//
//   2. THINNED, NEVER TRUNCATED. When the instance budget cannot pay for every
//      tree, spacing widens across the whole layer instead of the list being cut
//      off. Same principle as the surface budget: a ceiling decides how DENSE
//      the world is, never which parts of it exist. Cutting the list would make
//      whichever wood Overpass happened to emit last disappear entirely.
//
//   3. THE TAG DECIDES THE PATTERN. An orchard is planted in rows and a wood is
//      not, and drawing both as scatter is the clearest possible statement that
//      nobody read the data. Rows are cheap to produce and enormously legible.
//
// PURE: rings of metres in, tree positions out. No THREE, no materials, no scene.

import { variate } from './feature-variation'
import { COVER_SPACING_M, COVER_TREE_SIZE, type GreenCover } from './osm-features'
import type { TreeShape } from './feature-variation'
import type { Vec2 } from './surface-tessellation'
import { runToEnd, type Steps } from './steps'
import { createProvenanceTable, viewerSource, type ProvenanceSource } from './provenance'
import type { OsmFeature } from './osm-features'

/** One greenery polygon offered up for planting, in planar metres. */
export interface SeedRegion {
  /** Stable feature id — every jitter downstream is keyed off it. */
  id: string
  /** Closed ring, any winding. */
  ringM: ReadonlyArray<Vec2>
  cover: GreenCover
  shape: TreeShape
}

/** One planted tree, in the same metres the region was given in. */
export interface SeededTree {
  /** Unique and stable, so per-tree variation downstream is reproducible. */
  id: string
  x: number
  y: number
  heightM: number
  radiusM: number
  shape: TreeShape
  /**
   * How close to the edge of its mass this tree stands, 0 (deep inside) to 1
   * (on the boundary). What lets the edge be treated as an edge rather than as
   * a line where the trees stop.
   */
  edge: number
}

/**
 * How far into a mass the edge treatment reaches, in spacings.
 *
 * A forest does not fade out; it ends in a wall of vegetation that has grown
 * towards the light. Two spacings is enough to carry that without the interior
 * losing its own character.
 */
const EDGE_BAND_SPACINGS = 2

/** Below this a polygon is too small to plant without it reading as a clump. */
const MIN_PLANTABLE_M2 = 120

// ── Geometry helpers (local, so this module stays free of dependencies) ────────

/** Shoelace area of a ring, metres². Sign discarded. */
export function ringArea(ring: ReadonlyArray<Vec2>): number {
  if (ring.length < 3) return 0
  let twice = 0
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    twice += (ring[j].x + ring[i].x) * (ring[j].y - ring[i].y)
  }
  return Math.abs(twice) / 2
}

function inside(px: number, py: number, ring: ReadonlyArray<Vec2>): boolean {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i]
    const b = ring[j]
    if ((a.y > py) !== (b.y > py)
      && px < ((b.x - a.x) * (py - a.y)) / (b.y - a.y) + a.x) {
      hit = !hit
    }
  }
  return hit
}

/** Distance from a point to the nearest edge of a ring, metres. */
function distanceToEdge(px: number, py: number, ring: ReadonlyArray<Vec2>): number {
  let best = Infinity
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i]
    const b = ring[j]
    const vx = b.x - a.x
    const vy = b.y - a.y
    const len2 = vx * vx + vy * vy
    let t = len2 === 0 ? 0 : ((px - a.x) * vx + (py - a.y) * vy) / len2
    t = t < 0 ? 0 : t > 1 ? 1 : t
    const d = Math.hypot(px - (a.x + t * vx), py - (a.y + t * vy))
    if (d < best) best = d
  }
  return best
}

/**
 * The direction a planted field runs in: the ring's own longest edge.
 *
 * Rows have to line up with the plot, not with north. An orchard whose rows run
 * diagonally across its own boundary looks like a texture, not like farming, and
 * the boundary is the only evidence we have of how the field was laid out.
 */
export function principalAxis(ring: ReadonlyArray<Vec2>): { cos: number; sin: number } {
  let bestLen = -1
  let cos = 1
  let sin = 0
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const dx = ring[i].x - ring[j].x
    const dy = ring[i].y - ring[j].y
    const len = dx * dx + dy * dy
    if (len > bestLen && len > 0) {
      bestLen = len
      const d = Math.sqrt(len)
      cos = dx / d
      sin = dy / d
    }
  }
  return { cos, sin }
}

// ── Ground that is already taken ───────────────────────────────────────────────

/**
 * Cell size of the keep-out index, metres.
 *
 * A city block is tens of metres and a lake is hundreds, so a cell of this size
 * holds a handful of rings almost everywhere. It only has to beat "test every
 * building in the box for every tree", which on a real site is 1942 × 4670.
 */
const KEEP_OUT_CELL_M = 24

/**
 * Rings a ring is too big for. Above this many cells a polygon is tested for
 * every candidate instead of being written into the index — a park-sized lake
 * would otherwise fill thousands of cells with the same number.
 */
const KEEP_OUT_MAX_CELLS = 400

/**
 * "Is there already something here?" — built once per site, asked once per tree.
 *
 * The seeder plants inside a polygon and nothing else. That is right for a wood,
 * and wrong for every park in every city: OSM draws `leisure=park` around the
 * WHOLE park, lake and buildings included, and then draws the lake and the
 * buildings on top of it. Planting the park's own outline therefore grows trees
 * out of the water and through the roofs — measured on Parc de la Ciutadella,
 * 83 trees standing in the lakes (31 of them in the big one) and 300 growing
 * through buildings. A palm in the middle of a lake is the single most damning
 * thing a generated scene can show, because everyone can see it is wrong.
 *
 * So the canopy is given the ground that is already spoken for. Water and
 * buildings, not roads: street trees line carriageways everywhere and a canopy
 * that refused to cross one would strip every avenue in the city.
 */
export function buildKeepOut(
  rings: ReadonlyArray<ReadonlyArray<Vec2>>,
  cellM = KEEP_OUT_CELL_M,
): (x: number, y: number) => boolean {
  return runToEnd(keepOutSteps(rings, cellM))
}

/**
 * `buildKeepOut`, pausable between rings — see `steps`. The procedural canopy
 * builds one over every road segment and building of a district, tens of
 * thousands of rings, which was a long task of its own.
 *
 * Cells are keyed by column, then row, as numbers rather than one
 * `${cx},${cy}` string per cell: same buckets, same order, less work.
 */
export function* keepOutSteps(
  rings: ReadonlyArray<ReadonlyArray<Vec2>>,
  cellM = KEEP_OUT_CELL_M,
): Steps<(x: number, y: number) => boolean> {
  const usable = rings.filter((r) => r.length >= 3)
  if (usable.length === 0) return () => false

  const cells = new Map<number, Map<number, number[]>>()
  const always: number[] = []
  const boxes: Array<{ minX: number; minY: number; maxX: number; maxY: number }> = []

  for (let i = 0; i < usable.length; i++) {
    yield
    const ring = usable[i]
    let minX = Infinity; let minY = Infinity
    let maxX = -Infinity; let maxY = -Infinity
    for (const p of ring) {
      if (p.x < minX) minX = p.x
      if (p.y < minY) minY = p.y
      if (p.x > maxX) maxX = p.x
      if (p.y > maxY) maxY = p.y
    }
    boxes.push({ minX, minY, maxX, maxY })

    const x0 = Math.floor(minX / cellM)
    const x1 = Math.floor(maxX / cellM)
    const y0 = Math.floor(minY / cellM)
    const y1 = Math.floor(maxY / cellM)
    if ((x1 - x0 + 1) * (y1 - y0 + 1) > KEEP_OUT_MAX_CELLS) { always.push(i); continue }
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        let column = cells.get(cx)
        if (!column) { column = new Map(); cells.set(cx, column) }
        const bucket = column.get(cy)
        if (bucket) bucket.push(i)
        else column.set(cy, [i])
      }
    }
  }

  return (x: number, y: number): boolean => {
    const bucket = cells.get(Math.floor(x / cellM))?.get(Math.floor(y / cellM))
    for (const list of [bucket, always]) {
      if (!list) continue
      for (const i of list) {
        const b = boxes[i]
        if (x < b.minX || x > b.maxX || y < b.minY || y > b.maxY) continue
        if (inside(x, y, usable[i])) return true
      }
    }
    return false
  }
}

/**
 * Radius around a REAL tree (OSM `natural=tree`, Barcelona inventory) where
 * the seeder plants nothing: about one street-tree crown. A grown tree inside
 * a surveyed one's crown is a second tree invented on top of a real one.
 */
export const REAL_TREE_CLEARANCE_M = 4

/** "Is a real tree within `radiusM`?" — grid-hashed points, metres in. Pure. */
export function buildPointKeepOut(
  points: ReadonlyArray<Vec2>,
  radiusM = REAL_TREE_CLEARANCE_M,
): (x: number, y: number) => boolean {
  if (points.length === 0 || radiusM <= 0) return () => false
  const cell = radiusM
  const grid = new Map<number, Map<number, Vec2[]>>()
  for (const p of points) {
    const cx = Math.floor(p.x / cell), cy = Math.floor(p.y / cell)
    let col = grid.get(cx)
    if (!col) { col = new Map(); grid.set(cx, col) }
    const b = col.get(cy)
    if (b) b.push(p); else col.set(cy, [p])
  }
  const r2 = radiusM * radiusM
  return (x: number, y: number): boolean => {
    const cx = Math.floor(x / cell), cy = Math.floor(y / cell)
    for (let dx = -1; dx <= 1; dx++) {
      const col = grid.get(cx + dx)
      if (!col) continue
      for (let dy = -1; dy <= 1; dy++) {
        for (const p of col.get(cy + dy) ?? []) {
          const ex = p.x - x, ey = p.y - y
          if (ex * ex + ey * ey <= r2) return true
        }
      }
    }
    return false
  }
}

// ── Budget ─────────────────────────────────────────────────────────────────────

/**
 * How much of its natural density each region may have, 0-1.
 *
 * Shared out by AREA, which with an area-proportional natural count means every
 * region is thinned by the SAME factor — and that is the point: a copse denser
 * than the wood beside it reads as a bug, so the site thins as one. `weight` is
 * the lever for saying something else matters; the scene builder passes
 * proximity to the model, because the hero shot is around the model and the far
 * ridge can be thinner without anybody being able to tell.
 *
 * `naturalCount` must include EVERYTHING the caller will go on to plant for a
 * region — margins as well as interior — or the budget it returns is not the
 * budget that gets spent.
 *
 * Returns a density multiplier, not a count, because thinning is applied by
 * widening the spacing — see rule 2 at the top of this file.
 */
export function allocateDensity(
  regions: ReadonlyArray<{ id: string; areaM2: number; weight?: number }>,
  budget: number,
  naturalCount: (areaM2: number, id: string) => number,
): Map<string, number> {
  const out = new Map<string, number>()
  if (regions.length === 0 || budget <= 0) return out

  let wanted = 0
  for (const r of regions) wanted += naturalCount(r.areaM2, r.id)
  // Everything fits: nobody is thinned, and the result is identical whatever
  // the budget happens to be. Worth the branch — most sites are in this case.
  if (wanted <= budget) {
    for (const r of regions) out.set(r.id, 1)
    return out
  }

  // Weighted share of the budget, converted back into a density.
  let totalWeight = 0
  for (const r of regions) totalWeight += r.areaM2 * (r.weight ?? 1)
  for (const r of regions) {
    const natural = naturalCount(r.areaM2, r.id)
    if (natural <= 0) { out.set(r.id, 0); continue }
    const share = totalWeight > 0
      ? (budget * r.areaM2 * (r.weight ?? 1)) / totalWeight
      : budget / regions.length
    // No floor. A minimum density here would be a promise this function cannot
    // keep — on a site of forty large woods it lifts every region above its
    // share, the total overruns the ceiling, and the hard cap downstream then
    // truncates whichever woods came last. That is precisely the failure the
    // whole design exists to avoid, arriving through the guard meant to be kind.
    // Polygons genuinely too small to plant are rejected by area, in seedRegion.
    out.set(r.id, Math.min(1, share / natural))
  }
  return out
}

/** Trees a region of this area grows at full density, for a given spacing. */
export function naturalCountFor(areaM2: number, spacingM: number): number {
  if (!(spacingM > 0) || areaM2 <= 0) return 0
  return Math.floor(areaM2 / (spacingM * spacingM))
}

/** Perimeter of a ring, metres — what the edge fringe is priced against. */
export function ringPerimeter(ring: ReadonlyArray<Vec2>): number {
  if (ring.length < 2) return 0
  let total = 0
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    total += Math.hypot(ring[i].x - ring[j].x, ring[i].y - ring[j].y)
  }
  return total
}

/**
 * Everything a region will plant at full density: interior AND margin.
 *
 * Both, because the budget has to price what actually gets spent. A long thin
 * park is mostly margin, and costing it by area alone underestimates it several
 * times over — which is how a ceiling turns back into a truncation.
 */
export function naturalTotalFor(
  areaM2: number, perimeterM: number, spacingM: number,
): number {
  if (!(spacingM > 0)) return 0
  return naturalCountFor(areaM2, spacingM)
    + Math.floor(Math.max(0, perimeterM) / (spacingM * 0.55))
}

// ── Seeding ────────────────────────────────────────────────────────────────────

export interface SeedOptions {
  /** 0-1 density multiplier from allocateDensity. Defaults to full. */
  density?: number
  /** Hard stop for one region, so a pathological ring cannot run away. */
  maxTrees?: number
  /**
   * Ground already occupied by something else — see `buildKeepOut`. A tree that
   * lands here is dropped rather than moved: nudging it would pile a ring of
   * trees around every lake, and the gap where a lake is IS the right picture.
   */
  blocked?: ((x: number, y: number) => boolean) | null
}

/**
 * Plant one polygon.
 *
 * A JITTERED GRID rather than true Poisson-disc sampling. Poisson gives prettier
 * spacing statistics and costs a spatial index and a rejection loop per point;
 * on a canopy where every crown overlaps its neighbours anyway, nobody can tell
 * the difference, and a grid cell with one offset point inside it is O(cells)
 * with no allocation. What matters visually is that the offsets are large enough
 * to destroy the lattice — at ±0.42 of a cell they are.
 *
 * The orchard case does the opposite on purpose: a small jitter, on a grid
 * rotated into the plot's own axis, so the rows survive.
 */
/** Smooth 0-1 field on metres (~35 m stands, ~12 m wobble) for clustering. */
export function clusterField(x: number, y: number): number {
  const n = (sx: number, sy: number): number => {
    const ix = Math.floor(sx), iy = Math.floor(sy)
    const fx = sx - ix, fy = sy - iy
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy)
    const h = (a: number, b: number) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v) }
    const a = h(ix, iy), b = h(ix + 1, iy), c = h(ix, iy + 1), d = h(ix + 1, iy + 1)
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy
  }
  return n(x / 35, y / 35) * 0.7 + n(x / 12 + 17, y / 12 + 9) * 0.3
}

export function seedRegion(region: SeedRegion, opts: SeedOptions = {}): SeededTree[] {
  const ring = region.ringM
  if (ring.length < 3) return []

  const base = COVER_SPACING_M[region.cover]
  const size = COVER_TREE_SIZE[region.cover]
  if (!(base > 0) || size.radiusM <= 0) return []

  const area = ringArea(ring)
  if (area < MIN_PLANTABLE_M2) return []

  // Thinning widens the spacing rather than dropping the tail of a list: half
  // the density is the same field at 1/sqrt(0.5) the spacing, everywhere.
  const density = Math.max(0, Math.min(1, opts.density ?? 1))
  if (density <= 0) return []
  const spacing = base / Math.sqrt(density)

  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const p of ring) {
    if (p.x < minX) minX = p.x
    if (p.y < minY) minY = p.y
    if (p.x > maxX) maxX = p.x
    if (p.y > maxY) maxY = p.y
  }

  const rows = region.cover === 'orchard'
  // Woods (T-365): the lattice is turned by a per-region angle, so its residual
  // order never lines up with the contour lines a hillside is viewed along.
  const turn = variate(region.id, 31) * Math.PI
  const axis = rows ? principalAxis(ring) : { cos: Math.cos(turn), sin: Math.sin(turn) }
  // Rows: 8 % of the spacing is enough to stop the trees looking stamped, and
  // little enough that the lines still read from the air. Scatter: 42 % is as
  // far as a point can move inside its own cell without crossing into the next.
  // T-364: the 0.42 scatter still read as a planted grid on a hillside, and
  // 8 % made the orchards ruler-straight. A full-cell jitter is close to a
  // Poisson field; orchards keep their rows but wander a little.
  const wobble = rows ? 0.3 : 0.5
  const cap = opts.maxTrees ?? Number.POSITIVE_INFINITY

  // A rotated grid has to cover the bounding box's own diagonal, since the cells
  // no longer line up with it.
  const cx = (minX + maxX) / 2
  const cy = (minY + maxY) / 2
  const reach = Math.hypot(maxX - minX, maxY - minY) / 2 + spacing
  const steps = Math.ceil(reach / spacing)

  const out: SeededTree[] = []
  const edgeBand = spacing * EDGE_BAND_SPACINGS

  for (let iy = -steps; iy <= steps && out.length < cap; iy++) {
    for (let ix = -steps; ix <= steps && out.length < cap; ix++) {
      // The cell index IS the seed, so a tree keeps its identity when the
      // region is re-planted — and loses it when the spacing changes, which is
      // correct: at a different density it is a different tree.
      const id = `${region.id}@${ix},${iy}`
      const jx = (variate(id, 11) * 2 - 1) * wobble * spacing
      const jy = (variate(id, 12) * 2 - 1) * wobble * spacing

      // Lay the grid out along the plot's axis, then rotate the whole thing back
      // into world metres — so rows follow the field rather than the compass.
      const lx = ix * spacing + jx
      const ly = iy * spacing + jy
      let x = cx + lx * axis.cos - ly * axis.sin
      let y = cy + lx * axis.sin + ly * axis.cos
      // Clumps (T-365): pull each tree two-fifths of the way towards the heart of
      // its stand. Even a full-cell jitter leaves trees evenly spaced, and evenly
      // spaced crowns on a slope seen edge-on line up into rows; clumped ones
      // read as copses. Each stand is also one age cohort (`cohort`, below).
      let cohort = 1
      if (!rows) {
        const c = spacing * 3.2
        const kx = Math.floor(x / c), ky = Math.floor(y / c)
        const key = `${kx},${ky}`
        const hx = (kx + 0.2 + variate(key, 33) * 0.6) * c
        const hy = (ky + 0.2 + variate(key, 34) * 0.6) * c
        x += (hx - x) * 0.42
        y += (hy - y) * 0.42
        cohort = 0.78 + variate(key, 35) * 0.44
      }

      if (x < minX || x > maxX || y < minY || y > maxY) continue
      if (!inside(x, y, ring)) continue
      if (opts.blocked?.(x, y)) continue
      // Clusters and clearings (T-364): a broad noise field thins the canopy
      // into stands with glades between them instead of an even carpet. Rows
      // only lose the odd tree - a gap in an orchard, not a meadow in it.
      const glade = clusterField(x, y)
      // A wood already thinned for the budget keeps every tree it has left.
      if (density > 0.5 && (rows ? variate(id, 15) < 0.15 : glade < 0.3 || variate(id, 15) > 0.6 + glade)) continue
      // A thinned wood still gets small clearings, so its far slopes break up
      // into stands instead of reading as contour rows.
      if (density <= 0.5 && !rows && glade < 0.14) continue

      const d = distanceToEdge(x, y, ring)
      const edge = edgeBand > 0 ? Math.max(0, Math.min(1, 1 - d / edgeBand)) : 0

      // Trees at the edge of a wood are shorter and rounder — they grew in the
      // open, against the light, and every real treeline shows it. It is also
      // what stops the boundary reading as a row of identical stems.
      const shrink = region.cover === 'forest' ? 1 - edge * 0.35 : 1 - edge * 0.15

      out.push({
        id,
        x,
        y,
        heightM: size.heightM * shrink * cohort * (0.72 + variate(id, 13) * 0.56) * (0.86 + 0.28 * glade),
        radiusM: size.radiusM * shrink * (0.78 + variate(id, 14) * 0.44),
        shape: region.shape,
        edge,
      })
    }
  }

  return out
}

/**
 * Low vegetation straddling the boundary of a mass.
 *
 * The problem this exists for: a park ends on a dead straight polygon edge
 * against the street, and that hard line is as loud a tell that the scene was
 * generated as any amount of uniform colour. Real greenery does not end on a
 * ruled line — it has a hedge, a scrubby margin, branches over the pavement.
 *
 * The fix is deliberately geometric rather than a shader: a band of small
 * crowns walked ALONG the boundary and pushed a little to either side of it, so
 * some of the vegetation overhangs the edge. It costs no new material and no
 * alpha, and it rides the same instanced meshes as everything else — the edge
 * stops being a line because something is standing across it.
 */
export function seedFringe(region: SeedRegion, opts: SeedOptions = {}): SeededTree[] {
  const ring = region.ringM
  if (ring.length < 3) return []
  // A pitch or a lawn has no margin worth drawing; a bare field genuinely does
  // end at its fence.
  if (region.cover === 'bare') return []

  const size = COVER_TREE_SIZE[region.cover]
  const density = Math.max(0, Math.min(1, opts.density ?? 1))
  if (density <= 0 || size.radiusM <= 0) return []

  // Tighter than inside — that is what a hedgerow is — but thinned by the SAME
  // factor as the interior. It is tempting to let the margin hold its density
  // when the middle gives way, since the boundary is the part the viewer stands
  // closest to; the cost of that is a fringe whose size the budget cannot
  // predict, and a budget that cannot predict its own spend truncates instead
  // of thinning. Predictable beats flattering.
  const step = COVER_SPACING_M[region.cover] * 0.55 / density
  const cap = opts.maxTrees ?? Number.POSITIVE_INFINITY

  const out: SeededTree[] = []
  let carry = 0

  for (let i = 0, j = ring.length - 1; i < ring.length && out.length < cap; j = i++) {
    const a = ring[j]
    const b = ring[i]
    const dx = b.x - a.x
    const dy = b.y - a.y
    const len = Math.hypot(dx, dy)
    if (len === 0) continue
    const ux = dx / len
    const uy = dy / len

    for (let d = carry; d < len && out.length < cap; d += step) {
      const id = `${region.id}~${j},${Math.round(d)}`
      // Straddle: most of it inside, some of it reaching over the line. The
      // asymmetry is what makes it read as overhang rather than as a wall.
      const across = (variate(id, 21) - 0.65) * size.radiusM * 1.6
      const along = (variate(id, 22) - 0.5) * step * 0.6
      const fx = a.x + ux * (d + along) - uy * across
      const fy = a.y + uy * (d + along) + ux * across
      // The margin straddles the boundary on purpose, which is exactly how it
      // reaches over a lakeshore or onto a roof if nothing stops it.
      if (opts.blocked?.(fx, fy)) { carry = d + step - len; continue }
      out.push({
        id,
        x: fx,
        y: fy,
        // Margin growth is low and bushy whatever the mass behind it is.
        heightM: Math.min(size.heightM, 2.4) * (0.7 + variate(id, 23) * 0.7),
        radiusM: Math.max(1, size.radiusM * 0.42) * (0.75 + variate(id, 24) * 0.6),
        shape: region.shape,
        edge: 1,
      })
      carry = d + step - len
    }
  }

  return out
}

// ── Provenance of the seeded canopy (T-359, D-353) ───────────────────────────
// A grown tree is never data: it is the viewer filling a mapped green area with
// a rule. So every one is `procedural` and indexes the viewer's own source
// ('seeded'), which is what lets the provenance map and the census count them
// apart from the mapped `natural=tree` nodes (those stay `observed`).

/** A seeded tree as placed on the map, in WGS84. */
export interface SeededTreePoint { id: string; lat: number; lon: number; shape?: TreeShape }

/** The id prefix seeded trees carry as features, so they never collide with OSM ids. */
export const SEEDED_TREE_PREFIX = 'seeded/'

/**
 * Seeded trees as point features carrying `prov = { s: <seeded>, cls: 'procedural' }`.
 * `sources` is the reply's table; the returned table is a copy with the
 * viewer's source appended once (or reused). Pure.
 */
export function seededTreeFeatures(
  trees: ReadonlyArray<SeededTreePoint>,
  sources: readonly ProvenanceSource[],
  retrievedAt: string = new Date().toISOString(),
): { features: OsmFeature[]; sources: ProvenanceSource[] } {
  if (trees.length === 0) return { features: [], sources: [...sources] }
  const table = createProvenanceTable(sources)
  const found = table.sources.findIndex((s) => s.id === 'seeded')
  const s = found >= 0 ? found : table.indexOf(viewerSource(retrievedAt))
  const features: OsmFeature[] = trees.map((t) => ({
    id: `${SEEDED_TREE_PREFIX}${t.id}`,
    kind: 'tree',
    point: { lat: t.lat, lon: t.lon },
    height: { heightM: 0, minHeightM: 0, estimated: true, basis: 'guess', source: 'default' },
    style: { roofShape: 'flat', roofHeightM: 0, treeShape: t.shape },
    prov: { s, cls: 'procedural' },
  }))
  return { features, sources: table.sources }
}
