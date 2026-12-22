// ─── tools.ts ─────────────────────────────────────────────────────────────────
// The MCP tools. Everything runs on the user's machine or in their browser:
// validation and IDS read the file locally, the viewer links open the free
// browser app, and nothing is sent to a server of ours.

import { z } from 'zod'
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { DEFAULT_RULES, RULE_METADATA, getRuleLabel, getRuleDescription } from '../../src/types'
import type { RulesConfig } from '../../src/types'
import { parseDxf, decodeDxf, dwgVersion } from '../../src/lib/drawing/dxf-parse'
import { ngsiUrl, ngsiHeaders, ngsiEntities, ngsiRecord, type NgsiConfig } from '../../src/lib/twin/ngsi'
import { validateIfc, checkIds } from './engine'
import { readSource, fetchPublic, limiter, resolveWritePath, allowedRoots, MAX_BYTES, MAX_JSON_BYTES, FETCH_TIMEOUT_MS, WRITE_EXTENSIONS } from './safe-io'
import { withModel } from './model'
import { ifcSummary, queryElements, steelTakeoff, steelRowsCsv, issuesCsv } from './ifc-tools'
import { buildSnapshot } from '../../src/lib/compare/snapshot'
import { diffSnapshotSets, churnPercent } from '../../src/lib/compare/model-diff'
import { quantityDeltas, changedQuantities } from '../../src/lib/compare/quantity-deltas'
import { issuesToBcfTopics, exportBcfZip } from '../../src/lib/bcf'
import { writeFile } from 'node:fs/promises'
export { readSource } from './safe-io'
import {
  SITE, viewerUrl, embedHtml, fixGuideUrl, SKETCH_URL, TWIN_SCENES, TWIN_BUILDER_URL, portSearch,
} from './links'
import { basemaps, gisScene, gisSceneInput, readGis } from './gis'
import { findFeatures } from './features'

// Validation and IDS hold the whole model in WASM memory: two at a time at most.
const HEAVY_JOBS = 2
const heavy = limiter(HEAVY_JOBS)
const MAX_IDS_TEXT = 8 * 1024 * 1024

/** Longest answer text; anything past it is cut with a note (an assistant's context is finite). */
export const MAX_RESPONSE_CHARS = 1_000_000
export function capText(t: string, max = MAX_RESPONSE_CHARS): string {
  return t.length <= max ? t : `${t.slice(0, max)}\n\n[Truncated: the answer was ${t.length} characters, the limit is ${max}. Ask for less (a lower limit, a filter, or an offset).]`
}
const text = (v: unknown) => ({ content: [{ type: 'text' as const, text: capText(typeof v === 'string' ? v : JSON.stringify(v, null, 2)) }] })
const structured = <T extends Record<string, unknown>>(v: T) => ({ ...text(v), structuredContent: v })
const fail = (e: unknown) => ({ isError: true, content: [{ type: 'text' as const, text: e instanceof Error ? e.message : String(e) }] })

const MAX_STR = 4096
const source = z.string().min(1).max(MAX_STR).describe('Path to a local .ifc/.ids/.dxf file (absolute, or relative to where the server runs) or a public http(s) URL.')
const models = z.array(z.string().max(MAX_STR).url()).min(1).max(20).describe('Public http(s) URLs of IFC files. Several URLs load together as one federated scene. Local paths do not work here: the browser has to download the file.')
const lang = z.string().max(8).optional().describe('Interface language: en, es, ca, fr, de, it, pt, ja, zh or th.')

declare const __VERSION__: string

function rulesConfig(rules?: string[]): RulesConfig {
  if (!rules?.length) return DEFAULT_RULES
  return Object.fromEntries(Object.keys(DEFAULT_RULES).map((k) => [k, rules.includes(k)])) as RulesConfig
}

