#!/usr/bin/env node
// ─── openskidata-snapshot ─────────────────────────────────────────────────────
// One download of the Grandvalira ski area from OpenStreetMap (the same data
// OpenSkiMap / OpenSkiData publish), cut to a box around the resort and written
// as small static GeoJSON files the browser reads with no server:
//
//   public/models/ski/grandvalira-runs.geojson      downhill pistes (ways + relation-only runs)
//   public/models/ski/grandvalira-offpiste.geojson  skitour / nordic / sled / snow_park / freeride
//   public/models/ski/grandvalira-lifts.geojson     aerialways (vertices = stations + pylons) + attributes
//   public/models/ski/grandvalira-stations.geojson  aerialway stations (Point) + building footprints (Polygon)
//   public/models/ski/grandvalira-pois.geojson      mountain restaurants, huts, ski schools, rentals,
//                                                   parkings, lakes (Polygon) and snow cannons
//   public/models/ski/grandvalira-peaks.geojson     natural=peak with an elevation (Point)
//
// The global OpenSkiData exports are hundreds of MB for one resort, so the
// snapshot asks Overpass for the box only. Run by hand, at most once a day:
//
//   node scripts/ski/openskidata-snapshot.mjs
//   node scripts/ski/openskidata-snapshot.mjs --pois-only   (re-filter mountain food only)
//
// Licence: © OpenStreetMap contributors, ODbL 1.0. Properties are normalised to
// a flat, small set so the layers style on one field.

import { writeFile, mkdir } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { closed, coords, isMountainFood, landuseAreas, rings, round } from './osm-geom.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const OUT = resolve(ROOT, 'public/models/ski')
/** [south, west, north, east] — Overpass order. Grandvalira: Pas de la Casa → Encamp. */
const BBOX = [42.48, 1.55, 42.6, 1.8]
const ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
]
const USER_AGENT = 'ifc-viewer-online-build'
const B = BBOX.join(',')

const QUERY = `[out:json][timeout:180];
(
  way["piste:type"](${B});
  relation["route"="piste"](${B});
  relation["piste:type"](${B});
  way["aerialway"](${B});
  node["aerialway"~"^(station|pylon)$"](${B});
  node["natural"="peak"]["ele"](${B});
  nw["amenity"~"^(restaurant|cafe|bar|fast_food|ski_school|ski_rental|parking)$"](${B});
  nw["shop"="ski"](${B});
  nw["tourism"="alpine_hut"](${B});
  nwr["leisure"="snow_park"](${B});
  wr["natural"="water"](${B});
  node["man_made"="snow_cannon"](${B});
  wr["landuse"~"^(winter_sports|residential)$"](${B});
)->.all;
node.all["aerialway"="station"]->.st;
way(around.st:45)["building"]->.stb;
(.all; .stb;);
out tags geom;`

/** Ski-area and village polygons only (used by --pois-only to re-filter an existing snapshot). */
const AREAS_QUERY = `[out:json][timeout:120];
wr["landuse"~"^(winter_sports|residential)$"](${B});
out tags geom;`

async function overpass(query = QUERY) {
  let last
  // Public instances are often at capacity: several rounds over the mirrors with a growing pause.
  for (let round = 0; round < 6; round++) for (const url of ENDPOINTS) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'User-Agent': USER_AGENT, 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'data=' + encodeURIComponent(query),
      })
      if (!res.ok) throw new Error(`${url} answered ${res.status}`)
      const text = await res.text()
      if (!text.trimStart().startsWith('{')) throw new Error(`${url}: ${text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 300)}`)
      const json = JSON.parse(text)
      if (json.remark && /error|timed out/i.test(json.remark)) throw new Error(`${url}: ${json.remark}`)
      return json
    } catch (e) {
      last = e; console.warn(String(e))
      await new Promise((r) => setTimeout(r, 10_000 * (round + 1)))
    }
  }
  throw last
}

const num = (v) => {
  const n = parseFloat(String(v ?? '').replace(',', '.'))
  return Number.isFinite(n) ? n : null
}
const yes = (v) => (v === 'yes' ? true : v === 'no' ? false : null)
/** OSM duration "8", "8:30", "PT8M" → minutes. */
const minutes = (v) => {
  if (v == null) return null
  const s = String(v)
  const iso = /^PT(?:(\d+)H)?(?:(\d+)M)?/i.exec(s)
  if (iso && (iso[1] || iso[2])) return (+(iso[1] ?? 0)) * 60 + (+(iso[2] ?? 0))
  const hm = /^(\d+):(\d{1,2})$/.exec(s)
  if (hm) return +hm[1] + +hm[2] / 60
  return num(s)
}


