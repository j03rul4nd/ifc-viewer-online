// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (k: string) => k }) }))

import ContextChips from './ContextChips'
import { useValidationStore } from '../../stores/validationStore'
import { useProjectMemoryStore } from '../../stores/projectMemoryStore'
import { useSceneStore } from '../../stores/sceneStore'
import type { ValidationResult } from '../../types'
import type { ContextSummaryV1 } from '../../lib/context/types'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const summary: ContextSummaryV1 = {
  v: 1, schema: 'IFC4', header: { originatingSystem: 'Tekla Structures 2024', fileName: 'hall.ifc' },
  classCounts: { IfcBeam: 800, IfcColumn: 200, IfcPlate: 1500, IfcMechanicalFastener: 3000 }, totalElements: 5500,
  spatialRoots: ['IfcBuilding'], storeyCount: 2,
  hasAlignment: { any: false, horizontal: false, vertical: false, cant: false, referents: 0 }, hasLinearPlacement: false,
  psetNames: { 'Tekla Common': 100 }, qtoPresence: 0, spaceNameSamples: [], statusValues: {}, classificationSystems: {},
  profileNameSamples: ['HEA200'], materialNameSamples: ['S355'], geo: { hasMapConversion: true, epsg: 28992 },
  postal: {}, lengthUnit: { name: 'METRE', prefix: 'MILLI' }, nameLangHints: {}, proxyShare: 0,
}

const result = (s?: ContextSummaryV1): ValidationResult => ({
  issues: [], stats: { total: 0, errors: 0, warnings: 0, info: 0, byRule: {} }, durationMs: 1,
  ...(s ? { contextSummary: s } : {}),
})

async function render(scopedModelId: string | null = null): Promise<void> {
  document.body.innerHTML = ''
  const host = document.createElement('div')
  document.body.appendChild(host)
  await act(async () => { createRoot(host).render(<ContextChips scopedModelId={scopedModelId} />) })
  for (let i = 0; i < 20 && !document.querySelector('[data-testid="context-chips"]'); i++) {
    await act(async () => { await new Promise((r) => setTimeout(r, 10)) })
  }
}

const sel = (id: string) => document.querySelector<HTMLSelectElement>(`[data-testid="${id}"]`)!

describe('ContextChips (E-CONTEXT C-6)', () => {
  beforeEach(() => {
    localStorage.clear()
    useProjectMemoryStore.setState({ projectKey: null, contextOverrides: {} })
    useValidationStore.setState({ cachedResultsByModel: {} })
    useSceneStore.setState({ activeModelId: null })
  })

  it('renders nothing without a context summary', async () => {
    useValidationStore.setState({ result: result() })
    await render()
    expect(document.querySelector('[data-testid="context-chips"]')).toBeNull()
  })

  it('shows the detected type, country, tool and schema', async () => {
    useValidationStore.setState({ result: result(summary) })
    await render()
    expect(sel('context-type').value).toBe('steel_structure')
    expect(sel('context-country').value).toBe('NL')
    expect(document.body.textContent).toContain('Tekla 2024')
    expect(document.body.textContent).toContain('IFC4')
  })

  it('a user correction is stored per project and wins', async () => {
    useValidationStore.setState({ result: result(summary) })
    await render()
    await act(async () => {
      const s = sel('context-country')
      s.value = 'UK'
      s.dispatchEvent(new Event('change', { bubbles: true }))
    })
    expect(useProjectMemoryStore.getState().contextOverrides['hall.ifc']).toEqual({ country: 'UK' })
    expect(sel('context-country').value).toBe('UK')
    expect(JSON.parse(localStorage.getItem('ifc-context-overrides-v1')!)).toEqual({ 'hall.ifc': { country: 'UK' } })
  })

  it('evidence popover lists why and can reset the override', async () => {
    useValidationStore.setState({ result: result(summary) })
    useProjectMemoryStore.getState().setContextOverride('hall.ifc', { phase: 'as-built' })
    await render()
    await act(async () => { document.querySelector<HTMLButtonElement>('[data-testid="context-why"]')!.click() })
    expect(document.querySelector('[data-testid="context-evidence"]')!.textContent).toContain('epsg:28992')
    await act(async () => { document.querySelector<HTMLButtonElement>('[data-testid="context-evidence"] button')!.click() })
    expect(useProjectMemoryStore.getState().contextOverrides['hall.ifc']).toBeUndefined()
  })

  it('still reads a legacy project-key override with one model loaded', async () => {
    useValidationStore.setState({ result: result(summary) })
    useProjectMemoryStore.setState({ projectKey: 'proj', contextOverrides: { proj: { country: 'UK' } } })
    await render()
    expect(sel('context-country').value).toBe('UK')
  })

  describe('federation: chips follow the scoped / active model', () => {
    const revit: ContextSummaryV1 = {
      ...summary, schema: 'IFC2X3', header: { originatingSystem: 'Autodesk Revit 2011', fileName: 'big.ifc' },
      classCounts: { IfcWall: 9000 }, totalElements: 9000, psetNames: {}, profileNameSamples: [], materialNameSamples: [],
    }
    const archicad: ContextSummaryV1 = {
      ...summary, schema: 'IFC4', header: { originatingSystem: 'GRAPHISOFT ARCHICAD-64 20.0.0 GER FULL', fileName: 'haus.ifc' },
      classCounts: { IfcWall: 50 }, totalElements: 50,
    }
    const fed = () => useValidationStore.setState({
      result: result(revit),
      cachedResultsByModel: { a: result(revit), b: result(archicad) },
    })

    it('shows the scoped model, not the largest/first one', async () => {
      fed()
      await render('b')
      expect(document.body.textContent).toContain('IFC4')
      expect(document.body.textContent).not.toContain('Revit')
    })

    it('falls back to the active model when nothing is scoped', async () => {
      fed()
      useSceneStore.setState({ activeModelId: 'b' })
      await render(null)
      expect(document.body.textContent).toContain('Archicad')
    })

    it('an override for one model does not leak into the other and persists', async () => {
      fed()
      useProjectMemoryStore.setState({ projectKey: 'shared-project' })
      useSceneStore.setState({ models: [{ id: 'a' }, { id: 'b' }] as never })
      await render('a')
      const before = sel('context-country').value
      await act(async () => {
        const s = sel('context-country')
        s.value = 'UK'
        s.dispatchEvent(new Event('change', { bubbles: true }))
      })
      expect(sel('context-country').value).toBe('UK')
      expect(JSON.parse(localStorage.getItem('ifc-context-overrides-v1')!)).toEqual({ 'big.ifc': { country: 'UK' } })
      await render('b')
      expect(sel('context-country').value).toBe(before)
      await render('a')
      expect(sel('context-country').value).toBe('UK')
      useSceneStore.setState({ models: [] })
    })

    it('uses the merged summary when the scoped model has none', async () => {
      useValidationStore.setState({ result: result(revit), cachedResultsByModel: { a: result() } })
      await render('a')
      expect(document.body.textContent).toContain('IFC2X3')
    })
  })
})
