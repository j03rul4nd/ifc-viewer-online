// ─── gis.ts ───────────────────────────────────────────────────────────────────
// Map data for an assistant: what a GeoPackage, Shapefile, GeoJSON or city model
// holds, which official maps cover a place, and a link that opens models and
// layers together. Reading runs here with the viewer's own readers; the link
// carries the whole scene in its fragment, which browsers never send to a server.

import { basename } from 'node:path'
import { unzipSync } from 'fflate'
import { z } from 'zod'
import { readContainers, suggestedLayers, isSolidLayer, type NamedBytes } from '../../src/lib/layers/formats/read'
import type { FileLayer } from '../../src/lib/layers/formats/types'
import { toGeoJsonDoc } from '../../src/lib/layers/formats/to-geojson'
import { parseGeoJson } from '../../src/lib/layers/geojson'
import { BUILTIN_PROVIDERS, DEFAULT_PROVIDER_ID } from '../../src/lib/geo/providers'
import { NATIONAL_PROVIDERS, nationalProvidersAt } from '../../src/lib/geo/national-providers'
import { encodeSceneLink } from '../../src/lib/scene-doc/scene-link'
import { validateSceneDoc, SCENE_FORMAT, SCENE_SCHEMA_URL, SCENE_VERSION } from '../../src/lib/scene-doc/scene-doc'
import { assertPublicUrl, SITE } from './links'
import { readSource, readLocal, SafeIoError } from './safe-io'

// ── Reading a file ────────────────────────────────────────────────────────────

/** What a zip may unpack to. A few KB can claim terabytes. */
const MAX_UNZIPPED = 1024 * 1024 * 1024
const GIS_ENTRY = /\.(gpkg|shp|dbf|prj|cpg|geojson|json|jsonl|gml|citygml)$/i

async function gather(source: string): Promise<NamedBytes[]> {
  const remote = /^https?:\/\//i.test(source.trim())
  const name = remote ? decodeURIComponent(new URL(source).pathname.split('/').pop() || 'layer') : basename(source.trim())
  const bytes = await readSource(source, 'gis')
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
    let total = 0
    const files = unzipSync(bytes, { filter: (e) => {
      if (!GIS_ENTRY.test(e.name)) return false
      total += e.originalSize
      if (total > MAX_UNZIPPED) throw new SafeIoError('The archive unpacks to more than 1 GB.')
      return true
    } })
    return Object.entries(files).map(([n, b]) => ({ name: n, bytes: b }))
  }
  const files = [{ name, bytes }]
  // A .shp is one of several files: its attributes and CRS sit beside it.
  if (!remote && /\.shp$/i.test(name)) {
    for (const ext of ['.dbf', '.prj', '.cpg']) {
      const beside = source.trim().replace(/\.shp$/i, ext)
      const b = await readLocal(beside, 'gis').catch(() => null)
      if (b) files.push({ name: basename(beside), bytes: b })
    }
  }
  return files
}

const ERRORS: Record<string, string> = {
  'error.gpkgNoFeatures': 'This GeoPackage has no vector features (it may hold only raster tiles).',
  'error.notGeoPackage': 'This file is not a GeoPackage.',
  'error.shapefileParts': 'This is one part of a Shapefile. Point to the .shp, or to a .zip with all its parts.',
  'error.empty': 'The file has no features.',
  'error.unreadable': 'The file is damaged or uses a variant this reader does not know.',
}

const round = (n: number): number => Math.round(n * 1e6) / 1e6

