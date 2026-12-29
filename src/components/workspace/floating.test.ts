import { afterEach, expect, it } from 'vitest'
import { leaveClosesIt } from './floating'

let off = (): void => undefined
afterEach(() => { off(); document.body.innerHTML = '' })
it('a menu closes when one presses elsewhere, goes on with the keyboard, or presses Escape', () => {
  document.body.innerHTML = '<details data-floating><summary tabindex="0">A</summary><button id="in">B</button></details><button id="out">C</button><details id="other" open><summary>D</summary></details>'
  off = leaveClosesIt(); const d = document.querySelector('details')!, press = (id: string): boolean => document.getElementById(id)!.dispatchEvent(new Event('pointerdown', { bubbles: true }))
  d.open = true; press('in'); expect(d.open).toBe(true); press('out'); expect(d.open).toBe(false)
  d.open = true; document.getElementById('in')!.focus(); expect(d.open).toBe(true); document.getElementById('in')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); expect(d.open).toBe(false); expect(document.activeElement?.localName).toBe('summary')
  d.open = true; document.getElementById('out')!.focus(); expect(d.open).toBe(false)
  // What is part of the page is not touched.
  expect((document.getElementById('other') as HTMLDetailsElement).open).toBe(true)
})
