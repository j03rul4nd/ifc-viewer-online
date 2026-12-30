// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { createProject, type Project } from '../../../../lib/workspace/projects/model'
import { changeProjects, loadProjects } from '../../../../lib/workspace/projects/store'
import type { RuleSet } from './rules-lib'
import UseNew from './UseNew'

vi.mock('../../../../lib/workspace/live/together', async (real) => ({ ...(await real<object>()), mayChange: (id: string) => !id.endsWith('look') }))
const v = (version: number, status: string): object => ({ version, status, author: 'Berta', date: '2026-12-28', note: '', rules: [] })
const rules = (...l: object[]): RuleSet => ({ id: 's1', name: 'Gaps', discipline: '', versions: l, comments: [] } as unknown as RuleSet)
it('approved: each project on an older version of it goes to the new one with one press, by its name, and back', async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  const make = (name: string, version: number, id = 's1'): void => { changeProjects((l) => createProject(l, { name, check: { kind: 'ids', name: 'Gaps', xml: '<ids/>', set: { id, version } } })[0]) }
  make('Casa de los huecos', 1); make('Already new', 2); make('Other rules', 1, 's2')
  const box = document.body.appendChild(document.createElement('div')), root = createRoot(box), used: string[] = [], show = (s: RuleSet): Promise<void> => act(async () => root.render(createElement(UseNew, { s, projects: loadProjects(), onUsed: (id) => { used.push(id) }, r: (t: string, x?: Record<string, unknown>) => t.replace(/\{\{(\w+)\}\}/g, (_, k: string) => String(x?.[k])) }))), casa = (): Project => loadProjects().find((p) => p.name.startsWith('Casa'))!
  const press = (t: RegExp): Promise<void> => act(async () => { [...box.querySelectorAll('button')].find((b) => t.test(b.textContent!))!.click(); await new Promise((r) => setTimeout(r, 40)) })
  await show(rules(v(1, 'approved'), v(2, 'review'))); expect(box.textContent).toBe('')
  const s = rules(v(1, 'approved'), v(2, 'approved')); await show(s); expect([...box.querySelectorAll('button')].map((b) => b.textContent)).toEqual(['Use it in Casa de los huecos (v1)'])
  await press(/Casa/); await vi.waitFor(async () => { await act(async () => { await new Promise((r) => setTimeout(r, 50)) }); if (!used.length) throw new Error('not yet') }, { timeout: 20_000 }); await show(s); expect(casa().check).toMatchObject({ set: { id: 's1', version: 2 } }); expect(used).toEqual([casa().id]); expect(box.textContent).toMatch(/Casa de los huecos checks against v2 now/)
  await press(/Undo/); await show(s); expect(casa().check).toMatchObject({ set: { version: 1 } }); await act(async () => root.unmount())
})
