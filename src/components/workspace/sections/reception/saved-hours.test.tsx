// The hours saved are nobody's measure: the new workspace does not say them; with the switch off all stays as it was.
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'

const on = vi.hoisted(() => ({ v: true }))
vi.mock('../../../../lib/workspace/round/flag', async (o) => ({ ...(await o<object>()), isRoundOn: () => on.v }))
vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
import OverviewTab from './OverviewTab'

type P = Parameters<typeof OverviewTab>[0]
const text = (): string => {
  const box = document.body.appendChild(document.createElement('div')), root = createRoot(box)
  const rx = ((t: string) => t) as unknown as P['rx'], no = (): void => {}
  act(() => root.render(<OverviewTab {...({ project: { id: 'p', name: 'P' }, suppliers: [], deliveries: [], rx, lang: 'en', onTab: no, onReview: no, onReport: no, onSupplier: no } as unknown as P)} />))
  const t = box.textContent ?? ''; act(() => root.unmount()); box.remove(); return t
}
afterEach(() => { on.v = true })
it('says no hours saved in the new workspace, and the rest of the page is there', () => { const t = text(); expect(t).not.toMatch(/saved|saving/i); expect(t).toContain('Accepted first time') })
it('stays as it was with the switch off', () => { on.v = false; expect(text()).toContain('Hours saved') })
