#!/usr/bin/env node
/**
 * Triangles, vertices and bytes of every mesh of a district, from saved OpenStreetMap data.
 *
 *   node --max-old-space-size=4000 scripts/geo/scene-weight.mjs --osm <dir> [--boxes shibuya,siam] [--min 20000] [--flat] [--pack] [--cells]
 *     --views doble-calzada,siam-cerca: draws and triangles inside those places' three pictures, as built and as sent [--most]
 *
 * No browser; the relief is made up: for counting and for trying things on real geometry.
 */
import { readFileSync, mkdtempSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'esbuild'

const HERE = dirname(fileURLToPath(import.meta.url))
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => {
  if (a.startsWith('--')) acc.push([a.slice(2), all[i + 1] && !all[i + 1].startsWith('--') ? all[i + 1] : true])
  return acc
}, []))
export async function load(entry = join(HERE, 'scene-weight.entry.ts')) {
  const outfile = join(mkdtempSync(join(tmpdir(), 'scene-weight-')), 'entry.mjs')
  await build({ entryPoints: [entry], outfile, bundle: true, format: 'esm', platform: 'node', logLevel: 'error', define: { 'import.meta.env': '{"DEV":false,"PROD":true}' }, loader: { '.svg': 'text' } })
  return import(pathToFileURL(outfile).href)
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { boxes } = JSON.parse(readFileSync(join(HERE, 'city-sites.json'), 'utf8'))
  const { buildDistrict, pack, inView } = await load()
  // The slices yield through a MessageChannel, which alone does not keep node running.
  const awake = setInterval(() => {}, 1000)
  if (args.views) {
    const { sites } = JSON.parse(readFileSync(join(HERE, 'city-sites.json'), 'utf8'))
    const FROM = { bird: [330, 0.95], mid: [95, 0.5], street: [26, 0] }
    for (const site of String(args.views).split(',')) {
      const s = sites[site], box = boxes[s.box]
      const layers = await buildDistrict(JSON.parse(readFileSync(join(String(args.osm), `${s.box}.json`), 'utf8')), box.lat, box.lon)
      const look = (levels) => Object.fromEntries(Object.entries(FROM).map(([v, [d, up]]) => {
        const dist = s.dist?.[v] ?? d, at = { ...s, ...(v === 'street' ? s.street : {}) }
        return [v, inView(layers, box, { lat: at.lat, lon: at.lon, heading: at.heading ?? 30, dist, up: v === 'street' ? 1.75 : dist * up }, levels)]
      }))
      const before = look(false)
      for (const objects of layers.values()) pack(objects, box.lat, !!args.cells)
      const after = look(true)
      for (const v in FROM) console.log(site.padEnd(18), v.padEnd(7), `draws ${before[v].draws} -> ${after[v].draws}`.padEnd(22), `triangles ${Math.round(before[v].triangles / 1e3)}k -> ${Math.round(after[v].triangles / 1e3)}k  (${Math.round(100 * after[v].triangles / before[v].triangles)} %)`, args.most ? `\n    ${before[v].most}\n    ${after[v].most}` : '')
    }
    process.exit(0)
  }
  for (const name of String(args.boxes ?? 'gracia').split(',')) {
    const t0 = performance.now()
    const layers = await buildDistrict(JSON.parse(readFileSync(join(String(args.osm), `${name}.json`), 'utf8')), boxes[name].lat, boxes[name].lon, args.flat !== true)
    const built = performance.now() - t0
    let total = 0, bytes = 0, packMs = 0, longest = 0
    const rows = [], seen = new Set()
    if (args.pack) for (const objects of layers.values()) { const p = pack(objects, boxes[name].lat, !!args.cells); packMs += p.ms; longest = Math.max(longest, p.longest) }
    for (const [key, objects] of layers) for (const root of objects) root.traverse((o) => {
      const g = o.geometry
      if (!o.isMesh || !g) return
      const idx = g.index ? g.index.count : g.attributes.position?.count ?? 0
      const copies = o.isInstancedMesh ? o.count : 1
      const b = [...Object.values(g.attributes), g.index, o.instanceMatrix, o.instanceColor].reduce((n, a) => {
        const array = a?.data?.array ?? a?.array
        if (!array || seen.has(array)) return n
        seen.add(array)
        return n + array.byteLength
      }, 0)
      total += (idx / 3) * copies; bytes += b
      const same = args.pack && rows.find((r) => r[0] === key && r[1] === o.name && !o.isInstancedMesh)
      if (same) { same[2]++; same[3] += idx / 3; same[4] += g.attributes.position.count; same[5] += b; return }
      rows.push([key, o.name, copies, Math.round((idx / 3) * copies), g.attributes.position?.count ?? 0, b, Object.entries(g.attributes).map(([k, a]) => `${k}:${(a.data?.array ?? a.array).constructor.name.replace('Array', '')}`).join(' ')])
    })
    console.log(`\n${name}: ${(total / 1e6).toFixed(2)} M triangles, ${(bytes / 1e6).toFixed(0)} MB, built in ${Math.round(built)} ms${args.pack ? `, packed in ${Math.round(packMs)} ms, longest step ${longest.toFixed(1)} ms` : ''}`)
    rows.sort((a, b) => b[3] - a[3])
    for (const r of rows) if (r[3] >= Number(args.min ?? 20_000)) console.log(r[0].padEnd(10), r[1].padEnd(26), `x${r[2]}`.padEnd(8), String(r[3]).padStart(9), String(r[4]).padStart(9), `${(r[5] / 1e6).toFixed(1)} MB`.padStart(9), r[6])
  }
  clearInterval(awake)
}
