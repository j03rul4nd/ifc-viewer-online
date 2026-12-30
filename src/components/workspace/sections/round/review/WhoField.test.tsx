// A name is chosen, not typed: what is read in the field is what is saved. And
// the places of the buttons, that never change.
import { act, createRef, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { savePerson } from '../../../../../lib/workspace/projects/gate'
import Actions, { type ActionsHandle, type Asking } from './Actions'
import { wordsOf } from './say'
import WhoField from './WhoField'

const names = ['Diego Sanz', 'Marta Ruiz', 'María Gil']
let at: HTMLElement, root: Root
beforeEach(() => { (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true; savePerson('Joel'); at = document.createElement('div'); document.body.append(at); root = createRoot(at) })
afterEach(() => { act(() => root.unmount()); at.remove() })
const show = (x: JSX.Element): void => act(() => root.render(x)), box = (): HTMLInputElement => at.querySelector('input[role=combobox]')!, options = (): HTMLElement[] => [...at.querySelectorAll<HTMLElement>('[role=option]')], said = (sel = '[data-action]'): Array<string | null> => [...at.querySelectorAll(sel)].map((x) => x.textContent)
const type = (v: string): void => act(() => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(box(), v); box().dispatchEvent(new Event('input', { bubbles: true })) })
const down = (): void => act(() => { box().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true })) }), enter = (): void => act(() => { box().form!.requestSubmit() })

it('"Mar", the arrow and Enter is Marta Ruiz; going round brings back what was typed', () => {
  const saved = vi.fn(), Box = (): JSX.Element => { const [who, set] = useState(''); return <form onSubmit={(e) => { e.preventDefault(); saved(who) }}><WhoField label="Who" list="People" value={who} names={names} disabled={false} className="" input={createRef()} onChange={set} onPick={() => undefined} /></form> }
  show(<Box />)
  type('Mar'); expect(options().map((x) => x.textContent)).toEqual(['Marta Ruiz', 'María Gil'])
  down(); down(); down(); expect(box().value).toBe('Mar')
  down(); expect([box().value, box().getAttribute('aria-activedescendant')]).toEqual(['Marta Ruiz', options()[0].id])
  enter(); expect(saved).toHaveBeenLastCalledWith('Marta Ruiz')
  type('maria'); act(() => options()[0].click()); expect(box().value).toBe('María Gil')
})

const ask = (o: Partial<Asking> = {}): Asking => ({ slots: ['assign', 'accept', 'later'], can: ['assign', 'accept', 'later'], propose: 'assign', suggest: null, names, reasons: [], ...o }), w = wordsOf('es')
it('the places do not change with what is proposed, and the key of a person opens the form with the name written', () => {
  const onDo = vi.fn(), ref = createRef<ActionsHandle>(), it_ = (a: Asking): JSX.Element => <Actions ref={ref} ask={a} w={w} busy={false} failed="" onDo={onDo} />
  show(it_(ask({ propose: 'accept' }))); expect([said(), said('[data-proposed]')]).toEqual([['Asignar', 'Está bien así', 'Más tarde'], ['Está bien así']])
  show(it_(ask({ suggest: { who: 'Marta Ruiz', because: 'x' } }))); expect([said(), said('[data-proposed]')]).toEqual([['Asignar a Marta Ruiz', 'Está bien así', 'Más tarde'], ['Asignar a Marta Ruiz']])
  act(() => ref.current!.press(0)); expect(onDo).not.toHaveBeenCalled()
  expect([box().value, document.activeElement === box(), box().selectionEnd, ref.current!.open()]).toEqual(['Marta Ruiz', true, 10, true])
  enter(); expect(onDo).toHaveBeenLastCalledWith('assign', { who: 'Marta Ruiz' })
  // Its button, with the name on it, is one click.
  act(() => { ref.current!.close() }); act(() => at.querySelector<HTMLElement>('[data-action=assign] button')!.click())
  expect(onDo).toHaveBeenCalledTimes(2)
})
it('one that cannot be done keeps its place, and several say how many they are', () => {
  show(<Actions ask={ask({ can: ['later'], propose: 'later' })} w={w} busy={false} failed="" onDo={vi.fn()} />)
  expect([...at.querySelectorAll<HTMLButtonElement>('[data-action] button')].map((x) => x.disabled)).toEqual([true, true, false])
  show(<Actions ask={ask({ count: 5, suggest: { who: 'Marta', because: '' } })} w={w} busy={false} failed="" onDo={vi.fn()} />)
  expect(said()).toEqual(['Asignar (5)', 'Está bien así (5)', 'Más tarde (5)'])
})
it('without the name of who decides nothing is given, and it is said where to write it', () => {
  localStorage.clear(); const onDo = vi.fn()
  show(<Actions ask={ask({ names: [] })} w={w} busy={false} failed="" onDo={onDo} />); act(() => at.querySelector<HTMLElement>('[data-action=assign] button')!.click()); type('Marta')
  expect(at.querySelector('[role=alert]')).toBeNull(); enter(); expect(onDo).not.toHaveBeenCalled()
  const mine = document.activeElement as HTMLInputElement; expect([mine.getAttribute('aria-invalid'), document.getElementById(mine.getAttribute('aria-describedby')!)?.textContent]).toEqual(['true', at.querySelector('[role=alert]')!.textContent])
  act(() => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(mine, 'Dora'); mine.dispatchEvent(new Event('input', { bubbles: true })) }); expect(at.querySelector('[role=alert]')).toBeNull()
  enter(); expect(onDo).toHaveBeenLastCalledWith('assign', expect.objectContaining({ who: 'Marta' }))
})
