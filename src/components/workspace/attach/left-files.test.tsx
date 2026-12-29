// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { clearDbs, installBrowser } from '../../../lib/workspace/round/test-kit'

await installBrowser({ validator: async () => undefined, ids: async () => undefined })
const { default: LeftFiles } = await import('./LeftFiles'), { evidenceOf } = await import('../../../lib/evidence/store'), { attachedTo } = await import('../../../lib/evidence/spots'), { attachFiles } = await import('../../../lib/evidence/attach')
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
const PROJECTS = [{ id: 'p1', name: 'House' }, { id: 'p2', name: 'Shed' }], spot = { to: 'issue' as const, id: 'i-9', name: 'Damp' }
let box: HTMLElement, root: Root
const rest = async (): Promise<void> => { for (let i = 0; i < 8; i++) await act(async () => { await new Promise((r) => setTimeout(r, 15)) }) }
const show = async (projectId: string): Promise<void> => { await act(async () => root.render(<LeftFiles to="issue" id="i-9" name="Damp" projectId={projectId} projects={PROJECTS} />)); await rest() }
beforeEach(() => { clearDbs(); box = document.body.appendChild(document.createElement('div')); root = createRoot(box) })
afterEach(async () => { await act(async () => root.unmount()); box.remove() })

it('an issue given to another project says where its files are, and they can be put with it', async () => {
  await attachFiles('p1', [new File(['a'], 'a.pdf'), new File(['b'], 'b.pdf')], spot, 'M')
  await show('p1'); expect(box.textContent).toBe('')
  await show('p2'); expect(box.textContent).toBe('2 files of this stayed in House.Put a copy here')
  await act(async () => { [...box.querySelectorAll('button')].find((b) => b.textContent === 'Put a copy here')!.click() }); await rest()
  expect(attachedTo((await evidenceOf('p2')).papers, 'issue', 'i-9').map((p) => p.name).sort()).toEqual(['a.pdf', 'b.pdf']); expect(attachedTo((await evidenceOf('p1')).papers, 'issue', 'i-9')).toHaveLength(2)
  // Opened again it is not offered twice; without a project they are still found.
  await show(''); expect(box.textContent).toContain('2 files of this stayed in House.'); expect(box.textContent).not.toContain('Put a copy here'); await show('p2'); expect(box.textContent).toBe('')
})
