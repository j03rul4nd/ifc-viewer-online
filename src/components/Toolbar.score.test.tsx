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

it('three models: the joint score, with how many, on the phone; the active model named on the desktop', async () => {
  const pill = await show({ a: 98, b: 60, c: 70 }, 74)
  expect(pill.textContent).toMatch(/^74.*3/)
  expect(pill.textContent).not.toContain('98')
  expect(pill.getAttribute('aria-label')).toMatch(/74 \(3/)
  expect(host.querySelector('[title*="98/100"]')?.getAttribute('title')).toContain('a.ifc')
})

it('one model: its own score and nothing else', async () => {
  const pill = await show({ a: 98 }, 98)
  expect(pill.textContent).toBe('98')
})