function describeLayer(doc: unknown, name: string, crs: string | null, sampleSize: number, truncated = 0) {
  const r = parseGeoJson(doc)
  if (!r.ok) {
    const unknownCrs = r.error.message === 'unknownCrs' || r.error.message === 'projectedWithoutCrs'
    return { name, crs, error: unknownCrs
      ? `The coordinates are not latitude/longitude and the coordinate system ${crs ? `(${crs}) is not known here` : 'is missing'}. The viewer asks for it when the file is opened.`
      : r.error.message }
  }
  const d = r.value
  const fields = new Map<string, { type: string; values: Set<string>; filled: number }>()
  const features = (doc as { features?: Array<{ properties?: Record<string, unknown> | null }> }).features ?? []
  for (const f of features) {
    for (const [k, v] of Object.entries(f.properties ?? {})) {
      let x = fields.get(k)
      if (!x) fields.set(k, x = { type: 'empty', values: new Set(), filled: 0 })
      if (v === null || v === undefined || v === '') continue
      x.filled++
      if (x.type === 'empty') x.type = Array.isArray(v) ? 'array' : typeof v
      if (x.values.size <= 12) x.values.add(String(v).slice(0, 60))
    }
  }
  return {
    name, crs: crs ?? d.sourceCrs,
    features: d.features.length,
    geometry: { points: d.counts.point, lines: d.counts.line, polygons: d.counts.polygon, solids3d: d.solids ?? 0 },
    bboxWgs84: d.bbox?.map(round) ?? null,
    heightFrom: d.heightSource === 'none' ? null : d.heightProperty ?? d.heightSource,
    fields: [...fields].slice(0, 80).map(([field, x]) => ({
      field, type: x.type, filled: x.filled,
      // A short list is a category: what one would colour by.
      ...(x.values.size && x.values.size <= 12 ? { values: [...x.values] } : { example: [...x.values][0] }),
    })),
    sample: features.slice(0, sampleSize).map((f) => f.properties ?? {}),
    ...(truncated ? { leftOut: truncated } : {}),
  }
}

