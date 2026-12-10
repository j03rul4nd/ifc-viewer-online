// @vitest-environment jsdom
// E-PROJECT P9: the dialog explains a real 3D storey offset (no fix) and, after a
// fix, names the cross-model finding it resolved instead of a bare score.
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k: string, o?: Record<string, unknown>) => (o ? `${k}|${JSON.stringify(o)}` : k) }),
}))
const probes: unknown[] = []
vi.mock('../../lib/autofix/probe-client', () => ({ requestProbe: () => Promise.resolve(probes.shift()) }))
const BUF = new ArrayBuffer(16)
vi.mock('../../lib/model-registry', () => ({ modelRegistry: { getBuffer: () => BUF } }))
const applyAndRevalidate = vi.fn()
vi.mock('../../lib/autofix/verify-loop', async (orig) => ({
  ...(await orig<typeof import('../../lib/autofix/verify-loop')>()),
  applyAndRevalidate: (...a: unknown[]) => applyAndRevalidate(...a),
  verifyLoopGate: () => ({ mode: 'full' }),
}))

import ProjectFixDialog from './ProjectFixDialog'
import type { CrossFinding } from '../../lib/project/checks'
import type { GeoProbeResult } from '../../workers/probes/geo'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const geo = (storeys: GeoProbeResult['storeys']): GeoProbeResult => ({
  kind: 'geo', schema: 'IFC4', unit: { unitAssignmentId: 1, unitId: 2, prefix: null, name: 'METRE', conversionBased: false, factor: 1 },
  mapConversion: null, modelContextId: 3, site: null, building: null, storeyElevations: [], storeys, wallHeights: [], sampleCentres: [],
  extraction: {} as GeoProbeResult['extraction'],
})
const ref = geo([{ id: 1, name: 'L0', elevation: 0, placementZ: 0 }, { id: 2, name: 'L1', elevation: 3, placementZ: 3 }])
const finding: CrossFinding = { id: 'X-01', severity: 'I', modelId: 'm', discipline: 'mep', messageKey: 'x01.consistentOffset', params: {}, evidence: [], sources: [] }

const q = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)
async function render() {
  document.body.innerHTML = ''
  const host = document.createElement('div')
  document.body.appendChild(host)
  await act(async () => { createRoot(host).render(<ProjectFixDialog finding={finding} referenceId="r" fileNameOf={(id) => `${id}.ifc`} onClose={() => {}} />) })
  for (let i = 0; i < 50 && q('project-fix-body')?.textContent?.includes('fix.loading'); i++) await act(async () => { await new Promise((r) => setTimeout(r, 5)) })
}

describe('ProjectFixDialog (P9)', { timeout: 30_000 }, () => {
  beforeEach(() => { probes.length = 0; applyAndRevalidate.mockReset() })

  it('real 3D offset: no Apply, plain explanation with the offset and the reference', async () => {
    probes.push(geo([{ id: 11, name: 'L0', elevation: 0.15, placementZ: 0.15 }, { id: 12, name: 'L1', elevation: 3.15, placementZ: 3.15 }]), ref)
    await render()
    const msg = q('project-fix-refused')!.textContent!
    expect(msg).toContain('fix.refused.physicalOffset')
    expect(msg).toContain('"offset":0.15')
    expect(msg).toContain('r.ifc')
    expect((q('project-fix-apply') as HTMLButtonElement).disabled).toBe(true)
  })

  it('attribute-only mismatch: fix offered; the result names the finding resolved', async () => {
    probes.push(geo([{ id: 11, name: 'L0', elevation: 0.15, placementZ: 0 }, { id: 12, name: 'L1', elevation: 3.15, placementZ: 3 }]), ref)
    applyAndRevalidate.mockResolvedValue({
      patchedBuffer: new Uint8Array(1), finalDiffs: [], before: { score: 100, issueCountsByRule: {} }, after: { score: 100, issueCountsByRule: {} },
      resolved: [], introduced: [], perFixer: [{ ruleId: 'PROJECT_X01', resolved: 0, introduced: 0, status: 'accepted' }],
      rejected: [], review: [], mode: 'full', skippedDiffs: 0, afterResult: { issues: [] },
    })
    await render()
    expect(q('project-fix-alignStoreys')).not.toBeNull()
    await act(async () => { q('project-fix-apply')!.click() })
    for (let i = 0; i < 50 && !q('fix-result-headline'); i++) await act(async () => { await new Promise((r) => setTimeout(r, 5)) })
    expect(applyAndRevalidate.mock.calls[0][1][0].diffs).toEqual([
      { type: 'SET_STOREY_ELEVATION', expressId: 11, oldValue: 0.15, newValue: 0 },
      { type: 'SET_STOREY_ELEVATION', expressId: 12, oldValue: 3.15, newValue: 3 },
    ])
    expect(q('fix-result-headline')!.textContent).toContain('fix.done.X-01')
    expect(q('fix-result-headline')!.textContent).toContain('r.ifc')
    expect(q('fix-result-summary')!.textContent).not.toContain('verifiedFix.score')
  })
})
