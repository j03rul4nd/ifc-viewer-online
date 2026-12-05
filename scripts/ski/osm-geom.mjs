// Geometry helpers shared by openskidata-snapshot.mjs and its tests: OSM
// coordinates, ring assembly and the mountain-food filter (restaurants and
// cafés inside the ski area or high up, away from village built-up land).

export const round = (n) => Math.round(n * 1e6) / 1e6
export const coords = (geom) => geom.filter((p) => p && Number.isFinite(p.lon)).map((p) => [round(p.lon), round(p.lat)])
export const same = (a, b) => a[0] === b[0] && a[1] === b[1]
export const closed = (c) => c.length >= 4 && same(c[0], c[c.length - 1])

/** Join open member ways end to end into rings (multipolygon outers). */
export function rings(parts) {
  const out = []; const open = parts.filter((p) => p.length >= 2).map((p) => [...p])
  while (open.length) {
    let ring = open.shift()
    let grew = true
    while (!closed(ring) && grew) {
      grew = false
      const end = ring[ring.length - 1]
      for (let i = 0; i < open.length; i++) {
        const p = open[i]
        if (same(p[0], end)) ring = ring.concat(p.slice(1))
        else if (same(p[p.length - 1], end)) ring = ring.concat([...p].reverse().slice(1))
        else continue
        open.splice(i, 1); grew = true; break
      }
    }
    if (closed(ring)) out.push(ring)
  }
  return out
}

/** Point in ring (lon/lat, even-odd). */
export function inRing(p, ring) {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]; const [xj, yj] = ring[j]
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

/** Point → nearest edge of a set of rings, metres (0 inside one). */
export function ringDistM(p, rs) {
  let best = Infinity
  for (const r of rs) {
    if (inRing(p, r)) return 0
    for (let i = 1; i < r.length; i++) {
      const a = r[i - 1]; const b = r[i]
      const kx = 111_320 * Math.cos(p[1] * Math.PI / 180); const ky = 110_574
      const ax = (a[0] - p[0]) * kx; const ay = (a[1] - p[1]) * ky; const bx = (b[0] - p[0]) * kx; const by = (b[1] - p[1]) * ky
      const dx = bx - ax; const dy = by - ay; const l2 = dx * dx + dy * dy
      const t = l2 > 0 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l2)) : 0
      const d = Math.hypot(ax + dx * t, ay + dy * t)
      if (d < best) best = d
    }
  }
  return best
}

/** landuse=winter_sports and landuse=residential outer rings from an Overpass answer. */
export function landuseAreas(els) {
  const out = { ski: [], village: [] }
  for (const el of els) {
    const lu = el.tags?.landuse
    if (lu !== 'winter_sports' && lu !== 'residential') continue
    const rs = el.type === 'way' ? [coords(el.geometry ?? [])].filter(closed)
      : el.type === 'relation' ? rings((el.members ?? []).filter((m) => m.role !== 'inner' && m.geometry).map((m) => coords(m.geometry))) : []
    out[lu === 'winter_sports' ? 'ski' : 'village'].push(...rs)
  }
  return out
}

/** Mountain food only: restaurants/cafés counted from village bars otherwise. */
export const MOUNTAIN_MIN_ELE_M = 1900
export const VILLAGE_CLEARANCE_M = 150

/**
 * A restaurant or café is kept when it is inside the ski-area polygon or
 * mapped above MOUNTAIN_MIN_ELE_M, and at least VILLAGE_CLEARANCE_M from
 * village built-up land (landuse=residential).
 */
export function isMountainFood(point, ele, areas) {
  const onSki = areas.ski.some((r) => inRing(point, r)) || (ele !== null && ele >= MOUNTAIN_MIN_ELE_M)
  return onSki && ringDistM(point, areas.village) >= VILLAGE_CLEARANCE_M
}
