import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { beforeAll, expect, it, vi } from 'vitest'
import { fullStores, installBrowser } from '../../../lib/workspace/round/test-kit'

vi.stubEnv('VITE_FEATURE_SITE', '1')
await installBrowser({ validator: async () => undefined, ids: async () => undefined })
const { default: Papers } = await import('./Papers'), { attachFiles } = await import('../../../lib/evidence/attach'), { createProject } = await import('../../../lib/workspace/projects/model'), { changeProjects, loadProjects } = await import('../../../lib/workspace/projects/store'), rowsOf = await import('../../../lib/evidence/rows'), { readOrder, sayPaper } = await import('../../../lib/workspace/papers/order'), { evidenceOf } = await import('../../../lib/evidence/store')
await import('./Names')
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
const rest = async (n = 8): Promise<void> => { for (let i = 0; i < n; i++) await act(async () => { await new Promise((r) => setTimeout(r, 15)) }) }
let id = '', ids: string[] = [], box: HTMLElement, root: Root
const $ = <T extends HTMLElement>(q: string): T => { const e = document.querySelector<T>(q); expect(e, q).toBeTruthy(); return e! }
const click = async (e: HTMLElement, more: MouseEventInit = {}): Promise<void> => { await act(async () => { e.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ...more })) }); await rest() }
const word = (t: string): HTMLElement => { const b = [...document.querySelectorAll<HTMLElement>('button')].find((x) => x.textContent === t); expect(b, t).toBeTruthy(); return b! }
const type = async (e: HTMLInputElement, v: string, key = ''): Promise<void> => { await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(e, v); e.dispatchEvent(new Event('input', { bubbles: true })) }); if (key) await act(async () => { e.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })) }); await rest() }
const names = (): string[] => [...document.querySelectorAll<HTMLElement>('[data-paper] [aria-keyshortcuts="F2"]')].map((e) => e.textContent!), said = (): string => $('[data-testid="documents-said"]').textContent!
const order = async (): Promise<ReturnType<typeof readOrder>> => readOrder((await rowsOf.placesOf(id)).rows, '')
const f2 = async (name: string): Promise<void> => { await act(async () => { $(`button[title="${name}"]`).dispatchEvent(new KeyboardEvent('keydown', { key: 'F2', bubbles: true, cancelable: true })) }) }

beforeAll(async () => {
  changeProjects((l) => createProject(l, { name: 'House', check: { kind: 'profile', id: 'quality' } })[0]); const p = loadProjects()[0]; id = p.id
  ids = (await attachFiles(id, ['a', 'b', 'c'].map((n) => new File([n], `${n}.txt`)), null, 'M')).ids
  box = document.body.appendChild(document.createElement('div')); root = createRoot(box); await act(async () => root.render(<Papers project={p} />)); await rest(12)
})

