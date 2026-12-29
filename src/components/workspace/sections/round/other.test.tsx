// The round page when its round cannot be believed as it is: of another
// comparison, or of another building. And a version deleted, with rounds and without.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, createElement, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { ThemeProvider } from '../../../../theme'
import { emptyModel } from '../../../../lib/workspace/round/elements'
import { changeProjects, loadProjects } from '../../../../lib/workspace/projects/store'
import { getRound, putRound } from '../../../../lib/workspace/round/store'
import { clearDbs, installBrowser } from '../../../../lib/workspace/round/test-kit'
import type { Delivery, Project } from '../../../../lib/workspace/projects/model'
import type { CompareFailure, Round } from '../../../../lib/workspace/round/types'
import DeliveryDetail from '../projects/DeliveryDetail'
import { RoundContext } from './on'
import RoundPage from './RoundPage'
import IntakeDialog from './IntakeDialog'
import type { Answer, Line } from './session'

const made = vi.hoisted(() => ({ calls: [] as string[] }))
vi.mock('../../../../lib/workspace/round/prepare', async (orig) => ({ ...await orig<object>(), makeRound: async (p: string, d: string) => { made.calls.push(`${p}/${d}`); return null } }))
vi.mock('react-i18next', async (orig) => ({ ...await orig<object>(), useTranslation: () => ({ t: (k: string) => k, i18n: { language: 'es' } }) }))

const d = (n: number): Delivery => ({ id: `d${n}`, label: `v${n}`, at: `2026-01-0${n}T00:00:00.000Z`, fileName: `casa-P0${n}.ifc`, sha256: `${n}`, size: 1, score: 50, total: 7, errors: 7, warnings: 0, byRule: { R1: 7 }, newIssues: 0, fixedIssues: 3, checkKey: 'profile:quality' })
const project: Project = { id: 'p', name: 'Casa', client: '', discipline: '', check: { kind: 'profile', id: 'quality' }, minScore: null, created: '', updated: '', deliveries: [d(1), d(2), d(3)] }
const round = (id: string, fromId: string | null, failure: CompareFailure = null): Round => ({ v: 1, id, projectId: 'p', fromId, stream: '', at: '', items: [], counts: { new: 0, same: 4, fixed: 3, gone: 0, unknown: 0 }, proposals: [], quantities: null, timings: { total: 1 }, model: emptyModel(failure) })
let root: Root, box: HTMLDivElement
const show = async (x: ReactNode, on = true): Promise<string> => { await act(async () => { root.render(createElement(ThemeProvider, null, createElement(RoundContext.Provider, { value: on }, x))); await new Promise((r) => setTimeout(r, 60)) }); return document.body.textContent ?? '' }
const press = async (name: string | RegExp): Promise<void> => { const b = [...document.querySelectorAll('button')].find((x) => (typeof name === 'string' ? x.textContent === name : name.test(x.textContent ?? '')))!; await act(async () => { b.click(); await new Promise((r) => setTimeout(r, 80)) }) }
const g = globalThis as unknown as Record<string, unknown>, was = g.indexedDB
/** Waits for what comes from the disk and from the parts loaded when they are needed. */
const until = (f: () => void): Promise<void> => vi.waitFor(async () => { await act(async () => { await new Promise((r) => setTimeout(r, 20)) }); f() }, { timeout: 10_000, interval: 5 })
beforeEach(async () => {
  vi.stubGlobal('matchMedia', (media: string) => ({ matches: false, media, addEventListener: () => undefined, removeEventListener: () => undefined }))
  clearDbs(); localStorage.clear(); made.calls = []
  const none = async (): Promise<void> => {}
  await installBrowser({ validator: none, ids: none })
  g.IS_REACT_ACT_ENVIRONMENT = true
  changeProjects(() => [project])
  box = document.body.appendChild(document.createElement('div')); root = createRoot(box)
})
afterEach(async () => { await act(async () => root.unmount()); document.body.innerHTML = ''; g.indexedDB = was; history.replaceState(null, '', '/') })

