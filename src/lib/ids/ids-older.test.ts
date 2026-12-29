import { describe, expect, it } from 'vitest'
import { parseIds } from './ids-parser'
import { checkSpec } from './ids-engine'
import type { IdsElement, IdsSpecification } from './ids-types'
import { IdsDocumentSchema } from '../worker-schemas'

const doc = (requirements: string, applicability = ''): string => `<?xml version="1.0"?>
<ids:ids xmlns:ids="http://standards.buildingsmart.org/IDS" xmlns:xs="http://www.w3.org/2001/XMLSchema">
<ids:info><ids:title>t</ids:title></ids:info><ids:specifications>
<ids:specification name="Doors" ifcVersion="IFC4" minOccurs="0" maxOccurs="unbounded">
<ids:applicability minOccurs="0"><ids:entity><ids:name><ids:simpleValue>IFCDOOR</ids:simpleValue></ids:name></ids:entity>${applicability}</ids:applicability>
<ids:requirements>${requirements}</ids:requirements></ids:specification></ids:specifications></ids:ids>`
const door = (psets: IdsElement['psets'] = {}): IdsElement => ({ expressId: 1, ifcClass: 'IFCDOOR', name: 'D1', attributes: { Name: 'D1' }, psets })
const run = (xml: string, el: IdsElement) => checkSpec(parseIds(xml).specifications[0], [el])

// Published today by Statsbygg (Norway) in SIMBA 2.1: IDS 0.9x writes <name>, not <baseName>.
const OLD = `<ids:property datatype="IfcLabel" minOccurs="1" maxOccurs="unbounded"><ids:propertySet><ids:simpleValue>Pset_DoorCommon</ids:simpleValue></ids:propertySet><ids:name><ids:simpleValue>FireRating</ids:simpleValue></ids:name></ids:property>`

describe('files of IDS 0.9x', () => {
  it('ask for the property they name, and a door without it fails', () => {
    expect(parseIds(doc(OLD)).specifications[0].requirements[0].facet).toMatchObject({ kind: 'property', baseName: { simpleValue: 'FireRating' }, dataType: 'IFCLABEL' })
    expect(run(doc(OLD), door()).status).toBe('fail')
    expect(run(doc(OLD), door({ Pset_DoorCommon: { FireRating: 'EI30' } })).status).toBe('pass')
  })
  it('do not take an old measure name that is not an IFC type for one', () => {
    const f = parseIds(doc(OLD.replace('datatype="IfcLabel"', 'measure="String"'))).specifications[0].requirements[0].facet
    expect(f).not.toHaveProperty('dataType')
  })
})

describe('what cannot be read', () => {
  it('is never a pass, and says what it was', () => {
    const r = run(doc('<ids:geometry><ids:value/></ids:geometry>'), door())
    expect(r).toMatchObject({ status: 'na', skippedReason: 'unread', unsupported: ['geometry'], applicableCount: 0 })
  })
  it('does not hide a failure of what can be read', () => {
    expect(run(doc(OLD + '<ids:geometry/>'), door())).toMatchObject({ status: 'fail', failedCount: 1, unsupported: ['geometry'] })
  })
  it('in which elements it is about, nothing is said of any element', () => {
    expect(run(doc(OLD, '<ids:geometry/>'), door())).toMatchObject({ status: 'na', skippedReason: 'unread', failedCount: 0 })
  })
  it('a partOf with more conditions than IDS has is one of those', () => {
    const p = '<ids:partOf relation="IFCRELAGGREGATES"><ids:entity><ids:name><ids:simpleValue>IFCSPACE</ids:simpleValue></ids:name></ids:entity><ids:property/></ids:partOf>'
    expect(run(doc(p), door()).skippedReason).toBe('unread')
  })
  it('a note in the file is not a requirement', () => {
    expect(parseIds(doc(OLD + '<xs:annotation/>')).specifications[0]).not.toHaveProperty('unread')
  })
})

it('several patterns in one restriction are alternatives', () => {
  const x = OLD.replace('</ids:property>', '<ids:value><xs:restriction base="xs:string"><xs:pattern value="EI[0-9]+"/><xs:pattern value="REI[0-9]+"/></xs:restriction></ids:value></ids:property>')
  for (const [v, s] of [['EI30', 'pass'], ['REI60', 'pass'], ['x', 'fail']]) expect(run(doc(x), door({ Pset_DoorCommon: { FireRating: v } })).status).toBe(s)
})

// The check runs in a worker, and what is sent to it goes through a schema that
// drops every field it does not name. Looking only at the engine did not see that.
describe('the whole specification reaches the worker', () => {
  const arrives = (specification: IdsSpecification): IdsSpecification => IdsDocumentSchema.parse({ specifications: [specification] }).specifications[0]

  it('loses no field on the way', () => {
    const full: Required<IdsSpecification> = {
      name: 'a', description: 'b', ifcVersions: ['IFC4'], identifier: 'c', instructions: 'd', cardinality: 'prohibited',
      applicability: [{ kind: 'entity', name: { simpleValue: 'IFCDOOR' } }],
      requirements: [{ facet: { kind: 'material' }, cardinality: 'optional' }],
      unread: { applicability: ['geometry'], requirements: ['geometry'] },
      except: [[{ kind: 'storey', name: { simpleValue: 'Roof' } }, { kind: 'attribute', name: { simpleValue: 'Name' }, value: { simpleValue: 'X' } }]],
    }
    expect(arrives(full)).toEqual(full)
  })

  it('a rule that cannot be read is still not a pass at the other side', () => {
    // The part we understand is met, so with the mark lost this door would pass.
    const [spec] = parseIds(doc(OLD + '<ids:geometry><ids:value/></ids:geometry>')).specifications
    expect(checkSpec(arrives(spec), [door({ Pset_DoorCommon: { FireRating: 'EI30' } })])).toMatchObject({ status: 'na', skippedReason: 'unread' })
  })
})
