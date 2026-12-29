// The one card of a heap, as a person finds it: few lines, few words, the names
// of what is missing, and the two ways back.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Project } from '../../../../lib/workspace/projects/model'
import type { Row } from '../../../../lib/workspace/heap/work'

vi.mock('../../../../lib/evidence/flag', () => ({ isSiteOn: () => true }))
const did = vi.hoisted(() => ({ stopHeap: vi.fn(), undoHeap: vi.fn(async () => []), putRight: vi.fn(async (_: string, __: ReadonlyMap<number, string>): Promise<string[]> => []) }))
vi.mock('./run', async (old) => ({ ...(await old<object>()), ...did }))
import { HeapHere } from './HeapHere'
import './HeapCard'
import './PutRight'
import './Plans'
import { put, type Heap } from './state'
import { plansFor } from '../../sections/site/intake'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const project = { id: 'p1', name: 'Casa', client: '', check: { kind: 'profile', id: 'quality' }, deliveries: [] } as unknown as Project
let n = 0
const row = (name: string, kind: Row['kind'], place: Row['place'], more: Partial<Row> = {}): Row => ({ id: ++n, name, path: name, kind, place, thing: { path: name, name, size: 9, head: async () => new Uint8Array(), open: async () => new File(['x'], name) }, ...(place === 'photo' || place === 'document' ? { put: { id: `f${n}`, fresh: true } } : {}), ...more })
const lots = (k: number, f: (i: number) => Row): Row[] => Array.from({ length: k }, (_, i) => f(i))
/** The heap of the exam, as `sortHeap` leaves it. */
const sixty = (): Row[] => [
  ...lots(2, (i) => row(`m${i}.ifc`, 'model', 'version', { version: { projectId: 'p1', deliveryId: `d${i}` } })), ...lots(17, (i) => row(`IMG_${i}.jpg`, 'photo', 'photo')), ...lots(12, (i) => row(`Plano ${i}.pdf`, 'pdf', 'document')),
  ...lots(4, (i) => row(`Captura ${i}.png`, 'picture', 'document')), ...lots(5, (i) => row(`t${i}.xlsx`, 'table', 'document')), ...lots(6, (i) => row(`c${i}.docx`, 'document', 'document')), row('v.mp4', 'video', 'document'), row('raro.bin', 'unknown', 'document'),
  row('Requisitos.ids', 'rules', 'document'), row('Viejos.ids', 'rules', 'document', { wrong: { why: 'broken' } }), row('Acta.bcfzip', 'issues', 'document'), row('vacio.docx', 'document', 'none', { no: 'empty' }), ...lots(3, (i) => row(`IMG_${i}.jpg`, 'photo', 'none', { of: 'IMG_1.jpg' })),
]
const heap = (rows: Row[], more: Partial<Heap> = {}): Heap => ({ state: 'done', at: null, rows, junk: 5, bare: false, ...more })
let host: HTMLElement, root: Root
const show = async (): Promise<void> => { await act(async () => { root.render(<HeapHere project={project} />) }); for (let i = 0; i < 3; i++) await act(async () => { await vi.dynamicImportSettled() }) }
beforeEach(() => { n = 0; for (const f of Object.values(did)) f.mockClear(); host = document.createElement('div'); host.id = 'workspace-main'; document.body.append(host); root = createRoot(host) })
afterEach(() => { act(() => root.unmount()); host.remove(); put('p1', null) })
const $ = (s: string): HTMLElement | null => document.querySelector(s), card = (): HTMLElement => $('[data-testid=heap]')!
const press = async (text: string): Promise<void> => { const b = [...document.querySelectorAll('button')].filter((x) => x.textContent === text).pop(); if (!b) throw new Error(`no button ${text}`); await act(async () => { b.click(); await vi.dynamicImportSettled() }); await act(async () => { await vi.dynamicImportSettled() }) }
const choose = async (s: HTMLSelectElement, v: string): Promise<void> => act(async () => { s.value = v; s.dispatchEvent(new Event('change', { bubbles: true })) })

