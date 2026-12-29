// @vitest-environment jsdom
// The window that says where each file goes: what is new is a file, not a version, and it does not explain what nobody asks.
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { ThemeProvider } from '../../../../theme'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { addDelivery, checkKey, createProject, type Project } from '../../../../lib/workspace/projects/model'
import { guessPlan, type PlanFile } from '../../../../lib/workspace/round/plan'

vi.mock('../../../covers/Cover', () => ({ default: () => null }))
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
const CHECK = { kind: 'profile' as const, id: 'quality' }
const file = (key: number, fileName: string, k: string): PlanFile => { const ids = Array.from({ length: 40 }, (_, i) => `${k}${i}`); return { key, ids: new Set(ids), facts: { fileName, size: 1, sha256: `f${key}`, schema: 'IFC4', projectGid: null, projectName: '', sample: ids } } }
const show = async (projects: Project[], files: PlanFile[], known: Map<string, ReadonlySet<string>>): Promise<string> => {
  const PlanDialog = (await import('./PlanDialog')).default, box = document.body.appendChild(document.createElement('div')), guess = guessPlan(projects, files, known)
  await act(async () => { createRoot(box).render(<ThemeProvider><PlanDialog plan={{ files, projects, guess } as never} lines={[]} onAnswer={() => {}} /></ThemeProvider>) })
  return document.body.textContent ?? ''
}
beforeEach(() => { vi.stubGlobal('matchMedia', (media: string) => ({ matches: false, media, addEventListener: () => undefined, removeEventListener: () => undefined })) })
afterEach(() => { document.body.innerHTML = '' })

it('three files of a new building are three files', async () => {
  const t = await show([], ['A', 'M', 'S'].map((x, i) => file(i + 1, `IVO-CB-ZZ-XX-M3-${x}-0001.ifc`, x)), new Map())
  expect(t).toContain('Add 3 files'); expect(t).not.toContain('versions'); expect(t).not.toContain('names are alike')
})
it('in a project that was already there they are versions', async () => {
  let [list, p] = createProject([], { name: 'Casa', check: CHECK }); for (const x of ['A', 'S']) [list] = addDelivery(list, p!.id, { fileName: `IVO-CB-ZZ-XX-M3-${x}-0001_v1.ifc`, size: 1, sha256: `s${x}`, score: 80, total: 0, errors: 0, warnings: 0, byRule: {}, checkKey: checkKey(CHECK) }, null)
  const t = await show(list, ['A', 'S'].map((x, i) => file(i + 1, `IVO-CB-ZZ-XX-M3-${x}-0001_v2.ifc`, x)), new Map())
  expect(t).toContain('Add 2 versions')
})
