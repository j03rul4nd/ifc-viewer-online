// The project changed its rules: it is said on its page, one press checks its
// versions with them, and another one gives back what they said.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { checkKey, withCheck, withoutCheck, type CheckedFile, type Delivery, type Project } from '../../../../lib/workspace/projects/model'
import { changeProjects, loadProjects, useProjects } from '../../../../lib/workspace/projects/store'

vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
const h = vi.hoisted(() => ({ is: 'done' as string }))
const JUNTA = { kind: 'ids', name: 'Junta P01/2', xml: '<ids/>' } as const, file = { rules: JUNTA.name, checkKey: checkKey(JUNTA), score: 91, total: 0, errors: 0, warnings: 0, byRule: {}, ids: { passed: 1, failed: 2, total: 3, failing: [] } } as unknown as CheckedFile
const change = (f: (d: Delivery) => Delivery): void => { changeProjects((l) => l.map((p) => ({ ...p, deliveries: p.deliveries.map(f) }))) }
vi.mock('../../../../lib/workspace/round/recheck', () => ({
  recheck: async (_: string, id: string) => { if (h.is === 'done') change((d) => (d.id === id ? withCheck(d, file, '2026-12-26T10:00:00.000Z', true) : d)); return h.is },
  backToBefore: async (_: string, id: string) => { change((d) => (d.id === id ? withoutCheck(d) : d)); return true },
}))
vi.mock('../../../../lib/workspace/round/prepare', () => ({ makeRound: async () => null }))
const { default: OtherRules } = await import('./OtherRules')

const d = (id: string, stream: string): Delivery => ({ id, label: 'v1', stream, at: '2026-12-01T10:00:00.000Z', fileName: `${id}.ifc`, size: 1, sha256: id, score: 91, total: 0, errors: 0, warnings: 0, byRule: {}, newIssues: 0, fixedIssues: 0, checkKey: 'profile:quality' })
function Page() { const p = useProjects()[0]; return p ? <OtherRules project={p} /> : null }
let box: HTMLDivElement, root: Root
const text = (): string => box.textContent ?? '', press = async (): Promise<void> => { await act(async () => { box.querySelector('button')!.click(); await new Promise((f) => setTimeout(f, 80)) }) }
beforeEach(() => {
  h.is = 'done'
  changeProjects(() => [{ id: 'p', name: 'Casa', client: '', discipline: '', check: JUNTA, minScore: null, created: '', updated: '', deliveries: [d('a', 'A'), d('s', 'S')] } as Project])
  box = document.body.appendChild(document.createElement('div')); root = createRoot(box); act(() => root.render(<Page />))
})
afterEach(() => { act(() => root.unmount()); box.remove() })

it('says which ones, checks them in one press, and goes back in another', async () => {
  const before = loadProjects()[0].deliveries
  expect(text()).toContain('2 versions were checked with other rules'); expect(text()).toContain('checked with “Quality review”'); expect(text()).toContain('The project checks now with “Junta P01/2”.')
  await press()
  expect(text()).toContain('2 versions checked with “Junta P01/2”'); expect(text()).not.toContain('other rules'); expect(box.querySelector('button')!.textContent).toBe('Undo')
  await press()
  expect(text()).toContain('2 versions were checked with other rules'); expect(loadProjects()[0].deliveries).toEqual(before)
})
it('without its file it says so, and the version keeps what it said', async () => {
  h.is = 'no-file'; await press()
  expect(text()).toContain('is not in this browser'); expect(loadProjects()[0].deliveries.every((x) => x.checkKey === 'profile:quality')).toBe(true)
})
