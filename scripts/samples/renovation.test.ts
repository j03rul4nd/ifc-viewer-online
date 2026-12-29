// The files of build-renovated-flat.py and `build-housing.py lift`: one building before, during and after
// its works in one IFC. Read as text: the states, the numbers the article quotes and what the scenes lean on.
import { readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { modelKind } from '../../src/lib/geo/model-kind'
import { parseSceneDoc } from '../../src/lib/scene-doc/scene-doc'

const at = (p: string): string => path.join(process.cwd(), 'public', p)
const FLAT = 'models/barcelona-flat/renovated-flat-three-states.ifc', HOUSE = 'models/housing/eixample-house-new-lift.ifc'

/** Entities by id, enough to follow who has which property. */
function open(p: string) {
  const text = readFileSync(at(p), 'latin1'), by = new Map<string, { cls: string; args: string }>()
  for (const m of text.matchAll(/^#(\d+)=(IFC\w+)\((.*)\);$/gm)) by.set(m[1], { cls: m[2], args: m[3] })
  const all = (cls: string) => [...by].filter(([, e]) => e.cls === cls).map(([id, e]) => ({ id, args: e.args }))
  const refs = (s: string): string[] => [...s.matchAll(/#(\d+)/g)].map((m) => m[1])
  const sets = new Map<string, Array<{ name: string; set: string }>>()
  for (const r of all('IFCRELDEFINESBYPROPERTIES')) {
    const list = refs(/\(((?:#\d+,?)+)\),#\d+$/.exec(r.args)![1]), set = /#(\d+)$/.exec(r.args)![1], name = /^'[^']*',#\d+,'([^']*)'/.exec(by.get(set)!.args)![1]
    for (const id of list) sets.set(id, [...(sets.get(id) ?? []), { name, set }])
  }
  const props = (id: string): Record<string, string> => Object.fromEntries((sets.get(id) ?? []).flatMap(({ name, set }) =>
    refs(/\(((?:#\d+,?)+)\)$/.exec(by.get(set)!.args)![1]).map((p) => by.get(p)!).map((e) => {
      const q = /^'([^']*)',\$,(?:\$,([\d.E-]+)|(.*?))(?:,\$)?$/.exec(e.args)!
      return [`${name}.${q[1]}`, (q[2] ?? q[3]).replace(/^\(?IFC\w+\('?|'?\)+$/g, '')]
    })))
  const elements = [...by].filter(([id, e]) => sets.has(id) && /^'[0-9A-Za-z_$]{22}',#\d+,'/.test(e.args) && !/^IFC(SPACE|BUILDING|BUILDINGSTOREY|SITE|PROJECT)$/.test(e.cls))
    .map(([id, e]) => { const p = props(id), q = /^'([^']*)',#\d+,'((?:[^']|'')*)'/.exec(e.args)!; return { id, cls: e.cls, guid: q[1], name: q[2], p, status: Object.entries(p).find(([k]) => k.endsWith('.Status'))?.[1] } })
  const numbers = (set: string) => Object.fromEntries([...sets].flatMap(([id]) => Object.entries(props(id))).filter(([k]) => k.startsWith(`${set}.`)).map(([k, v]) => [k.slice(set.length + 1), Number(v)]))
  return { text, all, elements, props, numbers, sets }
}
const flat = open(FLAT), house = open(HOUSE)
const of = (f: typeof flat, status: string, word = '') => f.elements.filter((e) => e.status === status && e.name.toLowerCase().includes(word))

describe.each([['the flat', flat, FLAT], ['the house', house, HOUSE]] as const)('%s with its three states', (_n, f, file) => {
  it('is IFC4X3 on a real plot, says that it is invented, and stays light', () => {
    expect(f.text).toMatch(/FILE_SCHEMA\(\('IFC4X3/)
    expect(f.all('IFCMAPCONVERSION')).toHaveLength(1)
    expect(f.text).toContain("'DataStatus',$,IFCLABEL('DEMO')")
    expect(f.text).toContain('OpenStreetMap contributors')
    expect(statSync(at(file)).size).toBeLessThan(6e6)
  })
  it('says of every element, in the standard set of its class, what becomes of it', () => {
    for (const e of f.elements) {
      const [key] = Object.entries(e.p).find(([k]) => k.endsWith('.Status')) ?? ['']
      expect(key, e.name).toMatch(/^Pset_\w+Common\.Status$/)
      expect(['EXISTING', 'DEMOLISH', 'NEW', 'TEMPORARY', 'OTHER'], e.name).toContain(e.status)
      const shown = e.p['IFCVO_Renovation.DrawnIn']
      if (e.status !== 'OTHER') expect(shown, e.name).toBe({ EXISTING: 'before, works, after', DEMOLISH: 'before, works', NEW: 'works, after', TEMPORARY: 'works' }[e.status!])
    }
    for (const s of ['EXISTING', 'DEMOLISH', 'NEW', 'TEMPORARY']) expect(of(f, s).length, s).toBeGreaterThan(9)
  })
  it('gives every rooted thing an id of its own', () => {
    const ids = [...f.text.matchAll(/=IFC\w+\('([0-9A-Za-z_$]{22})',#/g)].map((m) => m[1])
    expect(new Set(ids).size).toBe(ids.length)
  })
})

describe('the flat', () => {
  it('is a flat to the map, so that its building opens at its floor', () => {
    const rooms = flat.all('IFCSPACE').map((s) => ({ ifcClass: 'IFCSPACE', name: /'([^']*)','?ELEMENT|,'([^']*)',\.ELEMENT/.exec(s.args)?.[2] ?? '', children: [], containedElements: [] }))
    const tree = [{ ifcClass: 'IFCPROJECT', name: 'Flat renovation, three states in one file (demo)', children: [{ ifcClass: 'IFCBUILDING', name: 'House between party walls (demo)', children: [{ ifcClass: 'IFCBUILDINGSTOREY', name: 'Floor 3', children: rooms, containedElements: [{ ifcClass: 'IFCWALL' }] }] }] }] as unknown as Parameters<typeof modelKind>[0]
    expect(modelKind(tree, null, 'renovated-flat-three-states.ifc').kind).toBe('flat')
  })
  it('takes down a whole home and builds another', () => {
    for (const [word, n] of [['old partition', 7], ['old door', 7], ['old balcony door', 3], ['old window', 2], ['old false ceiling', 5], ['old floor', 7], ['bearing wall, piece', 2]] as const) expect(of(flat, 'DEMOLISH', word), word).toHaveLength(n)
    for (const word of ['old kitchen, ', 'old bath', 'old toilet', 'old washbasin', 'old gas water heater']) expect(of(flat, 'DEMOLISH', word).length, word).toBeGreaterThan(0)
    for (const word of ['new partition', 'new kitchen', 'new shower', 'new steel beam', 'padstones', 'new brick infill', 'new strips']) expect(of(flat, 'NEW', word).length, word).toBeGreaterThan(0)
    expect(of(flat, 'TEMPORARY', 'steel prop')).toHaveLength(6)
  })
  it('has the rooms before and after, marked in a set of ours', () => {
    const state = (s: string) => flat.all('IFCSPACE').map((r) => flat.props(r.id)).filter((p) => p['IFCVO_RoomState.State'] === s).map((p) => Number(p['Qto_SpaceBaseQuantities.NetFloorArea']))
    const [a, b] = [state('BEFORE'), state('AFTER')], sum = (l: number[]) => l.reduce((x, y) => x + y, 0)
    expect([a.length, b.length]).toEqual([9, 7])
    // The same flat: fewer walls leave a little more floor.
    expect(sum(b)).toBeGreaterThan(sum(a)); expect(sum(b) - sum(a)).toBeLessThan(3)
  })
  it('adds its totals up from the quantities of its elements', () => {
    const t = flat.numbers('IFCVO_RenovationTotals'), add = (s: string, w: string, q: string) => of(flat, s, w).reduce((x, e) => x + Number(e.p[q] ?? 0), 0)
    expect(t.PartitionRemoved_m2).toBeCloseTo(add('DEMOLISH', 'partition', 'Qto_WallBaseQuantities.NetSideArea'), 1)
    expect(t.PartitionBuilt_m2).toBeCloseTo(add('NEW', 'partition', 'Qto_WallBaseQuantities.NetSideArea'), 1)
    expect(t.PartitionRemoved_m2).toBeGreaterThan(t.PartitionBuilt_m2)
    expect(t.RubbleInPlace_m3).toBeCloseTo(t.PartitionRubble_m3 + t.BearingWallRubble_m3 + t.FloorRubble_m3 + t.CeilingRubble_m3, 1)
  })
})

describe('the house that gets a lift', () => {
  it('cuts every slab the shaft goes through, frames the cut and opens a door on every landing', () => {
    expect(of(house, 'DEMOLISH', 'piece of slab')).toHaveLength(8)
    expect(of(house, 'NEW', 'steel frame')).toHaveLength(8)
    expect(of(house, 'DEMOLISH', 'piece of wall')).toHaveLength(7)
    expect(of(house, 'NEW', 'lift door')).toHaveLength(7)
    expect(of(house, 'NEW', 'lift pit')).toHaveLength(1)
    expect(of(house, 'NEW', 'lift overrun')).toHaveLength(1)
  })
  it('keeps its stair, and gives the cabin its people, load and size in the standard sets', () => {
    expect(house.elements.filter((e) => e.cls === 'IFCSTAIRFLIGHT').every((e) => e.status === 'EXISTING')).toBe(true)
    const cabin = of(house, 'NEW', 'lift cabin')[0].p
    expect(cabin['Pset_TransportElementCommon.CapacityPeople']).toBe('6')
    expect(Number(cabin['Pset_TransportElementElevator.ClearWidth'])).toBeGreaterThan(0.9)
    expect(cabin['IFCVO_LiftTravel.DataStatus']).toBe('DEMO')
  })
})

describe.each([['barcelona-flat-renovation', flat, FLAT], ['barcelona-house-new-lift', house, HOUSE]] as const)('the scenes %s', (name, f, file) => {
  const scenes = (['before', 'works', 'after'] as const).map((view) => { const r = parseSceneDoc(readFileSync(at(`scenes/${name}-${view}.scene.json`), 'utf8')); if (!r.ok) throw new Error(r.errors.join()); expect(r.warnings).toEqual([]); return { view, doc: r.doc } })
  it('open the same file from the same camera and say that it is invented', () => {
    for (const { doc } of scenes) {
      expect(doc.models.map((m) => m.url)).toEqual([`/${file}`])
      expect(doc.view.camera).toEqual(scenes[0].doc.view.camera)
      expect(JSON.stringify(doc.meta)).toMatch(/invented/)
      expect(JSON.stringify(doc.meta)).toMatch(/colours of demolished and new are ours/)
    }
  })
  it('hide what does not belong to the picture, by ids that the file has', () => {
    const byGuid = new Map(f.elements.map((e) => [e.guid, e]))
    for (const { view, doc } of scenes) {
      const hidden = new Set<string>()
      for (const b of doc.twin!.bindings) for (const t of b.targets) { expect(byGuid.has(t.globalId), t.label).toBe(true); if (b.rules[0].effect.hide) hidden.add(t.globalId) }
      for (const e of f.elements) if (!e.p['IFCVO_Renovation.DrawnIn'].includes(view)) expect(hidden.has(e.guid), `${view}: ${e.name}`).toBe(true)
    }
  })
})