describe('the card of a heap', () => {
  it('nothing came: there is nothing on the page', async () => { await show(); expect(host.textContent).toBe('') })
  it('while it works: one line, its bar and Stop', async () => {
    put('p1', heap([], { state: 'working', at: { step: 'keep', done: 20, of: 60 } })); await show()
    expect(card().textContent).toContain('Putting each thing in its place: 20 of 60'); expect($('[role=progressbar]')!.getAttribute('aria-valuenow')).toBe('20')
    await press('Stop'); expect(did.stopHeap).toHaveBeenCalledWith('p1')
  })
  it('60 things in five lines, and what is missing by its name', async () => {
    put('p1', heap(sixty())); await show()
    expect(card().textContent).toContain('60 things came')
    const lines = [...card().querySelectorAll('li')].map((l) => l.querySelector('span')!.textContent)
    expect(lines).toEqual(['2 models, in as versions', '17 photos, with the photos of the site', '12 PDF, kept as documents', '17 documents, with the ones of the project (1 video). It is not known what 1 of them is: raro.bin.', '2 files of rules (IDS) · 1 file of issues (BCF), kept and not used yet'])
    expect([...card().querySelectorAll('[data-testid=heap-amiss]')].map((x) => x.textContent)).toEqual(['Not kept: vacio.docx. There is nothing in it.', expect.stringContaining('Viejos.ids is kept, but it cannot be used to check.')])
    expect($('[data-testid=heap-rest]')!.textContent).toBe('3 were repeated (IMG_0.jpg, IMG_1.jpg, IMG_2.jpg) · 5 system files left out')
    // The lines of what came: at most 60 words.
    expect(['60 things came', ...lines].join(' ').split(/\s+/).length).toBeLessThanOrEqual(60)
  })
  it('rules and issues that are in use are not said to be waiting', async () => {
    const rows = [row('Marzo.ids', 'rules', 'document'), row('Acta.bcfzip', 'issues', 'document')], use = (): string => $('[data-testid=heap-use] span')!.textContent!, at = async (p: object, h: Partial<Heap> = {}): Promise<string> => { put('p1', heap(rows, h)); await act(async () => { root.render(<HeapHere project={{ ...project, ...p } as Project} />) }); for (let i = 0; i < 3; i++) await act(async () => { await vi.dynamicImportSettled() }); return use() }
    expect(await at({})).toBe('1 file of rules (IDS) · 1 file of issues (BCF), kept and not used yet')
    expect(await at({ check: { kind: 'ids', name: 'Marzo.ids', xml: '' } })).toBe('1 file of rules (IDS) · 1 file of issues (BCF), kept. Not used yet: 1')
    // A version was checked with them, and the project asks for others now.
    expect(await at({ deliveries: [{ id: 'd', rules: 'Marzo.ids' }] }, { used: [rows[1].id] })).toBe('1 file of rules (IDS) · 1 file of issues (BCF), kept and in use')
  })
  it('it is there when the page comes back, in whatever state it is then', async () => {
    put('p1', heap([], { state: 'working' })); await show(); act(() => root.render(null)); expect($('[data-testid=heap]')).toBeNull()
    put('p1', heap(sixty())); await show(); expect(card().textContent).toContain('60 things came')
  })
  it('undo says exactly what goes and what stays, and then does it', async () => {
    put('p1', heap(sixty())); await show(); await press('Undo')
    const d = $('[role=dialog]')!.textContent!
    expect(d).toContain('2 versions, with their files and their reviews · 17 photos · 32 documents'); expect(d).toContain('What was here before stays'); expect(did.undoHeap).not.toHaveBeenCalled()
    await press('Take it away'); expect(did.undoHeap).toHaveBeenCalledWith('p1')
  })
  it('put right: nothing moves until it is saved, and what could not is named', async () => {
    const rows = sixty(), shot = rows.find((r) => r.kind === 'picture')!; did.putRight.mockResolvedValueOnce(['Captura 0.png'])
    put('p1', heap(rows)); await show(); await press('Put right')
    const list = [...document.querySelectorAll('select')], one = list.find((s) => s.getAttribute('aria-labelledby') === `heap-row-${shot.id}`)!
    expect([...one.options].map((o) => o.value)).toEqual(['photo', 'document', 'none', 'plan']); expect(one.value).toBe('document')
    // A letter cannot be a photo, nor a version.
    expect([...list.find((s) => s.getAttribute('aria-labelledby') === `heap-row-${rows.find((r) => r.name === 'c0.docx')!.id}`)!.options].map((o) => o.value)).toEqual(['document', 'none'])
    await choose(one, 'photo'); expect(did.putRight).not.toHaveBeenCalled(); await press('Save')
    expect([...did.putRight.mock.calls[0][1]]).toEqual([[shot.id, 'photo']]); expect($('[role=dialog] [role=alert]')!.textContent).toContain('Captura 0.png')
  })
  it('the PDF that are plans go to the page that lays them', async () => {
    history.replaceState(null, '', '/workspace/projects/p1'); put('p1', heap(sixty())); await show(); await press('Lay the ones that are plans')
    const boxes = [...document.querySelectorAll<HTMLInputElement>('[role=dialog] input[type=checkbox]')]; expect(boxes).toHaveLength(12)
    await act(async () => { boxes[3].click() }); await press('Lay them')
    expect(plansFor('p1').map((f) => f.name)).toEqual(['Plano 3.pdf']); expect(location.pathname).toBe('/workspace/projects/p1/site')
  })
  it('300 things are still one card, and undone they are one line', async () => {
    put('p1', heap(lots(300, (i) => row(`IMG_${i}.jpg`, 'photo', 'photo')), { junk: 0 })); await show()
    expect(document.querySelectorAll('[data-testid=heap]')).toHaveLength(1); expect(card().querySelectorAll('li')).toHaveLength(1)
    await act(async () => put('p1', heap([], { state: 'undone', stay: ['a.pdf'], junk: 0 }))); expect(card().textContent).toContain('These stay, because somebody has used them since: a.pdf')
    await press('Close'); expect($('[data-testid=heap]')).toBeNull()
  })
})
