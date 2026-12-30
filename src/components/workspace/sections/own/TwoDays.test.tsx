import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import type { Sheet } from '../site/PlanView'
import PlanView from '../site/PlanView'
import { ThemeProvider } from '../../../../theme'
import TwoDays, { type Two } from './TwoDays'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }))
const put = async (el: React.ReactNode): Promise<HTMLElement> => { const box = document.createElement('div'); document.body.append(box); await act(async () => { createRoot(box).render(<ThemeProvider>{el}</ThemeProvider>) }); return box }

it('the day before is always on the left, and with only two days there is nothing to choose', async () => {
  const on = vi.fn(), two: Two = { a: '2026-11-03', b: '2026-12-01', at: 0.5 }
  const few = await put(<TwoDays days={['2026-11-03', '2026-12-01']} two={two} lang="en" onChange={on} />); expect(few.querySelectorAll('select')).toHaveLength(0); expect(few.textContent).toMatch(/Nov.*Dec/)
  const more = await put(<TwoDays days={['2026-10-01', '2026-11-03', '2026-12-01', '2026-12-20']} two={two} lang="en" onChange={on} />), of = (k: string): string[] => [...more.querySelectorAll<HTMLOptionElement>(`[data-testid=own-day-${k}] option`)].map((x) => x.value)
  expect(of('a')).toEqual(['2026-10-01', '2026-11-03']); expect(of('b')).toEqual(['2026-12-01', '2026-12-20'])
  await act(async () => { more.querySelector('button')!.click() }); expect(on).toHaveBeenCalledWith(null)
})
it('each side draws all that there was that day, and what lets see through it goes on doing so', async () => {
  vi.stubGlobal('ResizeObserver', class { constructor(private f: () => void) {} observe(): void { this.f() } disconnect(): void {} }); Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 400 }); Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => 300 })
  const sheet = (id: string, opacity: number): Sheet => ({ id, url: `${id}.png`, ink: false, tall: 1, lines: null, opacity, cut: null, placement: { scale: 10, rotation: 0, x: 0, y: 0 } }) as unknown as Sheet, no = (): void => {}
  const plan = { storey: { name: '0', elevation: 0 }, origin: [0, 0], lines: new Float32Array([0, 0, 10, 0, 10, 0, 10, 10]), of: new Uint32Array([0, 0]), elements: [{ g: 'g', c: 'IfcWall', n: '' }], bounds: { x0: 0, y0: 0, x1: 10, y1: 10 } } as never
  const box = await put(<PlanView plan={plan} marks={[]} chosen={null} wall={null} lit={new Set()} onPhoto={no} onSpot={no} onWall={no} placing={false} onPlace={no} split={{ left: [sheet('plot', 0.4), sheet('nov', 1)], right: [sheet('plot', 0.4), sheet('dec', 1)], at: 0.25 }} />)
  const side = (k: string): string => box.querySelector(`[data-side=${k}]`)?.innerHTML ?? ''
  expect(side('l')).toContain('nov.png'); expect(side('l')).not.toContain('dec.png'); expect(side('r')).toContain('dec.png'); expect(side('r')).toContain('plot.png'); expect(side('l')).toContain('0.4')
  expect(box.querySelector('#site-split-l rect')?.getAttribute('width')).toBe('100')
})
