// ─── A small writer of IFC4 ──────────────────────────────────────────────────
// Only what the building of the example needs (./building.mjs): boxes, prisms,
// round things, meshes, windows that repeat, types, materials, properties and
// quantities. The same building is always the same bytes: no clock, no chance.

const SET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$'
/** The same GlobalId for the same thing, in every version. */
export function guid(key) {
  let out = ''
  for (let i = 0; i < 22; i++) {
    let h = 0x811c9dc5 ^ (i * 0x9e3779b1)
    for (let k = 0; k < key.length; k++) h = Math.imul(h ^ key.charCodeAt(k), 0x01000193) >>> 0
    h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0
    out += SET[(h >>> 7) % (i ? 64 : 4)]
  }
  return out
}
export const real = (n) => { const s = String(Math.round(n * 1e4) / 1e4 || 0); return /[.e]/.test(s) ? s : `${s}.` }
export const text = (s) => (s === undefined || s === null || s === '' ? '$' : `'${String(s).replace(/'/g, "''").replace(/[^\x20-\x7e]/g, (c) => `\\X2\\${c.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')}\\X0\\`)}'`)
const list = (v) => `(${v.map(real).join(',')})`

/** `at`: where it starts; `x`: which way its length goes; `z`: which way it grows. */
export class Ifc {
  constructor({ code, name, file, day, description }) {
    Object.assign(this, { code, file, day, lines: [], seen: new Map(), styles: new Map(), mats: new Map(), types: new Map(), inStorey: new Map(), ofType: new Map(), ofMat: new Map(), byRef: new Map(), systems: new Map() })
    this.o3 = this.one('IFCCARTESIANPOINT((0.,0.,0.))'); this.flat = this.one(`IFCAXIS2PLACEMENT2D(${this.one('IFCCARTESIANPOINT((0.,0.))')},$)`)
    this.up = this.one('IFCDIRECTION((0.,0.,1.))'); this.zero = this.one(`IFCAXIS2PLACEMENT3D(${this.o3},$,$)`)
    this.ctx = this.add(`IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-05,${this.zero},$)`); this.body = this.add(`IFCGEOMETRICREPRESENTATIONSUBCONTEXT('Body','Model',*,*,*,*,${this.ctx},$,.MODEL_VIEW.,$)`)
    const units = this.add(`IFCUNITASSIGNMENT((${['LENGTHUNIT.,$,.METRE', 'AREAUNIT.,$,.SQUARE_METRE', 'VOLUMEUNIT.,$,.CUBIC_METRE', 'PLANEANGLEUNIT.,$,.RADIAN'].map((u) => this.add(`IFCSIUNIT(*,.${u}.)`)).join(',')}))`)
    const org = this.add(`IFCORGANIZATION($,'IFC Viewer Online',$,$,$)`), who = this.add(`IFCPERSONANDORGANIZATION(${this.add("IFCPERSON($,'Example',$,$,$,$,$,$)")},${org},$)`)
    this.owner = this.add(`IFCOWNERHISTORY(${who},${this.add(`IFCAPPLICATION(${org},'1','IFC Viewer Online','IVO')`)},$,.ADDED.,$,$,$,1767258000)`)
    this.project = this.add(`IFCPROJECT('${guid(`${code}project`)}',${this.owner},'IVO-CORNER',${text(description)},$,${text(name)},$,(${this.ctx}),${units})`)
    this.ground = this.placed('$', [0, 0, 0])
    this.site = this.add(`IFCSITE('${guid('site')}',${this.owner},'Site',$,$,${this.ground},$,'Corner plot',.ELEMENT.,$,$,0.,$,$)`)
    this.building = this.add(`IFCBUILDING('${guid('building')}',${this.owner},'Corner building',$,$,${this.ground},$,'Corner building',.ELEMENT.,$,$,$)`)
    this.storeys = []; this.rel('agg-project', `IFCRELAGGREGATES`, `${this.project},(${this.site})`); this.rel('agg-site', 'IFCRELAGGREGATES', `${this.site},(${this.building})`)
  }
  add(s) { this.lines.push(s); return `#${this.lines.length}` }
  /** Points, directions and what has no name: written once. */
  one(s) { let r = this.seen.get(s); if (!r) this.seen.set(s, r = this.add(s)); return r }
  rel(key, what, rest) { return this.add(`${what}('${guid(this.code + key)}',${this.owner},$,$,${rest})`) }
  point(v) { return this.one(`IFCCARTESIANPOINT(${list(v)})`) }
  dir(v) { return this.one(`IFCDIRECTION(${list(v)})`) }
  axes(at, x, z) { return this.one(`IFCAXIS2PLACEMENT3D(${this.point(at)},${z ? this.dir(z) : x ? this.up : '$'},${x ? this.dir(x) : '$'})`) }
  placed(parent, at, x) { return this.one(`IFCLOCALPLACEMENT(${parent},${this.axes(at, x)})`) }
  storey(name, z) {
    const at = this.placed(this.ground, [0, 0, z]), id = this.add(`IFCBUILDINGSTOREY('${guid(`storey${name}`)}',${this.owner},${text(name)},$,$,${at},$,${text(name)},.ELEMENT.,${real(z)})`)
    this.storeys.push({ name, z, at, id }); return this.storeys.length - 1
  }

  // ── Shapes ──────────────────────────────────────────────────────────────────
  style(name, [r, g, b], clear = 0) {
    let id = this.styles.get(name)
    if (!id) this.styles.set(name, id = this.add(`IFCSURFACESTYLE(${text(name)},.BOTH.,(${this.add(`IFCSURFACESTYLERENDERING(${this.add(`IFCCOLOURRGB($,${[r, g, b].map(real).join(',')})`)},${real(clear)},$,$,$,$,$,$,.NOTDEFINED.)`)}))`))
    return id
  }
  solid(profile, at, depth, x, z, style) { const s = this.add(`IFCEXTRUDEDAREASOLID(${profile},${this.axes(at, x, z)},${this.up},${real(depth)})`); this.paint(s, style); return s }
  paint(s, style) { if (style) this.add(`IFCSTYLEDITEM(${s},(${style}),$)`) }
  rect(w, d) { return this.one(`IFCRECTANGLEPROFILEDEF(.AREA.,$,${this.flat},${real(w)},${real(d)})`) }
  box([x, y, z], [w, d, h], style) { return this.solid(this.rect(w, d), [x + w / 2, y + d / 2, z], h, null, null, style) }
  tube([x, y, z], r, h, style, zdir) { return this.solid(this.one(`IFCCIRCLEPROFILEDEF(.AREA.,$,${this.flat},${real(r)})`), [x, y, z], h, zdir ? (Math.abs(zdir[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1]) : null, zdir, style) }
  ring(pts) { const l = pts.map((p) => this.point(p)); return this.add(`IFCPOLYLINE((${[...l, l[0]].join(',')}))`) }
  shape(pts, holes = []) { return this.add(holes.length ? `IFCARBITRARYPROFILEDEFWITHVOIDS(.AREA.,$,${this.ring(pts)},(${holes.map((h) => this.ring(h)).join(',')}))` : `IFCARBITRARYCLOSEDPROFILEDEF(.AREA.,$,${this.ring(pts)})`) }
  /** A drawing in the plane of `x` and up, that grows towards the side. */
  upright(pts, at, x, depth, style, holes) { const z = [x[1], -x[0], 0]; return this.solid(this.shape(pts, holes), at, depth, x, z, style) }
  mesh(points, faces, style) { const s = this.add(`IFCTRIANGULATEDFACESET(${this.add(`IFCCARTESIANPOINTLIST3D((${points.map(list).join(',')}))`)},$,.T.,(${faces.map((f) => `(${f.map((i) => i + 1).join(',')})`).join(',')}),$)`); this.paint(s, style); return s }
  rep(items, kind = 'SolidModel') { return this.add(`IFCSHAPEREPRESENTATION(${this.body},'Body','${kind}',(${items.join(',')}))`) }

  // ── Things ──────────────────────────────────────────────────────────────────
  /** A thing drawn once and used many times. `draw` gives its solids. */
  type(entity, name, tail, draw) {
    const key = `${entity}|${name}`; let t = this.types.get(key)
    if (!t) {
      const map = draw && this.add(`IFCREPRESENTATIONMAP(${this.zero},${this.rep(draw())})`)
      this.types.set(key, t = { id: this.add(`${entity}('${guid(this.code + key)}',${this.owner},${text(name)},$,$,$,${map ? `(${map})` : '$'},$,$,${tail})`), map, its: [] })
    }
    return t
  }
  material(name) { let m = this.mats.get(name); if (!m) this.mats.set(name, m = { id: this.add(`IFCMATERIAL(${text(name)},$,$)`), its: [] }); return m }
  /**
   * `o.items`: its solids; without them, the ones of its type. `o.name` '' = it has none.
   * `o.sets`: { Pset_…: { Name: value } }; `o.amounts`: { Qto_…: { Name: number } }.
   */
  put(entity, tag, level, at, o = {}) {
    const st = this.storeys[level], place = this.placed(st.at, at, o.x), items = o.items ?? (o.type?.map ? [this.add(`IFCMAPPEDITEM(${o.type.map},${this.one(`IFCCARTESIANTRANSFORMATIONOPERATOR3D($,$,${this.o3},1.,$)`)})`)] : null)
    const shape = items ? this.add(`IFCPRODUCTDEFINITIONSHAPE($,$,(${this.rep(items, o.items ? o.kind : 'MappedRepresentation')}))`) : '$'
    const key = o.key ?? tag, id = this.add(`${entity}('${guid(this.code + key)}',${this.owner},${text(o.name ?? tag)},$,$,${place},${shape}${o.space ? `,${text(o.long)},.ELEMENT.,${o.tail}` : `,${text(tag)}${o.tail ? `,${o.tail}` : ''}`})`)
    if (o.space) this.spaces = [...(this.spaces ?? []), [level, id]]; else if (!o.loose) { const l = this.inStorey.get(level) ?? []; l.push(id); this.inStorey.set(level, l) }
    if (o.type) o.type.its.push(id)
    if (o.material) this.material(o.material).its.push(id)
    if (o.system) { const l = this.systems.get(o.system) ?? []; l.push(id); this.systems.set(o.system, l) }
    for (const [set, values] of Object.entries(o.sets ?? {})) this.say(set, values, id)
    for (const [set, values] of Object.entries(o.amounts ?? {})) this.count(set, values, id, key)
    return id
  }
  /** What several say with the same words is one set, as programs write it. */
  say(set, values, id) { const k = JSON.stringify([set, values]); const s = this.byRef.get(k) ?? { set, values, its: [] }; s.its.push(id); this.byRef.set(k, s) }
  count(set, values, id, key) {
    const q = Object.entries(values).map(([n, v]) => this.one(`${/Volume/.test(n) ? 'IFCQUANTITYVOLUME' : /Area/.test(n) ? 'IFCQUANTITYAREA' : 'IFCQUANTITYLENGTH'}(${text(n)},$,$,${real(v)},$)`))
    this.rel(`q${key}`, 'IFCRELDEFINESBYPROPERTIES', `(${id}),${this.add(`IFCELEMENTQUANTITY('${guid(`${this.code}qto${key}`)}',${this.owner},${text(set)},$,$,(${q.join(',')}))`)}`)
  }
  /** A real opening: the wall is cut where it goes. */
  open(host, tag, level, at, x, size, fills) {
    const [w, d, h] = size, id = this.put('IFCOPENINGELEMENT', `O-${tag}`, level, at, { x, items: [this.box([0, -0.05, 0], [w, d + 0.1, h])], tail: '.OPENING.', loose: true })
    this.rel(`void${tag}`, 'IFCRELVOIDSELEMENT', `${host},${id}`)
    if (fills) this.rel(`fill${tag}`, 'IFCRELFILLSELEMENT', `${id},${fills}`)
  }
  static value(v) { return typeof v === 'boolean' ? `IFCBOOLEAN(.${v ? 'T' : 'F'}.)` : typeof v === 'number' ? `IFCREAL(${real(v)})` : `IFCLABEL(${text(v)})` }

  end() {
    this.rel('agg-building', 'IFCRELAGGREGATES', `${this.building},(${this.storeys.map((s) => s.id).join(',')})`)
    for (const [l, its] of this.inStorey) this.rel(`in${l}`, 'IFCRELCONTAINEDINSPATIALSTRUCTURE', `(${its.join(',')}),${this.storeys[l].id}`)
    for (const l of new Set((this.spaces ?? []).map(([x]) => x))) this.rel(`rooms${l}`, 'IFCRELAGGREGATES', `${this.storeys[l].id},(${this.spaces.filter(([x]) => x === l).map(([, id]) => id).join(',')})`)
    for (const [k, t] of this.types) if (t.its.length) this.rel(`type${k}`, 'IFCRELDEFINESBYTYPE', `(${t.its.join(',')}),${t.id}`)
    for (const [k, m] of this.mats) if (m.its.length) this.rel(`mat${k}`, 'IFCRELASSOCIATESMATERIAL', `(${m.its.join(',')}),${m.id}`)
    for (const [k, s] of this.byRef) this.rel(`set${k}`, 'IFCRELDEFINESBYPROPERTIES', `(${s.its.join(',')}),${this.add(`IFCPROPERTYSET('${guid(`${this.code}pset${k}`)}',${this.owner},${text(s.set)},$,(${Object.entries(s.values).map(([n, v]) => this.one(`IFCPROPERTYSINGLEVALUE(${text(n)},$,${Ifc.value(v)},$)`)).join(',')}))`)}`)
    for (const [k, its] of this.systems) { const s = this.add(`IFCDISTRIBUTIONSYSTEM('${guid(`${this.code}sys${k}`)}',${this.owner},${text(k)},$,$,${text(k)},.${k === 'Ventilation' ? 'VENTILATION' : k === 'Heating' ? 'HEATING' : k === 'Light' ? 'LIGHTING' : 'DOMESTICCOLDWATER'}.)`); this.rel(`in${k}`, 'IFCRELASSIGNSTOGROUP', `(${its.join(',')}),$,${s}`); this.rel(`serves${k}`, 'IFCRELSERVICESBUILDINGS', `${s},(${this.building})`) }
    return ['ISO-10303-21;', 'HEADER;', "FILE_DESCRIPTION(('ViewDefinition [ReferenceView_V1.2]'),'2;1');", `FILE_NAME('${this.file}','${this.day}T09:00:00',('Example'),('IFC Viewer Online'),'IFC Viewer Online','IFC Viewer Online','');`, "FILE_SCHEMA(('IFC4'));", 'ENDSEC;', 'DATA;', ...this.lines.map((l, i) => `#${i + 1}=${l};`), 'ENDSEC;', 'END-ISO-10303-21;', ''].join('\n')
  }
}