export async function readGis(source: string, opts: { layer?: string; sample?: number } = {}) {
  const files = await gather(source)
  const sample = opts.sample ?? 2
  const results = readContainers(files)
  const layers: Array<ReturnType<typeof describeLayer>> = []
  const problems: string[] = []
  const all: FileLayer[] = []
  for (const r of results) {
    if (!r.ok) { problems.push(`${r.name}: ${ERRORS[r.errorKey] ?? r.errorKey}`); continue }
    all.push(...r.layers)
  }
  const wanted = opts.layer ? all.filter((l) => l.name === opts.layer) : all
  if (opts.layer && all.length && !wanted.length) throw new Error(`No layer "${opts.layer}". This file has: ${all.map((l) => l.name).join(', ')}.`)
  for (const l of wanted) layers.push(describeLayer(toGeoJsonDoc(l), l.name, l.crs, sample, l.truncated))
  const read = new Set(results.map((r) => r.name))
  for (const f of files) {
    if (read.has(f.name) || !/\.(geojson|json)$/i.test(f.name)) continue
    let doc: unknown
    try { doc = JSON.parse(new TextDecoder().decode(f.bytes)) } catch { problems.push(`${f.name}: not valid JSON.`); continue }
    const l = describeLayer(doc, f.name.replace(/^.*\//, '').replace(/\.[^.]+$/, ''), null, sample)
    if ('error' in l && l.error === 'notGeoJson') { problems.push(`${f.name}: JSON, but not GeoJSON or CityJSON.`); continue }
    layers.push(l)
  }
  if (!layers.length) throw new Error(problems[0] ?? 'No map data in this file. This tool reads GeoJSON, GeoPackage, Shapefile (.shp or .zip), CityJSON and CityGML; KML, KMZ and GPX open directly in the viewer.')
  return {
    layers,
    ...(all.length > 1 ? { suggested: suggestedLayers(all).map((i) => all[i].name), solidLayers: all.filter(isSolidLayer).map((l) => l.name) } : {}),
    ...(problems.length ? { problems } : {}),
  }
}

// ── Background maps ───────────────────────────────────────────────────────────

const WORLD = BUILTIN_PROVIDERS.filter((p) => !p.requiresTermsNotice)
const BASEMAP_IDS = new Set([...WORLD, ...NATIONAL_PROVIDERS].map((p) => p.id))

export function basemaps(at?: { lat: number; lon: number }) {
  const row = (p: (typeof NATIONAL_PROVIDERS)[number]) => ({
    id: p.id, name: p.name, country: p.country, type: p.kind === 'satellite' ? 'aerial photo' : 'map', maxZoom: p.maxZoom, attribution: p.attribution, homepage: p.homepage,
  })
  return {
    official: (at ? nationalProvidersAt(at.lon, at.lat) : NATIONAL_PROVIDERS).map(row),
    worldwide: WORLD.map((p) => ({ id: p.id, attribution: p.attribution })),
    default: DEFAULT_PROVIDER_ID,
    note: 'Use an id as `basemap` in open_gis_scene. Worldwide satellite imagery is also in the Map panel, where the person accepts its terms first. Their own WMS or tile address goes in Map > Own source.',
  }
}

// ── A scene link ──────────────────────────────────────────────────────────────

const url = z.string().max(4096)
const colour = z.string().regex(/^#[0-9a-fA-F]{6}$/).describe('Hex colour, e.g. #3b6ea8.')
export const gisSceneInput = {
  title: z.string().min(1).max(120).describe('Name of the scene, shown when it opens.'),
  models: z.array(url).max(20).default([]).describe('Public http(s) URLs of IFC files. Each stands at its own georeference. At least one model is needed to place the map.'),
  layers: z.array(z.object({
    url: url.describe('Public http(s) URL of a GeoJSON, GeoPackage, zipped or single Shapefile, CityJSON or CityGML file. The host must allow cross-origin requests (CORS).'),
    layer: z.string().max(200).optional().describe('Layer inside a GeoPackage (see read_gis_file).'),
    name: z.string().max(120).optional(),
    color: colour.optional(),
    opacity: z.number().min(0).max(1).optional(),
    extrudeM: z.number().min(0).max(1000).optional().describe('Raise flat polygons to this height in metres. Leave it out for zones on the ground and for real 3D buildings.'),
    attribution: z.string().max(300).optional().describe('Credit the data licence asks for. Shown on the map.'),
  })).max(20).default([]),
  basemap: z.string().max(40).optional().describe('Background map id from list_basemaps, e.g. nat-es-pnoa (Spain, aerial) or nat-ch-image.'),
  terrain: z.boolean().default(true).describe('3D relief.'),
  buildings: z.boolean().optional().describe('OpenStreetMap buildings around the model. Off by default when a layer is given, so they do not double the ones in the data.'),
}

type GisScene = z.infer<z.ZodObject<typeof gisSceneInput>>

export async function gisScene(a: GisScene) {
  if (!a.models.length) throw new Error('Give at least one model URL: the map is placed from the georeference of an IFC. To see only layers, open ' + SITE + ' and drop the files on the page.')
  if (a.basemap && !BASEMAP_IDS.has(a.basemap)) throw new Error(`Unknown basemap "${a.basemap}". list_basemaps gives the ids.`)
  const buildings = a.buildings ?? !a.layers.length
  const doc = {
    $schema: SCENE_SCHEMA_URL, format: SCENE_FORMAT, v: SCENE_VERSION,
    meta: { title: a.title },
    models: a.models.map((m) => ({ url: assertPublicUrl(m) })),
    layers: a.layers.map((l) => {
      const at = `${assertPublicUrl(l.url)}${l.layer ? `#layer=${encodeURIComponent(l.layer)}` : ''}`
      const name = l.name ?? l.layer ?? decodeURIComponent(new URL(at).pathname.split('/').pop() || 'Layer')
      return {
        name, source: { type: 'url', url: at, format: 'geojson' }, fetchUrl: at, visible: true, heightMode: 'relative',
        style: { color: l.color ?? '#3b6ea8', opacity: l.opacity ?? 0.45, widthM: 2, pointRadiusM: 2, fill: true, extrudeM: l.extrudeM ?? 0 },
        ...(l.attribution ? { attribution: l.attribution } : {}),
      }
    }),
    view: { map: [a.terrain ? 'terrain' : '1', buildings ? 'buildings' : '', a.basemap ? `base:${a.basemap}` : ''].filter(Boolean).join(',') },
  }
  const checked = validateSceneDoc(doc)
  if (!checked.ok) throw new Error(checked.errors.join(' '))
  const packed = await encodeSceneLink(checked.doc)
  return {
    viewerUrl: packed ? `${SITE}/#scene=${packed}` : null,
    scene: doc,
    note: packed
      ? 'The link holds the whole scene; nothing is stored. The visitor is asked before outside data loads. Their browser downloads the files, so each host must allow cross-origin requests (CORS).'
      : `Too long for a link. Save \`scene\` as a .scene.json on any host with CORS and open ${SITE}/?scene=<its URL>.`,
  }
}
