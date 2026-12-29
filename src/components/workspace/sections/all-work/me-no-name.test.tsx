// @vitest-environment jsdom
// A problem given to "Me" by somebody who has not said their name: it said that it was given, and it was of nobody.
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { beforeEach, expect, it, vi } from 'vitest'
import { ME } from '../../../../lib/workspace/work/work-all'
import type { All } from './data'
import { WhoPick } from './pick'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const all = (me: string): All => ({ entries: [], projects: [], people: [{ id: ME, name: me || 'Me', initials: 'M' }, { id: 'Ana', name: 'Ana', initials: 'A' }], today: '2026-12-27', me, open: new Map(), now: { current: null }, name: (id: string) => (id === ME ? me || 'Me' : id) }) as unknown as All
const open = async (me: string, single: boolean, given: string[][]): Promise<void> => {
  document.body.innerHTML = ''; const at = document.body.appendChild(document.createElement('div'))
  await act(async () => createRoot(at).render(<WhoPick value={[]} all={all(me)} single={single} hand label="Who" onChange={(l) => given.push(l)} />)); await act(async () => at.querySelector('button')!.click())
}
const press = async (t: RegExp): Promise<void> => { const b = [...document.querySelectorAll<HTMLElement>('button,[role=option]')].reverse().find((x) => t.test(x.textContent ?? '')); expect(b, `${t} in ${document.body.textContent}`).toBeTruthy(); await act(async () => b!.click()) }
beforeEach(() => localStorage.clear())

it('with no name, it is asked there, and the problem gets it', async () => {
  const given: string[][] = []; await open('', true, given); await press(/Me0 open/); expect(given).toEqual([])
  const i = document.querySelector<HTMLInputElement>('[data-testid=who-am-i] input')!; expect(i).toBeTruthy()
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(i, ' Marta '); i.dispatchEvent(new Event('input', { bubbles: true })) }); await press(/^Save$/)
  expect(given).toEqual([['Marta']]); expect(document.querySelector('[data-testid=who-am-i]')).toBeNull()
})
it('with a name nothing is asked, nor for somebody else', async () => {
  const given: string[][] = []; await open('Marta', true, given); await press(/Marta .you.0 open/); await open('', true, given); await press(/Ana0 open/); expect(given).toEqual([[ME], ['Ana']])
})
