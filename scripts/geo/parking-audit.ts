// Every mapped way into a car park in a saved Overpass reply, beside what the map
// makes of it: a ramp, a door or nothing, and what is wrong with that.
//
//   node_modules/.bin/esbuild scripts/geo/parking-audit.ts --bundle --platform=node --format=esm \
//     --define:import.meta.env.DEV=false --outfile=audit.mjs && node audit.mjs <osm dir> <box,box> [--rows]
//
// On flat ground, so that every fault is one of the plan and not of the relief.
import { readFileSync } from 'node:fs'
import { parseOsmFeatures } from '../../src/lib/geo/osm-features'
import { buildWaterMask, solveSceneVertical, type LayerMeshOptions } from '../../src/lib/geo/osm-scene'
import { sceneEarthworks } from '../../src/lib/geo/street-earthworks'
import { latLonToNormalized } from '../../src/lib/geo/geo-math'

type V = { x: number; y: number }
type LL = { lat: number; lon: number }
interface El { type: string; id: number; lat?: number; lon?: number; tags?: Record<string, string>; geometry?: Array<LL | null>; members?: Array<{ role?: string; geometry?: Array<LL | null> }> }

const inside = (p: V, r: ReadonlyArray<V>): boolean => {
  let hit = false
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const a = r[i], b = r[j]
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) hit = !hit
  }
  return hit
}
const segDist = (p: V, a: V, b: V): number => {
  const dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l)) : 0
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t)
}
const lineDist = (p: V, r: ReadonlyArray<V>): number => {
  let d = Infinity
  for (let i = 1; i < r.length; i++) d = Math.min(d, segDist(p, r[i - 1], r[i]))
  return d
}

