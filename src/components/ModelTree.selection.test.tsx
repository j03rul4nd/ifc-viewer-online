// @vitest-environment jsdom
// Several rows of the tree, and the takeoff button that measures them.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { SpatialElement, SpatialNode } from '../types'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k: string, o?: { count?: number }) => (o?.count === undefined ? k : `${k}:${o.count}`), i18n: { language: 'en' } }),
  initReactI18next: { type: '3rdParty', init: () => {} },
}))
// jsdom has no layout: every row is "visible".
vi.mock('@tanstack/react-virtual', () => ({
  useVirtualizer: ({ count }: { count: number }) => ({
    getTotalSize: () => count * 30, scrollToIndex: () => {},
    getVirtualItems: () => Array.from({ length: count }, (_, index) => ({ index, key: index, start: index * 30 })),
  }),
}))

import ModelTree from './ModelTree'
import { TakeoffSection } from './measure/TakeoffSection'
import { useEditorStore } from '../stores/editorStore'
import { useValidationStore } from '../stores/validationStore'

const wall = (id: number): SpatialElement => ({ expressId: id, globalId: `g${id}`, ifcClass: 'IfcWall', name: `W${id}` })
const node = (id: number, ifcClass: string, children: SpatialNode[], containedElements: SpatialElement[] = []): SpatialNode =>
  ({ expressId: id, globalId: `g${id}`, ifcClass, name: `N${id}`, children, containedElements })
const TREE = [node(1, 'IfcProject', [node(2, 'IfcBuildingStorey', [], [wall(10), wall(11), wall(12), wall(13)])])]

;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true
let root: Root, host: HTMLDivElement
const onSelect = vi.fn(), onClear = vi.fn()

function App() {
  const selection = useEditorStore((s) => s.selection)
  return <>
    <ModelTree onSelectElement={onSelect} onClearSelection={onClear} />
    <TakeoffSection selection={selection} viewerApiRef={{ current: null }} settings={{ locale: 'en' } as never} onFlash={() => {}} />
  </>
}

beforeEach(() => {
  onSelect.mockClear(); onClear.mockClear()
  useEditorStore.setState({ selection: [] })
  useValidationStore.setState({ spatialTrees: { m: TREE }, decompMaps: {} })
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
  act(() => root.render(<App />))
  // Open every level: the storey's walls must be listed.
  act(() => (host.querySelector('[aria-label="actions.expandAll"]') as HTMLElement).click())
})
afterEach(() => { act(() => root.unmount()); host.remove() })

const row = (id: number) => host.querySelector(`#tree-row-m_${id}`) as HTMLElement
const click = (id: number, init: MouseEventInit = {}) => act(() => { row(id).dispatchEvent(new MouseEvent('click', { bubbles: true, ...init })) })
const key = (k: string, init: KeyboardEventInit = {}) => act(() => {
  host.querySelector('[role=tree]')!.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init }))
})
const ids = () => useEditorStore.getState().selection.map((r) => r.expressId)

describe('model tree selection and takeoff', () => {
  it('Ctrl adds and removes; the button counts them', () => {
    click(10); click(12, { ctrlKey: true })
    expect(ids()).toEqual([10, 12])
    expect(host.textContent).toContain('takeoff.run:2')
    expect(row(12).getAttribute('aria-selected')).toBe('true')
    expect(onSelect).toHaveBeenLastCalledWith(12, 'm', 'extend')
    click(12, { metaKey: true })
    expect(ids()).toEqual([10])
    click(10, { ctrlKey: true })
    expect(ids()).toEqual([])
    expect(onClear).toHaveBeenCalledTimes(1)
  })
  it('Shift takes the range', () => {
    click(10); click(12, { shiftKey: true })
    expect(ids()).toEqual([10, 11, 12])
    expect(host.textContent).toContain('takeoff.run:3')
  })
  it('a storey counts its elements, once, with or without some of them picked too', () => {
    click(2)
    expect(host.textContent).toContain('takeoff.run:4')
    click(11, { ctrlKey: true })
    expect(host.textContent).toContain('takeoff.run:4')
  })
  it('a plain tap still picks one row and says so', () => {
    click(10); click(11)
    expect(ids()).toEqual([11])
    expect(onSelect).toHaveBeenLastCalledWith(11, 'm', 'row')
  })
  it('keyboard: arrows move, Shift extends, Ctrl+Space adds, and the window does not see them', () => {
    const outside = vi.fn()
    window.addEventListener('keydown', outside)
    click(10); key('ArrowDown'); expect(ids()).toEqual([11])
    key('ArrowDown', { shiftKey: true }); expect(ids()).toEqual([11, 12])
    key('Home'); expect(ids()).toEqual([1])
    click(10); key('ArrowDown', { ctrlKey: true }); key('ArrowDown', { ctrlKey: true })
    expect(ids()).toEqual([10])
    key(' ', { ctrlKey: true }); expect(ids()).toEqual([10, 12])
    expect(outside).not.toHaveBeenCalled()
    key('w'); expect(outside).toHaveBeenCalledTimes(1)
    window.removeEventListener('keydown', outside)
  })
})
