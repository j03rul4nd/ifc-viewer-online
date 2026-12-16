// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k: string, o?: Record<string, unknown>) => (o && 'count' in o ? `${k}:${o.count}` : k) }),
}))

const packs = { disciplines: {}, expectations: {}, signatures: {} }
const loadProjectPacks = vi.fn(() => Promise.resolve(packs))
const buildProjectContext = vi.fn()
const runCrossModelChecks = vi.fn()
vi.mock('../../lib/project/build', () => ({
  loadProjectPacks: () => loadProjectPacks(),
  buildProjectContext: (...a: unknown[]) => buildProjectContext(...a),
}))
vi.mock('../../lib/project/checks', () => ({ runCrossModelChecks: (...a: unknown[]) => runCrossModelChecks(...a) }))
vi.mock('../../knowledge/loader', () => ({ loadSources: () => Promise.resolve({ sources: { 'bsi-georef': { verified: true } } }) }))

import ProjectSheet from './ProjectSheet'
import { selectProjectInputs, useProjectContextStore } from '../../stores/projectContextStore'
import { useValidationStore } from '../../stores/validationStore'
import { useSceneStore } from '../../stores/sceneStore'
import type { ProjectContext } from '../../lib/project/types'
import type { CrossFinding } from '../../lib/project/checks'
import type { ValidationResult } from '../../types'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const v2 = (fileName: string) => ({ v: 2, totalElements: 10, modelKey: { fileName } })
const res = (s: unknown): ValidationResult => ({
  issues: [], stats: { total: 0, errors: 0, warnings: 0, info: 0, byRule: {} }, durationMs: 1, contextSummary: s as never,
})

const ctx: ProjectContext = {
  v: 1, projectKey: 'p', function: [{ id: 'hotel', confidence: 'medium', evidence: [{ signal: 'signature', weight: 1, detail: 'A.ifc: Room 101' }] }],
  mission: null,
  models: [
    { modelId: 'a', fileName: 'A.ifc', discipline: 'architecture', role: 'authoring', confidence: 'high', evidence: [{ signal: 'fileRole', weight: 4, detail: 'role code A', source: 'iso19650-2-na' }], scores: {}, scope: {} },
    { modelId: 's', fileName: 'S.ifc', discipline: 'structure', role: 'authoring', confidence: 'high', evidence: [], scores: {}, scope: {} },
  ],
  relations: { reference: 's' } as ProjectContext['relations'],
  expected: [], overridden: {},
}
const findings: CrossFinding[] = [{
  id: 'X-02', severity: 'E', modelId: 'a', discipline: 'architecture', messageKey: 'x02.georefMismatch',
  params: { reference: 'S.ifc' }, evidence: [{ signal: 'epsg', weight: 1, detail: '25831 vs 4326' }], sources: ['bsi-georef'],
}]

async function render(onScope = vi.fn()) {
  document.body.innerHTML = ''
  const host = document.createElement('div')
  document.body.appendChild(host)
  await act(async () => { createRoot(host).render(<ProjectSheet onScopeModel={onScope} />) })
  for (let i = 0; i < 20 && useProjectContextStore.getState().status === 'loading'; i++) {
    await act(async () => { await new Promise((r) => setTimeout(r, 5)) })
  }
  return onScope
}
const q = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)
const click = async (el: Element | null) => { await act(async () => { (el as HTMLElement).click() }) }
const all = (id: string) => [...document.querySelectorAll<HTMLElement>(`[data-testid="${id}"]`)]
const settle = async () => { for (let i = 0; i < 5; i++) await act(async () => { await new Promise((r) => setTimeout(r, 5)) }) }

function loadModels(ids: string[]) {
  useSceneStore.setState({ models: ids.map((id) => ({ id })) as never })
  useValidationStore.setState({ cachedResultsByModel: Object.fromEntries(ids.map((id) => [id, res(v2(`${id.toUpperCase()}.ifc`))])) })
}

describe('ProjectSheet (E-PROJECT P6 mobile)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useProjectContextStore.getState().reset()
    buildProjectContext.mockReturnValue(ctx)
    runCrossModelChecks.mockReturnValue(findings)
  })

  it('single-model session: no entry row, no packs', async () => {
    loadModels(['a'])
    await render()
    expect(q('project-entry')).toBeNull()
    expect(loadProjectPacks).not.toHaveBeenCalled()
  })

  it('entry row summarises the federation; sheet closed until tapped', async () => {
    loadModels(['a', 's'])
    await render()
    expect(q('project-entry')!.textContent).toContain('ui.findings:1')
    expect(q('project-entry')!.className).toContain('min-h-[44px]')
    expect(q('project-sheet')).toBeNull()
  })

  it('stacked drill-down: project, discipline, finding, scope model, with back', async () => {
    loadModels(['a', 's'])
    const onScope = await render()
    await click(q('project-entry')); await settle()
    expect(q('project-sheet-root')).not.toBeNull()
    expect(all('project-sheet-discipline-row').map((r) => r.dataset.discipline)).toEqual(['architecture', 'structure'])
    for (const r of all('project-sheet-discipline-row')) expect(r.className).toContain('min-h-[44px]')

    await click(document.querySelector('[data-testid="project-sheet-discipline-row"][data-discipline="architecture"]'))
    expect(q('project-sheet-discipline')!.textContent).toContain('A.ifc')
    expect(q('project-sheet-discipline')!.textContent).toContain('role code A')
    await click(q('project-sheet-finding-row'))
    expect(q('project-sheet-title')!.textContent).toBe('X-02')
    expect(q('project-sheet-finding')!.textContent).toContain('25831 vs 4326')
    expect(q('project-sheet-finding')!.textContent).toContain('bsi-georef')

    await click(q('project-sheet-back'))
    expect(q('project-sheet-discipline')).not.toBeNull()
    await click(q('project-sheet-finding-row'))
    await click(q('project-sheet-show-model'))
    expect(onScope).toHaveBeenCalledWith('a')
    await settle()
    expect(q('project-sheet')).toBeNull()
  })

  it('back from a discipline returns to the project root', async () => {
    loadModels(['a', 's'])
    await render()
    await click(q('project-entry')); await settle()
    await click(document.querySelector('[data-testid="project-sheet-discipline-row"][data-discipline="structure"]'))
    expect(q('project-sheet-discipline')!.textContent).toContain('ui.noFindings')
    await click(q('project-sheet-back'))
    expect(q('project-sheet-root')).not.toBeNull()
  })
})
