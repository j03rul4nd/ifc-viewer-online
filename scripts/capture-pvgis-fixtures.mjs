#!/usr/bin/env node
// ─── capture-pvgis-fixtures ───────────────────────────────────────────────────
// DEV-ONLY. Not bundled, never run by the app. Captures the offline fixtures
// the DEM horizon is validated against (ADR D-343: PVGIS has no CORS and any
// runtime PVGIS call is a paid, dark feature — the viewer never calls it).
//
//   node scripts/capture-pvgis-fixtures.mjs
//
// Writes, under src/lib/solar-analysis/__fixtures__/:
//   pvgis.json        — PVGIS printhorizon + PVcalc (flat roof, with/without
//                       horizon) per site, and for the relief sites a compact
//                       hourly seriescalc year (horizontal plane).
//   dem-horizon.json  — Terrarium DEMs around each site: 30 km at 300 m (far)
//                       and 3 km at 30 m (near), Int16 metres, delta + deflate + base64.
//
// Only coordinates are sent (public places, no personal data).
// PVGIS © European Union, 2001-2026. Terrain: Mapzen terrarium tiles via AWS
// Open Data (SRTM, USGS, ETOPO1 and others).

import { writeFileSync } from 'node:fs'
import { deflateSync, inflateSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'lib', 'solar-analysis', '__fixtures__')
const PVGIS = 'https://re.jrc.ec.europa.eu/api/v5_3'
const TERRARIUM = 'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{x}/{y}.png'
// Two grids per site: a wide coarse one for the far horizon and a fine one
// close in, where a slope a few hundred metres off decides a valley's horizon.
const GRIDS = { far: { zoom: 9, halfM: 15000, cellM: 300 }, near: { zoom: 12, halfM: 1500, cellM: 30 } }
const SERIES_YEAR = 2020

const SITES = [
  { id: 'madrid', label: 'Madrid (flat control)', lat: 40.4168, lon: -3.7038, series: true },
  { id: 'orgiva', label: 'Órgiva, Guadalfeo valley (Sierra Nevada foothill, Granada)', lat: 36.899, lon: -3.424, series: true },
  { id: 'benasque', label: 'Benasque, Ésera valley (Pyrenees)', lat: 42.605, lon: 0.523, series: true },
  { id: 'bilbao', label: 'Bilbao (Nervión valley)', lat: 43.263, lon: -2.935, series: false, near: false },
  { id: 'valencia', label: 'Valencia (coastal plain)', lat: 39.47, lon: -0.376, series: false, near: false },
]

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function getJson(url) {
  for (let i = 0; i < 6; i++) {
    try {
      const r = await fetch(url)
      if (r.ok) return r.json()
    } catch { /* connection reset: retry */ }
    await sleep(2000 * (i + 1))
  }
  throw new Error(`HTTP failed: ${url}`)
}

/** PVGIS azimuth (0 = S, 90 = W, −90 = E) → clockwise from north. */
const fromPvgisAz = (a) => ((a + 180) % 360 + 360) % 360

async function pvgisSite(s) {
  const q = `lat=${s.lat}&lon=${s.lon}&outputformat=json`
  const hz = await getJson(`${PVGIS}/printhorizon?${q}`)
  const horizon = hz.outputs.horizon_profile
    .filter((p) => p.A < 180)
    .map((p) => [Math.round(fromPvgisAz(p.A) * 10) / 10, p.H_hor])
    .sort((a, b) => a[0] - b[0])
  const pv = async (h) => {
    const d = await getJson(`${PVGIS}/PVcalc?${q}&peakpower=1&loss=14&angle=0&aspect=0&usehorizon=${h}`)
    const t = d.outputs.totals.fixed
    return { Hy: t['H(i)_y'], Ey: t.E_y }
  }
  const out = {
    id: s.id, label: s.label, lat: s.lat, lon: s.lon,
    elevationM: hz.inputs.location.elevation,
    horizon,
    pvcalc: { noHorizon: { Hy: (await pv(0)).Hy }, withHorizon: { Hy: (await pv(1)).Hy } },
  }
  if (s.series) {
    const ser = async (h) => (await getJson(`${PVGIS}/seriescalc?${q}&startyear=${SERIES_YEAR}&endyear=${SERIES_YEAR}&components=1&usehorizon=${h}`)).outputs.hourly
    const h0 = await ser(0), h1 = await ser(1)
    // Hours the sun is up; UTC "YYYYMMDD:HHMM" kept as minutes since the year's start.
    const t0 = Date.UTC(SERIES_YEAR, 0, 1)
    const t = [], gb = [], gd = [], gbH = [], gdH = []
    for (let i = 0; i < h0.length; i++) {
      if (!(h0[i].H_sun > 0)) continue
      const s0 = h0[i].time
      const ms = Date.UTC(+s0.slice(0, 4), +s0.slice(4, 6) - 1, +s0.slice(6, 8), +s0.slice(9, 11), +s0.slice(11, 13))
      t.push((ms - t0) / 60000)
      gb.push(Math.round(h0[i]['Gb(i)'])); gd.push(Math.round(h0[i]['Gd(i)']))
      gbH.push(Math.round(h1[i]['Gb(i)'])); gdH.push(Math.round(h1[i]['Gd(i)']))
    }
    // Compact: five Int16 rows (t as hour deltas, minutes since the previous
    // sample; the rest W/m²), concatenated, deflated, base64.
    const n = t.length, pack = new Int16Array(n * 5)
    for (let i = 0; i < n; i++) {
      pack[i] = i ? t[i] - t[i - 1] : t[0]
      pack[n + i] = gb[i]; pack[2 * n + i] = gd[i]; pack[3 * n + i] = gbH[i]; pack[4 * n + i] = gdH[i]
    }
    out.series = { year: SERIES_YEAR, plane: 'horizontal', n, encoding: 'int16-le rows [dt min since Jan 1 UTC, Gb, Gd, Gb with horizon, Gd with horizon] deflate base64; hours with H_sun > 0', z: deflateSync(Buffer.from(pack.buffer), { level: 9 }).toString('base64') }
  }
  return out
}

