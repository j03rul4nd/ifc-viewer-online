// ─── provenance overlay ───────────────────────────────────────────────────────
// WHERE THE MAP CAME FROM, DRAWN (D-353 FUSION, T-358).
//
// Every feature carries `prov = { s, cls }` (provenance.ts). This draws that
// record over the scene: each feature outlined in the colour of its
// provenance class, so "which of these blocks were measured and which were
// invented" is a picture rather than a census. Same contract as
// vertical-overlay.ts: an instrument, not scenery — unlit, depth test off,
// drawn last, never pickable, one draw call for the whole layer.
//
// The pure half (`provenanceLegend`) has no three.js dependency on purpose:
// the legend in the panel and the counts in a test read the same numbers the
// overlay draws.

import * as THREE from 'three'
import type { OsmFeature } from './osm-features'
import {
  PROVENANCE_CLASSES, classOfBuildingHeight, viewerSource, type ProvenanceClass, type ProvenanceSource,
} from './provenance'
import { latLonToNormalized } from './geo-math'

/** Kinds whose `ring` is a polygon outline (closed when drawn). */
const AREA_KINDS: ReadonlySet<string> = new Set(['building', 'green', 'sand', 'rock'])

/** Ordered from most to least evidence, like the vertical overlay. */
export const PROVENANCE_COLORS: Record<ProvenanceClass, number> = {
  observed: 0x2ecc71,
  reconstructed: 0x3aa8dd,
  'attribute-derived': 0xf0c52e,
  interpolated: 0xf08a2e,
  procedural: 0xe0483a,
  'visual-only': 0x9a9a9a,
}

/**
 * Upper bound on line segments. A dense district is ~50k features; outlining
 * every vertex of every ring would cost more than the scene it describes.
 */
export const MAX_OVERLAY_SEGMENTS = 120_000

export interface LegendEntry {
  cls: ProvenanceClass
  color: number
  count: number
  /** Source labels contributing to this class, most features first. */
  sources: string[]
}

/**
 * The class a feature is DRAWN in. For buildings the height is the claim the
 * eye reads, so a mapped footprint with an invented height is shown as the
 * weaker of the two — never better than its least-evidenced part.
 */
const VIEWER_LABEL = viewerSource('').label

export function overlayClassOf(f: Pick<OsmFeature, 'prov' | 'kind' | 'height'>): ProvenanceClass | null {
  if (!f.prov) return null
  const base = f.prov.cls
  const h = f.kind === 'building' ? classOfBuildingHeight(f.height) : undefined
  if (!h) return base
  return PROVENANCE_CLASSES.indexOf(h) > PROVENANCE_CLASSES.indexOf(base) ? h : base
}

/** Counts per class (only classes present), in PROVENANCE_CLASSES order. Pure. */
export function provenanceLegend(
  features: ReadonlyArray<Pick<OsmFeature, 'prov' | 'kind' | 'height'>>,
  sources: readonly ProvenanceSource[],
): LegendEntry[] {
  const counts = new Map<ProvenanceClass, number>()
  const bySource = new Map<ProvenanceClass, Map<string, number>>()
  for (const f of features) {
    const cls = overlayClassOf(f)
    if (!cls) continue
    counts.set(cls, (counts.get(cls) ?? 0) + 1)
    // A procedural claim is the viewer's, whoever drew the footprint: a mapped
    // outline with a default height is invented by us, not by OSM (T-354k).
    const src = sources[f.prov!.s]
    const label = cls === 'procedural' && src?.id !== 'seeded' ? VIEWER_LABEL : src?.label
    if (label) {
      const m = bySource.get(cls) ?? new Map<string, number>()
      m.set(label, (m.get(label) ?? 0) + 1)
      bySource.set(cls, m)
    }
  }
  return PROVENANCE_CLASSES.filter((c) => counts.has(c)).map((cls) => ({
    cls,
    color: PROVENANCE_COLORS[cls],
    count: counts.get(cls)!,
    sources: [...(bySource.get(cls) ?? new Map<string, number>()).entries()]
      .sort((a, b) => b[1] - a[1]).map(([l]) => l),
  }))
}

