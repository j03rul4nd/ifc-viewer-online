// @vitest-environment jsdom
// Arriving at what is built from the search: on its model, with its floors open. And as always with an address that is old or wrong.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Project } from '../../../../lib/workspace/projects/model'

const el = (expressId: number, ifcClass: string, storey: string): unknown => ({ expressId, globalId: `g${expressId}`, ifcClass, name: `${ifcClass} ${expressId}`, storey })
const MODELS: Record<string, unknown[]> = { a2: [el(1, 'IfcWall', 'Baja'), el(2, 'IfcWall', 'Primera'), el(3, 'IfcWindow', 'Primera'), el(4, 'IfcWindow', 'Segunda')], s1: [el(5, 'IfcBeam', 'Baja'), el(6, 'IfcColumn', 'Primera')] }
vi.mock('../../../../lib/workspace/round/prepare', () => ({ modelOf: async (d: { id: string }) => ({ snapshot: { id: d.id, elements: MODELS[d.id] } }) }))
vi.mock('../../../../lib/workspace/round-built/check', () => ({ builtIn: async () => null }))
vi.mock('../../../../lib/evidence/rows', () => ({ placesOf: async () => ({ rows: [] }), untellRows: async () => true, usePlacesTurn: () => 0 }))
vi.mock('../../../../lib/site/site-copy', () => ({ progressKept: async () => [] }))
vi.mock('./ZonePick', () => ({ default: () => null }))
vi.mock('../round/review/files', () => ({ useFiles: () => [] }))
import DonePage from './DonePage'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const project = { id: 'p1', name: 'Casa', discipline: 'A', created: '2026-12-01', updated: '2026-12-02', deliveries: [{ id: 'a1', label: 'v1', at: '2026-12-01T10:00:00Z', fileName: 'a.ifc' }, { id: 'a2', label: 'v2', at: '2026-12-02T10:00:00Z', fileName: 'a.ifc' }, { id: 's1', label: 'v1', at: '2026-12-02T11:00:00Z', fileName: 's.ifc', stream: 'S' }] } as unknown as Project
let host: HTMLElement, root: Root
beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(() => { act(() => root.unmount()); host.remove(); history.replaceState(null, '', '/') })
const settle = (): Promise<void> => act(async () => { for (let i = 0; i < 6; i++) await new Promise((r) => { setTimeout(r, 5) }) })
const go = (q: string): void => history.replaceState(null, '', `/workspace/projects/p1/site?view=built${q}`)
const arrive = async (q: string): Promise<void> => { go(q); act(() => root.render(<DonePage project={project} />)); await settle() }
const rows = (): string[] => [...host.querySelectorAll<HTMLElement>('[data-row][aria-expanded=true]')].map((x) => x.dataset.row!)
const floors = (): string[] => [...host.querySelectorAll('[data-testid=done-floor] > div:first-child [data-row]')].map((x) => x.textContent!.replace(/\d.*/, ''))

it('without anything asked it is as always: the first model, all closed', async () => { await arrive(''); expect(floors()).toEqual(['Baja', 'Primera', 'Segunda']); expect(rows()).toEqual([]) })
it('a kind opens the floors that have it, and one floor opens its pieces too', async () => {
  await arrive('&d=a2&kind=IFCWINDOW'); expect(rows()).toEqual(['1', '2'])
  expect(document.activeElement?.getAttribute('data-row')).toBe('1|IFCWINDOW')
  // Asked for again, of the other model, without leaving the page.
  go('&d=s1&kind=IFCCOLUMN&floor=Primera'); act(() => { dispatchEvent(new Event('workspace:navigate')) }); await settle()
  expect(floors()).toEqual(['Baja', 'Primera']); expect(rows()).toContain('1|IFCCOLUMN'); expect(document.activeElement?.getAttribute('data-row')).toBe('1|IFCCOLUMN')
})
it.each([['a version that is not here', '&d=gone&kind=IFCWINDOW'], ['a kind that it has not', '&d=a2&kind=IFCRAMP'], ['a floor of another name', '&d=a2&kind=IFCWINDOW&floor=Attic'], ['signs', '&d=a2&kind=%22%5D&floor=%22']])('with %s it opens as always', async (_, q) => { await arrive(q); expect(floors()).toEqual(['Baja', 'Primera', 'Segunda']); expect(rows()).toEqual([]) })
