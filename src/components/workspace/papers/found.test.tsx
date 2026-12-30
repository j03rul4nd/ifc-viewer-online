// What a paper says is found, what a filter leaves out is said, and an amount without taxes is never a total.
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { beforeAll, expect, it, vi } from 'vitest'
import { installBrowser } from '../../../lib/workspace/round/test-kit'
import type { Paper } from './model'

vi.stubEnv('VITE_FEATURE_SITE', '1')
await installBrowser({ validator: async () => undefined, ids: async () => undefined })
const { default: Papers } = await import('./Papers'), { attachFiles } = await import('../../../lib/evidence/attach'), { createProject } = await import('../../../lib/workspace/projects/model'), { changeProjects, loadProjects } = await import('../../../lib/workspace/projects/store'), rows = await import('../../../lib/evidence/rows'), { sayPaper } = await import('../../../lib/workspace/papers/order'), store = await import('../../../lib/workspace/papers/faces-store'), { zipName } = await import('./save'), { paperT } = await import('./strings'), { withNumber } = await import('./Named'), { papersSay } = await import('../search/papers-say')
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
const rest = async (n = 8): Promise<void> => { for (let i = 0; i < n; i++) await act(async () => { await new Promise((r) => setTimeout(r, 15)) }) }
const text = (q: string): string => [...document.querySelectorAll<HTMLElement>(q)].map((e) => e.textContent).join('\n'), names = (): string[] => [...document.querySelectorAll<HTMLElement>('[data-paper] [aria-keyshortcuts="F2"]')].map((e) => e.textContent!)
const type = async (v: string): Promise<void> => { const e = document.querySelector<HTMLInputElement>('[data-testid="papers-search"] input')!; await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(e, v); e.dispatchEvent(new Event('input', { bubbles: true })) }); await rest() }
let id = '', ids: string[] = []

beforeAll(async () => {
  changeProjects((l) => createProject(l, { name: 'House', check: { kind: 'profile', id: 'quality' } })[0]); const p = loadProjects()[0]; id = p.id
  const add = async (n: string, body: string): Promise<string> => (await attachFiles(id, [new File([body], n)], null, 'M')).ids[0]
  ids = [await add('one.txt', 'Suministros\nAlbarán AT-2291\nTOTAL: 1.081,74 €'), await add('two.txt', 'El sumidero sifónico de la terraza'), await add('three.txt', 'nada')]
  await rows.tellRows(id, 'M', 'person', [...sayPaper([ids[0]], { total: 1081.74, money: 'EUR' }), ...sayPaper([ids[1]], { net: 1358, money: 'EUR' })])
  await act(async () => createRoot(document.body.appendChild(document.createElement('div'))).render(<Papers project={p} />)); for (let i = 0; i < 30 && names().length < 3; i++) await rest()
})

it('an amount that is only known without taxes says so in the list', () => { const all = document.body.textContent!; expect(all).toMatch(/Without taxes: .*1,358\.00/); expect(all).toMatch(/1,081\.74/) })
it.each([['1081.74', 'one.txt'], ['AT2291', 'one.txt'], ['sifonico', 'two.txt']])('%s is found, and it says where', async (q, name) => {
  await type(q); for (let i = 0; i < 40 && !names().length; i++) await rest(4)
  expect(names()).toEqual([name]); expect(text('[data-testid="found-in"]')).toMatch(q === '1081.74' ? /In its amount/ : /It says: “.+”/)
})
it('the search of the workspace gives the same ones, with the page to open and what to look for in it', async () => {
  const s = await papersSay(loadProjects(), [], 'en'); for (const [q, n, as] of [['1081,74', 0, undefined], ['at2291', 0, 'AT-2291'], ['sifónico', 1, 'sifonico']] as const) {
    const l = s.find(q).items; expect(l).toHaveLength(1); expect(l[0].target).toEqual({ type: 'path', path: `projects/${id}?tab=documents&doc=${ids[n]}${as ? `&find=${as}` : ''}` })
  }
  expect(s.find('ladrillo').items).toEqual([])
})
it('a filter by amount says how many it leaves out, and a press shows them', async () => {
  await type(''); const field = [...document.querySelectorAll<HTMLInputElement>('[data-testid="papers-choices"] input[inputmode="decimal"]')][0]; expect(field).toBeTruthy()
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(field, '400'); field.dispatchEvent(new Event('input', { bubbles: true })) }); await rest()
  expect(names()).toEqual(['one.txt']); expect(text('[data-testid="papers-left-out"]')).toBe('They only say it without taxes: 1\nWithout an amount: 1')
  await act(async () => { [...document.querySelectorAll<HTMLElement>('[data-testid="papers-left-out"] button')][1].click() }); await rest(); expect(names()).toEqual(['three.txt'])
})
it('its words go with its face when the paper is deleted for good', async () => {
  const p = [{ id: ids[1], name: 'two.txt' }]; expect((await store.textsKept(p)).size).toBe(1); await store.dropFaces([ids[1]]); expect((await store.textsKept(p)).size).toBe(0)
})
it('the ZIP has the name of the project and the day, in the language of who takes it', () => {
  const at = new Date(2026, 11, 28, 23, 30); expect(zipName((t, v) => paperT('es', t, v), 'Casa Ivo: fase 1/2', at)).toBe('Casa Ivo- fase 1-2, documentos del 2026-12-28.zip'); expect(zipName((t, v) => paperT('de', t, v), 'Haus', at)).toBe('Haus, Dokumente vom 2026-12-28.zip')
})
it('a note that an invoice names is the one with that number, and not the one of another supplier', () => {
  const x = (n: string, supplier: string, number: string, kind = 'note'): Paper => ({ p: { id: n }, newest: null, i: { data: { supplier: supplier ? { v: supplier } : undefined, number: { v: number }, kind } } }) as unknown as Paper
  const inv = x('i', 'Ferrallas Soler, S.A.', '2026-311', 'invoice'), list = [inv, x('a', 'FERRALLAS SOLER SA', 'FS/26/0418'), x('b', 'Otra Casa S.L.', 'FS/26/0418'), x('c', '', 'fs-26-0418'), x('d', 'Ferrallas Soler, S.A.', 'FS/26/0418', 'invoice')]
  expect(withNumber({ list }, inv, 'FS/26/0418').map((q) => q.p.id)).toEqual(['a', 'c']); expect(withNumber({ list }, inv, 'FS/26/0433')).toEqual([])
})