function centroid(c) {
  let x = 0; let y = 0
  for (const p of c) { x += p[0]; y += p[1] }
  return [round(x / c.length), round(y / c.length)]
}

function distM(a, b) {
  const kx = 111_320 * Math.cos(((a[1] + b[1]) / 2) * Math.PI / 180)
  return Math.hypot((a[0] - b[0]) * kx, (a[1] - b[1]) * 110_574)
}

/** Point → nearest vertex of a set of lines, metres (lines are densely noded at resort scale). */
function nearM(p, lines) {
  let best = Infinity
  for (const l of lines) for (const q of l) { const d = distM(p, q); if (d < best) best = d }
  return best
}

function pisteKind(t) {
  const type = t['piste:type']
  const diff = t['piste:difficulty']
  if (type === 'downhill' && (diff === 'freeride' || diff === 'extreme' || t['piste:grooming'] === 'backcountry')) return 'freeride'
  if (type === 'downhill') return 'downhill'
  if (type === 'sleigh') return 'sled'
  if (['skitour', 'nordic', 'sled', 'snow_park'].includes(type)) return type
  return null
}

function toCollections(json) {
  const els = json.elements ?? []
  const runs = []; const off = []; const lifts = []; const stations = []; const pois = []; const peaks = []
  const wayIdsInRuns = new Set()
  const pylons = []
  const areas = landuseAreas(els)

  for (const el of els) {
    const t = el.tags ?? {}
    if (el.type === 'way' && t['piste:type'] && el.geometry?.length >= 2) {
      const kind = pisteKind(t)
      if (!kind) continue
      wayIdsInRuns.add(el.id)
      const c = coords(el.geometry)
      const base = {
        id: `way/${el.id}`, name: t['piste:name'] ?? t.name ?? null,
        difficulty: t['piste:difficulty'] ?? 'unknown', ref: t['piste:ref'] ?? t.ref ?? null,
        grooming: t['piste:grooming'] ?? null,
      }
      const area = closed(c) && (t.area === 'yes' || kind === 'snow_park')
      const geometry = area ? { type: 'Polygon', coordinates: [c] } : { type: 'LineString', coordinates: c }
      // Downhill areas (area=yes, the piste's mapped width) stay in the runs file as polygons.
      if (kind === 'downhill') runs.push({ type: 'Feature', id: base.id, geometry, properties: { ...base, kind: area ? 'run_area' : 'run' } })
      else if (kind !== 'downhill') off.push({ type: 'Feature', id: base.id, geometry, properties: { ...base, kind } })
    }
  }

  for (const el of els) {
    const t = el.tags ?? {}
    if (el.type === 'relation' && (t.route === 'piste' || t['piste:type'])) {
      const kind = pisteKind({ ...t, 'piste:type': t['piste:type'] ?? 'downhill' })
      // Members already drawn as tagged ways are skipped: only relation-only runs are added.
      const parts = (el.members ?? []).filter((m) => m.type === 'way' && m.geometry?.length >= 2 && !wayIdsInRuns.has(m.ref)).map((m) => coords(m.geometry))
      if (!parts.length || !kind || kind === 'snow_park') continue
      for (const m of el.members ?? []) if (m.type === 'way') wayIdsInRuns.add(m.ref)
      const props = {
        id: `relation/${el.id}`, name: t['piste:name'] ?? t.name ?? null,
        difficulty: t['piste:difficulty'] ?? 'unknown', ref: t['piste:ref'] ?? t.ref ?? null, grooming: t['piste:grooming'] ?? null,
      }
      const f = { type: 'Feature', id: props.id, geometry: { type: 'MultiLineString', coordinates: parts }, properties: { ...props, kind: kind === 'downhill' ? 'run' : kind } }
      ;(kind === 'downhill' ? runs : off).push(f)
    } else if (el.type === 'relation' && t.leisure === 'snow_park') {
      for (const r of rings((el.members ?? []).filter((m) => m.role !== 'inner' && m.geometry).map((m) => coords(m.geometry)))) {
        off.push({ type: 'Feature', id: `relation/${el.id}`, geometry: { type: 'Polygon', coordinates: [r] }, properties: { id: `relation/${el.id}`, name: t.name ?? null, kind: 'snow_park' } })
      }
    } else if (el.type === 'way' && t.leisure === 'snow_park' && !t['piste:type'] && el.geometry?.length >= 4) {
      const c = coords(el.geometry)
      off.push({ type: 'Feature', id: `way/${el.id}`, geometry: closed(c) ? { type: 'Polygon', coordinates: [c] } : { type: 'LineString', coordinates: c }, properties: { id: `way/${el.id}`, name: t.name ?? null, kind: 'snow_park' } })
    } else if (el.type === 'node' && t.aerialway === 'pylon') {
      pylons.push([round(el.lon), round(el.lat)])
    }
  }

  const liftLines = []
  const stationIds = new Set()
  for (const el of els) {
    const t = el.tags ?? {}
    if (el.type === 'way' && t.aerialway && !['pylon', 'station', 'goods', 'zip_line'].includes(t.aerialway) && el.geometry?.length >= 2) {
      const c = coords(el.geometry)
      liftLines.push(c)
      // Indices of the vertices that are mapped pylons (the other inner vertices are bends).
      const py = []
      for (let i = 1; i < c.length - 1; i++) if (pylons.some((p) => distM(p, c[i]) < 2)) py.push(i)
      lifts.push({ type: 'Feature', id: `way/${el.id}`, geometry: { type: 'LineString', coordinates: c }, properties: {
        id: `way/${el.id}`, name: t.name ?? null, kind: t.aerialway, ref: t.ref ?? null,
        capacity: num(t['aerialway:capacity']), occupancy: num(t['aerialway:occupancy']),
        bubble: yes(t['aerialway:bubble']), heating: yes(t['aerialway:heating']),
        durationMin: minutes(t['aerialway:duration']), pylons: py,
      } })
    } else if (el.type === 'way' && t.aerialway === 'station' && el.geometry?.length >= 4) {
      const c = coords(el.geometry)
      if (closed(c)) {
        stationIds.add(`way/${el.id}`)
        stations.push({ type: 'Feature', id: `way/${el.id}`, geometry: { type: 'Polygon', coordinates: [c] }, properties: { id: `way/${el.id}`, name: t.name ?? null, kind: 'station_building', levels: num(t['building:levels']), height: num(t.height) } })
      }
    }
  }

  const runLines = runs.concat(off).flatMap((f) => (f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates))
  const near = (p, m) => nearM(p, runLines) <= m || nearM(p, liftLines) <= m

  for (const el of els) {
    const t = el.tags ?? {}
    if (el.type === 'node' && t.aerialway === 'station') {
      stations.push({ type: 'Feature', id: `node/${el.id}`, geometry: { type: 'Point', coordinates: [round(el.lon), round(el.lat)] }, properties: { id: `node/${el.id}`, name: t.name ?? null, kind: 'station', ele: num(t.ele) } })
      continue
    }
    if (el.type === 'way' && t.building && !t.amenity && !t.tourism && !t.aerialway && el.geometry?.length >= 4) {
      const c = coords(el.geometry)
      const id = `way/${el.id}`
      if (closed(c) && !stationIds.has(id)) {
        stationIds.add(id)
        stations.push({ type: 'Feature', id, geometry: { type: 'Polygon', coordinates: [c] }, properties: { id, name: t.name ?? null, kind: 'station_building', levels: num(t['building:levels']), height: num(t.height) } })
      }
      continue
    }
    if (el.type === 'node' && t.natural === 'peak') {
      const ele = num(t.ele)
      if (ele === null) continue
      peaks.push({ type: 'Feature', id: `node/${el.id}`, geometry: { type: 'Point', coordinates: [round(el.lon), round(el.lat)] }, properties: { id: `node/${el.id}`, name: t.name ?? null, kind: 'peak', ele } })
      continue
    }
    if (el.type === 'node' && t.man_made === 'snow_cannon') {
      pois.push({ type: 'Feature', id: `node/${el.id}`, geometry: { type: 'Point', coordinates: [round(el.lon), round(el.lat)] }, properties: { id: `node/${el.id}`, name: null, kind: 'snow_cannon' } })
      continue
    }
    if (t.natural === 'water' && (el.type === 'way' || el.type === 'relation')) {
      // Lakes (Estanys) only: rivers mapped as water areas and tiny ponds are dropped.
      if (t.water && !['lake', 'reservoir', 'pond'].includes(t.water)) continue
      const rs = el.type === 'way' ? [coords(el.geometry ?? [])].filter(closed)
        : rings((el.members ?? []).filter((m) => m.role !== 'inner' && m.geometry).map((m) => coords(m.geometry)))
      for (const r of rs) {
        if (r.length < 6) continue
        pois.push({ type: 'Feature', id: `${el.type}/${el.id}`, geometry: { type: 'Polygon', coordinates: [r] }, properties: { id: `${el.type}/${el.id}`, name: t.name ?? null, kind: 'lake', ele: num(t.ele) } })
      }
      continue
    }
    const kind = t.tourism === 'alpine_hut' ? 'alpine_hut'
      : t.amenity === 'restaurant' || t.amenity === 'fast_food' ? 'restaurant'
        : t.amenity === 'cafe' || t.amenity === 'bar' ? 'cafe'
          : t.amenity === 'ski_school' ? 'ski_school'
            : t.amenity === 'ski_rental' || t.shop === 'ski' ? 'ski_rental'
              : t.amenity === 'parking' ? 'parking' : null
    if (!kind) continue
    let point; let footprint = null
    if (el.type === 'node') point = [round(el.lon), round(el.lat)]
    else if (el.type === 'way' && el.geometry?.length >= 3) {
      const c = coords(el.geometry)
      if (closed(c)) { footprint = c; point = centroid(c.slice(0, -1)) } else point = centroid(c)
    } else continue
    // Inside the ski area: next to a piste or a lift (village bars and car parks away from the slopes are dropped).
    const reach = kind === 'parking' ? 250 : kind === 'alpine_hut' ? 1500 : 120
    if (!near(point, reach)) continue
    if ((kind === 'restaurant' || kind === 'cafe') && !isMountainFood(point, num(t.ele), areas)) continue
    if (kind === 'parking' && t.access && ['private', 'no'].includes(t.access)) continue
    pois.push({ type: 'Feature', id: `${el.type}/${el.id}`, geometry: footprint ? { type: 'Polygon', coordinates: [footprint] } : { type: 'Point', coordinates: point }, properties: {
      id: `${el.type}/${el.id}`, name: t.name ?? null, kind, ele: num(t.ele), at: point,
      levels: num(t['building:levels']),
    } })
  }

  const byId = (a, b) => a.id.localeCompare(b.id)
  return {
    runs: runs.sort(byId), offpiste: off.sort(byId), lifts: lifts.sort(byId),
    stations: stations.sort(byId), pois: pois.sort(byId), peaks: peaks.sort(byId),
  }
}