// ── Terrarium DEM, minimal PNG decoder (8-bit RGB/RGBA, non-interlaced) ──────
function decodePng(buf) {
  let p = 8, w = 0, h = 0, ct = 0
  const idat = []
  while (p < buf.length) {
    const len = buf.readUInt32BE(p), type = buf.toString('ascii', p + 4, p + 8)
    const data = buf.subarray(p + 8, p + 8 + len)
    if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); ct = data[9]; if (data[8] !== 8 || data[12] !== 0) throw new Error('png: unsupported') }
    else if (type === 'IDAT') idat.push(data)
    p += 12 + len
  }
  const bpp = ct === 6 ? 4 : 3
  const raw = inflateSync(Buffer.concat(idat))
  const out = new Uint8Array(w * h * bpp), stride = w * bpp
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], src = y * (stride + 1) + 1, dst = y * stride
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? out[dst + x - bpp] : 0
      const b = y > 0 ? out[dst - stride + x] : 0
      const c = x >= bpp && y > 0 ? out[dst - stride + x - bpp] : 0
      let v = raw[src + x]
      if (f === 1) v += a
      else if (f === 2) v += b
      else if (f === 3) v += (a + b) >> 1
      else if (f === 4) { const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c }
      out[dst + x] = v & 255
    }
  }
  return { w, h, bpp, px: out }
}

const tiles = new Map()
async function tile(ZOOM, x, y) {
  const k = `${ZOOM}/${x}/${y}`
  if (!tiles.has(k)) {
    const r = await fetch(TERRARIUM.replace('{z}', ZOOM).replace('{x}', x).replace('{y}', y))
    if (!r.ok) throw new Error(`terrarium ${k}: ${r.status}`)
    const png = decodePng(Buffer.from(await r.arrayBuffer()))
    const z = new Float32Array(256 * 256)
    for (let i = 0; i < z.length; i++) z[i] = png.px[i * png.bpp] * 256 + png.px[i * png.bpp + 1] + png.px[i * png.bpp + 2] / 256 - 32768
    tiles.set(k, z)
  }
  return tiles.get(k)
}

async function heightAt(ZOOM, lat, lon) {
  const n = 2 ** ZOOM
  const fx = ((lon + 180) / 360) * n * 256 - 0.5
  const lr = (lat * Math.PI) / 180
  const fy = ((1 - Math.log(Math.tan(lr) + 1 / Math.cos(lr)) / Math.PI) / 2) * n * 256 - 0.5
  const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0
  const px = async (X, Y) => (await tile(ZOOM, X >> 8, Y >> 8))[(Y & 255) * 256 + (X & 255)]
  const a = await px(x0, y0), b = await px(x0 + 1, y0), c = await px(x0, y0 + 1), d = await px(x0 + 1, y0 + 1)
  return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty
}

async function demGrid(s, { zoom, halfM: HALF_M, cellM: CELL_M }) {
  const mPerDeg = 111320
  const dLat = HALF_M / mPerDeg, dLon = HALF_M / (mPerDeg * Math.cos((s.lat * Math.PI) / 180))
  const bbox = [s.lon - dLon, s.lat - dLat, s.lon + dLon, s.lat + dLat]
  const nx = Math.round((2 * HALF_M) / CELL_M), ny = nx
  const z = new Int16Array(nx * ny)
  for (let j = 0; j < ny; j++) {
    const lat = bbox[3] - ((j + 0.5) * (bbox[3] - bbox[1])) / ny
    for (let i = 0; i < nx; i++) {
      const lon = bbox[0] + ((i + 0.5) * (bbox[2] - bbox[0])) / nx
      z[j * nx + i] = Math.round(await heightAt(zoom, lat, lon))
    }
  }
  // Delta along rows, then deflate: relief compresses ~4×.
  const d = new Int16Array(z.length)
  for (let k = 0; k < z.length; k++) d[k] = k % nx === 0 ? z[k] : z[k] - z[k - 1]
  const b64 = deflateSync(Buffer.from(d.buffer), { level: 9 }).toString('base64')
  return { bbox, nx, ny, cellM: CELL_M, encoding: 'int16-le row-delta deflate base64, row 0 = north', z: b64 }
}

const capturedAt = new Date().toISOString().slice(0, 10)
const pv = [], dem = {}
for (const s of SITES) {
  process.stdout.write(`${s.id}… `)
  pv.push(await pvgisSite(s))
  // The fine grid only where a steep valley needs it (fixture size).
  dem[s.id] = { far: await demGrid(s, GRIDS.far), ...(s.near === false ? {} : { near: await demGrid(s, GRIDS.near) }) }
  console.log('ok')
}
writeFileSync(join(OUT, 'pvgis.json'), JSON.stringify({
  capturedAt, api: `${PVGIS} (printhorizon, PVcalc, seriescalc)`,
  attribution: 'PVGIS © European Union, 2001-2026',
  azimuth: 'degrees clockwise from north (converted from PVGIS 0 = S)',
  sites: pv,
}))
writeFileSync(join(OUT, 'dem-horizon.json'), JSON.stringify({
  capturedAt, source: 'Terrarium z9 → 300 m (far, 30 km), z12 → 30 m (near, 3 km), bilinear',
  attribution: 'Terrain: Mapzen terrarium tiles via AWS Open Data (SRTM, USGS, ETOPO1 and others)',
  sites: dem,
}))
console.log('written to', OUT)