export interface ProvenanceOverlayOptions {
  /** Scene z of the ground at a normalized position — from the ground frame. */
  groundZ: (nx: number, ny: number) => number
  /** Lift above the ground, scene units. Default 0. */
  liftZ?: number
  /** Override the segment cap (tests). */
  maxSegments?: number
}

export interface ProvenanceOverlay {
  object: THREE.LineSegments
  legend: LegendEntry[]
  /** Features drawn. */
  count: number
  /** True when the segment cap cut the drawing short. */
  capped: boolean
}

/**
 * Outline every feature's rings (or a small cross for point features) in the
 * colour of its class. Returns null when nothing carries provenance.
 */
export function buildProvenanceOverlay(
  features: ReadonlyArray<OsmFeature>,
  sources: readonly ProvenanceSource[],
  opts: ProvenanceOverlayOptions,
): ProvenanceOverlay | null {
  const max = opts.maxSegments ?? MAX_OVERLAY_SEGMENTS
  const lift = opts.liftZ ?? 0
  const positions: number[] = []
  const colors: number[] = []
  const tint = new THREE.Color()
  let segments = 0
  let count = 0
  let capped = false
  const drawn: OsmFeature[] = []

  const seg = (ax: number, ay: number, bx: number, by: number): void => {
    positions.push(ax, ay, opts.groundZ(ax, ay) + lift, bx, by, opts.groundZ(bx, by) + lift)
    colors.push(tint.r, tint.g, tint.b, tint.r, tint.g, tint.b)
    segments++
  }

  for (const f of features) {
    const cls = overlayClassOf(f)
    if (!cls) continue
    const ring = f.ring
    const need = ring && ring.length >= 2 ? ring.length : f.point ? 2 : 0
    if (need === 0) continue
    if (segments + need > max) { capped = true; break }
    tint.setHex(PROVENANCE_COLORS[cls])
    if (ring && ring.length >= 2) {
      const pts = ring.map((p) => latLonToNormalized(p.lat, p.lon))
      for (let i = 0; i < pts.length - 1; i++) seg(pts[i].nx, pts[i].ny, pts[i + 1].nx, pts[i + 1].ny)
      // Only AREAS close. Roads, rails, barriers, river centrelines and open
      // piers/bridges also travel in `ring` as polylines; closing those drew
      // long straight chords across the map (T-354h a3).
      if (AREA_KINDS.has(f.kind)) {
        const a = pts[pts.length - 1]
        const b = pts[0]
        if (a.nx !== b.nx || a.ny !== b.ny) seg(a.nx, a.ny, b.nx, b.ny)
      }
    } else if (f.point) {
      const n = latLonToNormalized(f.point.lat, f.point.lon)
      const d = 2e-8 // ~1 m at mid latitudes, in normalized units
      seg(n.nx - d, n.ny, n.nx + d, n.ny)
      seg(n.nx, n.ny - d, n.nx, n.ny + d)
    }
    drawn.push(f)
    count++
  }

  if (count === 0) return null

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.computeBoundingSphere()

  const object = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({
    vertexColors: true, depthTest: false, transparent: true, opacity: 0.9,
  }))
  object.name = 'geo-provenance-overlay'
  object.renderOrder = 9998
  object.castShadow = false
  object.receiveShadow = false
  object.raycast = () => {}

  return { object, legend: provenanceLegend(drawn, sources), count, capped }
}

/** Free the overlay's GPU memory. */
export function disposeProvenanceOverlay(overlay: ProvenanceOverlay): void {
  overlay.object.geometry.dispose()
  const material = overlay.object.material
  if (Array.isArray(material)) material.forEach((m) => m.dispose())
  else material.dispose()
}