const ATTRIBUTION = '© OpenStreetMap contributors (ODbL 1.0), via OpenSkiMap / OpenSkiData'

/** --pois-only: re-filter the restaurants/cafés of the existing pois snapshot against fresh landuse areas. */
async function poisOnly() {
  const { readFile } = await import('node:fs/promises')
  const file = resolve(OUT, 'grandvalira-pois.geojson')
  const fc = JSON.parse(await readFile(file, 'utf8'))
  const areas = landuseAreas((await overpass(AREAS_QUERY)).elements ?? [])
  const before = fc.features.length
  fc.features = fc.features.filter((f) => {
    const k = f.properties.kind
    if (k !== 'restaurant' && k !== 'cafe') return true
    const at = f.properties.at ?? f.geometry.coordinates
    return isMountainFood(at, f.properties.ele ?? null, areas)
  })
  await writeFile(file, JSON.stringify(fc) + '\n')
  console.log(`areas: ${areas.ski.length} ski, ${areas.village.length} village; pois ${before} -> ${fc.features.length}`)
}

async function main() {
  if (process.argv[2] === '--pois-only') return poisOnly()
  const cached = process.argv[2]
  const json = cached ? JSON.parse(await (await import('node:fs/promises')).readFile(cached, 'utf8')) : await overpass()
  // SKI_RAW=<file> keeps the raw Overpass answer, to rebuild offline with `node … <file>`.
  if (process.env.SKI_RAW && !cached) await writeFile(process.env.SKI_RAW, JSON.stringify(json))
  const c = toCollections(json)
  await mkdir(OUT, { recursive: true })
  const stamp = new Date().toISOString().slice(0, 10)
  let total = 0
  for (const [name, features] of Object.entries(c)) {
    const fc = { type: 'FeatureCollection', name: `grandvalira-${name}`, attribution: ATTRIBUTION, license: 'ODbL-1.0', snapshot: stamp, bbox: [BBOX[1], BBOX[0], BBOX[3], BBOX[2]], features }
    const file = resolve(OUT, `grandvalira-${name}.geojson`)
    const text = JSON.stringify(fc) + '\n'
    total += text.length
    await writeFile(file, text)
    const counts = {}
    for (const f of features) counts[f.properties.kind] = (counts[f.properties.kind] ?? 0) + 1
    console.log(`${name}: ${features.length} features, ${(text.length / 1024).toFixed(0)} KB`, JSON.stringify(counts))
  }
  console.log(`total ${(total / 1024 / 1024).toFixed(2)} MB`)
}

main().catch((e) => { console.error(e); process.exit(1) })
