// ─── Device profile ───────────────────────────────────────────────────────────
// One answer to "is this a device whose tab dies when memory runs out?".
//
// On iOS every tab is ONE process with a hard memory ceiling — the main thread,
// every worker, every WebAssembly heap and the GPU (unified memory) all count
// against it, and crossing it kills the tab without a warning: Safari reloads
// the page. Safari exposes neither `deviceMemory` nor `performance.memory`, so
// the ceiling cannot be read; the device class is the only signal there is.
//
// iPadOS reports itself as a Mac ("Macintosh" UA, no `userAgentData`); the
// touch points give it away. `?lite=1` forces the profile on any device (a
// kiosk, a test), `?lite=0` turns it off; DEV can pin it via localStorage.

import { probeEnvironment } from './resource-policy'
import { startedAfterLoadCrash } from '../perf/load-crash-guard'

const DEV_KEY = 'ifc:memory-constrained'

interface GlobalLike {
  navigator?: { userAgent?: string; maxTouchPoints?: number; deviceMemory?: number }
  location?: { search?: string }
  localStorage?: { getItem(key: string): string | null }
}

/** iPhone, iPod or iPad — including an iPad that claims to be a Mac. */
export function isAppleMobile(g: unknown = globalThis): boolean {
  try {
    const nav = (g as GlobalLike | null)?.navigator
    const ua = nav?.userAgent ?? ''
    if (/iPhone|iPad|iPod/i.test(ua)) return true
    return /Macintosh/i.test(ua) && (nav?.maxTouchPoints ?? 0) > 1
  } catch {
    return false
  }
}

function readOverride(g: GlobalLike): boolean | null {
  try {
    const q = new URLSearchParams(g.location?.search ?? '').get('lite')
    if (q === '1' || q === 'true') return true
    if (q === '0' || q === 'false') return false
  } catch { /* no location */ }
  if (import.meta.env.DEV) {
    try {
      const v = g.localStorage?.getItem(DEV_KEY)
      if (v === '1') return true
      if (v === '0') return false
    } catch { /* storage blocked */ }
  }
  return null
}

/** Pure decision, for tests. */
export function computeMemoryConstrained(g: unknown = globalThis): boolean {
  const gl = (g ?? {}) as GlobalLike
  const forced = readOverride(gl)
  if (forced !== null) return forced
  if (isAppleMobile(gl)) return true
  const env = probeEnvironment(g)
  if (env.mobile) return true
  return env.deviceMemoryGB !== null && env.deviceMemoryGB <= 4
}

/**
 * What opening an IFC costs the whole tab. Measured in the WebKit engine with an
 * iPhone profile (22 Dec 2026, built site): a 5 MB file peaks near 1.0–1.2 GB and
 * a 66 MB one near 1.35 GB, so about 1 GB + 5 × the file; the automatic
 * validation afterwards peaks almost as high as the conversion. An iPhone tab is
 * in trouble from about 1.5 GB and has been seen killed at 2 GB
 * (docs/DEVICE_PERFORMANCE.md).
 */
export const HEAVY_CONVERT_BYTES = 60 * 1024 * 1024

/** ≈ 1.6 GB: past the soft limit, so the user decides before the page is at risk. */
export const REFUSE_CONVERT_BYTES = 120 * 1024 * 1024

/** True when converting `sizeBytes` here deserves a warning first. */
export function isHeavyConvert(sizeBytes: number, constrained = isMemoryConstrained(), afterCrash = startedAfterLoadCrash()): boolean {
  return constrained && sizeBytes >= (afterCrash ? HEAVY_CONVERT_BYTES / 2 : HEAVY_CONVERT_BYTES)
}

/**
 * True when converting `sizeBytes` would most likely end the tab: the user is
 * asked first instead of losing the page. The limit drops in a tab that has
 * already died, because then the real ceiling is known to be lower.
 */
export function shouldRefuseConvert(sizeBytes: number, constrained = isMemoryConstrained(), afterCrash = startedAfterLoadCrash()): boolean {
  return constrained && sizeBytes >= (afterCrash ? HEAVY_CONVERT_BYTES : REFUSE_CONVERT_BYTES)
}

/**
 * From here a model is checked by one validator worker instead of two, on any
 * device: each worker holds its own copy of the file plus its own web-ifc heap.
 * Measured on a 454 MB IFC with two workers: the tab went from 1.9 to 4.7 GB
 * right after the model appeared.
 */
export const VALIDATE_ALONE_BYTES = 150 * 1024 * 1024
export function validatesAlone(sizeBytes: number): boolean {
  return sizeBytes >= VALIDATE_ALONE_BYTES || isMemoryConstrained()
}

let cached: boolean | null = null

/**
 * True on phones, tablets and ≤ 4 GB machines: keep one copy of a model in
 * flight, release WebAssembly heaps as soon as their job ends, draw less.
 * Read once per session — the device does not change under the page.
 */
export function isMemoryConstrained(): boolean {
  // A tab that died opening a model is a constrained device, whatever it reports.
  if (cached === null) cached = computeMemoryConstrained() || (startedAfterLoadCrash() && readOverride(globalThis as GlobalLike) !== false)
  return cached
}

/** Tests only. */
export function __resetDeviceProfile(): void {
  cached = null
}
