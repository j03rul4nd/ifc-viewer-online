// @vitest-environment jsdom
// A table is seen, joined by a person, shown in the card of its element, and taken back. With the storage and the desk of verdad.
import { Blob as NodeBlob, File as NodeFile } from 'node:buffer'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
vi.mock('../../../../lib/evidence/flag', () => ({ isSiteOn: () => true }))
const read = vi.hoisted(() => ({ files: 0 }))
vi.mock('../../../../lib/evidence/store', async (old) => { const m = await old<typeof import('../../../../lib/evidence/store')>(); return { ...m, fileOf: async (...a: Parameters<typeof m.fileOf>) => { read.files++; return m.fileOf(...a) } } })
import { say } from '../../../../lib/evidence/store'
import { keepDocument } from '../../../../lib/evidence/paper'
import { evidenceOf } from '../../../../lib/evidence/store'
import type { Proof } from '../../../../lib/evidence/types'
import { savePerson } from '../../../../lib/workspace/projects/gate'
import { changeProjects } from '../../../../lib/workspace/projects/store'
import type { Project } from '../../../../lib/workspace/projects/model'
import { putSnapshot } from '../../../../lib/workspace/round/store'
import { clearDbs, installBrowser } from '../../../../lib/workspace/round/test-kit'
import { book, doorLines, doors, guidOf, model } from '../../../../lib/workspace/tables/exam.fixture'
import { forgetTables } from '../../../../lib/workspace/tables/run'
import { joinOf } from './asking'
import RowsOf from './RowsOf'
import TableLook from './TableLook'

const project = { v: 1, id: 'p', name: 'Nave', client: '', created: '2026-12-01', updated: '2026-12-01', check: { kind: 'profile', id: 'general' }, deliveries: [{ id: 'v1', label: 'v1', at: '2026-12-01T00:00:00Z', fileName: 'a.ifc', size: 1, sha256: '', score: 1, total: 0, errors: 0, warnings: 0, byRule: {}, newIssues: 0, fixedIssues: 0, checkKey: 'k' }] } as unknown as Project
let box: HTMLDivElement, root: Root
const settle = async (): Promise<void> => { for (let i = 0; i < 12; i++) await act(async () => { await new Promise((r) => setTimeout(r, 25)); await vi.dynamicImportSettled() }) }
const button = (s: string): HTMLButtonElement => [...document.querySelectorAll('button')].find((b) => b.textContent === s)!
const press = async (s: string): Promise<void> => { expect(button(s), s).toBeTruthy(); await act(async () => button(s).click()); await settle() }
const $ = (s: string): HTMLElement | null => document.querySelector(s)
const add = async (name: string, bytes: Uint8Array): Promise<Proof> => { const id = await keepDocument('p', new NodeFile([bytes], name) as unknown as File, 'Ana'); return (await evidenceOf('p')).papers.find((p) => p.id === id)! }
const show = async (x: React.ReactNode): Promise<void> => { await act(async () => root.render(x)); await settle() }
const change = async (s: HTMLSelectElement, value: string): Promise<void> => { await act(async () => { Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!.call(s, value); s.dispatchEvent(new Event('change', { bubbles: true })) }); await settle() }
beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true); vi.stubGlobal('Blob', NodeBlob); vi.stubGlobal('File', NodeFile)
  await installBrowser({ validator: async () => undefined, ids: async () => undefined }); vi.stubGlobal('Worker', undefined); clearDbs(); savePerson('Nuria'); forgetTables(); read.files = 0
  box = document.body.appendChild(document.createElement('div')); root = createRoot(box)
  changeProjects(() => [project]); await putSnapshot('v1', { id: 'v1', elements: model() } as never)
})
afterEach(async () => { await act(async () => root.unmount()); box.remove(); vi.unstubAllGlobals() })

it('shows it at once, joins it when somebody says so, and it can be taken back', async () => {
  const p = await add('mediciones.xlsx', await book([{ name: 'Puertas', lines: doorLines() }]))
  await show(<TableLook project={project} proof={p} onClose={() => undefined} />)
  const says = (): string => $('[data-testid=table-says]')!.textContent!
  expect(says()).toContain('212 of 230 rows are in the model'); expect(says()).toContain('By the column “GlobalId”, that has the identifier of each element.'); expect(says()).not.toContain('Joined with')
  expect([...document.querySelectorAll('thead th')].map((h) => h.textContent)).toEqual(['Row', 'GlobalId', 'Marca', 'Descripción', 'Planta', 'Ancho (m)', 'Fecha', 'Importe'])
  expect(document.querySelectorAll('tbody tr')).toHaveLength(60); expect($('[data-is=out] th')!.textContent).toContain('not in the model')
  expect($('[data-testid=table-missing]')!.textContent).toBe('18 rows are not in the model'); expect($('[data-testid=table-repeated]')!.textContent).toBe('3 values are in several rows'); expect($('[data-testid=table-without]')!.textContent).toBe('31 elements of the same kinds have no row'); expect($('[data-testid=table-apart]')!.textContent).toContain('1 row is not counted')
  expect($('[data-testid=table-limits]')!.textContent).toContain('1 cell has a formula whose result was not saved'); expect(joinOf((await evidenceOf('p')).papers[0])).toBeNull()
  await press('Join it with the model')
  expect(says()).toContain('Joined with the model'); expect(says()).toContain('Now each element shows its row.'); expect(button('Join it with the model')).toBeUndefined()
  const kept = (await evidenceOf('p')).papers[0]; expect(joinOf(kept)).toEqual({ sheet: 'Puertas', head: 3, column: 'GlobalId', by: 'guid' }); expect(kept.said).toHaveLength(1); expect(kept.said[0].by).toBe('Nuria')
  await press('Undo'); expect(joinOf((await evidenceOf('p')).papers[0])).toBeNull(); expect(button('Join it with the model')).toBeTruthy()
})