describe('a round of another comparison', () => {
  it('shows no numbers, offers to compare again, and cannot be sent', async () => {
    await putRound(round('d2', 'gone'))
    for (const path of ['', '/send']) {
      history.replaceState(null, '', `/workspace/projects/p/round/d2${path}`)
      await show(createElement(RoundPage, { key: path, project, deliveryId: 'd2' }))
      await until(() => expect([...document.querySelectorAll('button')].map((b) => b.textContent)).toContain('Volver a comparar'))
      const said = document.body.textContent ?? ''
      expect(said).toContain('Hay que volver a compararla')
      expect(said).not.toMatch(/comparada con|Arreglados|Enviar|Acta/)
    }
    // By itself, and only once.
    expect(made.calls).toEqual(['p/d2'])
  })
  it('one of the version it says is shown as always', async () => {
    await putRound(round('d2', 'd1'))
    const said = await show(createElement(RoundPage, { project, deliveryId: 'd2' }))
    expect(document.querySelector('h1')?.textContent).toBe('v2'); expect(said).toContain('Casa · comparada con v1')
    expect(said).toContain('Preparar el envío')
  })
})

describe('a round of another building', () => {
  it('says it in one sentence, without a list of what was not compared, until somebody says it is the same project', async () => {
    await putRound({ ...round('d3', 'd2', 'other-model'), counts: { new: 0, same: 0, fixed: 0, gone: 0, unknown: 90 } })
    await show(createElement(RoundPage, { project, deliveryId: 'd3' }))
    await until(() => { expect(document.body.textContent).toContain('v3 parece de otro edificio'); expect(document.body.textContent).toContain('Problemas encontrados') })
    const said = document.body.textContent ?? ''
    expect(said).toContain('Pasarla a su propio proyecto')
    expect(said).not.toMatch(/no se pudieron comparar|sin comparar|Arreglados|Preparar el envío/)
    await press('Es el mismo proyecto')
    await until(() => expect(document.body.textContent).not.toContain('Es el mismo proyecto'))
    expect((await getRound('d3'))?.sameProject).toBe(true)
    expect(document.body.textContent).not.toContain('parece de otro edificio')
    expect(document.body.textContent).toContain('no hay nada que comparar')
  })
})

describe('a model of another discipline as the next version', () => {
  it('says which one, and offers to take it there; when it is not known, it lets one choose', async () => {
    changeProjects(() => [{ ...project, deliveries: [{ ...d(1), trade: 'S' }, { ...d(2), fileName: 'arc_ifc4.ifc', trade: 'A' }] }]); await putRound(round('d2', 'd1', 'other-model'))
    await show(createElement(RoundPage, { project: loadProjects()[0], deliveryId: 'd2' }))
    await until(() => { expect(document.body.textContent).toContain('v2 parece de Arquitectura'); expect(document.body.textContent).toContain('Pasarla a Arquitectura') })
    expect(document.querySelector('[data-testid="other-trade"]')).toBeNull(); expect(document.body.textContent).not.toContain('parece de otro edificio')
    await putRound(round('d3', 'd2', 'other-model')); await show(createElement(RoundPage, { project, deliveryId: 'd3' }))
    await until(() => expect(document.querySelectorAll('[data-testid="other-trade"] option').length).toBeGreaterThan(7))
  })
})

