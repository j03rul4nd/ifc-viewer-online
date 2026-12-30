// Rules and issues that came in a heap: nothing is applied by itself, one press
// does it, and undoing the heap does not take the rules from under the project.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { strToU8, zipSync } from 'fflate'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createProject, type Project } from '../../../../lib/workspace/projects/model'
import { changeProjects, loadProjects } from '../../../../lib/workspace/projects/store'
import { IDS } from '../../../../lib/workspace/heap/test-heap'
import type { Row } from '../../../../lib/workspace/heap/work'
// It is read in a worker, that is not here: only what it is given is looked at.
const read = vi.hoisted(() => vi.fn(async (f: File): Promise<never> => { throw new Error(f.name) }))
vi.mock('../../../../lib/workspace/issues/bcf-file', async (old) => ({ ...(await old<object>()), readBcf: read }))
import { heapOf, put } from './state'
import Use from './Use'
import '../../sections/issues/BcfDialogs'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const bcf = zipSync({ 'bcf.version': strToU8('<Version VersionId="2.1"/>'), 'a1b2c3d4-0000-4000-8000-000000000001/markup.bcf': strToU8('<Markup><Topic Guid="a1b2c3d4-0000-4000-8000-000000000001"><Title>Damp</Title></Topic></Markup>') })
const row = (id: number, name: string, kind: Row['kind'], data: Uint8Array | string): Row => ({ id, name, path: name, kind, place: 'document', put: { id: `f${id}`, fresh: true }, thing: { path: name, name, size: 9, head: async () => new Uint8Array(), open: async () => new File([data as BlobPart], name) } })
let host: HTMLElement, root: Root, P = ''
const project = (): Project => loadProjects().find((p) => p.id === P)!
const wait = async (): Promise<void> => { for (let i = 0; i < 4; i++) await act(async () => { await vi.dynamicImportSettled(); await new Promise((r) => setTimeout(r, 5)) }) }
const show = async (): Promise<void> => { act(() => root.render(<Use project={project()} heap={heapOf(P)!} link="" />)); await wait() }
const press = async (text: string): Promise<void> => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent === text); if (!b) throw new Error(`no button ${text}: ${document.body.textContent}`); act(() => b.click()); await wait(); await show() }
beforeEach(() => {
  localStorage.clear(); changeProjects((l) => { const [next, p] = createProject(l, { name: 'Casa', check: { kind: 'profile', id: 'quality' } }); P = p!.id; return next })
  host = document.createElement('div'); host.id = 'workspace-main'; document.body.append(host); root = createRoot(host)
  put(P, { state: 'done', at: null, junk: 0, bare: false, rows: [row(1, 'Cliente.ids', 'rules', IDS), row(2, 'Damp.bcfzip', 'issues', bcf), { ...row(3, 'Viejos.ids', 'rules', '<ids>'), wrong: { why: 'broken' } }] })
})
afterEach(() => { act(() => root.unmount()); host.remove(); put(P, null) })

describe('what came to be used', () => {
  it('nothing is applied by itself, and broken rules are not offered', async () => { await show(); expect(project().check).toEqual({ kind: 'profile', id: 'quality' }); expect([...host.querySelectorAll('button')].map((b) => b.textContent)).toEqual(['Use these rules from now on', 'Read the issues']) })
  it('the rules check the project from then on, and the ones of before come back', async () => {
    await show(); await press('Use these rules from now on')
    expect(project().check).toMatchObject({ kind: 'ids', name: 'Cliente.ids' }); expect(heapOf(P)!.used).toEqual([1]); expect(host.textContent).toContain('The next versions are checked with Cliente.ids.')
    await press('Go back to the rules of before'); expect(project().check).toEqual({ kind: 'profile', id: 'quality' }); expect(heapOf(P)!.used).toEqual([])
  })
  it('the issues open where BCF is read, with the file already chosen', async () => { await show(); await press('Read the issues'); expect(document.querySelector('[role=dialog]')!.textContent).toContain('Import BCF'); const f = read.mock.calls[0][0]; expect(f.name).toBe('Damp.bcfzip'); expect(new Uint8Array(await f.arrayBuffer())).toEqual(new Uint8Array(bcf)) })
})