it('a name is changed in its place, keeps its ending, and Undo gives back the one it had', async () => {
  await f2('a.txt'); await type($('[data-testid="name-edit"] input'), 'Acta', 'Enter')
  expect(names()).toContain('Acta.txt'); expect((await evidenceOf(id)).papers.map((p) => p.name).sort()).toEqual(['a.txt', 'b.txt', 'c.txt'])
  await click(word('Undo')); expect(names()).toContain('a.txt'); expect(names()).not.toContain('Acta.txt')
})
it('Esc leaves the name as it was', async () => { await f2('b.txt'); await type($('[data-testid="name-edit"] input'), 'Other', 'Escape'); expect(names()).toContain('b.txt') })
it('another tab renamed it while this one was writing: it is said, and Undo gives back the other one', async () => {
  const b = (await evidenceOf(id)).papers.find((p) => p.name === 'b.txt')!.id
  await f2('b.txt'); await act(async () => { await rowsOf.tellRows(id, 'Ana', 'person', sayPaper([b], { name: 'Hers.txt' })) }); await rest()
  await type($('[data-testid="name-edit"] input'), 'Mine', 'Enter'); expect(said()).toContain('Hers.txt'); expect(names()).toContain('Mine.txt')
  await click(word('Undo')); expect(names()).toContain('Hers.txt'); expect((await order()).of(b).name).toBe('Hers.txt')
})
it('two that end up with one name are still two', async () => { await f2('c.txt'); await type($('[data-testid="name-edit"] input'), 'a', 'Enter'); expect(names().filter((n) => n === 'a.txt')).toHaveLength(2); await click(word('Undo')) })
it('ticks a range with Shift, puts a new label on all of them in one go, and filters by it', async () => {
  const faces = [...document.querySelectorAll<HTMLElement>('[data-face-of]')]; await click(faces[0], { ctrlKey: true }); await click(faces[2], { shiftKey: true }); expect($('[data-testid="papers-some"]').textContent).toContain('3 chosen')
  await click(word('Labels')); await type($('[data-testid="label-pick"] input'), 'Paid', 'Enter'); expect(said()).toContain('Paid: put on 3'); expect((await order()).labels.map((l) => l.name)).toEqual(['Paid'])
  await click(word('Undo')); expect((await order()).labels).toEqual([])
  await click(word('Done'))
})
it('looks in the names and says how many of how many', async () => {
  const input = $<HTMLInputElement>('[data-testid="papers-search"] input'); await act(async () => input.focus()); await type(input, 'hers'); expect($('[data-testid="papers-count"]').textContent).toBe('1 of 3 papers'); expect(names()).toEqual(['Hers.txt'])
  await click($('[aria-label="Take all the filters off"]')); expect(names()).toHaveLength(3)
})
it('with no room left it says so, and the name on the page is the one that is saved', async () => {
  fullStores.add('rows')
  try { await f2('Hers.txt'); await type($('[data-testid="name-edit"] input'), 'Lost', 'Enter'); expect(said()).toContain('nothing changed'); expect(names()).toContain('Hers.txt'); expect(names()).not.toContain('Lost.txt') } finally { fullStores.clear() }
})
it('several are deleted at once and Undo brings all of them back', async () => {
  const faces = [...document.querySelectorAll<HTMLElement>('[data-face-of]')]; await click(faces[0], { ctrlKey: true }); await click(faces[1], { ctrlKey: true }); await click(word('Delete')); await click([...document.querySelectorAll<HTMLElement>('[role="dialog"] button')].find((b) => b.textContent === 'Delete')!); await rest(20)
  expect((await evidenceOf(id)).papers).toHaveLength(1); await click(word('Undo')); await rest(20); expect((await evidenceOf(id)).papers).toHaveLength(3); expect(names()).toContain('Hers.txt')
})
it('something else done after deleting does not take away the way back of it: one Undo after another', async () => {
  const faces = [...document.querySelectorAll<HTMLElement>('[data-face-of]')]; await click(faces[0], { ctrlKey: true }); await click(word('Delete')); await click([...document.querySelectorAll<HTMLElement>('[role="dialog"] button')].find((b) => b.textContent === 'Delete the file')!); await rest(20)
  expect((await evidenceOf(id)).papers).toHaveLength(2); const left = names()[0]; await f2(left); await type($('[data-testid="name-edit"] input'), 'Later', 'Enter'); expect(names().join()).toContain('Later')
  await click(word('Undo')); await rest(20); expect(names().join()).not.toContain('Later'); expect(said()).toContain('deleted'); await click(word('Undo')); await rest(20); expect((await evidenceOf(id)).papers).toHaveLength(3)
})
it('with every paper deleted there is no list, and Undo is still there', async () => {
  const faces = [...document.querySelectorAll<HTMLElement>('[data-face-of]')]; await click(faces[0], { ctrlKey: true }); await click(faces[2], { shiftKey: true }); await click(word('Delete')); await click([...document.querySelectorAll<HTMLElement>('[role="dialog"] button')].find((b) => b.textContent === 'Delete')!); await rest(20)
  expect((await evidenceOf(id)).papers).toHaveLength(0); await click(word('Undo')); await rest(20); expect((await evidenceOf(id)).papers).toHaveLength(3); expect(names()).toContain('Hers.txt')
  await act(async () => root.unmount())
})
