// The skyline of the site footer: elevations of models a visitor can open here,
// projected from the geometry of their IFC files and drawn to ONE scale.
//
//   node scripts/brand/build-footer-elevations.mjs [id…]
//
// Writes public/brand/elevations/<id>.svg (used as a CSS mask, so it takes the
// theme's colour) and src/lib/site-nav/elevations.json (measured sizes, metres).
// Method: every triangle is drawn on a fine grid seen from the front, and the edge
// of the drawn area is traced. Openings (the SWFC portal) stay open.
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as WebIFC from 'web-ifc'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const OUT = join(ROOT, 'public/brand/elevations')
const JSON_OUT = join(ROOT, 'src/lib/site-nav/elevations.json')

/** `turn`: degrees around the vertical, to look at the building's front. `maxR`: ignore site work beyond it. */
const MODELS = [
  { id: 'shanghai-tower', file: 'public/models/shanghai-tower/SHA-IVO-SHANGHAI-TOWER-A-0001.ifc', turn: 0, maxR: 60 },
  { id: 'swfc', file: 'public/models/swfc/SHA-IVO-SWFC-A-0001.ifc', turn: 0, maxR: 60 },
  { id: 'oriental-pearl', file: 'public/models/oriental-pearl/SHA-IVO-ORIENTAL-PEARL-A-0001.ifc', turn: 0, maxR: 60 },
  { id: 'hotel-vela', file: 'public/models/hotel-vela/BCN-IVO-ZZ-XX-M3-A-0002.ifc', turn: 0 },
  { id: 'torre-poblenou', file: 'public/models/torre-poblenou/BCN-IVO-ZZ-XX-M3-Z-0002.ifc', turn: 0 },
  { id: 'duplex', file: 'public/Ifc2x3_Duplex_Architecture.ifc', turn: 90 },
]
const ROWS = 900

function triangles(file, turn, maxR) {
  const id = api.OpenModel(readFileSync(join(ROOT, file)), { COORDINATE_TO_ORIGIN: false })
  const pts = [], c = Math.cos(turn * Math.PI / 180), s = Math.sin(turn * Math.PI / 180)
  const skip = new Set([WebIFC.IFCSPACE, WebIFC.IFCSITE, WebIFC.IFCOPENINGELEMENT])
  let ox = null, oz = null
  api.StreamAllMeshes(id, (mesh) => {
    if (skip.has(api.GetLineType(id, mesh.expressID))) return
    for (let g = 0; g < mesh.geometries.size(); g++) {
      const pg = mesh.geometries.get(g), geo = api.GetGeometry(id, pg.geometryExpressID)
      const v = api.GetVertexArray(geo.GetVertexData(), geo.GetVertexDataSize())
      const ix = api.GetIndexArray(geo.GetIndexData(), geo.GetIndexDataSize()), m = pg.flatTransformation
      const q = new Float64Array((v.length / 6) * 3)
      for (let i = 0; i < v.length / 6; i++) {
        const x = v[i * 6], y = v[i * 6 + 1], z = v[i * 6 + 2]
        q[i * 3] = m[0] * x + m[4] * y + m[8] * z + m[12]
        q[i * 3 + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]
        q[i * 3 + 2] = m[2] * x + m[6] * y + m[10] * z + m[14]
      }
      if (ox === null) { ox = q[0]; oz = q[2] }
      for (let i = 0; i < ix.length; i++) {
        const k = ix[i] * 3, x = q[k] - ox, z = q[k + 2] - oz
        pts.push(x * c + z * s, q[k + 1], -x * s + z * c)
      }
      geo.delete()
    }
  })
  api.CloseModel(id)
  if (maxR) { // centre on the tall part, then drop what lies away from it
    let sx = 0, sz = 0, n = 0, top = -Infinity
    for (let i = 1; i < pts.length; i += 3) if (pts[i] > top) top = pts[i]
    for (let i = 0; i < pts.length; i += 3) if (pts[i + 1] > top * .3) { sx += pts[i]; sz += pts[i + 2]; n++ }
    sx /= n; sz /= n
    const keep = []
    for (let i = 0; i < pts.length; i += 9) {
      let ok = true
      for (let j = 0; j < 9; j += 3) if (Math.hypot(pts[i + j] - sx, pts[i + j + 2] - sz) > maxR) ok = false
      if (ok) for (let j = 0; j < 9; j++) keep.push(pts[i + j])
    }
    return keep
  }
  return pts
}

