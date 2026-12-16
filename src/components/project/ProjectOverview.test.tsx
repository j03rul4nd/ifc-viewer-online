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

import ProjectOverview from './ProjectOverview'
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
  await act(async () => { createRoot(host).render(<ProjectOverview onScopeModel={onScope} />) })
  for (let i = 0; i < 20 && useProjectContextStore.getState().status === 'loading'; i++) {
    await act(async () => { await new Promise((r) => setTimeout(r, 5)) })
  }
  return onScope
}
const q = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)
const click = async (el: Element | null) => { await act(async () => { (el as HTMLElement).click() }) }

function loadModels(ids: string[]) {
  useSceneStore.setState({ models: ids.map((id) => ({ id })) as never })
  useValidationStore.setState({ cachedResultsByModel: Object.fromEntries(ids.map((id) => [id, res(v2(`${id.toUpperCase()}.ifc`))])) })
}

describe('ProjectOverview (E-PROJECT P5)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useProjectContextStore.getState().reset()
    buildProjectContext.mockReturnValue(ctx)
    runCrossModelChecks.mockReturnValue(findings)
  })

  it('single-model session: renders nothing and loads no packs', async () => {
    loadModels(['a'])
    await render()
    expect(q('project-overview')).toBeNull()
    expect(loadProjectPacks).not.toHaveBeenCalled()
  })

  it('ignores V1 summaries', () => {
    const inputs = selectProjectInputs({ a: res(v2('A.ifc')), b: res({ v: 1 }) }, ['a', 'b'])
    expect(inputs.map((x) => x.modelId)).toEqual(['a'])
  })

  it('two models: function, mission fallback, relations and discipline cards', async () => {
    loadModels(['a', 's'])
    await render()
    expect(loadProjectPacks).toHaveBeenCalledTimes(1)
    expect(q('project-function')!.textContent).toContain('type.hotel.name')
    expect(q('project-mission')!.textContent).toContain('ui.noEvidence')
    expect(q('project-relation-georef')!.dataset.state).toBe('error')
    expect(q('project-relation-storeys')!.dataset.state).toBe('ok')
    const cards = [...document.querySelectorAll<HTMLElement>('[data-testid="project-discipline"]')].map((c) => c.dataset.discipline)
    expect(cards).toEqual(['architecture', 'structure'])
  })

  it('drill-down: discipline → finding with source → model scopes the panel', async () => {
    loadModels(['a', 's'])
    const onScope = await render()
    const arch = document.querySelector('[data-discipline="architecture"] button')
    await click(arch)
    const f = q('project-finding')!
    expect(f.dataset.check).toBe('X-02')
    expect(f.textContent).toContain('x02.georefMismatch')
    expect(f.textContent).toContain('bsi-georef')
    await click(q('project-why') ?? null)
    await click(document.querySelector('[data-discipline="architecture"] [data-testid="project-model-why"]'))
    expect(q('project-model-evidence')!.textContent).toContain('role code A')
    await click(q('project-finding-model'))
    expect(onScope).toHaveBeenCalledWith('a')
  })

  it('P9: "Review and fix" on X-01/X-02 only, never on the reference or report-only checks', async () => {
    runCrossModelChecks.mockReturnValue([
      findings[0],
      { ...findings[0], id: 'X-04', messageKey: 'x04.duplicates', severity: 'W' },
      { ...findings[0], id: 'X-01', messageKey: 'x01.consistentOffset', severity: 'I', modelId: 's', discipline: 'structure' },
    ])
    loadModels(['a', 's'])
    await render()
    await click(document.querySelector('[data-discipline="architecture"] button'))
    await click(document.querySelector('[data-discipline="structure"] button'))
    const rows = [...document.querySelectorAll<HTMLElement>('[data-testid="project-finding"]')]
    const withFix = rows.filter((r) => r.querySelector('[data-testid="project-finding-fix"]')).map((r) => r.dataset.check)
    // X-02 on model a: yes. X-04: report-only. X-01 on 's' (the reference itself): no.
    expect(withFix).toEqual(['X-02'])
    await click(q('project-finding-fix'))
    for (let i = 0; i < 200 && !q('project-fix-body'); i++) await act(async () => { await new Promise((r) => setTimeout(r, 20)) })
    // No buffer registered in the test: the dialog says so instead of probing.
    expect(q('project-fix-body')!.textContent).toContain('fix.error')
  })

  it('rebuilds when the per-model summaries change and resets below two models', async () => {
    loadModels(['a', 's'])
    await render()
    expect(buildProjectContext).toHaveBeenCalledTimes(1)
    await act(async () => { loadModels(['a', 's', 'm']) })
    for (let i = 0; i < 10; i++) await act(async () => { await new Promise((r) => setTimeout(r, 5)) })
    expect(buildProjectContext).toHaveBeenCalledTimes(2)
    await act(async () => { loadModels(['a']) })
    expect(useProjectContextStore.getState().status).toBe('idle')
    expect(q('project-overview')).toBeNull()
  })
})
