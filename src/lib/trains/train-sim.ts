// ─── train-sim ────────────────────────────────────────────────────────────────
// Trains nobody publishes, told in the very shape ODPT tells real ones: an
// array of `odpt:Train`, each at a station or between two. The same code then
// moves both. Every id starts with `sim.`, so an answer of this module can not
// be taken for a real one, and the interface writes "Simulated" beside it.
//
// PURE: a function of the services and the time.

import { planRun } from './train-motion'
import type { Service } from './train-service'



/** One train this often on each track, ms. Made up; not a timetable. */
export const SIM_HEADWAY_MS = 150_000
const DWELL_MS = 28_000

const hash = (s: string): number => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) / 4294967296 }

interface Timing { arrive: number[]; leave: number[]; total: number }

function timingOf(s: Service): Timing {
  const arrive = [0], leave = [0]
  for (let i = 1; i < s.stops.length; i++) {
    const run = planRun(0, s.stops[i - 1].u, 0, s.stops[i].u).reduce((n, p) => n + p.ms, 0)
    arrive.push(leave[i - 1] + run)
    leave.push(arrive[i] + (i === s.stops.length - 1 ? 0 : DWELL_MS))
  }
  return { arrive, leave, total: arrive[arrive.length - 1] }
}

/** Tokyo time with its offset, as ODPT writes it. */
const stamp = (t: number): string => new Date(t + 9 * 3_600_000).toISOString().replace(/\.\d+Z$/, '+09:00')

export function simulateTrainAnswer(services: ReadonlyArray<Service>, tMs: number): unknown[] {
  const out: unknown[] = []
  for (const s of services) {
    if (s.stops.length < 2) continue
    const time = timingOf(s), first = hash(`${s.railway}|${s.direction}`) * SIM_HEADWAY_MS
    const newest = Math.floor((tMs - first) / SIM_HEADWAY_MS), oldest = Math.ceil((tMs - first - time.total) / SIM_HEADWAY_MS)
    for (let k = Math.max(oldest, newest - 40); k <= newest; k++) {
      const t = tMs - first - k * SIM_HEADWAY_MS
      let i = 0
      while (i < s.stops.length - 1 && t >= time.arrive[i + 1]) i++
      const standing = i > 0 && t < time.leave[i]
      if (i === s.stops.length - 1) continue
      const number = `${((k % 900) + 900) % 900 + 100}S`, line = s.railway.replace(/^.*:/, '')
      out.push({
        '@id': `sim:train:${line}:${number}`, '@type': 'odpt:Train', '@context': 'http://vocab.odpt.org/context_odpt_Train.jsonld',
        'dc:date': stamp(tMs), 'dct:valid': stamp(tMs + 30_000), 'owl:sameAs': `sim.Train:${line}.${s.direction.replace(/^.*:/, '')}.${number}`,
        'odpt:delay': 0, 'odpt:railway': s.railway, 'odpt:operator': 'sim.Operator:Simulated', 'odpt:trainNumber': number,
        'odpt:railDirection': s.direction, 'odpt:fromStation': s.stops[i].station, 'odpt:toStation': standing ? null : s.stops[i + 1].station,
      })
    }
  }
  return out
}

// The lines of the map on screen, for the twin's `sim:trains` source: it is only
// told the time, and which tracks exist is the map's to say.
let here: ReadonlyArray<Service> = []
export function setSimulatedLines(services: ReadonlyArray<Service>): void { here = services }
export function simulateTrainsHere(tMs: number): unknown { return simulateTrainAnswer(here, tMs) }
