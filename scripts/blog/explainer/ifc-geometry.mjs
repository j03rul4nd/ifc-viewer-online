// Reads an IFC with the site's own engine (web-ifc) and hands over the real
// geometry of every element: triangles, class, name, container and parts.
// Nothing is simplified, moved or invented. Coordinates are metres, Y up,
// exactly as the viewer draws them.
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const require = createRequire(join(process.cwd(), 'package.json'))
const WebIFC = require('web-ifc')

const val = (x) => (x && typeof x === 'object' && 'value' in x ? x.value : x ?? null)
const idsOf = (list) => (Array.isArray(list) ? list : list ? [list] : []).map(val).filter((n) => typeof n === 'number')

export async function openIfc(file) {
  const api = new WebIFC.IfcAPI()
  await api.Init()
  api.SetLogLevel(WebIFC.LogLevel.LOG_LEVEL_OFF)
  const model = api.OpenModel(new Uint8Array(readFileSync(file)), { COORDINATE_TO_ORIGIN: false })
  const line = (id) => api.GetLine(model, id)
  const all = (type, inherited = false) => {
    const v = api.GetLineIDsWithType(model, WebIFC[type], inherited)
    return Array.from({ length: v.size() }, (_, i) => v.get(i))
  }
  return { api, model, line, all, val, idsOf, className: (id) => api.GetNameFromTypeCode(api.GetLineType(model, id)) }
}

/** The triangles of one element web-ifc leaves out of the picture (an opening). */
export function readOne({ api, model, line, val, className }, id) {
  const e = { id, type: className(id), name: String(val(line(id).Name) ?? ''), ancestors: [], pos: [], idx: [], min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] }
  addMesh(api, model, e, api.GetFlatMesh(model, id))
  return e
}

function addMesh(api, model, e, mesh) {
  for (let i = 0; i < mesh.geometries.size(); i++) {
    const g = mesh.geometries.get(i), m = g.flatTransformation
    const geo = api.GetGeometry(model, g.geometryExpressID)
    const v = api.GetVertexArray(geo.GetVertexData(), geo.GetVertexDataSize())
    const ix = api.GetIndexArray(geo.GetIndexData(), geo.GetIndexDataSize())
    const base = e.pos.length / 3
    for (let k = 0; k < v.length; k += 6) {
      const p = [0, 1, 2].map((a) => m[a] * v[k] + m[a + 4] * v[k + 1] + m[a + 8] * v[k + 2] + m[a + 12])
      for (let a = 0; a < 3; a++) { e.min[a] = Math.min(e.min[a], p[a]); e.max[a] = Math.max(e.max[a], p[a]); e.pos.push(p[a]) }
    }
    for (const n of ix) e.idx.push(base + n)
    geo.delete?.()
  }
}

/** Every element with geometry: { id, type, name, tag, parentId, parts, min, max, pos, idx }. */
export function readElements(ifc) {
  const { api, model, line, all } = ifc
  // Who holds whom: spatial containment first, then aggregation.
  const parent = new Map()
  for (const r of all('IFCRELAGGREGATES')) { const l = line(r); for (const c of idsOf(l.RelatedObjects)) parent.set(c, val(l.RelatingObject)) }
  for (const r of all('IFCRELCONTAINEDINSPATIALSTRUCTURE')) { const l = line(r); for (const c of idsOf(l.RelatedElements)) parent.set(c, val(l.RelatingStructure)) }
  const ancestors = (id) => { const out = []; for (let p = parent.get(id); p && !out.includes(p); p = parent.get(p)) out.push(p); return out }

  const out = new Map()
  api.StreamAllMeshes(model, (mesh) => {
    const id = mesh.expressID
    let e = out.get(id)
    if (!e) {
      const l = line(id)
      e = { id, type: ifc.className(id), name: String(val(l.Name) ?? ''), objectType: val(l.ObjectType), predefined: val(l.PredefinedType), globalId: val(l.GlobalId), ancestors: ancestors(id), pos: [], idx: [], min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] }
      out.set(id, e)
    }
    addMesh(api, model, e, mesh)
  })
  return [...out.values()].filter((e) => e.idx.length)
}

/** GLB with one node per element, named by its STEP id; class and name go in extras. */
export function writeGlb(file, elements, origin) {
  const chunks = [], views = [], accessors = [], meshes = [], nodes = []
  let offset = 0
  const push = (buf, target) => { const pad = (4 - (buf.length % 4)) % 4; views.push({ buffer: 0, byteOffset: offset, byteLength: buf.length, target }); chunks.push(buf, Buffer.alloc(pad)); offset += buf.length + pad; return views.length - 1 }
  for (const e of elements) {
    const p = Float32Array.from(e.pos, (n, i) => n - origin[i % 3]), ix = Uint32Array.from(e.idx)
    accessors.push({ bufferView: push(Buffer.from(p.buffer), 34962), componentType: 5126, count: p.length / 3, type: 'VEC3', min: e.min.map((n, i) => Math.fround(n - origin[i])), max: e.max.map((n, i) => Math.fround(n - origin[i])) })
    accessors.push({ bufferView: push(Buffer.from(ix.buffer), 34963), componentType: 5125, count: ix.length, type: 'SCALAR' })
    meshes.push({ primitives: [{ attributes: { POSITION: accessors.length - 2 }, indices: accessors.length - 1 }] })
    nodes.push({ name: e.key, mesh: meshes.length - 1, extras: { ifcClass: e.type, ifcName: e.name } })
  }
  const bin = Buffer.concat(chunks)
  let json = Buffer.from(JSON.stringify({ asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: nodes.map((_, i) => i) }], nodes, meshes, accessors, bufferViews: views, buffers: [{ byteLength: bin.length }] }))
  json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 0x20)])
  const head = Buffer.alloc(20); head.write('glTF', 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + json.length + bin.length, 8); head.writeUInt32LE(json.length, 12); head.writeUInt32LE(0x4e4f534a, 16)
  const bh = Buffer.alloc(8); bh.writeUInt32LE(bin.length, 0); bh.writeUInt32LE(0x004e4942, 4)
  writeFileSync(file, Buffer.concat([head, json, bh, bin]))
}
