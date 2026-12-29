import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import type { Forecast } from '../../../../../lib/evidence/weather/ask'
import { limitsOf } from '../../../../../lib/evidence/weather/where'
import { WEATHER_ID } from '../../../../../lib/evidence/own/said'
import type { Row } from '../../../../../lib/evidence/rows'
import { ThemeProvider } from '../../../../../theme'
import { peopleT, type P } from './strings'
import { weatherLane, type Weather as Known } from './useWeather'
import Weather from './Weather'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }))
const put = async (el: React.ReactNode): Promise<HTMLElement> => { const box = document.createElement('div'); document.body.append(box); await act(async () => { createRoot(box).render(<ThemeProvider>{el}</ThemeProvider>) }); return box }
const day = (d: string, rain: number | null, wind: number, gust: number | null, low: number, hours = 24): Forecast['days'][number] => ({ day: d, rain, wind, gust, low, high: 9, hours, rough: false })
const f: Forecast = { at: '2027-01-04T20:00:00.000Z', until: '2099-01-01T00:00:00.000Z', zone: 'UTC', days: [day('2027-01-04', 1.7, 18, null, 6.5, 3), day('2027-01-05', 2, 36, 72, -1.5), day('2027-01-06', null, 32, null, 0.5)] }
const known = (x: Partial<Known>): Known => ({ limits: {}, place: { lat: 41, lon: 2 }, forecast: null, asking: false, failed: null, ask: () => {}, ...x })
const show = (w: Known, looks = false, onLimits = vi.fn(async () => true)): Promise<HTMLElement> => put(<Weather w={w} looks={looks} onPlace={() => {}} onLimits={onLimits} />)

it('before asking it says where the place goes, and nothing is asked until somebody presses', async () => {
  const ask = vi.fn(), box = await show(known({ ask })); expect(box.textContent).toMatch(/sent to it, to about 1 km/); expect(ask).not.toHaveBeenCalled(); expect(box.querySelector('table')).toBeNull()
  await act(async () => { box.querySelector('button')!.click() }); expect(ask).toHaveBeenCalledTimes(1)
})
it('without a place, or with one that programs write, it cannot be asked for', async () => { for (const place of [null, 'doubt'] as const) { const b = await show(known({ place })); expect([...b.querySelectorAll('button')].map((x) => x.textContent)).toEqual(['Say where it is']) } })
it('each day with its numbers; only what goes over is marked, and what is not known is not a zero', async () => {
  const box = await show(known({ forecast: f, limits: { wind: 50 } })), rows = [...box.querySelectorAll('tbody tr')].map((r) => r.textContent ?? '')
  expect(rows[0]).toMatch(/3 of its 24 hours.*1\.7 mm.*18 km\/h.*6\.5 °C/); expect(rows[1]).toMatch(/2 mm.*36 km\/h.*gusts 72.*-1\.5 °C/); expect(rows[2]).toContain('–'); expect(rows[2]).not.toContain('0 mm')
  expect([...box.querySelectorAll('[data-over]')].map((x) => x.textContent)).toEqual(['36 km/hgusts 72']); expect(box.textContent).toMatch(/MET Norway \(CC BY 4\.0\)/)
})
it('a limit is kept on leaving its box, taken away by emptying it, and what is not a number is not kept', async () => {
  const on = vi.fn(async () => true), box = await show(known({ forecast: f, limits: { wind: 50 } }), false, on), [rain, wind] = [...box.querySelectorAll('input')]
  const write = async (el: HTMLInputElement, v: string): Promise<void> => { await act(async () => { el.focus(); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })) }); await act(async () => { el.blur() }) }
  await write(rain, '2,5'); expect(on).toHaveBeenLastCalledWith({ wind: 50, rain: 2.5 }); await write(wind, ''); expect(on).toHaveBeenLastCalledWith({}); await write(wind, 'mucho'); expect(on).toHaveBeenCalledTimes(2); expect(box.textContent).toContain('Write a number')
})
it('who may only look sees the limits and cannot write them', async () => { const b = await show(known({ forecast: f, limits: { wind: 50 } }), true); expect(b.querySelectorAll('input')).toHaveLength(0); expect(b.textContent).toContain('Wind over 50 km/h') })
it('on the bar there are only the days that go over, of a forecast of now', () => {
  const p = { lang: 'en', t: (x: string, v?: Record<string, unknown>) => peopleT('en', x, v) } as P, open = vi.fn(), now = Date.parse(f.at) + 3_600_000, lane = (l: object, a = '2027-01-01', z = '2027-12-31', at = now) => weatherLane(p, f, l, a, z, open, at)
  expect(lane({})).toBeNull(); expect(lane({ wind: 50 })!.marks.map((m) => [m.day, m.label.split(' · ')[0]])).toEqual([['2027-01-05', 'Wind 72 km/h']]); expect(lane({ low: 1 })!.marks.map((m) => m.day)).toEqual(['2027-01-05', '2027-01-06'])
  expect(lane({ wind: 50 }, '2027-02-01')).toBeNull(); expect(lane({ wind: 50 }, undefined, undefined, now + 3 * 86_400_000)).toBeNull()
})
it('the limits come out of what was said of the project, the last one', () => {
  const line = (id: string, limits: unknown): object => ({ id, at: `2027-01-0${id}T00:00:00Z`, by: 'Ana', from: 'person', set: { of: 'weather', limits } }), row = { v: 1, id: WEATHER_ID, projectId: 'p', kind: 'brought', said: [line('1', { wind: 50 }), line('2', { rain: 5, low: 'x', other: 3 })] } as unknown as Row
  expect(limitsOf([row])).toEqual({ rain: 5 }); expect(limitsOf([])).toEqual({})
})
