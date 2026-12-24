// @vitest-environment jsdom
// The requirements of a project, as the person who has to fix them gets them.
import { describe, expect, it } from 'vitest'
import { asksOf } from './gather'

describe('what a requirement asks for', () => {
  it('its fields and its words, and nothing when two have one name', () => {
    const spec = (name: string, set: string): string => `<specification name="${name}" ifcVersion="IFC4" instructions="Ask the fire engineer"><applicability minOccurs="0" maxOccurs="unbounded"><entity><name><simpleValue>IFCWALL</simpleValue></name></entity></applicability><requirements><property cardinality="required"><propertySet><simpleValue>${set}</simpleValue></propertySet><baseName><simpleValue>FireRating</simpleValue></baseName></property></requirements></specification>`
    const xml = `<?xml version="1.0"?><ids xmlns="http://standards.buildingsmart.org/IDS"><info><title>t</title></info><specifications>${spec('Fire', 'Pset_WallCommon')}${spec('Two', 'A')}${spec('Two', 'B')}</specifications></ids>`
    expect([...asksOf({ check: { kind: 'ids', name: 'x', xml } })]).toEqual([['ids:Fire', { need: ['Pset_WallCommon.FireRating'], want: 'Ask the fire engineer' }], ['ids:Two', { need: ['A.FireRating', 'B.FireRating'], want: '' }]])
    expect([asksOf({ check: { kind: 'ids', name: 'x', xml: '<' } }).size, asksOf({ check: { kind: 'profile', id: 'basic' } }).size]).toEqual([0, 0])
  })
})
