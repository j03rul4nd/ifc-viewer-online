import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { SpatialNode } from '../types'
import { useEditorStore } from '../stores/editorStore'
import { useValidationStore } from '../stores/validationStore'
import { actionGroups, currentSelectionSources, setSelectedVisible, severalSelected } from './selection-actions'
import { clearsSelection } from './ui/selection-escape'

const el = (expressId: number) => ({ expressId, globalId: `g${expressId}`, ifcClass: 'IfcWall', name: `w${expressId}` })
const storey = (expressId: number, ...ids: number[]) =>
  ({ expressId, globalId: '', ifcClass: 'IfcBuildingStorey', name: 'S', children: [], containedElements: ids.map(el) }) as unknown as SpatialNode
const pick = (...refs: [string, number][]) =>
  useEditorStore.setState({ selection: refs.map(([modelId, expressId]) => ({ modelId, expressId })) })

beforeEach(() => {
  useValidationStore.setState({
    spatialTrees: { A: [storey(1, 10, 11), storey(2, 12)], B: [storey(1, 10)] },
    decompMaps: { A: new Map([[10, [100, 101]]]) },
  })
})
const groups = (id: number, model: string) => actionGroups(currentSelectionSources(), id, model)

describe('acting on the selection', () => {
  it('one element is not a selection of several; a storey is its elements', () => {
    pick(['A', 10]); expect(severalSelected(currentSelectionSources())).toBeNull()
    pick(); expect(severalSelected(currentSelectionSources())).toBeNull()
    pick(['A', 1]); expect(severalSelected(currentSelectionSources())?.byModel).toEqual(new Map([['A', [10, 11]]]))
    pick(['A', 2]); expect(severalSelected(currentSelectionSources())?.count).toBe(1)
  })

  it('covers the whole selection only from an element that is in it', () => {
    pick(['A', 1], ['B', 10])
    const all = [['A', [10, 11]], ['B', [10]]]
    expect(groups(1, 'A')).toEqual({ several: true, groups: all })
    expect(groups(11, 'A').groups).toEqual(all)
    expect(groups(101, 'A').several).toBe(true)      // a part of a selected assembly
    expect(groups(12, 'A')).toEqual({ several: false, groups: [['A', [12]]] })
  })

  it('hides and shows all of them, with the parts of each assembly', () => {
    const set = vi.fn()
    pick(['A', 10], ['A', 12], ['B', 10])
    setSelectedVisible(set, 12, false, 'A')
    expect(set.mock.calls).toEqual([[[10, 100, 101, 12], false, 'A'], [[10], false, 'B']])
    set.mockClear()
    setSelectedVisible(set, 11, true, 'A')
    expect(set.mock.calls).toEqual([[[11], true, 'A']])
    set.mockClear()
    setSelectedVisible(set, 2, false, 'B', [5, 6])
    expect(set.mock.calls).toEqual([[[5, 6], false, 'B']])
  })
})

describe('Escape', () => {
  const press = (target: Element, on = { panels: [] as string[], walking: false }) => {
    let got = false
    const h = (e: Event) => { got = clearsSelection(e as KeyboardEvent, on) }
    document.addEventListener('keydown', h, { once: true })
    target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    return got
  }
  it('drops the selection, unless something nearer owns the key', () => {
    document.body.innerHTML = '<input><div id="t"></div>'
    const t = document.querySelector('#t')!
    expect(press(t)).toBe(true)
    expect(press(t, { panels: ['properties'], walking: false })).toBe(true)
    expect(press(t, { panels: ['measurement'], walking: false })).toBe(false)
    expect(press(t, { panels: [], walking: true })).toBe(false)
    expect(press(document.querySelector('input')!)).toBe(false)
    document.body.innerHTML += '<div role="dialog"></div>'
    expect(press(document.body)).toBe(false)
  })
})
