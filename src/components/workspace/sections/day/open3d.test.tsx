import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'

vi.mock('../../../../lib/workspace/keep/state', () => ({ useRestored: () => 0, useHas: (l: Array<{ id: string }>) => new Map(l.map((d) => [d.id, { file: true }])) }))
import type { ModelOn } from '../../../../lib/workspace/memory/day'
import { PROJECT } from '../../../../lib/workspace/memory/made'
import Open3D from './Open3D'

// v4 is here, and one that came after it was deleted the same day.
it('today the version that is here opens; on a day that is over, the one that counted was deleted', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const box = document.body.appendChild(document.createElement('div')), root = createRoot(box), d = { ...PROJECT.deliveries[0], fileId: 'f' }
  const models = [{ stream: '', d, from: d.at.slice(0, 10), gone: [{ id: 'x', label: 'v5' }] }] as unknown as ModelOn[], show = (past: boolean) => act(async () => root.render(<Open3D project={PROJECT} models={models} past={past} />))
  await show(false); expect(box.querySelector('button')?.disabled).toBe(false); expect(box.textContent).not.toContain('deleted')
  await show(true); expect(box.querySelector('button')).toBeNull(); expect(box.textContent).toContain('were deleted')
  await act(async () => root.unmount()); box.remove(); vi.unstubAllGlobals()
})
