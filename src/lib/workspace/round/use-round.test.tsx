import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { beforeEach, expect, it } from 'vitest'
import { clearDbs, installBrowser } from './test-kit'
import { changeRound, putRound, useRound } from './store'
import type { Round } from './types'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const nothing = async (): Promise<void> => {}
beforeEach(async () => { clearDbs(); await installBrowser({ validator: nothing, ids: nothing }) })

it('a round on screen is read once and stays, and follows its changes', async () => {
  await putRound({ v: 1, id: 'd', items: [], proposals: [], model: {}, counts: { new: 1 } } as unknown as Round)
  const seen: unknown[] = [], root = createRoot(document.createElement('div'))
  const Look = (): null => { const r = useRound('d'); seen.push(r && r !== 'loading' ? r.counts.new : r); return null }
  await act(async () => { root.render(createElement(Look)); await new Promise((r) => setTimeout(r, 50)) })
  expect(seen).toEqual(['loading', 1])
  await act(async () => { await changeRound('d', (r) => ({ ...r, counts: { ...r.counts, new: 2 } })); await new Promise((r) => setTimeout(r, 20)) })
  expect(seen).toEqual(['loading', 1, 2])
  await act(async () => { root.unmount() })
})
