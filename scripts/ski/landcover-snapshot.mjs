#!/usr/bin/env node
// ─── landcover-snapshot ───────────────────────────────────────────────────────
// Step 1 of 2 for the Grandvalira vegetation / ground layer: one Overpass
// download of the land-cover polygons in the resort box (woods, forest, scrub,
// heath, grassland, bare rock, scree), written as a raw GeoJSON to a local
// cache. Step 2 (landcover.py) burns it together with ESA WorldCover 2021 into
// the compact class raster the browser reads:
//
//   node scripts/ski/landcover-snapshot.mjs            → scripts/ski/.cache/grandvalira-landcover-osm.geojson
//   python scripts/ski/landcover.py                    → public/models/ski/grandvalira-landcover.{png,json}
//                                                        public/models/ski/grandvalira-s2-2016.jpg
//
// Run by hand, at most once a day (Overpass fair use). Licence: © OpenStreetMap
// contributors, ODbL 1.0. Multipolygon relations are flattened to their outer
// rings minus inner rings (holes kept as separate rings with role "inner").

import { writeFile, mkdir } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const OUT = resolve(ROOT, 'scripts/ski/.cache/grandvalira-landcover-osm.geojson')
/** [south, west, north, east] — Overpass order; same box as the runs/lifts snapshot. */
const BBOX = [42.48, 1.55, 42.6, 1.8]
const ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
]
const USER_AGENT = 'ifc-viewer-online-build'

const B = BBOX.join(',')
const QUERY = `[out:json][timeout:180];
(
  wr["natural"~"^(wood|scrub|heath|grassland|bare_rock|scree)$"](${B});
  wr["landuse"="forest"](${B});
);
out tags geom;`

async function overpass() {
  let last
  for (let round = 0; round < 4; round++) for (const url of ENDPOINTS) {
    if (round > 0) await new Promise((r) => setTimeout(r, 5000 * 2 ** (round - 1)))
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'User-Agent': USER_AGENT, 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'data=' + encodeURIComponent(QUERY),
      })
      if (!res.ok) throw new Error(`${url} answered ${res.status}`)
      const text = await res.text()
      if (!text.trimStart().startsWith('{')) throw new Error(`${url}: ${text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 400)}`)
      return JSON.parse(text)
    } catch (e) { last = e; console.warn(String(e)) }
  }
  throw last
}

/** One land-cover code per feature; landcover.py maps these to raster values. */
function coverOf(t) {
  if (t.landuse === 'forest' || t.natural === 'wood') return 'wood'
  return t.natural
}

const round = (n) => Math.round(n * 1e6) / 1e6
const ring = (geom) => geom.map((p) => [round(p.lon), round(p.lat)])

function toFeatures(json) {
  const out = []
  for (const el of json.elements ?? []) {
    const t = el.tags ?? {}
    const cover = coverOf(t)
    if (!cover) continue
    const props = { id: `${el.type}/${el.id}`, cover, leaf_type: t.leaf_type ?? null }
    if (el.type === 'way' && el.geometry?.length >= 4) {
      out.push({ type: 'Feature', id: props.id, properties: props, geometry: { type: 'Polygon', coordinates: [ring(el.geometry)] } })
    } else if (el.type === 'relation') {
      // Members come as open ways; landcover.py rasterises outers with even-odd
      // fill, so ring order does not matter as long as each way is closed by the
      // chain. Keep each member way as a line and let the rasteriser join them.
      const outer = []; const inner = []
      for (const m of el.members ?? []) {
        if (m.type !== 'way' || !m.geometry?.length) continue
        ;(m.role === 'inner' ? inner : outer).push(ring(m.geometry))
      }
      if (outer.length) out.push({ type: 'Feature', id: props.id, properties: { ...props, rel: true }, geometry: { type: 'MultiLineString', coordinates: outer, inner } })
    }
  }
  return out.sort((a, b) => a.id.localeCompare(b.id))
}

async function main() {
  const json = await overpass()
  const features = toFeatures(json)
  await mkdir(dirname(OUT), { recursive: true })
  const fc = { type: 'FeatureCollection', attribution: '© OpenStreetMap contributors (ODbL 1.0)', license: 'ODbL-1.0', snapshot: new Date().toISOString().slice(0, 10), bbox: [BBOX[1], BBOX[0], BBOX[3], BBOX[2]], features }
  await writeFile(OUT, JSON.stringify(fc) + '\n')
  const n = {}
  for (const f of features) n[f.properties.cover] = (n[f.properties.cover] ?? 0) + 1
  console.log(`${OUT}: ${features.length} features`, n)
}

main().catch((e) => { console.error(e); process.exit(1) })
