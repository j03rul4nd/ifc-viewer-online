// The numbers in five pages, computed from our own sample files with the
// product's own engines: /ifc-classification-checker/, /ifc-editor/ and the posts
// ifc-file-format-explained, ifc2x3-vs-ifc4 and large-ifc-file-browser-crash.
//
//   node scripts/blog/facts/measure.mjs        # prints them and writes facts.json
//
// facts.test.ts looks for them in the published texts.
import { createRequire } from 'node:module'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { deflateRawSync } from 'node:zlib'
import { openIfc, readElements } from '../explainer/ifc-geometry.mjs'
import { build as planter } from '../../samples/build-schema-pair.mjs'
import { appModule } from './bundle.mjs'

const require = createRequire(join(process.cwd(), 'package.json'))
const SAMPLE = (f) => `public/samples/ifc/${f}.ifc`
export const HOTEL = 'public/models/hotel-vela/BCN-IVO-ZZ-XX-M3-A-0002.ifc'
const VIENNA = 'public/models/tuwien-vienna/vienna-apartment-building.ifc'
/** Git may write CRLF on Windows; the published bytes are LF. */
const text = (f) => readFileSync(f, 'utf8').replace(/\r\n/g, '\n')
const bytes = (s) => new TextEncoder().encode(s)
const count = (list, key) => list.reduce((m, x) => ({ ...m, [key(x)]: (m[key(x)] ?? 0) + 1 }), {})

const inTemp = async (name, content, run) => {
  const dir = mkdtempSync(join(tmpdir(), 'ifc-facts-')), file = join(dir, name)
  writeFileSync(file, content)
  try { return await run(file) } finally { rmSync(dir, { recursive: true, force: true }) }
}

/** What the classification rule lists, and what an IDS lists. */
export async function classification() {
  const { validateIfc } = await appModule('mcp/src/engine.ts')
  const rule = async (t) => (await validateIfc(bytes(t), { RULE_MISSING_CLASSIFICATION: true })).result.issues
  const hall = await rule(text(SAMPLE('steel-hall')))

  // One code written in three places of hello-world.ifc: on the wall, on its type, in a property.
  const hello = text(SAMPLE('hello-world'))
  const code = "#900=IFCCLASSIFICATION('IFC Viewer Online','2026',$,'Example system',$,$,$);\n#901=IFCCLASSIFICATIONREFERENCE($,'W-01','Walls',#900,$,$);\n"
  const on = (id) => hello.replace('ENDSEC;\nEND-ISO', `${code}#902=IFCRELASSOCIATESCLASSIFICATION('0TuLu7HO5NVAjOe_NNCRB1',$,$,$,(${id}),#901);\nENDSEC;\nEND-ISO`)
  const inProperty = hello.replace("'Reference',$,IFCIDENTIFIER('WAL-200-Masonry')", "'Classification',$,IFCIDENTIFIER('W-01')")
  const walls = async (t) => (await rule(t)).filter((i) => i.ifcClass === 'IfcWall').map((i) => i.elementName)

  globalThis.DOMParser ??= new (require('jsdom').JSDOM)('').window.DOMParser
  const [{ parseIds }, { gatherIdsElements }, { checkSpec }] = await Promise.all(['ids-parser', 'ids-gather', 'ids-engine'].map((m) => appModule(`src/lib/ids/${m}.ts`)))
  const doc = parseIds(readFileSync('public/samples/ids/elements-are-classified.ids', 'utf8')), ifc = await openIfc(HOTEL)
  const els = await gatherIdsElements(ifc.api, ifc.model, doc)
  const ids = doc.specifications.map((s) => { const r = checkSpec(s, els, { modelSchema: ifc.api.GetModelSchema(ifc.model) }); return { name: s.name, passed: r.passedCount, failed: r.failedCount } })
  return {
    steelHall: { listed: hall.length, byClass: count(hall, (i) => i.ifcClass) },
    pavilion: (await rule(text(SAMPLE('BCN-IVO-ZZ-XX-M3-A-0001')))).length,
    hotelRule: (await rule(text(HOTEL))).length,
    hotelIds: ids,
    helloWallsListed: { noCode: await walls(hello), onTheWall: await walls(on('#73')), onTheType: await walls(on('#65')), inAProperty: await walls(inProperty) },
  }
}

