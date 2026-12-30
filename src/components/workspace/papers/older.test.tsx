// Two deliveries of one paper: the list shows the valid one, says that there is
// one before it, and counts what is seen.
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { installBrowser } from '../../../lib/workspace/round/test-kit'

vi.stubEnv('VITE_FEATURE_SITE', '1')
await installBrowser({ validator: async () => undefined, ids: async () => undefined })
const { default: Papers } = await import('./Papers'), { attachFiles, joinVersions } = await import('../../../lib/evidence/attach'), { evidenceOf } = await import('../../../lib/evidence/store'), { createProject } = await import('../../../lib/workspace/projects/model'), { changeProjects, loadProjects } = await import('../../../lib/workspace/projects/store')
await import('./Names')
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
const until = async (ok: () => unknown): Promise<void> => { for (let i = 0; i < 400 && !ok(); i++) await act(async () => { await new Promise((r) => setTimeout(r, 15)) }) }

it('the one before is said on the card, and is not counted as if it were seen', async () => {
  changeProjects((l) => createProject(l, { name: 'House', check: { kind: 'profile', id: 'quality' } })[0]); const p = loadProjects()[0]
  await attachFiles(p.id, [new File(['40 cm'], 'note.txt')], null, 'M'); await attachFiles(p.id, [new File(['42 cm, corrected'], 'note.txt'), new File(['x'], 'other.txt')], null, 'M')
  const all = (await evidenceOf(p.id)).papers, [a, b] = [5, 16].map((n) => all.find((x) => x.name === 'note.txt' && x.bytes === n)!); expect(all).toHaveLength(3)
  const box = document.body.appendChild(document.createElement('div')), root = createRoot(box), cards = (): string[] => [...box.querySelectorAll<HTMLElement>('[data-paper]')].map((e) => e.textContent!), total = (): string => box.querySelector('[data-testid="papers-rail"] button')!.textContent!
  await act(async () => root.render(<Papers project={p} />)); await until(() => cards().length === 3)
  expect(cards()).toHaveLength(3); expect(total()).toMatch(/3$/); expect(cards().join()).not.toContain('Older')
  await act(async () => { await joinVersions(p.id, 'M', a, b) }); await until(() => cards().length === 2)
  expect(cards()).toHaveLength(2); expect(total()).toMatch(/2$/)
  expect(cards().filter((t) => t.includes('The valid one. Older: 1'))).toHaveLength(1); expect(box.querySelector(`[data-paper="${b.id}"]`)?.textContent).toContain('Older: 1')
  await act(async () => root.unmount())
})

it('a P02 dropped here asks at once if it takes the place of the P01, without opening it', async () => {
  localStorage.clear(); changeProjects((l) => createProject(l, { name: 'Flat', check: { kind: 'profile', id: 'quality' } })[0]); const p = loadProjects()[0], { bring } = await import('../attach/bring'); await import('../attach/heap/Same')
  await attachFiles(p.id, [new File(['a'], 'CASA-PL-010-P01.pdf')], null, 'M'); const box = document.body.appendChild(document.createElement('div')), root = createRoot(box)
  await act(async () => root.render(<Papers project={p} />)); await until(() => box.querySelectorAll('[data-paper]').length === 1); expect(box.querySelector('[data-testid="attached-same"]')).toBeNull()
  act(() => bring(p.id, null, [new File(['bb'], 'CASA-PL-010-P02.pdf')])); await until(() => box.querySelector('[data-testid="attached-same"]'))
  expect(box.querySelector('[data-testid="attached-same"]')?.textContent).toContain('CASA-PL-010-P01.pdf'); await act(async () => { [...box.querySelectorAll('button')].find((b) => b.textContent === 'Yes, it is')!.click() })
  await until(() => box.querySelectorAll('[data-paper]').length === 1); expect(box.querySelector('[data-paper]')?.textContent).toContain('CASA-PL-010-P02.pdf')
  await act(async () => root.unmount())
})
