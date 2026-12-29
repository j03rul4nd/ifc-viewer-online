// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const db = vi.hoisted(() => ({ trials: [] as object[], fail: false }))
vi.mock('../../lib/cloud/admin-client', () => ({
  listTrials: async () => ({ ok: true, value: { trials: db.trials } }),
  createTrial: async (_: string, b: { label: string; days: number }) => { if (db.fail) return { ok: false, error: { code: 'network' } }; const t = { id: '1', ...b, state: 'waiting', open_until: '2027-02-01', answers: [], started_at: null, ends_at: null, company: null, pays: false }; db.trials = [t]; return { ok: true, value: { trial: t, token: `try_${'a'.repeat(40)}` } } },
}))
const { default: AdminTrials } = await import('./AdminTrials')

it('a link is made for one company, shown once, and a failure loses nothing', async () => {
  const box = document.createElement('div'); document.body.append(box); const root = createRoot(box)
  await act(async () => { root.render(<AdminTrials token={async () => 't'} />) })
  expect(box.textContent).toContain('Todavía no has dado ninguna prueba')
  const input = box.querySelector<HTMLInputElement>('input')!, send = () => act(async () => { box.querySelector<HTMLButtonElement>('button[type=submit]')!.click() })
  act(() => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'Marta'); input.dispatchEvent(new Event('input', { bubbles: true })) })
  db.fail = true; await send(); expect(box.querySelector('[role=alert]')!.textContent).toContain('No ha cambiado nada'); expect(input.value).toBe('Marta')
  db.fail = false; await send()
  expect(box.querySelector<HTMLInputElement>('input[readonly]')!.value).toMatch(/\/workspace\/trial#t=try_a{40}$/); expect(box.textContent).toContain('Sin abrir')
  act(() => root.unmount())
})