describe('a file that says nothing of itself, dropped with a project open', () => {
  const ask = async (discipline: string, fileName: string): Promise<{ said: string; got: Array<Answer | null> }> => {
    const got: Array<Answer | null> = [], line = { id: 1, name: fileName, opened: { proposal: { kind: 'new', discipline, newName: 'x' }, facts: { fileName, projectName: '' } } } as unknown as Line
    return { said: await show(createElement(IntakeDialog, { line, here: 'p', onAnswer: (a) => { got.push(a) } })), got }
  }
  const choose = async (code: string): Promise<void> => { const s = document.querySelector<HTMLSelectElement>('[data-testid="intake-trade"]')!; await act(async () => { s.value = code; s.dispatchEvent(new Event('change', { bubbles: true })) }) }
  const pick = async (): Promise<void> => { await act(async () => { document.querySelector<HTMLInputElement>('input[value="here"]')!.click() }) }
  const add = (): HTMLButtonElement => [...document.querySelectorAll('button')].find((b) => b.textContent === 'Añadir la versión')!
  beforeEach(() => { changeProjects(() => [{ ...project, deliveries: [{ ...d(1), fileName: 'casa_str.ifc' }] }]) })
  it('it is not the next version of the structure by itself: its discipline is asked', async () => {
    const { got } = await ask('X', 'modelo.ifc')
    expect(document.body.textContent).toContain('El proyecto abierto'); expect(add().disabled).toBe(true)
    await pick(); expect(add().disabled).toBe(true)
    await choose('A'); expect(document.body.textContent).toContain('v1, la primera')
    await act(async () => { add().click() }); expect(got).toMatchObject([{ to: { projectId: 'p', stream: 'A', discipline: 'A' }, where: 'Casa · Arquitectura · v1' }])
  })
  it('and when it is the structure, it says that it follows the one there', async () => {
    const { got } = await ask('X', 'modelo.ifc'); await pick(); await choose('S')
    expect(document.body.textContent).toContain('v2, después de v1'); await act(async () => { add().click() }); expect(got).toMatchObject([{ to: { projectId: 'p', stream: '' } }])
  })
  it('one that says its discipline has it chosen', async () => {
    await ask('A', 'arc_ifc4.ifc'); await pick()
    expect(document.querySelector<HTMLSelectElement>('[data-testid="intake-trade"]')!.value).toBe('A'); expect(add().disabled).toBe(false)
  })
})

describe('a version in the wrong project, when it is the only one there is', () => {
  const option = (): HTMLInputElement | null => document.querySelector('[data-testid="move-new"]')
  it('goes to a new one with the name that is written, and comes back in one go', async () => {
    const { default: MoveDialog } = await import('./MoveDialog'), { undoSeparate } = await import('../../../../lib/workspace/round/separate')
    await show(createElement(MoveDialog, { project, d: d(3), onClose: () => undefined })); await until(() => expect(option()?.disabled).toBe(false))
    expect(document.body.textContent).toContain('Todavía no hay otro proyecto.'); await act(async () => { option()!.click() })
    const name = document.querySelector<HTMLInputElement>('[data-testid="move-name"]')!; expect(name.value).not.toBe('')
    await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(name, 'Hotel'); name.dispatchEvent(new Event('input', { bubbles: true })) })
    expect(document.querySelector('[data-testid="move-says"]')!.textContent).toContain('En Hotel será')
    await press('Mover'); await until(() => expect(loadProjects().map((p) => [p.name, p.deliveries.map((x) => x.id)])).toEqual([['Hotel', ['d3']], ['Casa', ['d1', 'd2']]]))
    const [made] = loadProjects()
    await undoSeparate(made.id, { remake: async () => null } as never); expect(loadProjects().map((p) => [p.id, p.deliveries.map((x) => [x.id, x.label])])).toEqual([['p', [['d1', 'v1'], ['d2', 'v2'], ['d3', 'v3']]]])
  })
  it('all there is in a project has its own already: it is told what to do instead', async () => {
    const { default: MoveDialog } = await import('./MoveDialog'), alone = { ...project, deliveries: [d(1)] }; changeProjects(() => [alone])
    await show(createElement(MoveDialog, { project: alone, d: d(1), onClose: () => undefined }))
    expect(option()).toBeNull(); expect(document.body.textContent).toContain('cambia el nombre del proyecto')
  })
})

describe('a version deleted from its details', () => {
  const remove = async (on: boolean): Promise<Project> => {
    await show(createElement(DeliveryDetail, { project, d: d(2), onClose: () => undefined, onView: () => undefined }), on)
    await press(/^(Eliminar|Quitar|Borrar)/); await press(/Eliminar|Quitar|Borrar|Pulsa/)
    return loadProjects()[0]
  }
  it('with rounds, the next one says nothing until it is compared again', async () => {
    const p = await remove(true).then(async () => { await until(() => expect(made.calls).toEqual(['p/d3'])); return loadProjects()[0] })
    expect(p.deliveries.map((x) => [x.id, x.newIssues, x.fixedIssues, x.recount])).toEqual([['d1', 0, 3, undefined], ['d3', 0, 0, true]])
  })
  it('without them, nothing else changes', async () => {
    const p = await remove(false)
    expect(p.deliveries).toEqual([d(1), d(3)])
    expect(made.calls).toEqual([])
  })
})
