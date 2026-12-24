// ─── station-platforms ────────────────────────────────────────────────────────
// WHAT THE TAGS OF TRACKS AND PLATFORMS SAY THAT ONE TAG ALONE DOES NOT.
//
//   a covered track   `tunnel=yes` with `covered=yes`, or on level 0, is a track
//                     under a building at street level. Read as a bore it dived
//                     seven metres between two platforms, a dozen tracks wide.
//   a platform's top  is where the door of its trains is, so it follows from the
//                     line beside it. An estimate, unless `height` is mapped.
//   a sheltered one   says so (`covered`, `shelter`, `indoor`), and often nobody
//                     drew its roof.
//
// PURE.

import type { VerticalTags } from './vertical'
import type { LatLonPoint, OsmFeature } from './osm-features'
import { inRing, platformOverRailM, stationForm, type LevelAt, type StationForm, type StationGroup, type V } from './station-form'

/** The rail's head over the bed the platforms are measured from. */
const RAIL_HEAD_M = 0.33
const MIN_PLATFORM_M = 40

const said = (v: string | undefined): boolean => v !== undefined && v !== 'no'

/** How a railway is carried, when its tunnel is only a roof over it. */
export function railVertical(t: Record<string, string> | undefined, v: VerticalTags): VerticalTags {
  if (v.structure !== 'tunnel' || !t?.['railway'] || t['location'] === 'underground') return v
  const levels = (t['level'] ?? '').split(/[;,]/).map(Number).filter((n) => Number.isFinite(n))
  const above = t['level'] !== undefined && levels.length > 0 && Math.min(...levels) >= 0
  if ((said(t['covered']) && v.layer >= 0 && (above || t['level'] === undefined)) || (above && Math.max(...levels) === 0)) return { ...v, structure: 'covered', layer: Math.max(0, v.layer) }
  return v
}

export function isSheltered(t: Record<string, string>): boolean {
  return said(t['covered']) || said(t['shelter']) || said(t['indoor'])
}

const boxOf = (l: ReadonlyArray<V>): number[] => [Math.min(...l.map((p) => p.x)), Math.min(...l.map((p) => p.y)), Math.max(...l.map((p) => p.x)), Math.max(...l.map((p) => p.y))]
const near = (p: V, ring: ReadonlyArray<V>): number => {
  let best = Infinity
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy
    const t = l2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0
    best = Math.min(best, Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t))
  }
  return best
}

interface Beside { f: OsmFeature; ring: V[]; /** Metres of each track along its edge. */ tracks: Array<{ f: OsmFeature; m: number }> }
/** Every surface platform with the tracks that run along it. */
function besides(features: ReadonlyArray<OsmFeature>, toLocal: (p: LatLonPoint) => V): Beside[] {
  const under = (f: OsmFeature): boolean => f.vertical?.structure === 'tunnel' || (f.vertical?.layer ?? 0) < 0
  const slabs = features.filter((f) => f.kind === 'rail' && f.style.railKind === 'platform' && f.ring && f.ring.length >= 3 && !under(f))
    .map((f): Beside & { box: number[] } => { const ring = f.ring!.map(toLocal), b = boxOf(ring); return { f, ring, tracks: [], box: [b[0] - 6, b[1] - 6, b[2] + 6, b[3] + 6] } })
  for (const f of features) {
    if (f.kind !== 'rail' || f.style.railKind === 'platform' || !f.ring || under(f)) continue
    const line = f.ring.map(toLocal)
    for (const s of slabs) {
      let m = 0
      for (let i = 1; i < line.length; i++) {
        const a = line[i - 1], b = line[i]
        if (Math.max(a.x, b.x) < s.box[0] || Math.min(a.x, b.x) > s.box[2] || Math.max(a.y, b.y) < s.box[1] || Math.min(a.y, b.y) > s.box[3]) continue
        const l = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.ceil(l / 6))
        for (let k = 0; k < n; k++) {
          const p = { x: a.x + ((b.x - a.x) * (k + 0.5)) / n, y: a.y + ((b.y - a.y) * (k + 0.5)) / n }
          if (p.x > s.box[0] && p.x < s.box[2] && p.y > s.box[1] && p.y < s.box[3] && near(p, s.ring) < 4) m += l / n
        }
      }
      if (m > 8) s.tracks.push({ f, m })
    }
  }
  return slabs
}

function planOf(features: ReadonlyArray<OsmFeature>): (p: LatLonPoint) => V {
  const o = features.find((f) => f.ring?.length)?.ring![0] ?? { lat: 0, lon: 0 }, kx = 111_320 * Math.cos((o.lat * Math.PI) / 180)
  return (p) => ({ x: (p.lon - o.lon) * kx, y: (p.lat - o.lat) * 111_132 })
}

/** Give every platform nobody measured the height its trains need, in place. */
export function settlePlatformHeights(features: ReadonlyArray<OsmFeature>): void {
  for (const s of besides(features, planOf(features))) {
    if (s.f.style.platformTagged || !s.tracks.length) continue
    const t = s.tracks.reduce((a, b) => (b.m > a.m ? b : a)).f.style
    s.f.style.platformHeightM = (t.railSystem === 'tram' ? 0 : RAIL_HEAD_M) + platformOverRailM(t.railSystem, t.railGaugeM)
  }
}

/** Sheltered platforms at grade whose roof nobody mapped, as sections to put one on. */
export function shelteredForms(features: ReadonlyArray<OsmFeature>, toLocal: (p: LatLonPoint) => V, levelAt: LevelAt): StationForm[] {
  const roofs = features.filter((f) => f.kind === 'building' && f.ring && f.ring.length >= 3 && !f.style.raisedStation).map((f) => { const ring = f.ring!.map(toLocal); return { ring, box: boxOf(ring) } })
  const covered = (p: V): boolean => roofs.some((r) => p.x > r.box[0] && p.x < r.box[2] && p.y > r.box[1] && p.y < r.box[3] && inRing(p, r.ring))
  const out: StationForm[] = []
  for (const s of besides(features, toLocal)) {
    if (!s.f.style.sheltered || s.f.style.raisedStation || !s.tracks.length) continue
    const b = boxOf(s.ring)
    if (Math.hypot(b[2] - b[0], b[3] - b[1]) < MIN_PLATFORM_M) continue
    const group: StationGroup = { id: s.f.id, platforms: [s.f], tracks: s.tracks.map((t) => t.f) }
    const form = stationForm(group, toLocal, levelAt)
    const band = form?.levels[0].platforms[0]
    if (!form || !band || form.levels.length > 1) continue
    // Under a hall, or a roof somebody did map.
    const at = form.sections.slice(band.from, band.to + 1).map((q, k) => { const d = (band.right[k] + band.left[k]) / 2; return { x: q.x - q.uy * d, y: q.y + q.ux * d } })
    if (at.filter(covered).length > at.length * 0.25) continue
    const top = (s.f.style.platformHeightM ?? 0.88) - RAIL_HEAD_M
    form.levels[0].platformZ = form.levels[0].railZ.map((z) => z + top)
    form.concourse = null
    out.push(form)
  }
  return out
}
