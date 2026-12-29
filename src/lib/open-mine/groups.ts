// ─── The groups of a file: layers, systems, classifications and properties ────
// Read from the text of the IFC, in a worker and only when somebody asks (a
// scene that names one of them, or the list of what is seen). The viewer keeps
// storeys and classes, and nothing of this.
//
// Pure: it is given the text in pieces.

import { decodeStepString } from '../autofix/ifc-header'
import { splitStepArgs } from '../ifc-header'
import type { SeeRule } from '../scene-doc/scene-show'
import { sameName } from './see'

type Found = Map<string, { name: string; ids: Set<number> }>
export interface GroupIndex { layer: Found; system: Found; classification: Found; property: Map<string, { set: string; name: string; values: Found }> }
export interface GroupList {
  layer: Array<{ name: string; n: number }>; system: Array<{ name: string; n: number }>; classification: Array<{ name: string; n: number }>
  property: Array<{ set: string; name: string; values: Array<{ name: string; n: number }> }>
}

const refs = (a: string | undefined): number[] => (a ? [...a.matchAll(/#(\d+)/g)].map((m) => Number(m[1])) : [])
const ref = (a: string | undefined): number => { const m = /^#(\d+)/.exec(a ?? ''); return m ? Number(m[1]) : 0 }
const text = (a: string | undefined): string => { const m = /^'([\s\S]*)'$/.exec(a?.trim() ?? ''); return m ? decodeStepString(m[1]).trim() : '' }
/** `IFCBOOLEAN(.T.)` → `true`, `IFCLABEL('x')` → `x`. */
function value(a: string | undefined): string {
  const m = /^\s*(?:\w+\s*\(([\s\S]*)\)|([\s\S]*))\s*$/.exec(a ?? ''), v = (m?.[1] ?? m?.[2] ?? '').trim()
  return v === '.T.' ? 'true' : v === '.F.' ? 'false' : v === '.U.' ? 'unknown' : v === '$' || v === '*' ? '' : v.startsWith("'") ? text(v) : /^-?\d+\.\d*$/.test(v) ? String(Number(v)) : v
}

const LAYER = /^IFCPRESENTATIONLAYER(ASSIGNMENT|WITHSTYLE)/, GROUP = /^IFC(SYSTEM|DISTRIBUTIONSYSTEM|DISTRIBUTIONCIRCUIT|BUILDINGSYSTEM|BUILTSYSTEM|ELECTRICALCIRCUIT|GROUP|ZONE|STRUCTURALANALYSISMODEL)$/
const KEEP = new Set(['IFCPRODUCTDEFINITIONSHAPE', 'IFCSHAPEREPRESENTATION', 'IFCMAPPEDITEM', 'IFCREPRESENTATIONMAP', 'IFCRELASSIGNSTOGROUP', 'IFCRELASSOCIATESCLASSIFICATION', 'IFCCLASSIFICATIONREFERENCE', 'IFCRELDEFINESBYPROPERTIES', 'IFCRELDEFINESBYTYPE', 'IFCPROPERTYSET', 'IFCPROPERTYSINGLEVALUE'])

export class GroupScan {
  private carry = ''
  private layers: Array<{ name: string; items: number[] }> = []
  private shapes = new Map<number, number[]>(); private reps = new Map<number, number[]>(); private mapped = new Map<number, number>(); private maps = new Map<number, number>()
  private drawn = new Map<number, number>(); private groups = new Map<number, string>(); private inGroup: Array<{ g: number; ids: number[] }> = []
  private codes = new Map<number, string>(); private classed: Array<{ c: number; ids: number[] }> = []
  private psets = new Map<number, { name: string; props: number[] }>(); private props = new Map<number, [string, string]>(); private defined: Array<{ p: number[]; ids: number[] }> = []
  private typed: Array<{ t: number; ids: number[] }> = []; private typeSets = new Map<number, number[]>()

  push(piece: string, last = false): void {
    const s = this.carry + piece; let from = 0
    // The next quote is looked for once: millions of points go by without any.
    const next = (at: number): number => { const q = s.indexOf("'", at); return q < 0 ? s.length : q }
    let quote = next(0)
    for (;;) {
      let end = s.indexOf(';', from)
      // A semicolon inside a name does not end the line.
      while (end >= 0 && quote < end) { const shut = next(quote + 1); if (shut === s.length) { end = -1; break } quote = next(shut + 1); if (shut > end) end = s.indexOf(';', shut + 1) }
      if (end < 0) break
      this.line(s.slice(from, end)); from = end + 1
    }
    this.carry = last ? '' : s.slice(from)
  }
  private line(raw: string): void {
    const m = /^\s*(?:\/\*[\s\S]*?\*\/\s*)*#(\d+)\s*=\s*(\w+)\s*\(/.exec(raw); if (!m) return
    const cls = m[2].toUpperCase(), id = Number(m[1]), at = m[0].length
    const layer = LAYER.test(cls), group = !layer && GROUP.test(cls)
    // What has a GlobalId first is a thing of the building, or a type.
    const thing = !layer && !group && !KEEP.has(cls) && raw[at] === "'" && raw[at + 23] === "'"
    if (!layer && !group && !thing && !KEEP.has(cls)) return
    if (thing && cls.startsWith('IFCREL')) return
    const a = splitStepArgs(raw.slice(at, raw.lastIndexOf(')')))
    if (layer) { const name = text(a[0]); if (name) this.layers.push({ name, items: refs(a[2]) }) }
    else if (group) this.groups.set(id, text(a[2]) || text(a[4]))
    else if (thing) { if (/(TYPE|STYLE)$/.test(cls)) { const l = refs(a[5]); if (l.length) this.typeSets.set(id, l) } else { const r = ref(a[6]); if (r) this.drawn.set(id, r) } }
    else if (cls === 'IFCPRODUCTDEFINITIONSHAPE') this.shapes.set(id, refs(a[2]))
    else if (cls === 'IFCSHAPEREPRESENTATION') this.reps.set(id, refs(a[3]))
    else if (cls === 'IFCMAPPEDITEM') this.mapped.set(id, ref(a[0]))
    else if (cls === 'IFCREPRESENTATIONMAP') this.maps.set(id, ref(a[1]))
    else if (cls === 'IFCRELASSIGNSTOGROUP') this.inGroup.push({ g: ref(a[6]), ids: refs(a[4]) })
    else if (cls === 'IFCRELASSOCIATESCLASSIFICATION') this.classed.push({ c: ref(a[5]), ids: refs(a[4]) })
    else if (cls === 'IFCCLASSIFICATIONREFERENCE') this.codes.set(id, text(a[1]) || text(a[2]))
    else if (cls === 'IFCRELDEFINESBYPROPERTIES') this.defined.push({ p: refs(a[5]), ids: refs(a[4]) })
    else if (cls === 'IFCRELDEFINESBYTYPE') this.typed.push({ t: ref(a[5]), ids: refs(a[4]) })
    else if (cls === 'IFCPROPERTYSET') this.psets.set(id, { name: text(a[2]), props: refs(a[4]) })
    else this.props.set(id, [text(a[0]), value(a[2])])
  }
  end(): GroupIndex {
    this.push('', true)
    const out: GroupIndex = { layer: new Map(), system: new Map(), classification: new Map(), property: new Map() }
    const put = (f: Found, name: string, ids: Iterable<number>): void => { const k = sameName(name); if (!k) return; let g = f.get(k); if (!g) f.set(k, g = { name, ids: new Set() }); for (const i of ids) g.ids.add(i) }
    if (this.layers.length) {
      const of = new Map<number, string[]>(); for (const l of this.layers) for (const i of l.items) { const had = of.get(i); if (had) had.push(l.name); else of.set(i, [l.name]) }
      const seen = new Map<number, Set<string>>()
      const inRep = (r: number, deep = 0): Set<string> => {
        const known = seen.get(r); if (known) return known
        const s = new Set(of.get(r)); seen.set(r, s)
        if (deep < 4) for (const i of this.reps.get(r) ?? []) { for (const n of of.get(i) ?? []) s.add(n); const m = this.mapped.get(i), rr = m && this.maps.get(m); if (rr) for (const n of inRep(rr, deep + 1)) s.add(n) }
        return s
      }
      for (const [id, shape] of this.drawn) for (const r of this.shapes.get(shape) ?? []) for (const n of inRep(r)) put(out.layer, n, [id])
    }
    // Of a system of systems, what is in them too.
    const members = new Map<number, number[]>(); for (const x of this.inGroup) members.set(x.g, [...(members.get(x.g) ?? []), ...x.ids])
    const deep = (g: number, path: Set<number>): number[] => (path.has(g) ? [] : (members.get(g) ?? []).flatMap((i) => (this.groups.has(i) ? deep(i, new Set([...path, g])) : [i])))
    for (const [g, name] of this.groups) { const ids = deep(g, new Set()); if (ids.length) put(out.system, name, ids) }
    const ofType = new Map<number, number[]>(); for (const t of this.typed) ofType.set(t.t, [...(ofType.get(t.t) ?? []), ...t.ids])
    for (const c of this.classed) { const code = this.codes.get(c.c); if (code) put(out.classification, code, c.ids.flatMap((i) => ofType.get(i) ?? [i])) }
    const set = (p: number, ids: readonly number[]): void => {
      const s = this.psets.get(p); if (!s) return
      for (const q of s.props) { const v = this.props.get(q); if (!v || !v[0] || !v[1]) continue; const k = `${sameName(s.name)}\n${sameName(v[0])}`; let e = out.property.get(k); if (!e) out.property.set(k, e = { set: s.name, name: v[0], values: new Map() }); put(e.values, v[1], ids) }
    }
    for (const d of this.defined) for (const p of d.p) set(p, d.ids)
    for (const [t, sets] of this.typeSets) { const ids = ofType.get(t); if (ids) for (const p of sets) set(p, ids) }
    return out
  }
}

/** The elements of a rule, of each group that it names. */
export function reachOf(g: GroupIndex, r: SeeRule): number[] {
  const l: Array<ReadonlySet<number> | undefined> = []
  for (const k of ['layer', 'system', 'classification'] as const) if (r[k] !== undefined) l.push(g[k].get(sameName(r[k]!))?.ids)
  if (r.property) l.push(g.property.get(`${sameName(r.property.set)}\n${sameName(r.property.name)}`)?.values.get(sameName(r.property.value))?.ids)
  if (!l.length || l.some((s) => !s)) return []
  return [...l[0]!].filter((i) => l.every((s) => s!.has(i)))
}

/** More values than this and it is not a group: a mark, a length. */
const MANY = 40
export function listOf(g: GroupIndex): GroupList {
  const of = (f: Found): Array<{ name: string; n: number }> => [...f.values()].map((x) => ({ name: x.name, n: x.ids.size })).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
  return { layer: of(g.layer), system: of(g.system), classification: of(g.classification), property: [...g.property.values()].filter((p) => p.values.size <= MANY && p.values.size > 0).map((p) => ({ set: p.set, name: p.name, values: of(p.values) })).sort((a, b) => a.set.localeCompare(b.set) || a.name.localeCompare(b.name)) }
}
