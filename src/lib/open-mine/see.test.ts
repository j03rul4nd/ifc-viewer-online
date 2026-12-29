import { describe, expect, it } from 'vitest'
import { GroupScan, listOf, reachOf } from './groups'
import { classesOff, hidingOf, rulesOf, type Inside } from './see'

/** Two storeys: three walls, three doors and a slab in each. */
const build = (names: [string, string], from = 1): Inside => {
  const types = new Map<number, string>(), storeys = names.map((name) => ({ name, ids: [] as number[] })); let i = from
  for (const s of storeys) for (const t of ['IFCWALLSTANDARDCASE', 'IFCWALL', 'IFCWALL', 'IFCDOOR', 'IFCDOOR', 'IFCDOOR', 'IFCSLAB']) { types.set(i, t); s.ids.push(i++) }
  return { types, storeys }
}
const a = build(['Planta P01', 'Planta P03'])

describe('what is hidden, as rules', () => {
  it('says a whole storey, a whole class, and a class of one storey', () => {
    expect(rulesOf({ m: 'a', hidden: new Set([8, 9, 10, 11, 12, 13, 14]) }, a)).toEqual({ rules: [{ m: 'a', storey: 'Planta P03' }], loose: [] })
    expect(rulesOf({ m: 'a', hidden: new Set([4, 5, 6, 11, 12, 13]) }, a)).toEqual({ rules: [{ m: 'a', class: 'IFCDOOR' }], loose: [] })
    expect(rulesOf({ m: 'a', hidden: new Set([4, 5, 6]) }, a)).toEqual({ rules: [{ m: 'a', storey: 'Planta P01', class: 'IFCDOOR' }], loose: [] })
  })
  it('one picked by hand is only that one', () => {
    expect(rulesOf({ m: 'a', hidden: new Set([7]) }, a)).toEqual({ rules: [], loose: [7] })
    expect(rulesOf({ m: 'a', hidden: new Set([1, 7]) }, a).loose).toEqual([1, 7])
  })
  it('a class that is off everywhere is not said twice', () => {
    const r = rulesOf({ m: 'a', hidden: new Set([1, 2, 3, 7]), off: new Set(['IFCDOOR']) }, a)
    expect(r.rules).toEqual([{ m: 'a', storey: 'Planta P01' }])
    expect(classesOff([{ m: '*', class: 'IfcSpace' }, { m: '*', class: 'IFCDOOR', storey: 'x' }])).toEqual(['IFCSPACE'])
  })
  it('a group that was switched off stays that group, while it is still all off', () => {
    const x: Inside = { ...a, reach: (r) => (r.layer === 'A-WALL' ? [1, 2, 8] : []) }, said = [{ m: 'a', layer: 'A-WALL' }]
    expect(rulesOf({ m: 'a', hidden: new Set([1, 2, 8]), said }, x)).toEqual({ rules: [{ m: 'a', layer: 'A-WALL' }], loose: [] })
    expect(rulesOf({ m: 'a', hidden: new Set([1, 2]), said }, x)).toEqual({ rules: [], loose: [1, 2] })
  })
})

describe('in another version', () => {
  const b = build(['PLANTA  P01', 'Planta P04'], 100)
  it('finds the same by its name, and says what is not there', () => {
    const h = hidingOf([{ m: 'a', storey: 'Planta P01', class: 'IFCWALL' }, { m: 'a', storey: 'Planta P03' }, { m: 'z', class: 'IFCDOOR' }], 'a', b)
    expect([...h.ids]).toEqual([100, 101, 102]); expect(h.missing).toEqual([{ m: 'a', storey: 'Planta P03' }])
  })
  it('counts the elements that are gone, and waits for what was not read', () => {
    const h = hidingOf([{ m: 'a', ids: ['x', 'y'] }, { m: 'a', system: 'Agua fría' }], 'a', { ...b, byGuid: new Map([['x', 105]]) })
    expect([...h.ids]).toEqual([105]); expect(h.lost).toBe(1); expect(h.later).toHaveLength(1)
  })
})