const [dir, boxes, ...rest] = process.argv.slice(2)
const rows = rest.includes('--rows')
const sum = new Map<string, number>()
const count = (k: string): void => void sum.set(k, (sum.get(k) ?? 0) + 1)
for (const box of boxes.split(',')) {
  const json = JSON.parse(readFileSync(`${dir}/${box}.json`, 'utf8')) as { elements: El[] }
  const seen = new Set<string>()
  const els = json.elements.filter((e) => { const k = e.type + e.id; if (seen.has(k)) return false; seen.add(k); return true })
  const o = els.find((e) => e.type === 'node' && e.lat !== undefined) as LL
  const n0 = latLonToNormalized(o.lat, o.lon), mToN = 1 / 40_075_016.686 / Math.cos((o.lat * Math.PI) / 180)
  const L = (p: LL): V => { const n = latLonToNormalized(p.lat, p.lon); return { x: (n.nx - n0.nx) / mToN, y: (n.ny - n0.ny) / mToN } }
  const features = parseOsmFeatures(json)
  const opts = { anchorLat: o.lat, anchorLon: o.lon, focusN: { nx: n0.nx, ny: n0.ny }, sampleGroundM: null, groundGrid: null, anchorElevationM: 0, exaggeration: 1, quality: 'detailed' } as unknown as LayerMeshOptions
  const mask = buildWaterMask(features, { mToN })
  const vertical = solveSceneVertical(features, opts, mask)
  if (vertical) opts.vertical = vertical
  const works = vertical ? sceneEarthworks(features, opts, 'road') : null
  const buildings = features.filter((f) => f.kind === 'building' && f.ring && !f.isBuildingPart && f.height.minHeightM < 2).map((f) => ({ id: f.id, r: f.ring!.map(L), t: f.style }))
  const near = (p: V, d: number) => buildings.filter((b) => b.r.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 120) && (inside(p, b.r) || lineDist(p, b.r) < d))
  const parks = new Map(features.filter((f) => f.vertical?.carPark).map((f) => [f.id, f]))
  const roads = features.filter((f) => f.kind === 'road' && f.ring && f.widthM && !f.style.crossing && !f.style.accessKind && f.vertical?.structure !== 'tunnel' && f.vertical?.structure !== 'bridge')
    .map((f) => ({ f, r: f.ring!.map(L) }))
  const doors = features.filter((f) => f.style.furniture === 'garage_door' && !f.style.garageDoor?.passageM).map((f) => ({ f, at: L(f.point!) }))
  const portals = (works?.portals ?? []).filter((p) => parks.has(p.wayId))
  const entrances = els.filter((e) => e.type === 'node' && e.tags?.amenity === 'parking_entrance')
  const ways = els.filter((e) => e.type === 'way' && e.tags?.highway && e.geometry)
  const usedPortal = new Set<unknown>(), usedDoor = new Set<unknown>()

  const say = (id: string, p: V | null, what: string, more: string): void => { count(what); if (rows) console.log(`${box}\t${id}\t${what}\t${p ? `${p.x.toFixed(0)},${p.y.toFixed(0)}` : ''}\t${more}${/cuts/.test(what) ? ' || ' + [...why].slice(0, 2).join(' | ') : ''}`) }

  const why = new Set<string>()
  // What is wrong with an open ramp, over every metre of its cut.
  const rampFaults = (q: (typeof portals)[number]): string[] => {
    why.clear(); const out = new Set<string>(), chain = new Set<string>(), w = works!
    let at: V = q.at, top = Infinity, steep = 0, long = 0
    for (let hop = 0; hop < 8; hop++) {
      const next = w.ways.find((o) => !chain.has(o.id) && (w.openOn.get(o.id) ?? []).some(([a, b]) => [a, b].some((s) => { const c = on(o, s); return Math.hypot(c.x - at.x, c.y - at.y) < 0.7 })))
      if (!next) break
      chain.add(next.id)
      for (const [a, b] of w.openOn.get(next.id) ?? []) {
        for (let s = a; s <= b; s += 1) {
          const c = on(next, s), d = on(next, Math.min(b, s + 1))
          steep = Math.max(steep, Math.abs(d.e - c.e))
          const ux = -(d.y - c.y), uy = d.x - c.x, l = Math.hypot(ux, uy) || 1
          for (const k of [-1, 0, 1]) {
            const p = { x: c.x + (ux / l) * k * (next.halfWidthM + 0.1), y: c.y + (uy / l) * k * (next.halfWidthM + 0.1) }
            if (c.g - c.e > 0.4 && buildings.some((h) => inside(p, h.r) && !h.t.openCanopy)) out.add(k ? 'ramp grazes a building' : 'ramp through a building')
            if (c.g - c.e > 0.5) for (const r of roads) if (!chain.has(r.f.id) && r.f.id !== next.id && lineDist(p, r.r) < r.f.widthM! / 2 - 0.3) {
              if (parks.has(r.f.id)) continue
              { out.add(r.f.style.roadClass === 'vehicular' ? `ramp cuts a street` : 'ramp cuts a footway'); why.add(`${r.f.id}:${r.f.style.highway}:${r.f.vertical?.structure} depth ${(c.g - c.e).toFixed(1)} at s ${s.toFixed(0)} of ${next.id} [${a.toFixed(0)}-${b.toFixed(0)}] k${k}`) }
            }
          }
        }
        long += b - a
        const e0 = on(next, a), e1 = on(next, b)
        const far = Math.hypot(e0.x - at.x, e0.y - at.y) < 0.7 ? e1 : e0
        at = far; top = far.g - far.e
        break
      }
    }
    if (!chain.size) out.add('mouth with no ramp')
    if (top > 0.5 && Number.isFinite(top)) out.add('ramp ends below the street')
    if (steep > 0.225) out.add('too steep')
    if (long > 45) out.add('ramp over 45 m')
    if (q.groundM - q.bedM < 1.7) out.add('mouth too shallow')
    if (buildings.some((h) => inside(q.at, h.r))) out.add('mouth inside a building')
    if (out.size) why.add(`run ${long.toFixed(1)} depth ${(q.groundM - q.bedM).toFixed(2)} steep ${steep.toFixed(2)}`)
    return [...out]
  }
  const on = (o: NonNullable<typeof works>['ways'][number], s: number): V & { e: number; g: number } => {
    let i = 0
    while (i < o.stationM.length - 2 && o.stationM[i + 1] < s) i++
    const t = Math.max(0, Math.min(1, (s - o.stationM[i]) / (o.stationM[i + 1] - o.stationM[i] || 1))), a = o.points[i], b = o.points[i + 1]
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, e: o.elevationM[i] + (o.elevationM[i + 1] - o.elevationM[i]) * t, g: o.groundM[i] + (o.groundM[i + 1] - o.groundM[i]) * t }
  }
  const tags = (t: Record<string, string>): string => Object.entries(t).filter(([k]) => /^(parking|access|layer|level|tunnel|covered|indoor|maxheight|service|location|foot|motor|barrier|oneway|name|building|entrance)/.test(k)).map(([k, v]) => `${k}=${v}`).join(' ')

  for (const e of entrances) {
    const p = L(e as LL), t = e.tags!
    const joinedIds = ways.filter((w) => w.geometry!.some((g) => g && g.lat === e.lat && g.lon === e.lon)).map((w) => String(w.id))
    const free = portals.filter((x) => !usedPortal.has(x) && Math.hypot(x.at.x - p.x, x.at.y - p.y) < 20)
    const q = free.find((x) => x.wayId.includes(String(e.id)) || joinedIds.some((i) => x.wayId.includes(i))) ?? free.filter((x) => Math.hypot(x.at.x - p.x, x.at.y - p.y) < 3)[0]
    const d = doors.filter((x) => !usedDoor.has(x) && Math.hypot(x.at.x - p.x, x.at.y - p.y) < 45 && (x.f.id.includes(String(e.id)) || Math.hypot(x.at.x - p.x, x.at.y - p.y) < 4))[0]
    const key = `${(e.lat!).toFixed(7)},${(e.lon!).toFixed(7)}`
    const joined = ways.filter((w) => w.geometry!.some((g) => g && `${g.lat.toFixed(7)},${g.lon.toFixed(7)}` === key))
    const info = `[${tags(t)}] on ${joined.map((w) => `${w.id}{highway=${w.tags!.highway} ${tags(w.tags!)}}`).join(' ') || 'no way'}`
    if (q) { usedPortal.add(q); const f = rampFaults(q); say(`n${e.id}`, p, f.length ? f.join(' + ') : 'ramp ok', info) }
    else if (d) { usedDoor.add(d); say(`n${e.id}`, p, (d.f.style.garageDoor?.form ?? 'door') as string, info) }
    else {
      const b = near(p, 0.01), wall = Math.min(...buildings.map((h) => lineDist(p, h.r)), 999)
      const kind = t.access === 'foot' || t.motor_vehicle === 'no' || (joined.length > 0 && joined.every((w) => /steps|footway|path|corridor|pedestrian/.test(w.tags!.highway))) ? 'for people' : joined.length && joined.every((w) => (w.tags!.tunnel ?? 'no') !== 'no' || w.tags!.indoor === 'yes' || (w.tags!.layer ?? '').startsWith('-')) ? 'under the ground' : (t.parking && t.parking !== 'underground' && t.parking !== 'multi-storey') ? `other (${t.parking})`
        : !joined.length ? (wall < 12 ? 'nothing: no way, wall at hand' : 'nothing: no way, no wall') : b.length ? 'nothing: inside a building' : 'nothing: way at hand'
      say(`n${e.id}`, p, kind, `${info} wall ${wall.toFixed(1)} long ${joined.map((w) => { const g = w.geometry!.filter((x): x is LL => !!x).map(L); return g.reduce((s, q, i) => s + (i ? Math.hypot(q.x - g[i - 1].x, q.y - g[i - 1].y) : 0), 0).toFixed(0) }).join('/')}`)
    }
  }
  for (const q of portals) if (!usedPortal.has(q)) { const f = rampFaults(q); say(q.wayId, q.at, `way: ${f.length ? f.join(' + ') : 'ramp ok'}`, tags(els.find((x) => `w${x.id}` === q.wayId || `${x.id}` === q.wayId || q.wayId.endsWith(`${x.id}`))?.tags ?? {})) }
  for (const d of doors) if (!usedDoor.has(d)) say(d.f.id, d.at, `way: ${d.f.style.garageDoor?.form ?? 'door'}`, '')
}
console.log([...sum].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${String(v).padStart(5)}  ${k}`).join('\n'))
