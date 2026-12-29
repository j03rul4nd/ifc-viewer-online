import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import type { Dated } from '../../../../lib/evidence/own/then'
import { readTimes } from '../../../../lib/evidence/own/times'
import { ThemeProvider } from '../../../../theme'
import MapDay from './MapDay'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }))
const put = async (el: React.ReactNode): Promise<HTMLElement> => { const box = document.createElement('div'); document.body.append(box); await act(async () => { createRoot(box).render(<ThemeProvider>{el}</ThemeProvider>) }); return box }
const map = (name: string, t: string): Dated => ({ id: name, name, t: readTimes(t)! }), lines = (b: HTMLElement): string[] => [...b.querySelectorAll('[role=status] p')].map((x) => x.textContent ?? '')

it('each map says of which day is what is seen, and the one that begins later that it is not drawn', async () => {
  const on = vi.fn(), l = [map('Satellite', '2026-03-01/2026-12-27/P1D'), map('Radar', '2026-12-20T00:00:00Z/2026-12-27T23:00:00Z/PT1H'), map('Plots', '2026-01-01/2026-12-01/P3M')]
  const some = lines(await put(<MapDay dated={l} day="2026-07-14" onDay={on} />)); expect(some[0]).toMatch(/^Satellite: .*Jul 14|14 Jul/); expect(some[1]).toMatch(/^Radar begins on .*Dec.* It is not drawn\.$/); expect(some[2]).toMatch(/^Plots: .*Jul 1\b|\b1 Jul/)
  const late = lines(await put(<MapDay dated={[l[1]]} day="2026-12-25" onDay={on} />)); expect(late[0]).toContain('12:00 (UTC)')
})
it('without a day it says which ones there are, and with one it can be left', async () => {
  const on = vi.fn(), l = [map('Satellite', '2026-03-01/2026-12-27/P1D')], none = await put(<MapDay dated={l} day="" onDay={on} />); expect(lines(none)[0]).toMatch(/has days, from .*Mar.* to .*Dec/); expect([...none.querySelectorAll('button')].some((b) => /server/.test(b.textContent ?? ''))).toBe(false)
  const box = await put(<MapDay dated={l} day="2026-07-14" onDay={on} />); await act(async () => { [...box.querySelectorAll('button')].find((b) => /server/.test(b.textContent ?? ''))!.click() }); expect(on).toHaveBeenCalledWith('')
})
