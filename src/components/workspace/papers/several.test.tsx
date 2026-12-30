import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { installBrowser } from '../../../lib/workspace/round/test-kit'

vi.stubEnv('VITE_FEATURE_SITE', '1')
await installBrowser({ validator: async () => undefined, ids: async () => undefined })
const { default: Documents } = await import('./Papers'), { evidenceOf } = await import('../../../lib/evidence/store'), { spotsOf } = await import('../../../lib/evidence/spots'), { attachFiles } = await import('../../../lib/evidence/attach'), { createProject } = await import('../../../lib/workspace/projects/model'), { changeProjects, loadProjects } = await import('../../../lib/workspace/projects/store'), { changeIssues } = await import('../../../lib/workspace/issues/store'), { newIssue } = await import('../../../lib/workspace/issues/model')
await import('../attach/Place'); await import('../attach/PiecePick')
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
const rest = async (): Promise<void> => { for (let i = 0; i < 8; i++) await act(async () => { await new Promise((r) => setTimeout(r, 15)) }) }

it('several papers without a place go to one issue in one time, and one Undo takes all of them out', async () => {
  changeProjects((l) => createProject(l, { name: 'House', check: { kind: 'profile', id: 'quality' } })[0]); const p = loadProjects()[0]
  await changeIssues((l) => ({ issues: [...l, { ...newIssue({ title: 'Damp', projectId: p.id }, 1, 'Ana')!, projectId: p.id }] }))
  const files = ['a', 'b', 'c'].map((n) => new File([n], `${n}.pdf`)), { ids } = await attachFiles(p.id, files, null, 'M')
  const box = document.body.appendChild(document.createElement('div')), root = createRoot(box), press = async (text: string): Promise<void> => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent === text); expect(b, text).toBeTruthy(); await act(async () => { b!.click() }); await rest() }
  await act(async () => root.render(<Documents project={p} />)); await rest()
  const click = async (name: string): Promise<void> => { const b = document.querySelector<HTMLElement>(`[aria-label="${name}"]`); expect(b, name).toBeTruthy(); await act(async () => { b!.click() }); await rest() }
  await click('More of the papers'); await press('Choose several'); await press('Choose all of these: 3')
  await act(async () => { box.querySelector<HTMLInputElement>('input[type="checkbox"][aria-label="Choose c.pdf"]')!.click() }); await press('Attach')
  expect(document.querySelector('[role="dialog"]')?.textContent).toContain('Attach 2 documents')
  const kind = document.querySelector<HTMLSelectElement>('[role="dialog"] select')!; await act(async () => { kind.value = 'issue'; kind.dispatchEvent(new Event('change', { bubbles: true })) }); await press('Attach them')
  const at = async (): Promise<Array<string | undefined>> => { const l = (await evidenceOf(p.id)).papers; return ids.map((id) => spotsOf(l.find((x) => x.id === id)!)[0]?.to) }
  expect(await at()).toEqual(['issue', 'issue', undefined]); expect(box.querySelector('[data-testid="documents-said"]')?.textContent).toContain('2 documents are now in: #1 Damp'); expect(box.querySelector('[data-testid="documents-some"]')).toBeNull()
  await press('Undo'); expect(await at()).toEqual([undefined, undefined, undefined])
  await act(async () => root.unmount())
})