export function registerTools(server: McpServer): void {
  // ── Validation, Health Score, IDS ───────────────────────────────────────────

  server.registerTool('validate_ifc', {
    title: 'Validate an IFC file and get its Health Score',
    description:
      'Check an IFC (BIM) model against the IFC Viewer Online rule set — schema, spatial structure, names, GlobalIds, ISO 19650, classification, MEP and more — and return its Health Score (0–100, higher is better), issue counts, the rules that cost the most points and the first issues with links to fix guides. Runs locally on this machine; the file is not uploaded anywhere. Use it when the user asks whether a model is OK, what is wrong with it, or how good it is.',
    inputSchema: {
      source,
      maxIssues: z.number().int().min(0).max(500).default(30).describe('How many issues to list (the counts always cover all of them).'),
      rules: z.array(z.string().max(80)).max(200).optional().describe('Run only these rule ids (see list_validation_rules). Default: the viewer\'s default rules.'),
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  }, async ({ source: src, maxIssues, rules }) => {
    try {
      const { healthScore, result, scoreBreakdown } = await heavy(async () => validateIfc(await readSource(src, 'ifc'), rulesConfig(rules)))
      return text({
        healthScore,
        verdict: healthScore >= 90 ? 'good' : healthScore >= 70 ? 'needs work' : 'poor',
        stats: result.stats,
        unreadableEntities: result.unreadableEntities ?? 0,
        durationMs: result.durationMs,
        costliestRules: scoreBreakdown.slice(0, 8).map((c) => ({ ...c, penalty: Math.round(c.penalty * 10) / 10, label: getRuleLabel(c.ruleId), fixGuide: fixGuideUrl(c.ruleId) })),
        issues: result.issues.slice(0, maxIssues).map((i) => ({ ruleId: i.ruleId, severity: i.severity, message: i.message, element: i.ifcClass ? `${i.ifcClass} #${i.expressId}${i.elementName ? ` "${i.elementName}"` : ''}` : undefined, globalId: i.globalId ?? undefined })),
        moreIssues: Math.max(0, result.issues.length - maxIssues),
        openInViewer: /^https?:\/\//i.test(src) ? viewerUrl({ models: [src] }) : `${SITE}/ (drop the file on the page to see these issues in 3D)`,
      })
    } catch (e) { return fail(e) }
  })

  server.registerTool('list_validation_rules', {
    title: 'List the IFC validation rules',
    description: 'List every rule validate_ifc can run: its id, category, severity and whether it is on by default. Use it to pick rules for validate_ifc or to explain what a rule checks.',
    inputSchema: {},
    annotations: { readOnlyHint: true, openWorldHint: false },
  }, async () => text(Object.entries(RULE_METADATA).map(([id, m]) => ({ id, label: getRuleLabel(id), category: m.category, description: getRuleDescription(id), severity: m.defaultSeverity, standard: m.standard, default: (DEFAULT_RULES as Record<string, boolean>)[id] === true }))))

  server.registerTool('check_ids', {
    title: 'Check an IFC file against IDS requirements',
    description:
      'Check an IFC model against an IDS file (buildingSMART Information Delivery Specification 1.0) and return, per specification, pass/fail, how many elements applied, passed and failed, and the first failures with the element and the reason. Runs locally; nothing is uploaded. Use it when the user has an .ids file, or exchange requirements to verify a delivery against.',
    inputSchema: {
      ifc: source.describe('The IFC model: local path or public http(s) URL.'),
      ids: z.string().min(1).max(MAX_IDS_TEXT).describe('The IDS: local path, public URL, or the IDS XML text itself.'),
      maxFailures: z.number().int().min(0).max(200).default(10).describe('Failures to list per specification.'),
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  }, async ({ ifc, ids, maxFailures }) => {
    try {
      if (ids.length > MAX_IDS_TEXT) throw new Error('The IDS text is larger than 8 MB.')
      const xml = ids.trimStart().startsWith('<') ? ids : new TextDecoder().decode(await readSource(ids, 'ids'))
      const { doc, result } = await heavy(async () => checkIds(await readSource(ifc, 'ifc'), xml))
      return text({
        title: doc.title ?? result.title,
        modelSchema: result.modelSchema,
        score: result.score,
        totalSpecs: result.totalSpecs, passedSpecs: result.passedSpecs, failedSpecs: result.failedSpecs, notApplicable: result.naSpecs,
        specifications: result.specs.map((s) => ({
          name: s.name, status: s.status, applicable: s.applicableCount, passed: s.passedCount, failed: s.failedCount,
          unsupported: s.unsupported.length ? s.unsupported : undefined,
          failures: s.failures.slice(0, maxFailures),
        })),
      })
    } catch (e) { return fail(e) }
  })

  // ── 3D viewer and embed ─────────────────────────────────────────────────────

  server.registerTool('open_in_3d_viewer', {
    title: 'Open IFC models in the 3D viewer',
    description:
      'Build a link that opens one or more public IFC files in the free IFC Viewer Online 3D viewer (runs in the browser: orbit, section, measure, properties, validation with Health Score badge). Optional: drop them on the city map, isolate a class, pick a camera view, open a floor plan in the drawings pane, add point clouds. Also returns an <iframe> to embed the same view in a web page, wiki or dashboard. Use it whenever the user wants to see, show, share or embed a model in 3D. Give the link to the user to click; this tool does not open a window by itself.',
    inputSchema: {
      models,
      view: z.enum(['iso', 'top', 'front', 'back', 'left', 'right', 'bottom']).optional().describe('Camera view once the models load.'),
      map: z.boolean().optional().describe('Place the models on the 3D city map at their own georeference.'),
      isolate: z.string().max(80).optional().describe('Show only this IFC class, e.g. IfcWall, IfcDoor, IfcSpace.'),
      ui: z.enum(['full', 'minimal', 'kiosk', 'client', 'article']).optional().describe('Interface preset: full (all panels), minimal, kiosk (no chrome), client (read-only for clients), article (for embedding in pages).'),
      validate: z.boolean().optional().describe('Run validation after loading (default true).'),
      find: z.string().max(200).optional().describe('Open the viewer with its search box showing this text (e.g. "cut the model" or "hide the doors on level 2"). The person presses Enter to run it.'),
      scans: z.array(z.string().max(MAX_STR).url()).max(20).optional().describe('Public point-cloud URLs (LAS/LAZ/E57/PLY…) to load with the models.'),
      lang,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  }, async (a) => {
    try {
      return text({ viewerUrl: viewerUrl(a), embedHtml: embedHtml(a), note: 'The viewer downloads the files itself, so their host must allow cross-origin requests (CORS). Without a public URL, the user can open ' + SITE + ' and drop the file on the page.' })
    } catch (e) { return fail(e) }
  })

  // ── Finding the way around ──────────────────────────────────────────────────

  server.registerTool('find_feature', {
    title: 'Find a feature of the viewer',
    description:
      'Search what IFC Viewer Online can do, in plain words and any of its ten languages ("cut the building to see inside", "el modelo sale en el mar", "共有"). Returns the matching features with what each does, what it needs first and how to reach it; with model URLs, also a link that opens the viewer with its search box ready. An empty query lists everything. Use it when the user asks how to do something in the viewer, where a tool is, or whether it can do something, instead of guessing.',
    inputSchema: {
      query: z.string().max(200).describe('What the person wants to do, in their own words.'),
      models: z.array(z.string().max(MAX_STR).url()).max(20).optional().describe('Public IFC URLs, to get a link that opens them with the search box ready.'),
      limit: z.number().int().min(1).max(20).optional().describe('Most features to return (default 5).'),
      lang,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  }, async (a) => {
    try { return text(findFeatures(a.query, a)) } catch (e) { return fail(e) }
  })

  // ── Maps and GIS ────────────────────────────────────────────────────────────

  server.registerTool('read_gis_file', {
    title: 'Read a GIS file',
    description:
      'Describe a map data file: GeoJSON, GeoPackage (.gpkg), Shapefile (.shp with its parts beside it, or a .zip), CityJSON or CityGML. Per layer: feature count, points/lines/polygons/3D solids, coordinate system, bounding box in latitude/longitude, the height it carries, its fields with their values, and a few sample records. Runs locally; nothing is uploaded. Use it before open_gis_scene to choose a layer and colours, or when the user asks what is in a GIS file or whether it is 2D or 3D.',
    inputSchema: {
      source: z.string().min(1).max(MAX_STR).describe('Local path or public http(s) URL of the file.'),
      layer: z.string().max(200).optional().describe('Only this layer of a GeoPackage.'),
      sample: z.number().int().min(0).max(20).optional().describe('Records to show per layer (default 2).'),
    },
    annotations: { readOnlyHint: true, openWorldHint: true },
  }, async (a) => {
    try { return text(await heavy(() => readGis(a.source, a))) } catch (e) { return fail(e) }
  })

  server.registerTool('list_basemaps', {
    title: 'List background maps',
    description:
      'List the background maps the viewer can show: official aerial photos and topographic maps of Spain, Catalonia, France, Switzerland, Germany, North Rhine-Westphalia, the Netherlands, Austria, Norway, the United States and Japan, and the worldwide ones, each with its id and the credit its licence asks for. With a latitude and longitude, only the official maps that cover that point, most local first. Use it to pick the `basemap` of open_gis_scene, or when the user wants a sharper or official map of a place.',
    inputSchema: { lat: z.number().min(-85).max(85).optional(), lon: z.number().min(-180).max(180).optional() },
    annotations: { readOnlyHint: true, openWorldHint: false },
  }, async (a) => text(basemaps(a.lat !== undefined && a.lon !== undefined ? { lat: a.lat, lon: a.lon } : undefined)))

  server.registerTool('open_gis_scene', {
    title: 'Open models and GIS layers together on the map',
    description:
      'Build a link that opens several IFC models and several GIS layers together on the 3D map: 2D zones, 3D buildings, points and routes from GeoJSON, GeoPackage, Shapefile, CityJSON or CityGML, over the background map you choose. The link holds the whole scene in its fragment, so nothing is stored anywhere. Also returns the scene as JSON, to host or edit. Use it when the user wants to see a project in its city, mix zoning or 3D city data with a model, or share a GIS scene. Give the link to the user to click.',
    inputSchema: gisSceneInput,
    annotations: { readOnlyHint: true, openWorldHint: false },
  }, async (a) => {
    try { return text(await gisScene(a)) } catch (e) { return fail(e) }
  })

  // ── Technical drawings ──────────────────────────────────────────────────────

  server.registerTool('open_drawings', {
    title: 'Open technical drawings next to a model',
    description:
      'Build a link that opens IFC models with the drawings pane beside the 3D view and a floor plan already cut from the model. In that pane the user can also drop DXF or PDF drawings, place them over the model, calibrate the scale, compare plan against model, add dimensions and text, and export to DXF, SVG or PDF. Use it when the user wants a 2D plan, to check a drawing against the model, or to mark up a sheet.',
    inputSchema: { models, lang },
    annotations: { readOnlyHint: true, openWorldHint: false },
  }, async (a) => {
    try {
      return text({ viewerUrl: viewerUrl({ ...a, drawingsPlan: true }), howTo: 'Open the link: the left pane shows a plan cut through the model. Drop a .dxf or .pdf on it to place an existing drawing; use Calibrate and Align to fit it; Export saves DXF, SVG or PDF.' })
    } catch (e) { return fail(e) }
  })

  server.registerTool('read_dxf', {
    title: 'Summarise a DXF drawing',
    description:
      'Read a DXF drawing (ASCII, R12 to current) and summarise it: DXF version, units, layers with how many entities each, entity types, drawing extents and the text found on it (room names, labels, title block). Runs locally. Use it to tell what a drawing contains before placing it next to a model with open_drawings. DWG is detected but not read: ask the user to save it as DXF.',
    inputSchema: { source, maxTexts: z.number().int().min(0).max(1000).default(50).describe('How many text strings to return.') },
    annotations: { readOnlyHint: true, openWorldHint: false },
  }, async ({ source: src, maxTexts }) => {
    try {
      const bytes = await readSource(src, 'dxf')
      const dwg = dwgVersion(bytes)
      if (dwg) return fail(new Error(`This is a DWG file (${dwg}). Save it as DXF from the CAD program, or open it in ${SITE}/ to view it.`))
      return text(summariseDxf(decodeDxf(bytes), maxTexts))
    } catch (e) { return fail(e) }
  })

  // ── 3D sketch ───────────────────────────────────────────────────────────────

  server.registerTool('open_3d_sketch', {
    title: 'Open the 3D sketch studio',
    description:
      'Link to the 3D sketch studio: draw strokes in 3D space with a pen, finger or mouse — over a blank canvas or around a model — on a phone, tablet, foldable or desktop, and export to SVG, PSD, ORA or Blender. Free, in the browser, no account. Use it when the user wants to sketch an idea, mark up a design in 3D or make a concept drawing.',
    inputSchema: {},
    annotations: { readOnlyHint: true, openWorldHint: false },
  }, async () => text({ url: SKETCH_URL, foldable: `${SKETCH_URL}?split=1`, note: 'Sketches stay in the browser that made them. ?split=1 opens the two-pane layout for foldables and dual-screen phones.' }))

  // ── Digital twins ───────────────────────────────────────────────────────────

  server.registerTool('list_digital_twins', {
    title: 'List live digital twin scenes',
    description:
      'List the ready-made city scenes: a GIS zone in Aachen that mixes three IFC models with GeoPackage and GeoJSON layers, and the live digital twins (Barcelona, Helsinki, Tokyo): georeferenced IFC models on terrain and the OpenStreetMap city, painted with live open data (bikes, EV chargers, traffic, air quality, trains). Each has a link and an embed link. Also returns the link to the twin builder, where the user builds their own twin (AGV warehouse, import tracking) from a CSV or live feed. Use it when the user asks for a digital twin demo or wants to start one.',
    inputSchema: {},
    annotations: { readOnlyHint: true, openWorldHint: false },
  }, async () => text({ scenes: TWIN_SCENES, twinBuilder: TWIN_BUILDER_URL, sceneFormat: 'A scene is one JSON (models, data layers, live device bindings, map, camera). Host your own and open it with ' + SITE + '/?scene=<url>.' }))

  server.registerTool('read_fiware_entities', {
    title: 'Read entities from a FIWARE context broker',
    description:
      'Read entities from a FIWARE context broker (Orion, Orion-LD, Scorpio, Stellio) over NGSI-LD or NGSIv2 and return them as flat records (id, type, each attribute value with its unit, lat/lon, observedAt) — the same shape the viewer\'s twin panel binds to IFC elements. The request goes from this machine straight to the broker. Use it to see what live data a broker offers before linking it to a model.',
    inputSchema: {
      broker: z.string().max(MAX_STR).url().describe('Broker root, e.g. https://orion.example.com:1026'),
      api: z.enum(['ld', 'v2']).default('ld').describe('ld = NGSI-LD, v2 = NGSIv2.'),
      type: z.string().max(256).default('').describe('Entity type, e.g. AirQualityObserved, ParkingSpot. NGSI-LD needs one.'),
      tenant: z.string().max(256).default('').describe('NGSILD-Tenant / Fiware-Service, if the broker uses one.'),
      servicePath: z.string().max(512).default('').describe('Fiware-ServicePath (NGSIv2 only).'),
      context: z.string().max(MAX_STR).default('').describe('JSON-LD @context URL (NGSI-LD), for short attribute names.'),
      limit: z.number().int().min(1).max(1000).default(20).describe('How many entities to return.'),
    },
    annotations: { readOnlyHint: true, openWorldHint: true },
  }, async ({ limit, ...c }) => {
    try {
      const cfg = c as NgsiConfig
      const url = ngsiUrl(cfg)
      const body = await fetchPublic(url, { maxBytes: MAX_JSON_BYTES, timeoutMs: 30_000, headers: { Accept: 'application/json', ...ngsiHeaders(cfg) } })
      let json: unknown
      try { json = JSON.parse(new TextDecoder().decode(body)) } catch { throw new Error('The broker did not answer with JSON.') }
      const entities = ngsiEntities(json)
      if (!entities) throw new Error('The answer is not a list of NGSI entities.')
      return text({ url, count: entities.length, entities: entities.slice(0, limit).map(ngsiRecord) })
    } catch (e) { return fail(e) }
  })

  server.registerTool('search_port_library', {
    title: 'Search the Port de Barcelona IFC library',
    description:
      'Search the Port de Barcelona BIM object library (cranes, bollards, fenders, signs, buildings… IFC, CC BY 4.0) by words and category. Each hit has its IFC download URL and a link that opens it in the 3D viewer. Use it when the user needs port or maritime infrastructure objects for a model or twin.',
    inputSchema: {
      query: z.string().max(256).default('').describe('Words to look for in the object name, e.g. "grua", "bolardo", "crane". Empty lists everything.'),
      category: z.string().max(256).optional().describe('Only this category (the answer lists them).'),
      limit: z.number().int().min(1).max(100).default(20),
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  }, async ({ query, category, limit }) => text({ ...portSearch(query, category, limit), license: 'CC BY 4.0 — Port de Barcelona' }))
  // ── Model data (read locally with web-ifc) ──────────────────────────────────

  server.registerTool('ifc_summary', {
    title: 'Summarise an IFC model',
    description:
      'Read an IFC model and summarise it: schema, header (authoring application, author, date), project, site and building names, project units, georeference (IfcMapConversion or the site latitude/longitude), storeys with elevation and element count, the most common element classes and the file size. Runs locally; nothing is uploaded. Use it first when the user asks what a model contains, or before querying elements.',
    inputSchema: {
      source,
      topClasses: z.number().int().min(1).max(200).default(25).describe('How many element classes to list, most common first.'),
    },
    outputSchema: z.looseObject({
      schema: z.string().nullable(), project: z.string().nullable(), elements: z.number(), fileSizeBytes: z.number(),
      storeys: z.array(z.object({ name: z.string(), elevation: z.number().nullable(), elements: z.number() })),
    }),
    annotations: { readOnlyHint: true, openWorldHint: false },
  }, async ({ source: src, topClasses }) => {
    try {
      return structured(await heavy(async () => { const b = await readSource(src, 'ifc'); return withModel(b, (m) => ifcSummary(m, b, topClasses)) }))
    } catch (e) { return fail(e) }
  })

  server.registerTool('query_elements', {
    title: 'Query elements of an IFC model',
    description:
      'List elements of an IFC model with their GlobalId, class, name, type, storey, materials, property sets (type values merged in, the occurrence winning) and quantities. Filter by IFC class, GlobalIds, storey name or part of the name; page through with offset (the answer gives the total and the next offset). Runs locally. Use it to answer questions about specific elements: which doors are on level 2, what fire rating a wall has, what a GUID is.',
    inputSchema: {
      source,
      ifcClass: z.string().max(80).optional().describe('Only this class, e.g. IfcWall, IfcDoor, IfcBeam (its StandardCase twin is included).'),
      guids: z.array(z.string().max(64)).max(500).optional().describe('Only these GlobalIds.'),
      storey: z.string().max(256).optional().describe('Only elements on the storey with this exact name (case-insensitive).'),
      nameContains: z.string().max(256).optional().describe('Only elements whose Name contains this text (case-insensitive).'),
      offset: z.number().int().min(0).max(10_000_000).default(0),
      limit: z.number().int().min(1).max(500).default(50),
      includeProperties: z.boolean().default(true).describe('Include property sets, quantities and materials (false: identity only, much shorter).'),
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  }, async ({ source: src, ...q }) => {
    try {
      return text(await heavy(async () => withModel(await readSource(src, 'ifc'), (m) => queryElements(m, q))))
    } catch (e) { return fail(e) }
  })

  server.registerTool('steel_takeoff', {
    title: 'Steel takeoff from an IFC model',
    description:
      'Steel quantity takeoff of an IFC model: beams, columns, members, plates and fasteners grouped by profile and class, with count, total length (m) and total weight (kg), plus totals. Length and weight come from Qto base quantities, then Tekla / Revit / Advance Steel properties, then volume x 7850 kg/m3, then the extruded profile geometry; the answer says how many weights came from each source. JSON or CSV. Runs locally. Use it when the user asks how much steel a model has, for a bill of materials or a tonnage per profile.',
    inputSchema: {
      source,
      format: z.enum(['json', 'csv']).default('json'),
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  }, async ({ source: src, format }) => {
    try {
      const r = await heavy(async () => { const b = await readSource(src, 'ifc'); return withModel(b, (m) => steelTakeoff(m, b)) })
      if (format === 'csv') return text(steelRowsCsv(r.rawRows))
      const { rawRows: _raw, ...out } = r
      return text(out)
    } catch (e) { return fail(e) }
  })

  server.registerTool('compare_ifc', {
    title: 'Compare two versions of an IFC model',
    description:
      'Compare two versions of an IFC model by GlobalId: elements added, removed and changed (attributes, properties, type, storey and, with geometry on, shape and placement), counts per class, the churn percentage, and per-class quantity deltas (element count and mesh volume). Runs locally. Use it when the user wants to know what changed between two deliveries or revisions.',
    inputSchema: {
      base: source.describe('The earlier version: local path or public http(s) URL.'),
      head: source.describe('The later version: local path or public http(s) URL.'),
      limit: z.number().int().min(0).max(1000).default(100).describe('How many changed elements to list (the counts cover all).'),
      geometry: z.boolean().default(true).describe('Also compare shapes and placement and measure volumes (slower on large models).'),
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  }, async ({ base, head, limit, geometry }) => {
    try {
      const snap = async (src: string, id: string) => {
        const b = await readSource(src, 'ifc')
        return withModel(b, (m) => buildSnapshot(m.api, m.modelId, { id, fileName: src.split(/[\\/]/).pop() || id, sourceBytes: b.byteLength, geometry }))
      }
      const [a, b] = await heavy(async () => [await snap(base, 'base'), await snap(head, 'head')])
      const d = diffSnapshotSets([a], [b], { base: 'base', head: 'head' })
      const q = quantityDeltas([a], [b])
      return text({
        counts: d.counts,
        churnPercent: churnPercent(d.counts),
        geometryCompared: d.geometryCompared,
        byCategory: d.byCategory,
        byClass: Object.fromEntries(Object.entries(d.byClass).filter(([, c]) => c.added + c.removed + c.modified > 0)),
        quantityDeltas: changedQuantities(q).map((r) => ({ ...r, volumeBefore: Math.round(r.volumeBefore * 1000) / 1000, volumeAfter: Math.round(r.volumeAfter * 1000) / 1000 })),
        duplicateGuids: d.duplicateGuids,
        elements: d.elements.slice(0, limit).map((e) => ({
          status: e.status, globalId: e.globalId, ifcClass: e.ifcClass, name: e.name, storey: e.storey,
          changes: e.changes.slice(0, 20).map((c) => ({ category: c.category, key: c.key, before: c.before, after: c.after })),
        })),
        moreElements: Math.max(0, d.elements.length - limit),
      })
    } catch (e) { return fail(e) }
  })

  server.registerTool('export_issues', {
    title: 'Export validation issues as CSV or BCF',
    description:
      'Validate an IFC model and export every issue: CSV (returned as text, one row per issue with rule, severity, element and GlobalId) or BCF 2.1 (a .bcfzip with one topic per issue, written to outputPath on this machine, which must end in .bcf or .bcfzip, sit in an existing folder and not exist yet). BCF opens in Revit, Navisworks, Solibri, BIMcollab and the IFC Viewer Online BCF panel. Use it when the user wants the issue list in a spreadsheet or in their coordination tool.',
    inputSchema: {
      source,
      format: z.enum(['csv', 'bcf']).default('csv'),
      outputPath: z.string().max(MAX_STR).optional().describe('BCF only: where to write the .bcfzip (new file; never overwritten).'),
      rules: z.array(z.string().max(80)).max(200).optional().describe('Run only these rule ids (see list_validation_rules).'),
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  }, async ({ source: src, format, outputPath, rules }) => {
    try {
      const target = format === 'bcf' && outputPath ? await resolveWritePath(outputPath) : null
      if (format === 'bcf' && !target) {
        return text({ written: false, message: `A BCF file is binary and is not returned in the chat. Call again with outputPath set to a new ${WRITE_EXTENSIONS.join(' or ')} file in an existing folder, or use format "csv".` })
      }
      const { result, healthScore } = await heavy(async () => validateIfc(await readSource(src, 'ifc'), rulesConfig(rules)))
      if (format === 'csv') return text(issuesCsv(result.issues))
      const zip = exportBcfZip(issuesToBcfTopics(result.issues), '2.1')
      await writeFile(target!, zip, { flag: 'wx' })
      return text({ written: true, path: target, topics: result.issues.length, bytes: zip.byteLength, healthScore, bcfVersion: '2.1' })
    } catch (e) { return fail(e) }
  })

  server.registerTool('server_info', {
    title: 'Show this server\'s version and limits',
    description:
      'Report this MCP server\'s version, its limits (largest file, download timeout, concurrent heavy jobs, answer size) and the settings in effect (whether reading is confined to IFC_VIEWER_MCP_ROOTS and how many folders, whether private network URLs are allowed). Use it when a tool refuses a file or URL, to explain why, or to check what the server can do.',
    inputSchema: {},
    outputSchema: {
      name: z.string(), version: z.string(),
      limits: z.object({ maxFileBytes: z.number(), maxJsonBytes: z.number(), fetchTimeoutMs: z.number(), heavyJobsAtOnce: z.number(), maxResponseChars: z.number(), maxQueryLimit: z.number() }),
      settings: z.object({ rootsConfined: z.boolean(), rootsCount: z.number(), privateNetworkAllowed: z.boolean() }),
      writableExtensions: z.array(z.string()),
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  }, async () => {
    const roots = allowedRoots()
    return structured({
      name: 'ifc-viewer-mcp',
      version: typeof __VERSION__ !== 'undefined' ? __VERSION__ : 'dev',
      limits: { maxFileBytes: MAX_BYTES, maxJsonBytes: MAX_JSON_BYTES, fetchTimeoutMs: FETCH_TIMEOUT_MS, heavyJobsAtOnce: HEAVY_JOBS, maxResponseChars: MAX_RESPONSE_CHARS, maxQueryLimit: 500 },
      settings: { rootsConfined: roots.length > 0, rootsCount: roots.length, privateNetworkAllowed: process.env.IFC_VIEWER_MCP_ALLOW_PRIVATE === '1' },
      writableExtensions: [...WRITE_EXTENSIONS],
    })
  })

}

/** What a DXF holds, in a form an assistant can talk about. */
export function summariseDxf(dxfText: string, maxTexts = 50) {
  const r = parseDxf(dxfText)
  const perLayer = new Map<string, number>()
  const kinds: Record<string, number> = {}
  const texts: string[] = []
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  const grow = (p: { x: number; y: number }) => { minX = Math.min(minX, p.x); minY = Math.min(minY, p.y); maxX = Math.max(maxX, p.x); maxY = Math.max(maxY, p.y) }
  for (const e of r.entities) {
    perLayer.set(e.layer, (perLayer.get(e.layer) ?? 0) + 1)
    kinds[e.kind] = (kinds[e.kind] ?? 0) + 1
    if (e.kind === 'line') { grow(e.a); grow(e.b) }
    else if (e.kind === 'polyline' || e.kind === 'fill') e.points.forEach(grow)
    else if (e.kind === 'circle' || e.kind === 'arc') { grow({ x: e.c.x - e.r, y: e.c.y - e.r }); grow({ x: e.c.x + e.r, y: e.c.y + e.r }) }
    else if (e.kind === 'text') { grow(e.at); if (texts.length < maxTexts && e.text.trim()) texts.push(e.text.trim()) }
    else grow(e.at)
  }
  const m = r.metresPerUnit
  return {
    version: r.version,
    metresPerUnit: m,
    entities: r.entities.length,
    byKind: kinds,
    layers: r.layers.map((l) => ({ name: l.name, color: l.color, visible: l.visible, entities: perLayer.get(l.name) ?? 0 })),
    extents: Number.isFinite(minX) ? { minX, minY, maxX, maxY, widthM: m ? (maxX - minX) * m : undefined, heightM: m ? (maxY - minY) * m : undefined } : null,
    texts,
    skipped: r.skipped,
  }
}
