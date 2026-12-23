// ─── city-streets-owned ───────────────────────────────────────────────────────
// The district's ways that run past its box. Overpass returns a way whole, so
// the district draws it whole: the far city goes round these, and goes on from
// where they stop, at their width and height (city-streets).

import { latLonToNormalized } from './geo-math'
import { wayKind } from './city-streets'
import { sampleProfile, type SolvedProfile } from './vertical-network'
import type { OsmFeature } from './osm-features'
import type { ExcludeBox, OwnedStreet } from '../../workers/city-cells.worker'

export function ownedStreets(
  features: ReadonlyArray<OsmFeature>, vertical: ReadonlyMap<string, SolvedProfile> | null, boxes: readonly ExcludeBox[],
): OwnedStreet[] {
  const out: OwnedStreet[] = []
  for (const f of features) {
    if ((f.kind !== 'road' && f.kind !== 'rail') || !f.ring || f.ring.length < 2 || f.widthM === undefined) continue
    if (f.style.crossing || f.vertical?.structure === 'tunnel') continue
    const pts: number[] = []
    let outside = false
    for (const p of f.ring) {
      const n = latLonToNormalized(p.lat, p.lon)
      pts.push(n.nx, n.ny)
      outside ||= !boxes.some((b) => n.nx > b.minNx && n.nx < b.maxNx && n.ny > b.minNy && n.ny < b.maxNy)
    }
    if (!outside) continue
    const profile = vertical?.get(f.id)
    const above = (i: number): number => {
      if (!profile) return 0
      const v = sampleProfile(profile).sample(pts[i], pts[i + 1])
      return Math.max(0, v.elevationM - v.groundM)
    }
    out.push({ kind: wayKind(f.kind, f.style.roadClass ?? 'vehicular'), pts, halfM: f.widthM / 2, aboveM: [above(0), above(pts.length - 2)] })
  }
  return out
}
