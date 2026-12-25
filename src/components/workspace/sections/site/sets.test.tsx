import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { placesOf } from '../../../../lib/evidence/rows'
import { readSets } from '../../../../lib/evidence/sets'
import type { Delivery, Project } from '../../../../lib/workspace/projects/model'
import { clearDbs, installBrowser } from '../../../../lib/workspace/round/test-kit'
import SetsLine from './SetsLine'

// What a person does on the page of the project, with the storage of the tests under it.
const d = (stream: string, n: number, at: string, size = 1): Delivery => ({ id: `${stream}${n}`, stream, label: `v${n}`, at, fileName: `${stream}.ifc`, fileId: `f${n}`, size }) as unknown as Delivery
const P = (...l: Delivery[]): Project => ({ id: 'p', name: 'Casa', deliveries: l }) as unknown as Project
const A1 = d('A', 1, '2026-03-02T09:00:00Z'), S1 = d('S', 1, '2026-03-03T09:00:00Z'), S2 = d('S', 2, '2026-04-10T09:00:00Z'), house = P(A1, S1, S2)
let box: HTMLDivElement, root: Root
const settle = async (): Promise<void> => { await act(async () => { await new Promise((r) => setTimeout(r, 60)) }) }
const show = async (p: Project): Promise<void> => { await act(async () => root.render(<SetsLine project={p} />)); await settle() }
const button = (text: string): HTMLButtonElement => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent === text || x.getAttribute('aria-label') === text); if (!b) throw new Error(`no button ${text}: ${document.body.textContent}`); return b }
const press = async (text: string): Promise<void> => { await act(async () => button(text).click()); await settle() }
const write = async (sel: string, v: string): Promise<void> => { const i = document.querySelector<HTMLInputElement>(sel)!; await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(i, v); i.dispatchEvent(new Event('input', { bubbles: true })) }); await settle() }
const lines = (): string[] => [...document.querySelectorAll('[data-testid=project-set]')].map((x) => x.textContent!)
beforeEach(async () => { vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true); await installBrowser({ validator: async () => undefined, ids: async () => undefined }); clearDbs(); box = document.body.appendChild(document.createElement('div')); root = createRoot(box) })
afterEach(async () => { await act(async () => root.unmount()); box.remove(); vi.unstubAllGlobals() })

describe('the sets that counted, on the page of the project', () => {
  it('today is saved with two presses, and later it says what is behind', async () => {
    await show(house); await press('Save the set of today'); expect(document.querySelector<HTMLInputElement>('[role=dialog] input')!.value).toMatch(/^Delivery of \w/)
    await press('Save'); expect(document.querySelector('[role=dialog]')).toBeNull(); expect(lines()[0]).toContain('Everything up to date')
    await show(P(A1, S1, S2, d('S', 3, '2026-12-01T09:00:00Z'), d('S', 4, '2026-12-02T09:00:00Z'), d('M', 1, '2026-12-03T09:00:00Z')))
    expect(lines()[0]).toContain('2 versions behind: Structure · Without Air conditioning')
  })
  it('another day shows at once what there was, and that is what is saved', async () => {
    await show(house); await press('Save the set of today'); const day = (): string => document.querySelector('[data-testid=set-of-day]')!.textContent!
    expect(day()).toContain('Structurev2'); await write('input[type=date]', '2026-03-10'); expect(day()).toContain('Structurev1'); await write('input[type=date]', '2026-03-02'); expect(day()).toContain('StructureNothing yet that day')
    await write('input[type=date]', '2026-01-01'); expect(button('Save').disabled).toBe(true); await write('input[type=date]', '2999-01-01'); expect(button('Save').disabled).toBe(true)
    await write('input[type=date]', '2026-03-10'); await write('[role=dialog] input', 'March'); await press('Save')
    expect(readSets((await placesOf('p')).rows)).toMatchObject([{ name: 'March', day: '2026-03-10', sides: [{ delivery: 'A1' }, { delivery: 'S1' }] }])
  })
  it('another name, off the list, and back', async () => {
    await show(house); await press('Save the set of today'); await write('[role=dialog] input', 'One'); await press('Save')
    await press('Change: One'); await press('Rename'); await write('[role=dialog] input', 'Two'); await press('Save'); expect(lines()[0]).toMatch(/^Two/)
    await press('Change: Two'); await press('Take it off the list'); expect(lines()).toEqual([]); expect(document.activeElement?.textContent).toBe('Undo'); await press('Undo'); expect(lines()[0]).toMatch(/^Two/)
  })
  it('opens its own address; when it is too much for a tab, it is chosen first', async () => {
    const open = vi.fn(); vi.stubGlobal('open', open); await show(house); await press('Save the set of today'); await write('[role=dialog] input', 'One'); await press('Save'); await press('Open in 3D: One')
    const id = readSets((await placesOf('p')).rows)[0].id; expect(open.mock.calls[0][0]).toContain(`set=${id}`); expect(open.mock.calls[0][0]).not.toContain('only=')
    await show(P(A1, S1, { ...S2, size: 500 * 1048576 })); await press('Open in 3D: One'); expect(open).toHaveBeenCalledTimes(1); await press('Open 1 in 3D'); expect(open.mock.calls[1][0]).toContain('only=A')
  })
  it('one model alone is not a set: there is nothing', async () => { await show(P(A1)); expect(box.textContent).toBe('') })
})
