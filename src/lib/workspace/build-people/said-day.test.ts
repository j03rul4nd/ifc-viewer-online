// @vitest-environment node
import { describe, expect, it, vi, beforeAll, afterAll } from 'vitest'
import { understand } from '../suggest/understand'
import { readOnDay } from './said-day'

beforeAll(() => { vi.useFakeTimers(); vi.setSystemTime(new Date('2026-12-27T10:00:00')) })
afterAll(() => { vi.useRealTimers() })
const say = (line: string, locale: string, on: string): string => { const u = readOnDay((now) => understand(line, { people: [], projects: [], locale, ...(now ? { now } : {}) }), on), d = u.parts.find((p) => p.kind === 'day'); return d && 'day' in d ? d.day : '' }
describe('a day said over another one', () => {
  // By hand, with the calendar of March 2027: the 17 is a Wednesday, and the 19 a Friday.
  it('the names of the week are of the week in sight', () => {
    expect(say('Mirar los apoyos el viernes', 'es', '2027-03-17')).toBe('2027-03-19')
    expect(say('Mirar los apoyos antes del viernes', 'es', '2027-03-17')).toBe('2027-03-18')
    expect(say('Check the bearings Friday', 'en', '2027-03-17')).toBe('2027-03-19')
    expect(say('Lager am Freitag prüfen', 'de', '2027-03-17')).toBe('2027-03-19')
  })
  it('today, tomorrow and a date are what they are', () => {
    expect(say('Mirar los apoyos mañana', 'es', '2027-03-17')).toBe('2026-12-28')
    expect(say('Check the bearings 3 May', 'en', '2027-06-01')).toBe('2027-05-03')
    expect(say('Mirar los apoyos', 'es', '2027-03-17')).toBe('')
  })
})
