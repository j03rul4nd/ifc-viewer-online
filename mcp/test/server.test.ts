// @vitest-environment node
// The MCP server end to end over an in-memory transport: the tools an AI client
// sees, real validation and IDS on files from the repo, and the links it builds.
// Skipped when mcp/ has not had its own `npm install`.

import { existsSync, writeFileSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest'

// The workers point web-ifc at the app's served WASM; in Node the package finds its own.
// Mocked by path: the workers import the app's copy (root node_modules), not mcp's.
vi.mock('../../node_modules/web-ifc/web-ifc-api-node.js', async (orig) => {
  const m = await orig<typeof import('web-ifc')>()
  class IfcAPI extends m.IfcAPI { SetWasmPath(): void { /* Node default */ } }
  return { ...m, IfcAPI }
})

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url))
const installed = existsSync(here('../node_modules/@modelcontextprotocol/sdk/package.json'))

interface Client { callTool(a: unknown): Promise<unknown>; listTools(): Promise<{ tools: Array<{ name: string; description?: string; annotations?: { readOnlyHint?: boolean } }> }>; close(): Promise<void> }
let client: Client

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function call(name: string, args: Record<string, unknown> = {}): Promise<{ isError?: boolean; data: any }> {
  const r = await client.callTool({ name, arguments: args }) as { isError?: boolean; content: Array<{ text: string }> }
  const raw = r.content[0].text
  let data: unknown = raw
  try { data = JSON.parse(raw) } catch { /* an error message */ }
  return { isError: r.isError, data }
}