it('by another column of a person, and separated again', async () => {
  const p = await add('mediciones.xlsx', await book([{ name: 'Puertas', lines: doorLines() }])); await show(<TableLook project={project} proof={p} onClose={() => undefined} />)
  const d = $('[data-testid=table-column]') as HTMLDetailsElement; await act(async () => { d.open = true; d.dispatchEvent(new Event('toggle')) })
  const s = d.querySelector('select')!; expect([...s.options].map((o) => o.textContent)).toContain('Marca · mark · 212'); await change(s, '1|tag'); expect($('[data-testid=table-says]')!.textContent).toContain('By the column “Marca”')
  await press('Join it with the model'); expect(joinOf((await evidenceOf('p')).papers[0])).toEqual({ sheet: 'Puertas', head: 3, column: 'Marca', by: 'tag' })
  await act(async () => root.unmount()); root = createRoot(box); await show(<TableLook project={project} proof={p} onClose={() => undefined} />)
  expect($('[data-testid=table-says]')!.dataset.joined).toBe('true'); await press('Separate it from the model'); expect($('[data-testid=table-says]')!.textContent).toContain('It is not joined any more.'); expect(joinOf((await evidenceOf('p')).papers[0])).toBeNull()
  await press('Undo'); expect(joinOf((await evidenceOf('p')).papers[0])?.column).toBe('Marca')
})

it('two columns that fit as well: it asks, and there is nothing to join until somebody says', async () => {
  const p = await add('huecos.csv', new TextEncoder().encode(['Muro,Puerta', ...Array.from({ length: 20 }, (_, i) => `${guidOf(1001 + i)},${guidOf(i + 1)}`)].join('\n'))); await show(<TableLook project={project} proof={p} onClose={() => undefined} />)
  expect($('[data-testid=table-says]')!.textContent).toContain('Two columns fit as well'); expect(button('Join it with the model')).toBeUndefined()
  await press('Puerta · identifier'); expect($('[data-testid=table-says]')!.textContent).toContain('By the column “Puerta”'); expect(button('Join it with the model')).toBeTruthy()
})

it('says why one does not open, and that no column names anything', async () => {
  const old = await add('viejo.xls', Uint8Array.from([0xd0, 0xcf, 0x11, 0xe0, 1, 2])); await show(<TableLook project={project} proof={old} onClose={() => undefined} />); expect($('[data-testid=table-fault]')!.textContent).toContain('before 2007')
  const p = await add('precios.csv', new TextEncoder().encode('Partida;Precio\nHormigón;80,5\nAcero;1,2\n')); await show(<TableLook key="2" project={project} proof={p} onClose={() => undefined} />); expect($('[data-testid=table-says]')!.textContent).toBe('No column of this sheet names elements of the model.'); expect(document.querySelectorAll('tbody tr')).toHaveLength(2)
})

it('says what changed since the one before', async () => {
  const a = await add('mediciones-v1.xlsx', await book([{ name: 'Puertas', lines: doorLines() }])), now = doors().map((l) => [...l]); now[1][4] = 2; now[2][3] = 'Ático'; now[3][2] = 'Otra'; now.push([guidOf(236), 500236, 'Puerta 80', 'Planta 2', 0.8, null, 240])
  const b = await add('mediciones-v2.xlsx', await book([{ name: 'Puertas', lines: doorLines(now) }])); await say('p', 'Ana', new Map([[b.id, [{ what: 'link', value: { to: 'proof', id: a.id }, from: 'person' }]]]))
  await show(<TableLook project={project} proof={b} onClose={() => undefined} />); const c = $('[data-testid=table-changes]')!; expect(c.textContent).toBe('4 rows changed since mediciones-v1.xlsx')
  const d = c.querySelector('details')!; await act(async () => { d.open = true; d.dispatchEvent(new Event('toggle')) }); expect(c.textContent).toContain('Ancho (m): 0.8 → 2'); expect(c.textContent).toContain('Planta: Planta 1 → Ático'); expect(c.textContent).toContain('1 new row')
  await show(<TableLook key="a" project={project} proof={a} onClose={() => undefined} />); expect(document.body.textContent).toContain('There is a newer version: mediciones-v2.xlsx')
})

it('the card of an element: nothing and no file read with none joined; its row once it is; and from there, the table', async () => {
  const p = await add('mediciones.xlsx', await book([{ name: 'Puertas', lines: doorLines() }]))
  await show(<RowsOf projectId="p" deliveryId="v1" guid={guidOf(50)} />); expect(box.innerHTML).toBe(''); expect(read.files).toBe(0)
  await act(async () => { await say('p', 'Nuria', new Map([[p.id, [{ what: 'table', value: { sheet: 'Puertas', head: 3, column: 'GlobalId', by: 'guid' } }]]])) }); await settle()
  expect(read.files).toBe(1); expect($('h4')!.textContent).toBe('mediciones.xlsx'); expect([...document.querySelectorAll('dl')].map((d) => d.dataset.row)).toEqual(['53', '54']); expect($('dl')!.textContent).toContain('Marca500050')
  await show(<RowsOf projectId="p" deliveryId="v1" guid={guidOf(1)} />); expect(document.querySelectorAll('dl')).toHaveLength(1); expect(read.files).toBe(1)
  await press('See the table'); expect($('[role=dialog]')!.textContent).toContain('212 of 230 rows are in the model')
  await show(<RowsOf projectId="p" deliveryId="v1" guid={guidOf(240)} />); expect(box.innerHTML).toBe('')
})
