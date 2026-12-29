// @vitest-environment jsdom
// An option that is put away leaves its open issues on somebody's list. The
// truth, in the house of `aside-truth.ts`: C has one open, #5; B has none.
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { ISSUES, WALL } from '../../../../../lib/workspace/issues/aside-truth'
import type { Issue } from '../../../../../lib/workspace/issues/model'
import { endLine, lineOf } from '../../../../../lib/workspace/projects/lines'
import type { Project } from '../../../../../lib/workspace/projects/model'
import LeftIssues from './LeftIssues'

const db = vi.hoisted(() => ({ issues: [] as unknown[], projects: [] as unknown[] }))
vi.mock('../../../../../lib/workspace/issues/store', async (real) => ({ ...(await real<object>()), useIssues: () => db.issues, changeIssues: async (f: (l: Issue[]) => { issues: Issue[] }) => { db.issues = f(db.issues as Issue[]).issues; return true } }))
vi.mock('../../../../../lib/workspace/projects/store', async (real) => ({ ...(await real<object>()), changeProjects: (f: (l: Project[]) => Project[]) => { db.projects = f(db.projects as Project[]); return true } }))

it('says it in one line, closes them with the reason or leaves them, and both can be taken back', async () => {
  const at = '2026-12-20T10:00:00.000Z', away = ['A~oB', 'A~oC'].reduce((l, s) => endLine(l, WALL.id, s, { what: 'kept', at, by: 'Inés', why: 'es cara' }), [WALL] as Project[])
  db.issues = [...ISSUES]; db.projects = away
  const box = document.createElement('div'); document.body.append(box); const root = createRoot(box), draw = (): void => act(() => root.render(createElement(LeftIssues, { project: (db.projects as Project[])[0], stream: 'A' }))), five = (): Issue => (db.issues as Issue[]).find((i) => i.n === 5)!
  const press = async (t: string): Promise<void> => { await act(async () => { [...box.querySelectorAll('button')].find((b) => b.textContent === t)!.click(); await new Promise((r) => setTimeout(r, 0)) }); draw() }
  draw(); expect(box.querySelectorAll('[data-testid="left-issues"]')).toHaveLength(1); expect(box.textContent).toMatch(/Option C left 1 open issue\./)
  await press('Close it'); expect([five().status, five().comments[0].text]).toEqual(['closed', expect.stringMatching(/Option C was put away on .*2026\. «es cara»/)]); expect(box.textContent).toMatch(/1 issue of .*Option C was closed\./)
  await press('Undo'); expect(five()).toEqual(ISSUES[4])
  await press('Leave it'); expect([five().status, lineOf((db.projects as Project[])[0], 'A~oC')!.end!.left]).toEqual(['open', true]); expect(box.textContent).toContain('stay open')
  await press('Undo'); expect(lineOf((db.projects as Project[])[0], 'A~oC')!.end!.left).toBeUndefined(); expect(box.textContent).toContain('left 1 open issue')
  act(() => root.unmount())
})
