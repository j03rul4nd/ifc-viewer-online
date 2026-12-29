// The page of a project with two solutions of its architecture. By hand: 3 open
// issues and 1 of an option; and when every version of the architecture is
// deleted, it is still there, without a current version, with its two options.
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import { ISSUES, WALL } from '../../../../lib/workspace/issues/aside-truth'
import { withoutCurrent } from '../../../../lib/workspace/projects/lines'
import type { Project } from '../../../../lib/workspace/projects/model'
import { changeProjects, loadProjects } from '../../../../lib/workspace/projects/store'
import { changeRuleSets } from '../../../../lib/workspace/rules/store'
import type { ClashRun } from '../../../../lib/workspace/round-clash/types'
import { ThemeProvider } from '../../../../theme'
import { RoundContext } from './on'
import ProjectPage from './ProjectPage'
import { readClashes } from './reads'

vi.mock('../../../../lib/evidence/flag', () => ({ isSiteOn: () => false }))
vi.mock('../../../../lib/workspace/issues/store', async (real) => ({ ...(await real<object>()), useIssues: () => ISSUES }))
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let stop = (): void => {}
afterEach(() => { stop(); localStorage.clear() })
const page = async (p: Project): Promise<HTMLElement> => {
  changeProjects(() => [p]); history.replaceState(null, '', `/workspace/projects/${p.id}`); const box = document.body.appendChild(document.createElement('div')), root = createRoot(box); stop = () => { act(() => root.unmount()); box.remove() }
  act(() => root.render(<ThemeProvider><RoundContext.Provider value><ProjectPage project={loadProjects()[0]} onBack={() => undefined} /></RoundContext.Provider></ThemeProvider>)); await act(async () => { await new Promise((r) => setTimeout(r, 150)) })
  return box
}
const none: Project = { ...WALL, deliveries: WALL.deliveries.filter((d) => d.stream !== 'A') }

it('counts the open issues of the project, and the one of the option apart', async () => {
  const t = (await page(WALL)).querySelector('[data-testid="project-places"]')!.textContent!
  expect(t).toContain('3 open'); expect(t).not.toContain('overdue'); expect(t).toContain('1 open issue of an option that does not count'); expect(withoutCurrent(WALL)).toEqual([])
})
it('without a version that counts, the architecture is there with its options', async () => {
  const box = await page(none), row = box.querySelector('[data-testid="no-current"]')!; expect(withoutCurrent(none)).toEqual(['A'])
  expect(row.textContent).toMatch(/Architecture.*Without a current version.*2 options are waiting for a decision/)
  act(() => row.querySelector('button')!.click()); expect(location.pathname).toMatch(/\/projects\/wall\/options\/A$/)
})
it('clashes with a version that was deleted are not told, and no button leads to it', () => {
  const side = (deliveryId: string, stream: string) => ({ deliveryId, stream, label: '', fileName: '' }), run = { v: 1, id: 'a2', projectId: WALL.id, at: '2026-12-08', sides: [side('a2', 'A'), side('p1', 'P'), side('s1', 'S')], notChecked: [], noShape: 0, clashes: [], total: 4, causes: [], seats: null } as unknown as ClashRun
  expect(readClashes(WALL, [run])).toMatchObject({ total: 4 }); const c = readClashes(none, [run]); expect(c).toMatchObject({ state: 'never', total: 0 }); expect(none.deliveries.some((d) => d.id === c.deliveryId)).toBe(true)
})
it('its rules have an approved version that it does not use: it says so, and one press puts it to use', async () => {
  const v = (version: number): object => ({ version, status: 'approved', author: 'Berta', date: '2026-12-28', note: '', rules: [] })
  changeRuleSets(() => [{ id: 's1', name: 'Gaps', discipline: '', versions: [v(1), v(2)], comments: [] }] as never)
  const box = await page({ ...WALL, check: { kind: 'ids', name: 'Gaps', xml: '<ids/>', set: { id: 's1', version: 1 } } })
  expect(box.textContent).toMatch(/newer version: v2\. This project checks against v1/)
  act(() => [...box.querySelectorAll('button')].find((b) => /Use v2 from now on/.test(b.textContent!))!.click())
  await vi.waitFor(() => expect(loadProjects()[0].check).toMatchObject({ set: { version: 2 } }), { timeout: 20_000 })
})
