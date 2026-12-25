import { describe, expect, it } from 'vitest'
import { dropUnsaved, leaveUnsaved, takeUnsaved } from './unsaved'

const boxOf = () => { const m = new Map<string, string>(); return () => ({ getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v) }, removeItem: (k: string) => { m.delete(k) } }) }
describe('what was being written when the page went away', () => {
  it('is there the next time, over the texts it was written over', () => {
    const box = boxOf(); expect(leaveUnsaved('v', { text: 'La mecánica 4 sigue parada', after: ['a'] }, box)).toBe(true)
    expect(takeUnsaved('v', { text: 'Todo bien', heads: ['b'] }, box)).toEqual({ text: 'La mecánica 4 sigue parada', after: ['a'] })
    expect(takeUnsaved('another', { text: '', heads: [] }, box)).toBeNull()
  })
  it('goes on from the part that did get kept', () => {
    const box = boxOf(); leaveUnsaved('v', { text: 'La mecánica 4 sigue parada', after: [] }, box)
    expect(takeUnsaved('v', { text: 'La mecánica', heads: ['b'] }, box)?.after).toEqual(['b'])
  })
  it('is nothing when it was all kept, when it was dropped or when it cannot be read', () => {
    const box = boxOf(); leaveUnsaved('v', { text: 'x', after: [] }, box)
    expect(takeUnsaved('v', { text: 'x', heads: ['b'] }, box)).toBeNull()
    dropUnsaved('v', box); expect(takeUnsaved('v', { text: '', heads: [] }, box)).toBeNull()
    box().setItem('ifc-site-unsaved:v', '{oops'); expect(takeUnsaved('v', { text: '', heads: [] }, box)).toBeNull()
  })
  it('says when it could not be left', () => { expect(leaveUnsaved('v', { text: 'x', after: [] }, () => { throw new Error('private') })).toBe(false) })
})