function draw(pts) {
  let x0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (let i = 1; i < pts.length; i += 3) y1 = Math.max(y1, pts[i])
  // The ground slab around the building is not the building: it does not set the width.
  for (let i = 0; i < pts.length; i += 3) { if (pts[i + 1] < y1 * .025) continue; x0 = Math.min(x0, pts[i]); x1 = Math.max(x1, pts[i]) }
  const cell = Math.max(y1, (x1 - x0) / 2) / ROWS, W = Math.ceil((x1 - x0) / cell) + 4, H = Math.ceil(y1 / cell) + 4
  const g = new Uint8Array(W * H)
  for (let i = 0; i < pts.length; i += 9) {
    const P = [0, 3, 6].map((j) => [(pts[i + j] - x0) / cell + 2, pts[i + j + 1] / cell + 1])
    const lo = Math.max(1, Math.floor(Math.min(P[0][1], P[1][1], P[2][1]))), hi = Math.min(H - 2, Math.ceil(Math.max(P[0][1], P[1][1], P[2][1])))
    for (let y = lo; y <= hi; y++) {
      let a = Infinity, b = -Infinity
      for (const yy of [y, y + .5, y + 1]) for (let e = 0; e < 3; e++) {
        const p = P[e], q = P[(e + 1) % 3], l = Math.min(p[1], q[1]), h = Math.max(p[1], q[1])
        if (yy < l || yy > h) { if (l >= y && h <= y + 1) { a = Math.min(a, p[0], q[0]); b = Math.max(b, p[0], q[0]) } continue }
        const x = h - l < 1e-9 ? p[0] : p[0] + (q[0] - p[0]) * (yy - p[1]) / (q[1] - p[1])
        a = Math.min(a, x); b = Math.max(b, x)
      }
      if (a <= b) { const l = Math.max(1, Math.floor(a)), r = Math.min(W - 2, Math.floor(b)); if (r >= l) g.fill(1, y * W + l, y * W + r + 1) }
    }
  }
  return { g, W, H, cell, width: x1 - x0, height: y1 }
}

/** Trace the edges between drawn and empty cells into closed loops. */
function loops({ g, W, H }) {
  const at = (x, y) => x >= 0 && y >= 0 && x < W && y < H && g[y * W + x], next = new Map(), K = (x, y) => y * (W + 1) + x
  const add = (a, b) => { const l = next.get(a); if (l) l.push(b); else next.set(a, [b]) }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (at(x, y)) {
    if (!at(x, y - 1)) add(K(x, y), K(x + 1, y))
    if (!at(x + 1, y)) add(K(x + 1, y), K(x + 1, y + 1))
    if (!at(x, y + 1)) add(K(x + 1, y + 1), K(x, y + 1))
    if (!at(x - 1, y)) add(K(x, y + 1), K(x, y))
  }
  const out = []
  while (next.size) {
    const start = next.keys().next().value, loop = []
    let p = start
    do {
      loop.push([p % (W + 1), Math.floor(p / (W + 1))])
      const l = next.get(p), q = l.pop()
      if (!l.length) next.delete(p)
      p = q
    } while (p !== start)
    out.push(loop)
  }
  return out
}
const area = (l) => Math.abs(l.reduce((s, p, i) => { const q = l[(i + 1) % l.length]; return s + p[0] * q[1] - q[0] * p[1] }, 0) / 2)

/** Douglas-Peucker. */
function simplify(l, eps) {
  const keep = new Uint8Array(l.length); keep[0] = keep[l.length - 1] = 1
  const st = [[0, l.length - 1]]
  while (st.length) {
    const [a, b] = st.pop(), [ax, ay] = l[a], [bx, by] = l[b], len = Math.hypot(bx - ax, by - ay) || 1
    let far = 0, k = -1
    for (let i = a + 1; i < b; i++) {
      const d = len === 1 && ax === bx && ay === by ? Math.hypot(l[i][0] - ax, l[i][1] - ay) : Math.abs((by - ay) * l[i][0] - (bx - ax) * l[i][1] + bx * ay - by * ax) / len
      if (d > far) { far = d; k = i }
    }
    if (far > eps) { keep[k] = 1; st.push([a, k], [k, b]) }
  }
  return l.filter((_, i) => keep[i])
}

const api = new WebIFC.IfcAPI()
await api.Init()
const pick = process.argv.slice(2), sizes = existsSync(JSON_OUT) ? JSON.parse(readFileSync(JSON_OUT, 'utf8')) : {}
mkdirSync(OUT, { recursive: true })
for (const m of MODELS.filter((x) => !pick.length || pick.includes(x.id))) {
  const d = draw(triangles(m.file, m.turn, m.maxR)), k = 1000 / Math.max(d.W, d.H)
  const path = loops(d).filter((l) => area(l) > 60).map((l) => 'M' + simplify(l, 1.1).map(([x, y]) => `${(x * k).toFixed(1).replace('.0', '')} ${((d.H - y) * k).toFixed(1).replace('.0', '')}`).join('L') + 'Z').join('')
  const w = Math.round(d.W * k), h = Math.round(d.H * k)
  writeFileSync(join(OUT, `${m.id}.svg`), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMax meet"><path fill-rule="evenodd" d="${path}"/></svg>\n`)
  sizes[m.id] = { width: +d.width.toFixed(1), height: +d.height.toFixed(1) }
  console.log(m.id, sizes[m.id], `${path.length} bytes`)
}
writeFileSync(JSON_OUT, JSON.stringify(sizes, null, 2) + '\n')