describe.skipIf(!installed)('ifc-viewer-mcp', () => {
  beforeAll(async () => {
    const { McpServer } = await import('@modelcontextprotocol/sdk/server/mcp.js')
    const sdkClient = await import('@modelcontextprotocol/sdk/client/index.js')
    const { InMemoryTransport } = await import('@modelcontextprotocol/sdk/inMemory.js')
    const { registerTools } = await import('../src/tools')
    const server = new McpServer({ name: 'ifc-viewer-mcp', version: 'test' })
    registerTools(server)
    const [a, b] = InMemoryTransport.createLinkedPair()
    await server.connect(a)
    const c = new sdkClient.Client({ name: 'test', version: '1' })
    await c.connect(b)
    client = c as unknown as Client
  })
  afterAll(async () => { await client?.close() })

  it('lists every tool with a description an assistant can act on', async () => {
    const { tools } = await client.listTools()
    expect(tools.map((t) => t.name).sort()).toEqual([
      'check_ids', 'compare_ifc', 'export_issues', 'find_feature', 'ifc_summary', 'list_basemaps', 'list_digital_twins', 'list_validation_rules', 'open_3d_sketch', 'open_drawings',
      'open_gis_scene', 'open_in_3d_viewer', 'query_elements', 'read_dxf', 'read_fiware_entities', 'read_gis_file', 'search_port_library', 'server_info', 'steel_takeoff', 'validate_ifc',
    ])
    for (const t of tools) {
      expect(t.description!.length, t.name).toBeGreaterThan(120)
      expect(t.description, t.name).toMatch(/Use it /)
      // export_issues writes a new .bcfzip (never overwriting): the only tool that is not read-only.
      expect(t.annotations?.readOnlyHint, t.name).toBe(t.name !== 'export_issues')
    }
  })

  it('validates an IFC on disk and scores it', async () => {
    const { isError, data } = await call('validate_ifc', { source: here('../../public/Ifc2x3_Duplex_Architecture.ifc'), maxIssues: 2 })
    expect(isError).toBeFalsy()
    expect(data.healthScore).toBeGreaterThanOrEqual(0)
    expect(data.healthScore).toBeLessThanOrEqual(100)
    expect(data.stats.total).toBeGreaterThan(0)
    expect(data.issues).toHaveLength(2)
    expect(data.moreIssues).toBe(data.stats.total - 2)
    expect(data.costliestRules[0].fixGuide).toMatch(/^https:\/\/www\.ifcvieweronline\.eu\/fix\//)
    // English labels, not the metadata's mixed-language defaults.
    expect(data.costliestRules.map((c: { label: string }) => c.label).join(' ')).not.toMatch(/Sin |Nombre/)
  }, 60_000)

  it('runs only the rules it is given', async () => {
    const { data } = await call('validate_ifc', { source: here('../../public/Ifc2x3_Duplex_Architecture.ifc'), rules: ['RULE_EMPTY_NAME'] })
    expect(Object.keys(data.stats.byRule).every((r) => r === 'RULE_EMPTY_NAME')).toBe(true)
  }, 60_000)

  it('checks an IFC against an IDS (buildingSMART test case)', async () => {
    const dir = '../../src/lib/ids/ids-fixtures/ids/'
    const { isError, data } = await call('check_ids', {
      ifc: here(dir + 'fail-a_specification_passes_only_if_all_requirements_pass_1_2.ifc'),
      ids: here(dir + 'fail-a_specification_passes_only_if_all_requirements_pass_1_2.ids'),
    })
    expect(isError).toBeFalsy()
    expect(data.failedSpecs).toBe(1)
    expect(data.specifications[0].status).toBe('fail')
  }, 60_000)

  it('reports a missing file as a tool error, not a crash', async () => {
    const { isError, data } = await call('validate_ifc', { source: here('./nope.ifc') })
    expect(isError).toBe(true)
    expect(data).toMatch(/not found|ENOENT/i)
  })

  it('refuses to read files that are not models, drawings or IDS (path traversal)', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'mcp-trav-'))
    const secret = join(dir, 'secret.txt')
    writeFileSync(secret, 'root:x:0:0:root:/root:/bin/bash')
    for (const source of [secret, pathToFileURL(secret).href, '/etc/passwd', 'file:///etc/passwd', '../../../../etc/passwd']) {
      const { isError, data } = await call('validate_ifc', { source })
      expect(isError).toBe(true)
      expect(String(data)).not.toContain('root:x')
    }
    const ids = await call('check_ids', { ifc: here('../../public/Ifc2x3_Duplex_Architecture.ifc'), ids: secret })
    expect(ids.isError).toBe(true)
    const dxf = await call('read_dxf', { source: secret })
    expect(dxf.isError).toBe(true)
    // A file renamed to .ifc is read, but its bytes are never echoed back.
    const fake = join(dir, 'fake.ifc')
    writeFileSync(fake, 'root:x:0:0:root:/root:/bin/bash\n'.repeat(20))
    const r = await call('validate_ifc', { source: fake })
    expect(JSON.stringify(r.data)).not.toContain('root:x')
  })

  it('refuses private and loopback URLs', async () => {
    for (const source of ['http://127.0.0.1/a.ifc', 'http://localhost:8080/a.ifc', 'http://169.254.169.254/latest/meta-data', 'http://[::1]/a.ifc', 'http://192.168.1.1/a.ifc']) {
      const { isError } = await call('validate_ifc', { source })
      expect(isError).toBe(true)
    }
  })

  it('builds a viewer link and an embed for public models only', async () => {
    const { data } = await call('open_in_3d_viewer', { models: ['https://example.com/a.ifc', 'https://example.com/b.ifc'], view: 'top', map: true, isolate: 'IfcWall' })
    const url = new URL(data.viewerUrl)
    expect(url.origin).toBe('https://www.ifcvieweronline.eu')
    expect(url.searchParams.getAll('model')).toEqual(['https://example.com/a.ifc', 'https://example.com/b.ifc'])
    expect(url.searchParams.get('view')).toBe('top')
    expect(url.searchParams.get('map')).toBe('1')
    expect(url.searchParams.get('isolate')).toBe('IfcWall')
    expect(data.embedHtml).toMatch(/^<iframe src="https:\/\/www\.ifcvieweronline\.eu\/\?model=.*ui=article/)
    const local = await call('open_in_3d_viewer', { models: ['C:/models/a.ifc'] })
    expect(local.isError).toBe(true)
  })

  it('opens drawings with a plan cut', async () => {
    const { data } = await call('open_drawings', { models: ['https://example.com/a.ifc'] })
    expect(new URL(data.viewerUrl).searchParams.get('drawings')).toBe('plan')
  })

  it('summarises a DXF drawing', async () => {
    const dxf = [
      '0', 'SECTION', '2', 'HEADER', '9', '$INSUNITS', '70', '6', '0', 'ENDSEC',
      '0', 'SECTION', '2', 'ENTITIES',
      '0', 'LINE', '8', 'WALLS', '10', '0', '20', '0', '11', '10', '21', '0',
      '0', 'LINE', '8', 'WALLS', '10', '10', '20', '0', '11', '10', '21', '5',
      '0', 'TEXT', '8', 'ROOMS', '10', '2', '20', '2', '40', '0.3', '1', 'Kitchen',
      '0', 'ENDSEC', '0', 'EOF',
    ].join('\n')
    const file = join(mkdtempSync(join(tmpdir(), 'dxf-')), 'plan.dxf')
    writeFileSync(file, dxf)
    const { isError, data } = await call('read_dxf', { source: file })
    expect(isError).toBeFalsy()
    expect(data.metresPerUnit).toBe(1)
    expect(data.byKind).toMatchObject({ line: 2, text: 1 })
    expect(data.layers.find((l: { name: string }) => l.name === 'WALLS').entities).toBe(2)
    expect(data.texts).toEqual(['Kitchen'])
    expect(data.extents).toMatchObject({ minX: 0, maxX: 10, widthM: 10 })
  })

  it('lists the twins, the sketch studio and the twin builder', async () => {
    const twins = await call('list_digital_twins')
    expect(twins.data.scenes.map((s: { id: string }) => s.id)).toContain('barcelona-placa-catalunya')
    for (const s of twins.data.scenes) {
      // Each scene link points at a scene file that ships with the viewer.
      expect(existsSync(here(`../../public/scenes/${s.id}.scene.json`)), s.id).toBe(true)
      expect(new URL(s.url).searchParams.get('scene')).toBe(`https://www.ifcvieweronline.eu/scenes/${s.id}.scene.json`)
    }
    expect(twins.data.twinBuilder).toBe('https://www.ifcvieweronline.eu/twin-builder/')
    expect((await call('open_3d_sketch')).data.url).toBe('https://www.ifcvieweronline.eu/sketch/')
  })

  it('answers how to do something, in the language asked', async () => {
    const { data } = await call('find_feature', { query: 'quiero ver el edificio por dentro', lang: 'es', models: ['https://x.org/a.ifc'] })
    expect(data.features[0]).toMatchObject({ id: 'section', name: 'Cortar el modelo', needs: 'a loaded model' })
    expect(new URL(data.openWithSearch).searchParams.get('find')).toBe('quiero ver el edificio por dentro')
    expect((await call('find_feature', { query: '' })).data.features.length).toBeGreaterThan(40)
  })

  it('reads GIS files: layers, fields, 2D and 3D, position', async () => {
    const gpkg = await call('read_gis_file', { source: here('../../public/scenes/aachen/campus.gpkg'), sample: 1 })
    expect(gpkg.isError).toBeFalsy()
    const by = Object.fromEntries(gpkg.data.layers.map((l: { name: string }) => [l.name, l]))
    expect(by.buildings_lod2).toMatchObject({ features: 362 })
    expect(by.buildings_lod2.geometry.solids3d).toBeGreaterThan(350)
    expect(gpkg.data.solidLayers).toEqual(['buildings_lod2'])
    expect(by.land_use.geometry.solids3d).toBe(0)
    expect(by.land_use.fields.find((f: { field: string }) => f.field === 'category').values).toContain('Wohnen')
    const [w, s, e, n] = by.land_use.bboxWgs84
    expect(w).toBeGreaterThan(6); expect(e).toBeLessThan(6.1); expect(s).toBeGreaterThan(50.7); expect(n).toBeLessThan(50.9)
    const shp = await call('read_gis_file', { source: here('../../src/lib/layers/formats/fixtures/zones.shp') })
    expect(shp.data.layers[0].fields.length).toBeGreaterThan(0)
    expect((await call('read_gis_file', { source: here('../../package.json') })).isError).toBe(true)
    expect((await call('read_gis_file', { source: '/etc/passwd' })).isError).toBe(true)
  })

  it('builds a GIS scene link the viewer accepts', async () => {
    const maps = await call('list_basemaps', { lat: 41.387, lon: 2.17 })
    expect(maps.data.official.map((m: { id: string }) => m.id)).toEqual(expect.arrayContaining(['nat-cat-orto', 'nat-es-pnoa']))
    const { data } = await call('open_gis_scene', {
      title: 'Zoning', models: ['https://x.org/a.ifc', 'https://x.org/b.ifc'], basemap: 'nat-es-pnoa',
      layers: [{ url: 'https://x.org/city.gpkg', layer: 'zones', color: '#aa3311' }, { url: 'https://x.org/p.geojson' }],
    })
    const { decodeSceneLink, sceneLinkValue } = await import('../../src/lib/scene-doc/scene-link')
    const { parseSceneDoc } = await import('../../src/lib/scene-doc/scene-doc')
    const parsed = parseSceneDoc(await decodeSceneLink(sceneLinkValue(new URL(data.viewerUrl).hash)!))
    expect(parsed.ok && parsed.doc.models.length).toBe(2)
    expect(parsed.ok && parsed.doc.layers[0]).toMatchObject({ name: 'zones', fetchUrl: 'https://x.org/city.gpkg#layer=zones' })
    expect(parsed.ok && parsed.doc.view.map).toBe('terrain,base:nat-es-pnoa')
    expect((await call('open_gis_scene', { title: 'x', models: ['https://x.org/a.ifc'], basemap: 'nope' })).isError).toBe(true)
    expect((await call('open_gis_scene', { title: 'x', models: ['file:///etc/passwd'] })).isError).toBe(true)
  })

  it('searches the Port de Barcelona library', async () => {
    const { data } = await call('search_port_library', { query: 'grua', limit: 3 })
    expect(data.total).toBeGreaterThan(0)
    expect(data.results.length).toBeLessThanOrEqual(3)
    const hosted = data.results.find((r: { ifcUrl?: string }) => r.ifcUrl)
    expect(hosted.ifcUrl).toMatch(/^https:\/\/www\.ifcvieweronline\.eu\/models\/port-bcn\//)
    expect(new URL(hosted.viewerUrl).searchParams.get('model')).toBe(hosted.ifcUrl)
    expect(data.license).toMatch(/CC BY 4\.0/)
  })

  const DUPLEX = here('../../public/Ifc2x3_Duplex_Architecture.ifc')
  const STEEL = here('../../public/models/steel-demo/steel-hall.ifc')
  const REV_A = here('../../public/models/revision-demo/a/BCN-IVO-ZZ-XX-M3-M-0001.ifc')
  const REV_B = here('../../public/models/revision-demo/b/BCN-IVO-ZZ-XX-M3-M-0001.ifc')

  it('summarises an IFC model', async () => {
    const r = await client.callTool({ name: 'ifc_summary', arguments: { source: DUPLEX, topClasses: 5 } }) as { isError?: boolean; structuredContent?: Record<string, unknown>; content: Array<{ text: string }> }
    expect(r.isError).toBeFalsy()
    const data = JSON.parse(r.content[0].text)
    expect(data.schema).toBe('IFC2X3')
    expect(data.header.application).toBeTruthy()
    expect(data.project).toBeTruthy()
    expect(data.buildings.length).toBeGreaterThan(0)
    expect(data.units.LENGTHUNIT).toMatch(/m/)
    expect(data.storeys.length).toBeGreaterThan(1)
    expect(data.storeys.reduce((n: number, s: { elements: number }) => n + s.elements, 0)).toBeGreaterThan(0)
    expect(data.topClasses).toHaveLength(5)
    expect(data.topClasses[0].count).toBeGreaterThanOrEqual(data.topClasses[4].count)
    expect(data.fileSizeBytes).toBe(readFileSync(DUPLEX).byteLength)
    expect(r.structuredContent?.schema).toBe('IFC2X3')
  }, 60_000)

  it('queries elements with properties, filters and paging', async () => {
    const all = await call('query_elements', { source: DUPLEX, ifcClass: 'IfcDoor', limit: 2 })
    expect(all.isError).toBeFalsy()
    expect(all.data.total).toBeGreaterThan(2)
    expect(all.data.elements).toHaveLength(2)
    expect(all.data.nextOffset).toBe(2)
    const door = all.data.elements[0]
    expect(door.ifcClass).toBe('IFCDOOR')
    expect(door.globalId).toMatch(/^[0-9A-Za-z_$]{22}$/)
    expect(door.storey).toBeTruthy()
    expect(Object.keys(door.propertySets).length).toBeGreaterThan(0)
    // By GUID, without properties.
    const one = await call('query_elements', { source: DUPLEX, guids: [door.globalId], includeProperties: false })
    expect(one.data.total).toBe(1)
    expect(one.data.elements[0].propertySets).toBeUndefined()
    // By storey: every hit is on it.
    const onStorey = await call('query_elements', { source: DUPLEX, storey: door.storey, includeProperties: false, limit: 500 })
    expect(onStorey.data.total).toBeGreaterThan(0)
    expect(onStorey.data.elements.every((e: { storey: string }) => e.storey === door.storey)).toBe(true)
    const page2 = await call('query_elements', { source: DUPLEX, ifcClass: 'IfcDoor', limit: 2, offset: 2, includeProperties: false })
    expect(page2.data.elements[0].globalId).not.toBe(door.globalId)
    const tooMany = await call('query_elements', { source: DUPLEX, limit: 501 })
    expect(tooMany.isError).toBe(true)
  }, 60_000)

  it('takes off steel by profile, as JSON and CSV', async () => {
    const { isError, data } = await call('steel_takeoff', { source: STEEL })
    expect(isError).toBeFalsy()
    const hea = data.rows.find((r: { profile: string }) => r.profile === 'HEA300')
    expect(hea).toBeTruthy()
    expect(hea.count).toBeGreaterThan(0)
    expect(hea.totalLengthM).toBeGreaterThan(0)
    expect(data.totals.parts).toBe(data.rows.reduce((n: number, r: { count: number }) => n + r.count, 0))
    expect(data.totals.weightKg).toBeGreaterThan(0)
    const csv = await call('steel_takeoff', { source: STEEL, format: 'csv' })
    expect(String(csv.data).split('\r\n')[0]).toBe('Profile,Class,Count,Length_m,Weight_kg,Material,MissingWeight')
    expect(String(csv.data)).toContain('HEA300,')
  }, 60_000)

  it('compares a model with itself (no changes) and with its next revision', async () => {
    const same = await call('compare_ifc', { base: REV_A, head: REV_A })
    expect(same.isError).toBeFalsy()
    expect(same.data.counts).toMatchObject({ added: 0, removed: 0, modified: 0 })
    expect(same.data.counts.unchanged).toBeGreaterThan(0)
    expect(same.data.churnPercent).toBe(0)
    expect(same.data.elements).toHaveLength(0)
    const diff = await call('compare_ifc', { base: REV_A, head: REV_B, limit: 5 })
    expect(diff.isError).toBeFalsy()
    const c = diff.data.counts
    expect(c.added + c.removed + c.modified).toBeGreaterThan(0)
    expect(diff.data.churnPercent).toBeGreaterThan(0)
    expect(diff.data.elements.length).toBeLessThanOrEqual(5)
    expect(diff.data.elements[0]).toHaveProperty('globalId')
    const other = await call('compare_ifc', { base: REV_A, head: DUPLEX, geometry: false, limit: 0 })
    expect(other.data.counts.added).toBeGreaterThan(0)
    expect(other.data.counts.removed).toBeGreaterThan(0)
    expect(other.data.quantityDeltas.length).toBeGreaterThan(0)
  }, 120_000)

  it('exports issues as CSV and as a BCF file that is never overwritten', async () => {
    const csv = await call('export_issues', { source: DUPLEX, format: 'csv' })
    expect(csv.isError).toBeFalsy()
    const lines = String(csv.data).trim().split('\r\n')
    expect(lines[0]).toMatch(/^RuleId,Severity,IfcClass,ExpressId,GlobalId/)
    expect(lines.length).toBeGreaterThan(1)
    const noPath = await call('export_issues', { source: DUPLEX, format: 'bcf' })
    expect(noPath.data.written).toBe(false)
    expect(noPath.data.message).toMatch(/outputPath/)
    const out = join(mkdtempSync(join(tmpdir(), 'bcf-')), 'issues.bcfzip')
    const bcf = await call('export_issues', { source: DUPLEX, format: 'bcf', outputPath: out })
    expect(bcf.isError).toBeFalsy()
    expect(bcf.data.written).toBe(true)
    expect(bcf.data.topics).toBe(lines.length - 1)
    const zip = readFileSync(out)
    expect(zip.subarray(0, 2).toString()).toBe('PK')
    const again = await call('export_issues', { source: DUPLEX, format: 'bcf', outputPath: out })
    expect(again.isError).toBe(true)
    expect(again.data).toMatch(/already exists/)
    expect(readFileSync(out).equals(zip)).toBe(true)
    const badExt = await call('export_issues', { source: DUPLEX, format: 'bcf', outputPath: out.replace(/\.bcfzip$/, '.txt') })
    expect(badExt.isError).toBe(true)
  }, 120_000)

  it('reports its version, limits and settings without echoing env values', async () => {
    process.env.IFC_VIEWER_MCP_ROOTS = tmpdir()
    const r = await client.callTool({ name: 'server_info', arguments: {} }) as { structuredContent: Record<string, any>; content: Array<{ text: string }> }
    delete process.env.IFC_VIEWER_MCP_ROOTS
    expect(r.structuredContent.version).toBeTruthy()
    expect(r.structuredContent.limits.maxQueryLimit).toBe(500)
    expect(r.structuredContent.settings).toEqual({ rootsConfined: true, rootsCount: 1, privateNetworkAllowed: false })
    expect(r.content[0].text).not.toContain(tmpdir())
  })

  it('caps over-long string inputs', async () => {
    const { isError } = await call('ifc_summary', { source: 'a'.repeat(5000) + '.ifc' })
    expect(isError).toBe(true)
  })

  it('reads FIWARE entities into flat records', async () => {
    const body = [{ id: 'urn:ngsi-ld:AirQualityObserved:1', type: 'AirQualityObserved', NO2: { type: 'Property', value: 41, unitCode: 'GQ', observedAt: '2026-11-01T10:00:00Z' }, location: { type: 'GeoProperty', value: { type: 'Point', coordinates: [2.17, 41.39] } } }]
    process.env.IFC_VIEWER_MCP_ALLOW_PRIVATE = '1' // no DNS in tests; the guard has its own suite
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(body), { status: 200 }))
    const { isError, data } = await call('read_fiware_entities', { broker: 'https://broker.example.com:1026', type: 'AirQualityObserved' })
    expect(isError).toBeFalsy()
    expect(String(fetchMock.mock.calls[0][0])).toBe('https://broker.example.com:1026/ngsi-ld/v1/entities?limit=1000&type=AirQualityObserved')
    expect(data.entities[0]).toMatchObject({ id: body[0].id, NO2: 41, NO2_unit: 'GQ', lat: 41.39, lon: 2.17 })
    fetchMock.mockRestore(); delete process.env.IFC_VIEWER_MCP_ALLOW_PRIVATE
  })
})
