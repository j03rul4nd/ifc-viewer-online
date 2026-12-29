// @vitest-environment jsdom
// Who may only look is told so, and that what is added all the same nobody else has.
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'

const on = vi.hoisted(() => ({ may: false }))
vi.mock('../../../lib/workspace/share/number', async (real) => ({ ...(await real<object>()), inCompany: () => true }))
vi.mock('../../../lib/workspace/live/together', async (real) => ({ ...(await real<object>()), mayChange: () => on.may, mayRaise: () => on.may, maySay: () => on.may }))
const { LookOnly } = await import('./may')
it('only where something can be added it says that it stays here, and to whoever can edit nothing is said', async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  const box = document.body.appendChild(document.createElement('div')), root = createRoot(box), show = (adds: boolean, key: string): Promise<void> => act(async () => root.render(createElement(LookOnly, { project: 'p', adds, key })))
  await show(false, 'a'); expect(box.textContent).toBe('You only look here.')
  await show(true, 'b'); expect(box.textContent).toBe('You only look here. What you add here stays only on this computer.')
  on.may = true; await show(true, 'c'); expect(box.textContent).toBe(''); await act(async () => root.unmount())
})
