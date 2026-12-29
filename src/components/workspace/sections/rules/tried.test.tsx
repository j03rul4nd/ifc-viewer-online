// What the rules said of a model is still there on coming back to the page, and
// after a reload when the model came from a project.
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { beforeEach, expect, it, vi } from 'vitest'
import { scenarioData } from '../../sample-data'

vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
const h = vi.hoisted(() => ({ blob: null as unknown, read: [] as string[] }))
vi.mock('../../../../lib/workspace/round/flag', async (o) => ({ ...(await o<object>()), isRoundOn: () => true }))
vi.mock('./model-elements', async (o) => ({ ...(await o<object>()), modelElements: async (name: string) => { h.read.push(name); return { name, elements: [{ expressId: 1, ifcClass: 'IFCDOOR', name: 'D', globalId: 'g1', attributes: {}, psets: {}, storey: null }], bytes: 1, schema: 'IFC4' } } }))
vi.mock('../../../../lib/workspace/cde/store', async (o) => { const m = await o<{ localCdeStore: object }>(); return { ...m, localCdeStore: Object.assign(Object.create(m.localCdeStore), { getBlob: async () => h.blob }) } })

const { keepDraft, draft } = await import('../../../../lib/workspace/keep/draft'), FROM = { fileId: 'f1', name: 'Casa · v1', projectId: 'p', deliveryId: 'd1' }
const open = async (use: (box: HTMLElement) => Promise<void> = async () => undefined): Promise<string> => {
  const { default: RulesStudio } = await import('./RulesStudio'), box = document.body.appendChild(document.createElement('div')), root = createRoot(box), none = new Proxy({}, { get: () => () => undefined }) as never
  await act(async () => { root.render(<RulesStudio data={scenarioData('active')} actions={none} />); await new Promise((f) => setTimeout(f, 60)) })
  await use(box)
  const t = box.textContent ?? ''; act(() => root.unmount()); box.remove(); return t
}
beforeEach(() => { vi.resetModules(); localStorage.clear(); h.read = []; h.blob = Object.assign(new Blob(['x']), { arrayBuffer: async () => new ArrayBuffer(1) }); history.replaceState(null, '', '/workspace/rules/coverage') })

it('after a reload it is read again from Files; going and coming back, it is just there', async () => {
  keepDraft('rules-model', FROM)
  expect(await open()).toContain('Casa · v1'); expect(h.read).toEqual(['Casa · v1'])
  expect(await open()).toContain('Casa · v1'); expect(h.read).toHaveLength(1)
})
it('a big one waits to be asked for', async () => {
  Object.defineProperty(h.blob, 'size', { value: 2e8 }); keepDraft('rules-model', FROM)
  expect(await open(async (box) => {
    const b = [...box.querySelectorAll('button')].find((x) => x.textContent === 'Try them again on Casa · v1')!
    expect(h.read).toEqual([]); await act(async () => { b.click(); await new Promise((f) => setTimeout(f, 30)) })
  })).not.toContain('Try them again'); expect(h.read).toEqual(['Casa · v1'])
})
it('when its file has gone it is forgotten, and nothing is said', async () => {
  h.blob = null; keepDraft('rules-model', FROM)
  await open(); expect(h.read).toEqual([]); expect(draft('rules-model')).toBeNull()
})
