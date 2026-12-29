import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Project } from '../../../../lib/workspace/projects/model'
import { clearDbs, installBrowser } from '../../../../lib/workspace/round/test-kit'
import TogetherLine from './TogetherLine'

// Which files are in this browser: one was deleted in Files, and the project keeps its version.
const here = vi.hoisted(() => new Set<string>())
vi.mock('../../../../lib/workspace/keep/state', async (own) => ({ ...(await own<object>()), useHas: (l: { id: string; fileId?: string }[]) => new Map(l.map((d) => [d.id, { file: here.has(d.fileId!), findings: true, model: true }])), useRestored: () => 0 }))
const d = (stream: string) => ({ id: `${stream}1`, stream, label: 'v1', at: '2026-12-25T01:00:00Z', fileName: `${stream}.ifc`, fileId: `f${stream}`, size: 1e6 }), project = { id: 'p', name: 'Station', deliveries: [d('A'), d('S')] } as unknown as Project
let box: HTMLDivElement, root: Root
const show = async (...files: string[]): Promise<string> => { here.clear(); files.forEach((f) => here.add(f)); await act(async () => root.render(<TogetherLine project={{ ...project }} />)); await act(async () => { await new Promise((r) => setTimeout(r, 60)) }); return box.textContent! }
beforeEach(async () => { vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true); await installBrowser({ validator: async () => undefined, ids: async () => undefined }); clearDbs(); box = document.body.appendChild(document.createElement('div')); root = createRoot(box) })
afterEach(async () => { await act(async () => root.unmount()); box.remove(); vi.unstubAllGlobals() })

it('counts the models that are here, and says which one is not', async () => {
  expect(await show('fA', 'fS')).toMatch(/2 models.*Open all together/)
  const one = await show('fS'); expect(one).toMatch(/1 of the 2 models are here.*Architecture \(v1\).*Open 1 in 3D/); expect(one).not.toContain('Open all together')
  const none = await show(); expect(none).toContain('0 of the 2 models are here'); expect(box.querySelector('button')).toBeNull()
})
it('with one model it opens that one, and with its file deleted it offers nothing', async () => {
  const one = { ...project, deliveries: [d('A')] } as unknown as Project, open = vi.fn(); vi.stubGlobal('open', open)
  const put = async (): Promise<void> => { await act(async () => root.render(<TogetherLine project={{ ...one }} brief />)); await act(async () => { await new Promise((r) => setTimeout(r, 60)) }) }
  here.clear(); here.add('fA'); await put(); expect(box.textContent).toBe('Open in 3D'); await act(async () => box.querySelector('button')!.click()); expect(open.mock.calls[0][0]).toContain('together=p')
  here.clear(); await put(); expect(box.textContent).toBe('')
})
