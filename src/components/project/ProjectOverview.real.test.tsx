// @vitest-environment jsdom
// Real packs + real hotel-vela A/S/M summaries with one storey of A raised (X-01).
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { IfcAPI } from 'web-ifc'

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (k: string) => k }) }))

import ProjectOverview from './ProjectOverview'
import ProjectSheet from './ProjectSheet'
import { collectContextSummary } from '../../lib/context/collect'
import type { ContextSummaryV2 } from '../../lib/context/types'
import { shiftStorey } from '../../lib/project/__fixtures__/mutations'
import type { ProjectModelInput } from '../../lib/project/types'
import { useProjectContextStore } from '../../stores/projectContextStore'
import { useValidationStore } from '../../stores/validationStore'
import { useSceneStore } from '../../stores/sceneStore'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let inputs: ProjectModelInput[] = []

beforeAll(async () => {
  const api = new IfcAPI()
  await api.Init()
  for (const d of ['A', 'S', 'M']) {
    const b = readFileSync(resolve(__dirname, '../../../public/models/hotel-vela', `BCN-IVO-ZZ-XX-M3-${d}-0002.ifc`))
    const buffer = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer
    const id = api.OpenModel(new Uint8Array(buffer))
    try {
      const s = collectContextSummary({ api, modelId: id, buffer, schema: api.GetModelSchema(id) }) as ContextSummaryV2
      s.modelKey.fileName = `header-${d}` // header FILE_NAME differs from the loaded file name
      inputs.push({ modelId: `m-${d}`, summary: s })
    } finally { api.CloseModel(id) }
  }
  inputs = shiftStorey(inputs, 0.5)
}, 120_000)

describe('ProjectOverview with a real X-01 finding', () => {
  it('shows loaded file names and scopes the panel from the finding model button', async () => {
    useProjectContextStore.getState().reset()
    useSceneStore.setState({ models: inputs.map((x) => ({ id: x.modelId, fileName: `loaded-${x.modelId}.ifc` })) as never })
    useValidationStore.setState({
      cachedResultsByModel: Object.fromEntries(inputs.map((x) => [x.modelId, {
        issues: [], stats: { total: 0, errors: 0, warnings: 0, info: 0, byRule: {} }, durationMs: 1, contextSummary: x.summary as never,
      }])),
    })
    const onScope = vi.fn()
    const host = document.createElement('div')
    document.body.appendChild(host)
    await act(async () => { createRoot(host).render(<ProjectOverview onScopeModel={onScope} />) })
    for (let i = 0; i < 100 && useProjectContextStore.getState().status !== 'ready'; i++) {
      await act(async () => { await new Promise((r) => setTimeout(r, 20)) })
    }
    const x01 = useProjectContextStore.getState().findings.find((f) => f.id === 'X-01' && f.modelId)
    expect(x01).toBeTruthy()
    expect(host.querySelector('[data-testid="project-relation-storeys"]')!.getAttribute('data-state')).not.toBe('ok')

    const card = [...host.querySelectorAll('[data-testid="project-discipline"]')].find((c) =>
      [...c.querySelectorAll('[data-testid="project-finding"]')].length > 0 || c.getAttribute('data-discipline') === x01!.discipline)!
    await act(async () => { card.querySelector('button')!.click() })
    expect(card.textContent).not.toContain('header-')
    expect(card.querySelector('[data-testid="project-model-name"]')!.textContent).toMatch(/^loaded-m-/)
    const finding = [...card.querySelectorAll<HTMLElement>('[data-testid="project-finding"]')].find((f) => f.dataset.check === 'X-01')!
    const btn = finding.querySelector<HTMLButtonElement>('[data-testid="project-finding-model"]')!
    expect(btn.textContent).toBe(`loaded-${x01!.modelId}.ifc`)
    await act(async () => { btn.click() })
    expect(onScope).toHaveBeenCalledWith(x01!.modelId)
  }, 60_000)

  it('mobile sheet: X-01 finding offers "Show this model\'s issues" and scopes the panel', async () => {
    document.body.innerHTML = ''
    const onScope = vi.fn()
    const host = document.createElement('div')
    document.body.appendChild(host)
    await act(async () => { createRoot(host).render(<ProjectSheet onScopeModel={onScope} />) })
    for (let i = 0; i < 100 && useProjectContextStore.getState().status !== 'ready'; i++) {
      await act(async () => { await new Promise((r) => setTimeout(r, 20)) })
    }
    const x01 = useProjectContextStore.getState().findings.find((f) => f.id === 'X-01' && f.modelId)!
    const q = (sel: string) => document.querySelector<HTMLElement>(sel)
    const tick = async () => { for (let i = 0; i < 5; i++) await act(async () => { await new Promise((r) => setTimeout(r, 5)) }) }
    await act(async () => { q('[data-testid="project-entry"]')!.click() }); await tick()
    await act(async () => { q(`[data-testid="project-sheet-discipline-row"][data-discipline="${x01.discipline}"]`)!.click() })
    expect(q('[data-testid="project-sheet-discipline"]')!.querySelector('[data-testid="project-model-name"]')!.textContent).toMatch(/^loaded-m-/)
    const row = [...document.querySelectorAll<HTMLElement>('[data-testid="project-sheet-finding-row"]')].find((r) => r.dataset.check === 'X-01')!
    await act(async () => { row.click() })
    const show = q('[data-testid="project-sheet-show-model"]')!
    expect(show.textContent).toBe('ui.showModel')
    expect(q('[data-testid="project-finding-model"]')!.textContent).toBe(`loaded-${x01.modelId}.ifc`)
    await act(async () => { show.click() })
    expect(onScope).toHaveBeenCalledWith(x01.modelId)
  }, 60_000)
})
