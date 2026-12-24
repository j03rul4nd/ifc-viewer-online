// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { useHomeDrop } from './useHomeDrop'
import { useFileDragActive } from './useFileDragActive'

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true
let root: Root
let got: string[][]
let active: boolean
const Probe = ({ on }: { on: boolean }): null => {
  useHomeDrop(on, (f) => { got.push(f.map((x) => x.name)) })
  active = useFileDragActive(on).active
  return null
}
const show = (on: boolean): void => act(() => root.render(createElement(Probe, { on })))
beforeEach(() => { got = []; active = false; root = createRoot(document.createElement('div')); show(true) })
afterEach(() => { act(() => root.unmount()); document.body.innerHTML = '' })

const send = (type: string, names: string[] | null, target: EventTarget = document.body): boolean => {
  const e = new Event(type, { bubbles: true, cancelable: true })
  const files = (names ?? []).map((n) => new File(['x'], n))
  Object.defineProperty(e, 'dataTransfer', { value: names ? { types: ['Files'], files, items: null } : { types: ['text/plain'], files: [], items: null } })
  act(() => { target.dispatchEvent(e) })
  return e.defaultPrevented
}

describe('useHomeDrop', () => {
  it('takes any file from the browser, so the page is never left for it', () => {
    expect(send('dragover', ['a.ifc'])).toBe(true)
    expect(send('drop', ['a.ifc', 'b.ifc'])).toBe(true)
    expect(send('drop', ['notes.txt'])).toBe(true)
    expect(got).toEqual([['a.ifc', 'b.ifc'], ['notes.txt']])
  })
  it('leaves text and links alone', () => {
    expect(send('dragenter', null)).toBe(false)
    expect(active).toBe(false)
    expect(send('drop', null)).toBe(false)
    expect(got).toEqual([])
  })
  it('a picture dragged off the page itself is not a file being brought in', () => {
    document.body.dispatchEvent(new Event('dragstart', { bubbles: true }))
    send('dragenter', ['hero.webp'])
    expect(active).toBe(false)
    expect(send('drop', ['hero.webp'])).toBe(false)
    document.body.dispatchEvent(new Event('dragend', { bubbles: true }))
    send('dragenter', ['a.ifc'])
    expect(active).toBe(true)
    expect(got).toEqual([])
  })
  it('does not handle twice what a drop zone already took', () => {
    const zone = document.body.appendChild(document.createElement('div'))
    zone.addEventListener('drop', (e) => e.preventDefault())
    send('drop', ['a.ifc'], zone)
    expect(got).toEqual([])
  })
  it('is off on every other page', () => {
    show(false)
    expect(send('drop', ['a.ifc'])).toBe(false)
    expect(got).toEqual([])
  })
})
