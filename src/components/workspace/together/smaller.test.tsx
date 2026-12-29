// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { scenarioData, withOwnProjects } from '../sample-data'

const on = vi.hoisted(() => ({ may: false, company: true }))
vi.mock('../../../lib/workspace/live/together', async (real) => { const m = await real<{ useTogether: () => object }>(); return { ...m, mayChange: () => on.may, useTogether: () => ({ ...m.useTogether(), on: on.company }) } })
vi.mock('../../../lib/workspace/share/live', async (real) => ({ ...(await real<object>()), useSharing: () => ({ mine: { casa: { twice: [{ thing: 't|1', field: 'due', mine: '2026-12-29', theirs: '2026-12-30', by: 'Berta Ruiz' }] } } }) }))
const { default: TwiceLines } = await import('./TwiceLines'), { default: Scenes } = await import('../sections/Scenes')
const drawn = async (e: React.ReactNode, look: (box: HTMLElement) => void): Promise<void> => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  const box = document.body.appendChild(document.createElement('div')), root = createRoot(box); await act(async () => root.render(e)); look(box); await act(async () => root.unmount()); box.remove()
}
it('who may only look reads that two changed it, and has no buttons that the server would refuse', async () => {
  const line = createElement(TwiceLines, { project: 'casa', thing: 't|1' })
  on.may = false; await drawn(line, (b) => { expect(b.textContent).toContain('Berta'); expect(b.querySelectorAll('button')).toHaveLength(0) })
  on.may = true; await drawn(line, (b) => expect(b.querySelectorAll('button')).toHaveLength(2))
})
it('the list of scenes says which ones are only in this browser, when there is somebody else', async () => {
  localStorage.setItem('ifc:workspace-file-scenes:v1', JSON.stringify([{ id: 's1', name: 'HUECO-ARQ', fileIds: [], map: false, terrain: false, created: '2026-12-28T08:00:00.000Z' }]))
  const list = createElement(Scenes, { data: withOwnProjects(scenarioData('active'), [], 'Ana', 'Casa'), actions: { go: () => undefined, newJob: () => undefined } as never }), row = (b: HTMLElement): string => [...b.querySelectorAll('[data-testid=scene-list] > li')].find((l) => l.textContent!.includes('HUECO-ARQ'))!.textContent!
  on.company = true; await drawn(list, (b) => expect(row(b)).toContain('only in this browser'))
  on.company = false; await drawn(list, (b) => expect(row(b)).not.toContain('only in this browser'))
})
