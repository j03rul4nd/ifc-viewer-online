// @vitest-environment jsdom
// Phones: a probe worker that dies is retried / offered again with a localized
// message, and an Apply whose re-check cannot run adds the fixes unverified
// instead of surfacing a raw "failed".
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { act, useEffect } from 'react'
import { createRoot } from 'react-dom/client'

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (k: string) => k }) }))
const requestProbe = vi.fn()
vi.mock('../../lib/autofix/probe-client', () => ({ requestProbe: (...a: unknown[]) => requestProbe(...a) }))
let BUF: ArrayBuffer = new ArrayBuffer(16)
vi.mock('../../lib/model-registry', () => ({ modelRegistry: { getBuffer: () => BUF } }))
vi.mock('../../lib/diffStore', () => ({ generateIfcGuid: () => 'g', getDiffsForModel: () => [] }))
const applyAndRevalidate = vi.fn()
vi.mock('../../lib/autofix/verify-loop', async (orig) => ({
  ...(await orig<typeof import('../../lib/autofix/verify-loop')>()),
  applyAndRevalidate: (...a: unknown[]) => applyAndRevalidate(...a),
  verifyLoopGate: () => ({ mode: 'lean' }),
}))
vi.mock('./GeoFixPreview', () => ({
  default: ({ onSelectionChange }: { onSelectionChange: (s: unknown) => void }) => {
    useEffect(() => { onSelectionChange({ pick: true }) }, [onSelectionChange])
    return <div data-testid="fake-preview" />
  },
}))

import ConfirmFixDialog from './ConfirmFixDialog'
import { FixWorkerStartError } from '../../lib/autofix/worker-failure'
import type { ConfirmFixer } from '../../lib/autofix/types'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const fixer = {
  kind: 'geo',
  planConfirmed: () => [{ ruleId: 'RULE_X', diffs: [{ type: 'RENAME', expressId: 1, field: 'Name', oldValue: 'a', newValue: 'b' }] }],
} as unknown as ConfirmFixer

const q = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)
const tick = async (until: () => boolean) => {
  for (let i = 0; i < 80 && !until(); i++) await act(async () => { await new Promise((r) => setTimeout(r, 5)) })
}
async function render(addCommand = vi.fn()) {
  document.body.innerHTML = ''
  const host = document.createElement('div')
  document.body.appendChild(host)
  await act(async () => {
    createRoot(host).render(<ConfirmFixDialog fixer={fixer} modelId="m" issues={[]} fileName="a.ifc" addCommand={addCommand} onClose={() => {}} />)
  })
  return addCommand
}

describe('ConfirmFixDialog on a phone', { timeout: 30_000 }, () => {
  beforeEach(() => { requestProbe.mockReset(); applyAndRevalidate.mockReset(); BUF = new ArrayBuffer(16) })

  it('a worker that fails to start shows a localized message and Try again recovers', async () => {
    requestProbe.mockRejectedValueOnce(new FixWorkerStartError()).mockResolvedValueOnce({ kind: 'geo' })
    await render()
    await tick(() => !!q('confirm-fix-error'))
    expect(q('confirm-fix-error')!.textContent).toContain('confirmFix.errors.startup')
    expect(q('confirm-fix-error')!.textContent).not.toMatch(/failed to start/)
    await act(async () => { q('confirm-fix-retry')!.click() })
    await tick(() => !!q('fake-preview'))
    expect(q('fake-preview')).not.toBeNull()
    expect(requestProbe).toHaveBeenCalledTimes(2)
  })

  it('a released model buffer says so, without a worker and without Try again', async () => {
    BUF = new ArrayBuffer(0)
    await render()
    expect(q('confirm-fix-error')!.textContent).toContain('confirmFix.errors.noModel')
    expect(q('confirm-fix-retry')).toBeNull()
    expect(requestProbe).not.toHaveBeenCalled()
  })

  it('Apply whose re-check worker crashes adds the fixes unverified with a device message', async () => {
    requestProbe.mockResolvedValue({ kind: 'geo' })
    applyAndRevalidate.mockRejectedValue(new Error('Validator worker script error — WASM may have failed to initialise'))
    const add = await render()
    await tick(() => !!q('fake-preview'))
    await tick(() => !(q('confirm-fix-apply') as HTMLButtonElement).disabled)
    await act(async () => { q('confirm-fix-apply')!.click() })
    await tick(() => !!q('confirm-fix-body')?.textContent?.includes('verifiedFix.failedDevice'))
    expect(q('confirm-fix-body')!.textContent).toContain('verifiedFix.failedDevice')
    expect(add).toHaveBeenCalled()
  })

  it('the body cannot widen the sheet (phones)', async () => {
    requestProbe.mockResolvedValue({ kind: 'geo' })
    await render()
    expect(q('confirm-fix-body')!.className).toMatch(/overflow-x-hidden/)
    expect(q('confirm-fix-body')!.className).toMatch(/min-w-0/)
  })
})
