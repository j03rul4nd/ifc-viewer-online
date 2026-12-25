// The property editor beside each type: a select for true/false, a message for
// text that does not fit, and the type handed on with the edit.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import i18n from '../i18n/config'
import { PsetRow } from './Sidebar'
import type { IFCProperty } from '../lib/ifc-item-data'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
let host: HTMLDivElement
let root: Root
beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(() => { act(() => root.unmount()); host.remove() })

const onEdit = vi.fn()
async function edit(prop: Partial<IFCProperty>, dirty = new Map<string, string>(), types = new Map<string, string>()): Promise<void> {
  onEdit.mockReset()
  await act(async () => {
    root.render(<PsetRow pset={{ expressId: 1, name: 'Pset_WallCommon', properties: [{ expressId: 9, name: 'P', value: null, ...prop }] }}
      elementExpressId={2} onEditProperty={onEdit} defaultOpen dirtyProps={dirty} dirtyTypes={types} />)
  })
  const pencil = host.querySelector<HTMLButtonElement>('button[title="Edit"]')
  if (pencil) act(() => pencil.click())
}
function type(value: string): void {
  const el = host.querySelector<HTMLInputElement | HTMLSelectElement>('input, select')!
  const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype
  act(() => {
    Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, value)
    el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }))
  })
  if (el instanceof HTMLInputElement) act(() => { el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })) })
}

describe('PsetRow editing', () => {
  it('offers true, false and unknown for a boolean', async () => {
    await edit({ value: true, type: 'IFCBOOLEAN' })
    expect([...host.querySelectorAll('option')].map((o) => o.value)).toEqual(['true', 'false', ''])
    type('false')
    expect(onEdit).toHaveBeenCalledWith('Pset_WallCommon', 'P', 9, 'true', 'false', 'IFCBOOLEAN')
  })

  it('keeps a logical unknown apart from no value', async () => {
    await edit({ value: null, type: 'IFCLOGICAL' })
    expect([...host.querySelectorAll('option')].map((o) => o.value)).toEqual(['true', 'false', 'unknown'])
    expect(host.querySelector('select')!.value).toBe('unknown')
  })

  it('says what is wrong beside the field and does not save', async () => {
    await edit({ value: 5, type: 'IFCREAL' })
    type('abc')
    expect(onEdit).not.toHaveBeenCalled()
    expect(host.querySelector('[role="alert"]')?.textContent).toContain('number')
    expect(host.querySelector('input')?.getAttribute('aria-invalid')).toBe('true')
    type('2,5')
    expect(onEdit).toHaveBeenCalledWith('Pset_WallCommon', 'P', 9, '5', '2.5', 'IFCREAL')
  })

  it('asks which number "1,234" is in English, and reads it in Spanish', async () => {
    await edit({ value: 5, type: 'IFCREAL' })
    type('1,234')
    expect(onEdit).not.toHaveBeenCalled()
    expect(host.querySelector('[role="alert"]')?.textContent).toMatch(/1234 .*1\.234/)
    const language = vi.spyOn(i18n, 'language', 'get').mockReturnValue('es')
    try {
      await edit({ value: 6, type: 'IFCREAL' })
      type('1,234')
      expect(onEdit).toHaveBeenCalledWith('Pset_WallCommon', 'P', 9, '6', '1.234', 'IFCREAL')
    } finally { language.mockRestore() }
  })

  it('does not record an edit that changes nothing', async () => {
    await edit({ value: 5, type: 'IFCREAL' })
    type('5,0')
    expect(onEdit).not.toHaveBeenCalled()
  })

  it('edits a value a fix has already typed with the type of the fix', async () => {
    await edit({ value: 'Yes', type: 'IFCLABEL' }, new Map([['9', 'true']]), new Map([['9', 'IfcBoolean']]))
    expect(host.querySelector('select')?.value).toBe('true')
  })

  it('offers no edit for an enumerated or list property', async () => {
    await edit({ value: 'NEW', type: 'IFCLABEL', readOnly: true })
    expect(host.querySelector('input, select')).toBeNull()
  })

  it('shows every value of a list, a range and an enumeration, and says why there is no pencil', async () => {
    const cases: Array<[Partial<IFCProperty>, string, string]> = [
      [{ value: 'a', values: ['a', 'b', 'c'], shape: 'list' }, 'a, b, c', 'List'],
      [{ value: 9, values: [9, 5], range: { lower: 5, upper: 9 }, shape: 'range' }, '5 – 9', 'Range'],
      [{ value: 'NEW', shape: 'enumeration' }, 'NEW', 'fixed set'],
    ]
    for (const [prop, value, why] of cases) {
      await edit({ ...prop, readOnly: true })
      expect(host.querySelector('button[title="Edit"]')).toBeNull()
      expect(host.textContent).toContain(value)
      expect(host.textContent).toContain(why)
    }
  })

  it('offers no edit of a type value the element overrides', async () => {
    await edit({ value: 'x', overridden: true })
    expect(host.querySelector('button[title="Edit"]')).toBeNull()
    expect(host.textContent).toContain('its own value')
  })
})
