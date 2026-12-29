import type { Reading } from './devices'
import type { TunnelPhase } from './tunnel-day'

export interface TunnelNote { clock: string; phase: TunnelPhase; fans: number }

/** What the simulated day says of itself, out of the readings on screen; null before the first. */
export function tunnelNoteOf(readings: Iterable<Reading>, sourceId: string): TunnelNote | null {
  let clock = '', phase = '', fans = 0
  for (const r of readings) {
    if (r.sourceId !== sourceId) continue
    const of = (key: string): unknown => r.props.find((p) => p.field === key)?.value
    if (r.deviceId === 'tunnel') { clock = String(of('clock') ?? ''); phase = String(of('phase') ?? '') }
    else if (r.deviceId.startsWith('fan-') && of('running') === true) fans++
  }
  return clock && phase ? { clock, phase: phase as TunnelPhase, fans } : null
}
