import { describe, expect, it } from 'vitest'
import { FANS, JAM, SMOKE, STEPS_PPM, simulateTunnelDay, tunnelAnswer, tunnelMoment, TUNNEL_DAY_S } from './tunnel-day'

import { parseReadings } from './devices'
import { tunnelNoteOf } from './tunnel-note'

const at = (h: number) => tunnelMoment(h * 3600), top = (h: number) => Math.max(...at(h).co)
type Device = Record<string, unknown> & { id: string }
const devices = (h: number) => new Map((tunnelAnswer(at(h), 'x') as { devices: Device[] }).devices.map((d) => [d.id, d]))

describe('a day in the tunnel', () => {
  it('a quiet night needs no fan', () => { for (const h of [0.5, 2, 4, 23.5]) { expect(top(h)).toBeLessThan(STEPS_PPM[0]); expect(at(h).fans).toBe(0) } })
  it('the jam fouls the air first, the fans follow, and the air gets better while the jam lasts', () => {
    const jam = Array.from({ length: Math.round((JAM[1] - JAM[0]) / 60) }, (_, i) => tunnelMoment(JAM[0] + i * 60)), co = jam.map((m) => Math.max(...m.co))
    const peak = co.indexOf(Math.max(...co)), full = jam.findIndex((m) => m.fans === Math.max(...jam.map((x) => x.fans)))
    expect(co[peak]).toBeGreaterThan(STEPS_PPM[1])
    expect(jam[0].fans).toBeLessThan(Math.max(...jam.map((m) => m.fans)))
    expect(full).toBeGreaterThan(0)
    expect(co[co.length - 1]).toBeLessThan(co[peak] * 0.85)
  })
  it('the air is worse the further in', () => { const c = at(8.2).co; expect(c[3]).toBeGreaterThan(c[0]) })
  it('the controller does not dither: a few changes of step in the day, not dozens', () => {
    let changes = 0; for (let m = 1; m < 1440; m++) if (tunnelMoment(m * 60).level !== tunnelMoment(m * 60 - 60).level) changes++
    expect(changes).toBeGreaterThan(2); expect(changes).toBeLessThan(26)
  })
  it('smoke: every fan runs, the dampers open, the lanes close, the way out shows', () => {
    const d = devices(SMOKE[0] / 3600 + 0.4)
    expect([...Array(FANS)].every((_, i) => d.get(`fan-${i + 1}`)!.running)).toBe(true)
    expect(d.get('damper-3')!.open).toBe(true); expect(d.get('lanes')!.state).toBe('closed'); expect(d.get('way-out')!.state).toBe('follow')
    expect(d.get('visibility-3')!.pct).toBeLessThan(70); expect(d.get('visibility-1')!.pct).toBe(100)
    expect(devices(12).get('damper-3')!.open).toBe(false)
  })
  it('the transformer carries what runs, and never more than it can', () => {
    const kva = Array.from({ length: 1440 }, (_, m) => tunnelMoment(m * 60).kva)
    expect(at(8.5).kva).toBeGreaterThan(at(3).kva + 60); expect(Math.max(...kva)).toBeLessThan(400); expect(Math.min(...kva)).toBeGreaterThan(10)
  })
  it('the lamps at the mouth follow the day, those inside do not', () => { expect(at(12.5).mouth).toBeGreaterThan(0.95); expect(at(1).mouth).toBeLessThan(0.2); expect(at(9).inside).toBe(at(18).inside) })
  it('goes round without a jump and always says that it is simulated', () => {
    expect(Math.abs(tunnelMoment(86_340).co[3] - tunnelMoment(0).co[3])).toBeLessThan(2)
    const a = simulateTunnelDay(TUNNEL_DAY_S * 1000 * 7 + 80_000) as { simulated: boolean; clock: string; devices: Device[] }
    expect(a.simulated).toBe(true); expect(a.clock).toBe('08:00'); expect(a.devices.every((d) => d.simulated === true)).toBe(true)
  })
  it('the note on screen says what the equipment on screen shows', () => {
    for (const h of [2, 8.6, 15]) {
      const list = parseReadings(tunnelAnswer(at(h), '2026-03-20T10:00:00Z'), { id: 'demo', mapping: { listPath: 'devices', idField: 'id', timeField: 'updated' } }, 0)
      const note = tunnelNoteOf(list, 'demo')
      expect(note).toEqual({ clock: devices(h).get('tunnel')!.clock, phase: at(h).phase, fans: at(h).fans })
    }
    expect(tunnelNoteOf([], 'demo')).toBeNull()
  })
})
