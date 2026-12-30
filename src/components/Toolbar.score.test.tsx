// @vitest-environment jsdom
// Several models: the phone's pill has no name beside it, so it shows the joint
// score of the panel it opens, and says how many models that covers.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import '../i18n'
import Toolbar from './Toolbar'
import { ThemeProvider } from '../theme/ThemeProvider'
import { useSceneStore } from '../stores/sceneStore'
import { useValidationStore } from '../stores/validationStore'
import type { ValidationResult } from '../types'

const result = (qualityScore: number) => ({ qualityScore, issues: [], stats: { errors: 0, warnings: 2, info: 0, total: 2 } }) as unknown as ValidationResult
const model = (id: string) => ({ id, fileName: `${id}.ifc` })
const before = [useSceneStore.getState(), useValidationStore.getState()] as const
let host: HTMLElement, root: Root
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }))
  host = document.body.appendChild(document.createElement('div')); root = createRoot(host)
})
afterEach(() => {
  act(() => root.unmount()); host.remove(); vi.unstubAllGlobals()
  useSceneStore.setState(before[0], true); useValidationStore.setState(before[1], true)
})

const noop = () => {}
async function show(own: Record<string, number>, joint: number): Promise<HTMLElement> {
  useSceneStore.setState({ models: Object.keys(own).map(model), activeModelId: Object.keys(own)[0] } as never)
  useValidationStore.setState({ result: Object.keys(own).length === 1 ? null : result(joint), cachedResultsByModel: Object.fromEntries(Object.entries(own).map(([k, v]) => [k, result(v)])) } as never)
  if (Object.keys(own).length === 1) useValidationStore.setState((s) => ({ result: Object.values(s.cachedResultsByModel)[0] }))
  await act(async () => root.render(
    <ThemeProvider><Toolbar fileName="a.ifc" elementCount={3} loadingState="loaded" canIsolate={false} viewerApiRef={{ current: null }}
      onReset={noop} onIsolate={noop} onUpload={noop} onOpenDemoGallery={noop} onOpenExportModal={noop} onOpenEmbed={noop}
      onOpenIds={noop} onOpenCompare={noop} onOpenHelp={noop} /></ThemeProvider>))
  return host.querySelector<HTMLElement>('[data-testid="mobile-score"]')!
}

it('three models: phone and desktop show the joint score, with how many; the active name has its own', async () => {
  const pill = await show({ a: 98, b: 60, c: 70 }, 74)
  expect(pill.textContent).toMatch(/^74.*3/)
  expect(pill.textContent).not.toContain('98')
  expect(pill.getAttribute('aria-label')).toMatch(/74 \(3/)
  const desk = host.querySelector<HTMLElement>('[data-testid="pill-score"]')!
  expect(desk.textContent).toMatch(/^743.*3 /)
  expect(desk.title.split('\n').slice(1)).toEqual(['a.ifc: 98/100', 'b.ifc: 60/100', 'c.ifc: 70/100'])
  // T-509: beside a name, only that model's own score.
  const own = host.querySelector<HTMLElement>('[data-testid="model-score"]')!
  expect(own.textContent).toBe('98')
  expect(own.closest('[title="a.ifc"]')!.textContent).toContain('a.ifc')
  expect(own.closest('[title="a.ifc"]')!.textContent).not.toContain('74')
})

it('one model: its own score and nothing else', async () => {
  const pill = await show({ a: 98 }, 98)
  expect(pill.textContent).toBe('98')
  expect(host.querySelector('[data-testid="pill-score"]')!.textContent).toMatch(/^98/)
  expect(host.querySelector('[data-testid="model-score"]')).toBeNull()
})

it('in the model list, each name has its own score; with one model, none', async () => {
  const { ModelScore } = await import('./ModelScore')
  const list = async () => { await act(async () => root.render(<>{['a', 'b', 'c'].map((id) => <ModelScore key={id} modelId={id} fileName={`${id}.ifc`} />)}</>)); return [...host.querySelectorAll('span[title]')].map((e) => `${e.getAttribute('title')} ${e.textContent}`) }
  await show({ a: 98, b: 60, c: 70 }, 74)
  expect(await list()).toEqual(['a.ifc · Health Score: 98/100 98', 'b.ifc · Health Score: 60/100 60', 'c.ifc · Health Score: 70/100 70'])
  await show({ a: 98 }, 98)
  expect(await list()).toEqual([])
  const tree = (await import('node:fs')).readFileSync((await import('node:path')).resolve(__dirname, 'ModelTree.tsx'), 'utf8')
  expect(tree).toContain('<ModelScore modelId={flat.modelId} fileName={flat.fileName} />')
})
