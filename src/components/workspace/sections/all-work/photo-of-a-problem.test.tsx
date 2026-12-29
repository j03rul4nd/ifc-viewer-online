// @vitest-environment jsdom
// What a window fitter sees of the photo of a problem, on its sheet and in the
// message he copies: the photo is there, it is said that it does not go in the
// message, and the model is offered only where there is one.
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createWork } from '../../../../lib/workspace/work/model'
import { loadWork, saveWork } from '../../../../lib/workspace/work/store'
import { changeProjects } from '../../../../lib/workspace/projects/store'
import { clearDbs, installBrowser } from '../../../../lib/workspace/round/test-kit'
import { newIssue, type Issue } from '../../../../lib/workspace/issues/model'
import { link } from '../../../../lib/evidence/attach'
import { addProofs } from '../../../../lib/evidence/store'
import type { Proof } from '../../../../lib/evidence/types'

const on = vi.hoisted(() => ({ issues: [] as unknown[] }))
vi.mock('../round/on', () => ({ useRoundOn: () => true }))
vi.mock('../../../../lib/evidence/flag', async (o) => ({ ...(await o<object>()), isSiteOn: () => true }))
vi.mock('../../../covers/WhatItDoes', () => ({ default: () => null }))
vi.mock('../../../covers/Cover', () => ({ default: () => null }))
vi.mock('../../../../lib/workspace/issues/given', async (o) => ({ ...(await o<object>()), picturesToSee: async () => ({ v1: 'data:image/jpeg;base64,/9j/' }) }))
vi.mock('../../../../lib/workspace/issues/store', async (o) => ({ ...(await o<object>()), useIssues: () => on.issues, getPictures: async () => ({ v1: 'data:image/jpeg;base64,/9j/' }) }))
const { default: AllWork } = await import('./AllWork')
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
let root: Root | null = null
const until = async (f: () => boolean): Promise<void> => { await act(async () => { await vi.dynamicImportSettled() }); for (let n = 0; n < 200 && !f(); n++) await act(async () => { await new Promise((r) => setTimeout(r, 25)) }); expect(f(), (document.body.textContent ?? '').slice(0, 900)).toBe(true) }
const open = async (id: string): Promise<HTMLElement> => { history.replaceState(null, '', `/workspace/work?open=${id}`); const box = document.body.appendChild(document.createElement('div')); root = createRoot(box); await act(async () => { root!.render(createElement(AllWork)) }); await until(() => !!document.querySelector('[data-testid=work-sheet]')); return document.querySelector<HTMLElement>('[data-testid=work-sheet]')! }
const photo = { v: 1, id: 'a', projectId: 'p1', kind: 'photo', name: 'marco.jpg', type: 'image/jpeg', bytes: 3, addedAt: '2026-12-01T10:00:00.000Z', by: 'Omar', read: { v: 1 }, said: [], kept: { work: false, original: false } } as unknown as Proof
const problem = (): Issue => ({ ...newIssue({ title: 'Marco roto', assignee: 'Marta', projectId: 'p1' }, 1, 'Omar')!, viewpoints: [{ guid: 'v1' }] as never, site: { proof: 'a', view: 'v1' } })
beforeEach(async () => { await installBrowser({ validator: async () => undefined, ids: async () => undefined }); clearDbs(); localStorage.clear(); localStorage.setItem('ifc:workspace-person', 'Omar'); await changeProjects(() => [{ id: 'p1', name: 'Obra', createdAt: '2026-12-01T10:00:00.000Z', deliveries: [] }] as never) })
afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = ''; on.issues = [] })

it('an issue made from a photo shows it, and offers no model in a project that has none', async () => {
  const i = problem(); on.issues = [i]; const sheet = await open(`i-${i.guid}`); await until(() => !!sheet.querySelector('[data-testid=issue-photo]')); expect(sheet.textContent).not.toContain('See it in the model'); expect(sheet.textContent).toContain('Its full page')
})
it('a task has its files, and once the message for somebody is copied it says that the photo does not go in it', async () => {
  const [l] = createWork([], { author: 'm1', title: 'Medir', assignees: ['Marta'], projectId: 'p1' } as never, '2026-12-01T10:00:00.001Z'); saveWork(l); await addProofs([photo]); await link('p1', 'Omar', ['a'], { to: 'task', id: '2026-12-01T10:00:00.001Z', name: 'Medir' })
  const sheet = await open('t-2026-12-01T10:00:00.001Z'); await until(() => /marco\.jpg/.test(sheet.querySelector('[data-testid=sheet-files]')?.textContent ?? '')); expect(sheet.querySelector('[data-testid=enclosed]')).toBeNull()
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => undefined } }); await act(async () => { [...sheet.querySelectorAll('button')].find((b) => b.textContent === 'Copy the message')!.click() }); await until(() => !!sheet.querySelector('[data-testid=enclosed]')); expect(sheet.querySelector('[data-testid=enclosed]')!.textContent).toContain('It does not go in the message: 1 photo.')
})
it('what is changed in the sheet is said, and there is a way back that is not a key', async () => {
  const [l] = createWork([], { author: 'm1', title: 'Medir', assignees: ['Marta'], projectId: 'p1' } as never, '2026-12-01T10:00:00.001Z'); saveWork(l)
  const sheet = await open('t-2026-12-01T10:00:00.001Z'), where = [...sheet.querySelectorAll('select')].find((x) => [...x.options].some((o) => o.textContent === 'No project'))!
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!.call(where, ''); where.dispatchEvent(new Event('change', { bubbles: true })) })
  await until(() => /is now in No project/.test(document.body.textContent ?? '')); expect(loadWork()![0].projectId ?? '').toBe('')
  await act(async () => { [...document.querySelectorAll('button')].find((b) => b.textContent === 'Undo')!.click() }); await until(() => loadWork()![0].projectId === 'p1')
})