const IFC = `ISO-10303-21;
DATA;
#1=IFCWALL('0000000000000000000001',#9,'M; 1',$,$,#5,#10,$);
#2=IFCDOOR('0000000000000000000002',#9,'P1',$,$,#5,#20,$,2.,1.);
#3=IFCWALLTYPE('0000000000000000000003',#9,'T1',$,$,(#40),$,$,$,.STANDARD.);
#10=IFCPRODUCTDEFINITIONSHAPE($,$,(#11));
#11=IFCSHAPEREPRESENTATION(#8,'Body','SweptSolid',(#12));
#20=IFCPRODUCTDEFINITIONSHAPE($,$,(#21));
#21=IFCSHAPEREPRESENTATION(#8,'Body','MappedRepresentation',(#22));
#22=IFCMAPPEDITEM(#23,#24);
#23=IFCREPRESENTATIONMAP(#25,#26);
#26=IFCSHAPEREPRESENTATION(#8,'Body','Brep',(#27));
#30=IFCPRESENTATIONLAYERASSIGNMENT('A-MURO',$,(#11),$);
#31=IFCPRESENTATIONLAYERWITHSTYLE('A-PUERTA',$,(#27),$,.T.,.F.,.F.,());
#40=IFCPROPERTYSET('0000000000000000000040',#9,'Pset_WallCommon',$,(#41,#42));
#41=IFCPROPERTYSINGLEVALUE('IsExternal',$,IFCBOOLEAN(.T.),$);
#42=IFCPROPERTYSINGLEVALUE('FireRating',$,IFCLABEL('EI 60'),$);
#43=IFCRELDEFINESBYTYPE('0000000000000000000043',#9,$,$,(#1),#3);
#44=IFCPROPERTYSET('0000000000000000000044',#9,'Pset_DoorCommon',$,(#41));
#45=IFCRELDEFINESBYPROPERTIES('0000000000000000000045',#9,$,$,(#2),#44);
#50=IFCSYSTEM('0000000000000000000050',#9,'Accesos',$,$);
#51=IFCRELASSIGNSTOGROUP('0000000000000000000051',#9,$,$,(#2),$,#50);
#60=IFCCLASSIFICATIONREFERENCE($,'Ss_25_10','Muros',#61);
#62=IFCRELASSOCIATESCLASSIFICATION('0000000000000000000062',#9,$,$,(#3),#60);
ENDSEC;
`
describe('the groups of the file', () => {
  const scan = new GroupScan(); for (let i = 0; i < IFC.length; i += 37) scan.push(IFC.slice(i, i + 37))
  const g = scan.end()
  it('finds layers through the shape, systems, classifications and properties', () => {
    expect(reachOf(g, { m: 'a', layer: 'a-muro' })).toEqual([1]); expect(reachOf(g, { m: 'a', layer: 'A-PUERTA' })).toEqual([2])
    expect(reachOf(g, { m: 'a', system: 'ACCESOS' })).toEqual([2]); expect(reachOf(g, { m: 'a', classification: 'Ss_25_10' })).toEqual([1])
    expect(reachOf(g, { m: 'a', property: { set: 'Pset_WallCommon', name: 'IsExternal', value: 'true' } })).toEqual([1])
    expect(reachOf(g, { m: 'a', property: { set: 'Pset_DoorCommon', name: 'IsExternal', value: 'true' }, layer: 'A-MURO' })).toEqual([]); expect(reachOf(g, { m: 'a', layer: 'no' })).toEqual([])
  })
  it('lists them with how many', () => {
    const l = listOf(g)
    expect(l.layer).toEqual([{ name: 'A-MURO', n: 1 }, { name: 'A-PUERTA', n: 1 }]); expect(l.property.map((p) => `${p.set}.${p.name}`)).toEqual(['Pset_DoorCommon.IsExternal', 'Pset_WallCommon.FireRating', 'Pset_WallCommon.IsExternal'])
  })
})
