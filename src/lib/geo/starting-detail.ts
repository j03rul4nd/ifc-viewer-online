// ─── starting-detail ──────────────────────────────────────────────────────────
// How much detail the surroundings open with when nobody has chosen a level.
//
// It used to be 'simple' for everyone: bare boxes and one flat grey, the poorest
// picture the map has, was the first thing every visitor saw, on machines that
// draw 'detailed' without effort. A capable computer now opens on 'detailed',
// and the first seconds of real use decide whether it stays: a level nobody
// asked for is given up sooner than one the user picked, and the device
// remembers it, so the next visit does not build the dear city to throw it away.

import { isMemoryConstrained } from '../loading/device-profile'
import type { BuildingDetail } from './building-mesh'

/** Under this, for TOO_SLOW_WINDOWS verdicts in a row, an unasked level is dropped. */
export const AUTO_MIN_FPS = 25
export const TOO_SLOW_WINDOWS = 3

export interface DeviceHints { constrained: boolean; memoryGb?: number; cores?: number; saveData?: boolean }

export function deviceHints(): DeviceHints {
  const nav = (globalThis.navigator ?? {}) as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } }
  return {
    constrained: isMemoryConstrained(), memoryGb: nav.deviceMemory,
    cores: nav.hardwareConcurrency, saveData: nav.connection?.saveData,
  }
}

/** A signal the browser hides says nothing: absent is capable, not weak. */
export function startingDetail(d: DeviceHints = deviceHints()): BuildingDetail {
  const weak = d.constrained || d.saveData === true
    || (d.memoryGb !== undefined && d.memoryGb <= 4) || (d.cores !== undefined && d.cores <= 4)
  return weak ? 'simple' : 'detailed'
}

/** Counts slow verdicts of the frame watch (about one a second); true when the level must go. */
export function createAutoLevelJudge(): (fps: number) => boolean {
  let run = 0
  return (fps) => {
    run = fps < AUTO_MIN_FPS ? run + 1 : 0
    if (run < TOO_SLOW_WINDOWS) return false
    run = 0
    return true
  }
}
