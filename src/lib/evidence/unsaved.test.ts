import { describe, expect, it } from 'vitest'
import { dropUnsaved, leaveUnsaved, leftBy, missingIn, TAB, takeUnsaved } from './unsaved'

const boxOf = () => { const m = new Map<string, string>(); return () => ({ getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v) }, removeItem: (k: string) => { m.delete(k) } }) }
describe('what was being written when the page went away', () => {
  it('is there the next time, over the texts it was written over', () => {
    const box = boxOf(); expect(leaveUnsaved('v', { text: 'La mecánica 4 sigue parada', after: ['a'] }, box)).toBe(true)
    expect(takeUnsaved('v', { text: 'Todo bien', heads: ['b'] }, box)).toEqual({ text: 'La mecánica 4 sigue parada', after: ['a'], tab: TAB })
    expect(takeUnsaved('another', { text: '', heads: [] }, box)).toBeNull()
  })
  it('goes on from the part that did get kept', () => {
    const box = boxOf(); leaveUnsaved('v', { text: 'La mecánica 4 sigue parada', after: [] }, box)
    expect(takeUnsaved('v', { text: 'La mecánica', heads: ['b'] }, box)?.after).toEqual(['b'])
  })
  it('is nothing when it was all kept, when it was dropped or when it cannot be read', () => {
    const box = boxOf(); leaveUnsaved('v', { text: 'x', after: [] }, box)
    expect(takeUnsaved('v', { text: 'x', heads: ['b'] }, box)).toBeNull()
    dropUnsaved('v', TAB, box); expect(takeUnsaved('v', { text: '', heads: [] }, box)).toBeNull()
    box().setItem('ifc-site-unsaved:v', '{oops'); expect(takeUnsaved('v', { text: '', heads: [] }, box)).toBeNull()
  })
  it('another tab does not take away what this one left, and sees it arrive', () => {
    const box = boxOf(); leaveUnsaved('v', { text: 'Falta la luz del andén', after: ['a'] }, box, 'two')
    dropUnsaved('v', 'one', box); const left = leftBy('v', { key: 'ifc-site-unsaved:v', newValue: box().getItem('ifc-site-unsaved:v') })
    expect(left).toEqual({ text: 'Falta la luz del andén', after: ['a'], tab: 'two' }); expect(leftBy('v', { key: 'ifc-site-unsaved:v', newValue: null })).toBeNull(); expect(leftBy('w', { key: 'ifc-site-unsaved:v', newValue: '{}' })).toBeNull()
    // Between its last rest and closing, a part was kept, or all of it.
    expect(missingIn(left, { text: 'Falta la luz', heads: ['b'] })?.after).toEqual(['b']); expect(missingIn(left, { text: 'Falta la luz del andén', heads: ['b'] })).toBeNull()
    dropUnsaved('v', 'two', box); expect(box().getItem('ifc-site-unsaved:v')).toBeNull()
  })
  it('says when it could not be left', () => { expect(leaveUnsaved('v', { text: 'x', after: [] }, () => { throw new Error('private') })).toBe(false) })
})
