import { describe, expect, it } from 'vitest'
import { pickRow, selectionAfterView, type SelectableRow } from './tree-selection'

const el = (id: number, modelId = 'm'): SelectableRow => ({
  kind: 'element', depth: 1, parentExpressId: 1, modelId, key: `${modelId}:${id}`,
  element: { expressId: id, globalId: `g${id}`, ifcClass: 'IfcWall', name: `W${id}` },
})
const rows = [{ kind: 'model-header' }, el(1), el(2), el(3), { kind: 'model-header' }, el(1, 'n'), el(2, 'n')]
const ref = (expressId: number, modelId = 'm') => ({ expressId, modelId })
const plain = { toggle: false, range: false }
const ctrl = { toggle: true, range: false }
const shift = { toggle: false, range: true }

describe('pickRow', () => {
  it('a plain click keeps only that row', () => {
    expect(pickRow(rows, [ref(1), ref(2)], 'm:1', el(3), plain)).toEqual({ selection: [ref(3)], anchor: 'm:3', lead: ref(3) })
  })
  it('Ctrl adds, and removes what is there', () => {
    expect(pickRow(rows, [ref(1)], 'm:1', el(3), ctrl).selection).toEqual([ref(1), ref(3)])
    expect(pickRow(rows, [ref(1), ref(3)], 'm:3', el(3), ctrl)).toMatchObject({ selection: [ref(1)], lead: ref(1) })
    expect(pickRow(rows, [ref(1)], 'm:1', el(1), ctrl)).toMatchObject({ selection: [], lead: null })
  })
  it('the same number in another file is another element', () => {
    expect(pickRow(rows, [ref(1)], 'm:1', el(1, 'n'), ctrl).selection).toEqual([ref(1), ref(1, 'n')])
  })
  it('Shift takes the range either way, skips headers and keeps its anchor', () => {
    expect(pickRow(rows, [ref(2)], 'm:2', el(1, 'n'), shift)).toEqual({ selection: [ref(2), ref(3), ref(1, 'n')], anchor: 'm:2', lead: ref(1, 'n') })
    expect(pickRow(rows, [ref(3)], 'm:3', el(1), shift).selection).toEqual([ref(1), ref(2), ref(3)])
  })
  it('Ctrl+Shift adds the range', () => {
    expect(pickRow(rows, [ref(2, 'n'), ref(1)], 'm:1', el(2), { toggle: true, range: true }).selection).toEqual([ref(2, 'n'), ref(1), ref(2)])
  })
  it('an anchor that is no longer listed starts over', () => {
    expect(pickRow(rows, [ref(9)], 'm:9', el(2), shift).selection).toEqual([ref(2)])
  })
})

describe('selectionAfterView', () => {
  const several = [ref(1), ref(2)]
  it('the echo of a tree pick keeps the several rows', () => {
    expect(selectionAfterView(several, { id: '2', modelId: 'm' })).toBe(several)
  })
  it('a click in the scene replaces them, even on one of them', () => {
    expect(selectionAfterView(several, { id: '2', modelId: 'm', picked: true })).toEqual([ref(2)])
    expect(selectionAfterView(several, { id: '1', modelId: 'n' })).toEqual([ref(1, 'n')])
  })
  it('a click on nothing clears', () => { expect(selectionAfterView(several, null)).toEqual([]) })
})
