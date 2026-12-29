// ─── Photos that fall together on the map ────────────────────────────────────
// Which photos share a square of the map at each zoom. It is a tree, made from
// the nearest zoom to the farthest one: what is together stays together going
// out, and what opens going in comes out of the one it was in. So a group can be
// seen opening, and the same photos are not dealt out anew at each step.

export interface Dot { id: string; lat: number; lon: number; /** When it was taken: the newest is the cover. */ at: string | null }
export interface Cluster {
  /** The photo on its face, and its name: it does not change while the same photos are in it. */
  cover: string
  /** The newest first. */
  ids: string[]
  lat: number; lon: number
  /** On the square of the whole world, 0 to 1. */
  x: number; y: number
}

export const NEAREST = 20, FARTHEST = 1
/** Pixels between the middles of two pictures of 58 that do not touch. */
export const GAP_PX = 68
const TILE = 256

export const worldX = (lon: number): number => (lon + 180) / 360
export function worldY(lat: number): number {
  const s = Math.sin((Math.max(-85.0511, Math.min(85.0511, lat)) * Math.PI) / 180)
  return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)
}
const latOf = (y: number): number => (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI

const newer = (a: Dot, b: Dot): number => ((a.at ?? '') === (b.at ?? '') ? (a.id < b.id ? -1 : 1) : (a.at ?? '') > (b.at ?? '') ? -1 : 1)

/** One turn of joining. Null: nothing was near enough. */
function join(list: readonly Cluster[], gap: number, order: ReadonlyMap<string, number>): Cluster[] | null {
  const cells = new Map<string, number[]>(), cell = (c: Cluster): [number, number] => [Math.floor(c.x / gap), Math.floor(c.y / gap)]
  list.forEach((c, i) => { const k = cell(c).join(); const l = cells.get(k); if (l) l.push(i); else cells.set(k, [i]) })
  const gone = new Uint8Array(list.length), out: Cluster[] = []
  let any = false
  list.forEach((c, i) => {
    if (gone[i]) return
    gone[i] = 1
    const [cx, cy] = cell(c), near: Cluster[] = [c]
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const j of cells.get(`${cx + dx},${cy + dy}`) ?? []) {
      if (gone[j] || Math.max(Math.abs(list[j].x - c.x), Math.abs(list[j].y - c.y)) >= gap) continue
      gone[j] = 1; near.push(list[j])
    }
    if (near.length === 1) { out.push(c); return }
    any = true
    const ids = near.flatMap((n) => n.ids).sort((a, b) => order.get(a)! - order.get(b)!), n = ids.length
    const x = near.reduce((s, m) => s + m.x * m.ids.length, 0) / n, y = near.reduce((s, m) => s + m.y * m.ids.length, 0) / n
    out.push({ cover: ids[0], ids, x, y, lat: latOf(y), lon: x * 360 - 180 })
  })
  return any ? out : null
}

export interface Clusters {
  /** All of them, in the order of their covers. The same array each time it is asked for. */
  at(zoom: number): readonly Cluster[]
  /** The one that has this photo at that zoom. */
  of(id: string, zoom: number): Cluster | null
}

export function clustersOf(dots: readonly Dot[], gapPx = GAP_PX): Clusters {
  const good = dots.filter((d) => Number.isFinite(d.lat) && Number.isFinite(d.lon) && Math.abs(d.lat) <= 90 && Math.abs(d.lon) <= 180).slice().sort(newer)
  const order = new Map(good.map((d, i) => [d.id, i])), levels = new Map<number, Cluster[]>(), homes = new Map<number, Map<string, Cluster>>()
  const round = (z: number): number => Math.max(FARTHEST, Math.min(NEAREST, Math.round(z)))
  const at = (zoom: number): Cluster[] => {
    const z = round(zoom), had = levels.get(z)
    if (had) return had
    let list = z === NEAREST ? good.map((d): Cluster => ({ cover: d.id, ids: [d.id], lat: d.lat, lon: d.lon, x: worldX(d.lon), y: worldY(d.lat) })) : at(z + 1)
    // The middle moves when others come in, and two that were apart may touch: until none does.
    for (let turn = 0; turn < 12; turn++) { const l = join(list, gapPx / (TILE * 2 ** z), order); if (!l) break; list = l.sort((a, b) => order.get(a.cover)! - order.get(b.cover)!) }
    levels.set(z, list)
    return list
  }
  return {
    at,
    of: (id, zoom) => {
      const z = round(zoom)
      let m = homes.get(z)
      if (!m) { m = new Map(at(z).flatMap((c) => c.ids.map((i) => [i, c] as const))); homes.set(z, m) }
      return m.get(id) ?? null
    },
  }
}

/** The zoom at which this group opens. Null: they are in the same place, and going in does not part them. */
export function opensAt(t: Clusters, c: Cluster, from: number): number | null {
  for (let z = Math.round(from) + 1; z <= NEAREST; z++) if ((t.of(c.cover, z)?.ids.length ?? 0) < c.ids.length) return z
  return null
}

/** The square of the world that holds them, west, south, east and north. */
export function boundsOfDots(dots: ReadonlyArray<Pick<Dot, 'lat' | 'lon'>>): [number, number, number, number] | null {
  if (!dots.length) return null
  let w = 180, s = 90, e = -180, n = -90
  for (const d of dots) { w = Math.min(w, d.lon); e = Math.max(e, d.lon); s = Math.min(s, d.lat); n = Math.max(n, d.lat) }
  return [w, s, e, n]
}
