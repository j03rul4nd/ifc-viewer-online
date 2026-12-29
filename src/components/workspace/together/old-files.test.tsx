// @vitest-environment jsdom
// An old drawing says that it is old, wherever its file is opened.
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { addPaths, emptyState, type CdeState } from '../../../lib/workspace/cde/model'
import type { CdeStore } from '../../../lib/workspace/cde/store'
import type { Project } from '../../../lib/workspace/projects/model'
import type { StudioProps } from '../studio/Studio'

const on = vi.hoisted(() => ({ projects: [] as unknown[] }))
vi.mock('../../../lib/workspace/projects/store', async (real) => ({ ...(await real<object>()), useProjects: () => on.projects }))
vi.mock('../sections/round/on', () => ({ useRoundOn: () => true }))
vi.mock('../../../lib/workspace/round/flag', async (real) => ({ ...(await real<object>()), isRoundOn: () => true }))
// The 3D is another page inside of this one: here only what is written over it.
vi.mock('../studio/Studio', async () => { const { OldFiles } = await import('./Newer'); return { default: ({ scene, onFile, cde }: StudioProps) => createElement('div', { 'data-testid': 'studio' }, scene.name, createElement(OldFiles, { ids: scene.fileIds, has: (id: string) => !!cde?.nodes[id], onFile })) } })
const { FilesView } = await import('../sections/Files')

let box: HTMLElement, root: Root, state: CdeState, ids: string[]
const q = (s: string): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(s)], wait = (): Promise<void> => act(async () => { await new Promise((r) => setTimeout(r, 30)) })
const press = async (name: string | RegExp, inside = 'button'): Promise<void> => { const b = q(inside).find((x) => (typeof name === 'string' ? x.textContent?.trim() === name : name.test(x.textContent ?? ''))); if (!b) throw new Error(`no ${name}: ${q(inside).map((x) => x.textContent).join(' / ')}`); await act(async () => b.click()); await wait() }
beforeEach(async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true; box = document.body.appendChild(document.createElement('div')); root = createRoot(box);
  [state, ids] = addPaths(emptyState(), null, ['A-LOOSE.ifc', 'HUECO-ARQ-P01.ifc', 'HUECO-ARQ-P02.ifc'].map((path) => ({ path, size: 10 })), 'm1')
  on.projects = [{ id: 'casa', name: 'Casa de los huecos', check: { kind: 'health' }, deliveries: [{ id: 'd1', label: 'v1', stream: 'ARQ', fileId: ids[1], fileName: 'HUECO-ARQ-P01.ifc', at: '1' }, { id: 'd2', label: 'v2', stream: 'ARQ', fileId: ids[2], fileName: 'HUECO-ARQ-P02.ifc', at: '2' }] } as unknown as Project]
  const store = { load: async () => state, save: async (s: CdeState) => s, getBlob: async () => new Blob(['ISO-10303-21;']), putBlob: async () => undefined, deleteBlobs: async () => undefined, getCover: async () => null, putCover: async () => undefined } as unknown as CdeStore
  await act(async () => root.render(createElement(FilesView, { store, samples: false }))); await wait()
})
afterEach(async () => { await act(async () => root.unmount()); box.remove() })

it('in the list, the last one is above and the old one says it', async () => {
  const rows = q('tbody tr').map((r) => r.textContent ?? ''); expect(rows.map((r) => /[A-Z-]+\d*\.ifc/.exec(r)?.[0])).toEqual(['A-LOOSE.ifc', 'HUECO-ARQ-P02.ifc', 'HUECO-ARQ-P01.ifc'])
  expect(rows.map((r) => /This is v1\. There is a newer one: v2\./.test(r))).toEqual([false, false, true])
})
it('in its card, with one press to the new one, that says nothing', async () => {
  await press(/P01/); expect(q('[data-testid=cde-quicklook] [data-testid=old-file]')[0]?.textContent).toMatch(/There is a newer one: v2/)
  await press('See v2'); expect(q('[role=dialog]')[0].textContent).toContain('HUECO-ARQ-P02'); expect(q('[data-testid=cde-quicklook] [data-testid=old-file]')).toHaveLength(0)
})
it('in its 3D, with one press to the 3D of the new one', async () => {
  await press(/P01/); await press(/Open in 3D/); expect(q('[data-testid=studio]')[0].textContent).toMatch(/P01.*There is a newer one: v2/)
  await press('See v2'); expect(q('[data-testid=studio]')[0].textContent).toMatch(/P02/); expect(q('[data-testid=studio] [data-testid=old-file]')).toHaveLength(0)
})
