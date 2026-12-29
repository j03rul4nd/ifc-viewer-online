import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { PeopleList } from './People'
import { personOf } from './roster'

it('whose name begins like what is written goes first, and Enter chooses them', async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  const at = document.body.appendChild(document.createElement('div')), root = createRoot(at), chosen = vi.fn()
  // Omar is the usual one here: that puts them first only while nothing is written.
  await act(async () => { root.render(<PeopleList me="me" value={[]} items={[]} people={['Omar', 'Ana Martín', 'Marta'].map((x) => personOf(x))} note={(id) => ({ open: 0, ...(id === 'Omar' ? { why: 'Usual here' } : {}) })} onChange={chosen} />) })
  const field = at.querySelector('input')!
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(field, 'mar'); field.dispatchEvent(new Event('input', { bubbles: true })) })
  await act(async () => { field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })) })
  expect(chosen).toHaveBeenCalledWith(['Marta'])
  await act(async () => root.unmount())
})
it('of a thing that somebody has, a name is who has it now, and with both is another button', async () => {
  const at = document.body.appendChild(document.createElement('div')), root = createRoot(at), chosen = vi.fn(), done = vi.fn(), press = async (label: string): Promise<void> => { await act(async () => { [...at.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') ?? b.textContent ?? '').startsWith(label))!.click() }) }
  await act(async () => { root.render(<PeopleList hand me="me" value={['Omar']} items={[]} people={['Omar', 'Marta'].map((x) => personOf(x))} onDone={done} onChange={chosen} />) })
  await press('Marta too'); expect(chosen).toHaveBeenLastCalledWith(['Omar', 'Marta']); await press('Take Omar off'); expect(chosen).toHaveBeenLastCalledWith([])
  await act(async () => { [...at.querySelectorAll('li')].find((l) => l.textContent!.includes('Marta'))!.querySelector('button')!.click() }); expect(chosen).toHaveBeenLastCalledWith(['Marta'])
  const n = chosen.mock.calls.length; await act(async () => { [...at.querySelectorAll('li')].find((l) => l.textContent!.includes('Omar'))!.querySelector('button')!.click() }); expect(chosen).toHaveBeenCalledTimes(n); expect(done).toHaveBeenCalledTimes(4)
  await act(async () => root.unmount())
})
