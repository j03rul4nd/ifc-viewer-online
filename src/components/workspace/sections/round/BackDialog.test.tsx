// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import BackDialog from './BackDialog'

it('says from which version it was made, each thing that would be lost, and three ways out; the keyboard is on leaving it out', () => {
  const el = (n: string, c = 'IFCWALL') => ({ g: n, n, c, storey: 'Planta baja' }), lost = [{ el: el('Muro sur'), did: 'changed', kind: 'moved', option: 'lacks', summary: { key: 'moved_mm', params: { mm: 200, dir: 'E' } } }, { el: el('Trastero', 'IFCSPACE'), did: 'added', kind: 'added', option: 'lacks' }]
  const box = document.createElement('div'); document.body.append(box); const root = createRoot(box), onAnswer = vi.fn()
  act(() => root.render(createElement(BackDialog, { onAnswer, line: { id: 1, name: 'casa.ifc', back: { current: { label: 'v2' }, label: 'v3', from: { label: 'v1' }, sure: true, lost, n: 2 } } as never })))
  const t = document.body.textContent!, press = (x: string): void => act(() => [...document.querySelectorAll('button')].find((b) => b.textContent!.includes(x))!.click())
  expect(t).toContain('It is older than v2, which you already have.'); expect(t).toContain('It was made from v1: it does not have what was changed in v2.'); expect(t).toContain('It would go back to how it was: 2'); expect(t).toMatch(/Muro sur · Planta baja · it would be as before\. In v2: /); expect(t).toContain('Trastero · Planta baja · it would not be there: v2 added it')
  expect(document.activeElement!.textContent).toBe('Do not add it')
  press('Add it as v3 anyway'); press('It is another solution'); press('Do not add it'); expect(onAnswer.mock.calls).toEqual([['next'], ['option'], [null]]); act(() => root.unmount())
})
