#!/usr/bin/env node
// ─── openskidata-snapshot ─────────────────────────────────────────────────────
// One download of the Grandvalira ski area from OpenStreetMap (the same data
// OpenSkiMap / OpenSkiData publish), cut to a box around the resort and written
// as three small static GeoJSON files the browser reads with no server:
//
//   public/models/ski/grandvalira-runs.geojson    downhill pistes (LineString)
//   public/models/ski/grandvalira-lifts.geojson   aerialways (LineString, vertices = stations + pylons)
//   public/models/ski/grandvalira-peaks.geojson   natural=peak with an elevation (Point)
//
// The global OpenSkiData exports (tiles.openskimap.org/geojson/{runs,lifts}.geojson)
// are hundreds of MB for one resort, so the snapshot asks Overpass for the box
// only. Run by hand, at most once a day (fair use):
//
//   node scripts/ski/openskidata-snapshot.mjs
//
// Licence: © OpenStreetMap contributors, ODbL 1.0. Credit OpenSkiMap too when
// shown next to its maps. Properties are normalised to a flat, small set
// (id, name, kind, difficulty, ref, grooming, ele) so the layer styles on one field.

import { writeFile, mkdir } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const OUT = resolve(ROOT, 'public/models/ski')
/** [south, west, north, east] — Overpass order. Grandvalira: Pas de la Casa → Encamp. */
const BBOX = [42.48, 1.55, 42.6, 1.8]
const ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
]
const USER_AGENT = 'ifc-viewer-online-build'

const QUERY = `[out:json][timeout:120];
(
  way["piste:type"="downhill"](${BBOX.join(',')});
  way["aerialway"]["aerialway"!~"pylon|station|goods"](${BBOX.join(',')});
  node["natural"="peak"]["ele"](${BBOX.join(',')});
);
out tags geom;`

async function overpass() {
  let last
  // Public instances are often busy: three rounds over the mirrors, spaced out.
  for (let round = 0; round < 3; round++) for (const url of ENDPOINTS) {
    if (round > 0) await new Promise((r) => setTimeout(r, 5000 * round))
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'User-Agent': USER_AGENT, 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'data=' + encodeURIComponent(QUERY),
      })
      if (!res.ok) throw new Error(`${url} answered ${res.status}`)
      const text = await res.text()
      if (!text.trimStart().startsWith('{')) throw new Error(`${url}: ${text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 600)}`)
      return JSON.parse(text)
    } catch (e) { last = e; console.warn(String(e)) }
  }
  throw last
}

const round = (n) => Math.round(n * 1e6) / 1e6
const parseEle = (v) => {
  const n = parseFloat(String(v ?? '').replace(',', '.'))
  return Number.isFinite(n) ? n : null
}

function line(el) {
  return { type: 'LineString', coordinates: el.geometry.map((p) => [round(p.lon), round(p.lat)]) }
}

function toCollections(json) {
  const runs = []; const lifts = []; const peaks = []
  for (const el of json.elements ?? []) {
    const t = el.tags ?? {}
    if (el.type === 'way' && t['piste:type'] === 'downhill' && el.geometry?.length >= 2) {
      runs.push({ type: 'Feature', id: `way/${el.id}`, geometry: line(el), properties: {
        id: `way/${el.id}`, name: t['piste:name'] ?? t.name ?? null, kind: 'run',
        difficulty: t['piste:difficulty'] ?? 'unknown', ref: t['piste:ref'] ?? t.ref ?? null,
        grooming: t['piste:grooming'] ?? null,
      } })
    } else if (el.type === 'way' && t.aerialway && el.geometry?.length >= 2) {
      lifts.push({ type: 'Feature', id: `way/${el.id}`, geometry: line(el), properties: {
        id: `way/${el.id}`, name: t.name ?? null, kind: t.aerialway, ref: t.ref ?? null,
        capacity: parseEle(t['aerialway:capacity']), occupancy: parseEle(t['aerialway:occupancy']),
      } })
    } else if (el.type === 'node' && t.natural === 'peak') {
      const ele = parseEle(t.ele)
      if (ele === null) continue
      peaks.push({ type: 'Feature', id: `node/${el.id}`, geometry: { type: 'Point', coordinates: [round(el.lon), round(el.lat)] }, properties: {
        id: `node/${el.id}`, name: t.name ?? null, kind: 'peak', ele,
      } })
    }
  }
  const byId = (a, b) => a.id.localeCompare(b.id)
  return { runs: runs.sort(byId), lifts: lifts.sort(byId), peaks: peaks.sort(byId) }
}

const ATTRIBUTION = '© OpenStreetMap contributors (ODbL 1.0), via OpenSkiMap / OpenSkiData'

async function main() {
  const json = await overpass()
  const c = toCollections(json)
  await mkdir(OUT, { recursive: true })
  const stamp = new Date().toISOString().slice(0, 10)
  for (const [name, features] of Object.entries(c)) {
    const fc = { type: 'FeatureCollection', name: `grandvalira-${name}`, attribution: ATTRIBUTION, license: 'ODbL-1.0', snapshot: stamp, bbox: [BBOX[1], BBOX[0], BBOX[3], BBOX[2]], features }
    const file = resolve(OUT, `grandvalira-${name}.geojson`)
    await writeFile(file, JSON.stringify(fc) + '\n')
    console.log(`${file}: ${features.length} features`)
  }
}

main().catch((e) => { console.error(e); process.exit(1) })
