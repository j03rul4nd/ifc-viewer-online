// @vitest-environment jsdom
// The door as a person finds it (lib/pricing/door.ts).
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useCloudAccountStore } from '../../stores/cloudAccountStore'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const says = vi.hoisted(() => ({ next: [] as unknown[] }))
vi.mock('../../lib/cloud/account-client', async (o) => ({ ...(await o<object>()), getEntitlement: async () => (says.next.length > 1 ? says.next.shift() : says.next[0]) }))
const { default: Door } = await import('./Door')
const plan = (p: string, s = 'active') => ({ ok: true, value: { plan: p, planStatus: s } }), down = { ok: false, error: { code: 'network' } }
let box: HTMLElement, root: Root
beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); sessionStorage.clear(); sessionStorage.setItem('ifc:door', '1'); sessionStorage.setItem('ifc:round', '1'); box = document.createElement('div'); document.body.append(box); root = createRoot(box) })
afterEach(() => { act(() => root.unmount()); box.remove(); vi.useRealTimers() })
const come = async (answers: unknown[], ms = 3000): Promise<string> => {
  says.next = answers; useCloudAccountStore.getState().setSession({ status: 'signed-in', userId: 'u', email: null, planCache: null, getToken: async () => 't', signOut: null })
  await act(async () => { root.render(<Door onNavigateHome={() => {}}><p>THE WORKSPACE</p></Door>) }); await act(async () => { await vi.advanceTimersByTimeAsync(ms) })
  return box.textContent!.includes('THE WORKSPACE') ? 'in' : box.querySelector<HTMLElement>('[data-entry]')!.dataset.entry!
}
it('with the preview of the team there is no door', async () => { sessionStorage.setItem('ifc:preview-pricing', '1'); expect(await come([plan('free')])).toBe('in') })
it('a company with its plan comes in', async () => { expect(await come([plan('reception')], 50)).toBe('in') })
it('a plan that belongs to the company, and comes a moment later, is never denied', async () => { expect(await come([plan('pro'), plan('reception')], 1000)).toBe('waiting'); await act(async () => { await vi.advanceTimersByTimeAsync(2000) }); expect(box.textContent).toContain('THE WORKSPACE') })
it('without a plan it says the price for the whole company', async () => { expect(await come([plan('free')])).toBe('no-plan'); expect(box.textContent).toMatch(/149.*whole company/) })
it('a server that does not answer is not a plan that is missing', async () => { expect(await come([down])).toBe('waiting'); expect(box.textContent).toContain('could not be checked'); expect(box.textContent).not.toContain('149') })
it('who was in some days ago works without a server; who stopped paying does not', async () => { localStorage.setItem('ifc-workspace-paid-until', String(Date.now() + 86_400_000)); expect(await come([down])).toBe('in') })
it('and a plan that ended is forgotten at once', async () => { localStorage.setItem('ifc-workspace-paid-until', String(Date.now() + 86_400_000)); expect(await come([plan('reception', 'canceled')])).toBe('ended'); expect(localStorage.getItem('ifc-workspace-paid-until')).toBeNull() })