/** Two edits of hello-world.ifc through the app's own export: which lines change. */
export async function editor() {
  const { applyDiffs } = await appModule('src/workers/export-apply.ts')
  const before = text(SAMPLE('hello-world')), ifc = await openIfc(SAMPLE('hello-world'))
  const edits = [
    { type: 'RENAME', expressId: 73, field: 'Name', oldValue: 'Hello World Wall 01', newValue: 'North wall' },
    { type: 'SET_PROPERTY', expressId: 73, psetName: 'Pset_WallCommon', propName: 'Reference', propExpressId: 161, oldValue: 'WAL-200-Masonry', newValue: 'WAL-240-Masonry' },
  ]
  const skipped = applyDiffs(ifc.api, ifc.model, edits)
  const rows = (t) => new Map([...t.matchAll(/^#(\d+)=(.*);$/gm)].map((m) => [+m[1], m[2]]))
  const saved = ifc.api.SaveModel(ifc.model), a = rows(before), b = rows(new TextDecoder().decode(saved).replace(/\r\n/g, '\n'))
  const changed = [...a].filter(([id, l]) => b.get(id) !== l).map(([id, l]) => ({ id, before: l, after: b.get(id) ?? null }))

  // A true/false value typed again is written as text.
  const again = await openIfc(SAMPLE('hello-world'))
  applyDiffs(again.api, again.model, [{ type: 'SET_PROPERTY', expressId: 73, psetName: 'Pset_WallCommon', propName: 'IsExternal', propExpressId: 159, oldValue: 'true', newValue: 'false' }])
  const typed = rows(new TextDecoder().decode(again.api.SaveModel(again.model)).replace(/\r\n/g, '\n')).get(159)

  const elements = await inTemp('edited.ifc', saved, async (f) => readElements(await openIfc(f)).length)
  return { lines: a.size, skipped, added: [...b.keys()].filter((id) => !a.has(id)).length, changed, elements, typed }
}

/** The planter of scripts/samples/build-schema-pair.mjs in both schemas. */
export async function schemas() {
  const of = async (schema) => {
    const file = SAMPLE(`planter-${schema.toLowerCase()}`), t = text(file), [e] = readElements(await openIfc(file))
    return { bytes: t.length, zip: deflateRawSync(t).length, lines: (t.match(/^#/gm) ?? []).length, triangles: e.idx.length / 3, size: e.max.map((v, i) => +(v - e.min[i]).toFixed(3)), cylinderBytes: planter(schema, { extruded: true }).length }
  }
  return { ifc2x3: await of('IFC2X3'), ifc4: await of('IFC4') }
}

/** Megabytes against what has to be drawn. */
export async function weight() {
  const of = async (file) => {
    const t = readFileSync(file, 'latin1').replace(/\r\n/g, '\n'), els = readElements(await openIfc(file))
    return { bytes: t.length, zip: deflateRawSync(Buffer.from(t, 'latin1')).length, lines: (t.match(/^#/gm) ?? []).length, elements: els.length, triangles: els.reduce((n, e) => n + e.idx.length / 3, 0) }
  }
  return { hotel: await of(HOTEL), tower: await of(SAMPLE('residential-tower')), vienna: await of(VIENNA) }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const facts = { classification: await classification(), editor: await editor(), schemas: await schemas(), weight: await weight() }
  writeFileSync('scripts/blog/facts/facts.json', `${JSON.stringify(facts, null, 2)}\n`)
  console.log(JSON.stringify(facts, null, 1))
  process.exit(0)
}
