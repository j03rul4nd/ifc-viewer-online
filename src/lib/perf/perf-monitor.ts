// ─── Performance monitor ──────────────────────────────────────────────────────
// Watches for "this device is struggling with this model" without adding work
// of its own: requestAnimationFrame is sampled ONLY while the user interacts
// with the 3D canvas (orbit, zoom, touch), long tasks come from a passive
// PerformanceObserver, heap is read once per second while interacting, and
// context loss / load timings are events. Nothing leaves the browser except
// the struggle report (numbers only, never file names).

import {
  evaluateStruggle, medianFps, PERF_INTERACTION_TAIL_MS,
  type PerfSnapshot, type StruggleTrigger,
} from './perf-thresholds'

export interface StruggleReport {
  trigger: StruggleTrigger
  fps: number | null
  load_s: number | null
  size_mb: number | null
  heap_pct: number | null
  device_memory: number | null
  cores: number | null
  is_mobile: boolean
}

export interface PerfMonitorOptions {
  /** Called once per trigger kind per monitor. */
  onStruggle: (r: StruggleReport) => void
  /** Only judge while a model is in the scene. */
  hasModel: () => boolean
}

type PerfMemory = { usedJSHeapSize: number; jsHeapSizeLimit: number }

export function deviceInfo(): Pick<StruggleReport, 'device_memory' | 'cores' | 'is_mobile'> {
  const nav = (typeof navigator !== 'undefined' ? navigator : {}) as Navigator & { deviceMemory?: number }
  const mobile = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    && window.matchMedia('(pointer: coarse)').matches && window.innerWidth < 900
  return {
    device_memory: typeof nav.deviceMemory === 'number' ? nav.deviceMemory : null,
    cores: typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : null,
    is_mobile: Boolean(mobile),
  }
}

function heapPct(): number | null {
  const mem = (performance as Performance & { memory?: PerfMemory }).memory
  if (!mem || !mem.jsHeapSizeLimit) return null
  return Math.round((mem.usedJSHeapSize / mem.jsHeapSizeLimit) * 100) / 100
}

export class PerfMonitor {
  private opts: PerfMonitorOptions
  private fired = new Set<StruggleTrigger>()
  private buckets: number[] = []
  private interactionMs = 0
  private longTaskMs: number | null = null
  private lastInputAt = -Infinity
  private firstInteractionAt: number | null = null
  private raf = 0
  private lastFrame = 0
  private bucketStart = 0
  private bucketFrames = 0
  private loadStartAt: number | null = null
  private loadS: number | null = null
  private sizeMb: number | null = null
  private contextLost = false
  private failureKind: string | null = null
  private observer: PerformanceObserver | null = null
  private cleanup: Array<() => void> = []

  constructor(opts: PerfMonitorOptions) {
    this.opts = opts
  }

  start(): void {
    if (typeof document === 'undefined') return
    const onInput = (e: Event) => {
      if (!(e.target instanceof HTMLCanvasElement)) return
      if (e.type === 'pointermove' && (e as PointerEvent).buttons === 0 && (e as PointerEvent).pointerType === 'mouse') return
      this.noteInput(performance.now())
    }
    const types = ['pointerdown', 'pointermove', 'wheel', 'touchmove'] as const
    for (const t of types) document.addEventListener(t, onInput, { capture: true, passive: true })
    const onLost = () => { this.contextLost = true; this.check() }
    document.addEventListener('webglcontextlost', onLost, true)
    this.cleanup.push(() => {
      for (const t of types) document.removeEventListener(t, onInput, { capture: true })
      document.removeEventListener('webglcontextlost', onLost, true)
    })
    try {
      if (typeof PerformanceObserver !== 'undefined' && PerformanceObserver.supportedEntryTypes?.includes('longtask')) {
        this.longTaskMs = 0
        this.observer = new PerformanceObserver((list) => {
          for (const e of list.getEntries()) {
            if (e.startTime - this.lastInputAt <= PERF_INTERACTION_TAIL_MS) this.longTaskMs = (this.longTaskMs ?? 0) + e.duration
          }
        })
        this.observer.observe({ type: 'longtask', buffered: false })
      }
    } catch { this.observer = null; this.longTaskMs = null }
  }

  stop(): void {
    cancelAnimationFrame(this.raf)
    this.raf = 0
    this.observer?.disconnect()
    for (const f of this.cleanup.splice(0)) f()
  }

  /** ms since the user first interacted with the 3D scene, or null. */
  sinceFirstInteraction(now = performance.now()): number | null {
    return this.firstInteractionAt == null ? null : now - this.firstInteractionAt
  }

  noteLoadStart(now = performance.now()): void {
    if (this.loadStartAt == null) this.loadStartAt = now
  }

  noteLoadDone(sizeMb: number, now = performance.now()): void {
    if (this.loadStartAt != null) this.loadS = Math.round((now - this.loadStartAt) / 100) / 10
    this.loadStartAt = null
    this.sizeMb = Math.round(sizeMb)
    this.check()
  }

  noteLoadFailed(sizeMb: number, kind: string): void {
    this.loadStartAt = null
    this.sizeMb = Math.round(sizeMb)
    this.failureKind = kind
    // A failure starts the grace clock too: the user is "using" the viewer.
    if (this.firstInteractionAt == null) this.firstInteractionAt = performance.now()
    this.check(true)
    this.failureKind = null
  }

  /** Visible for tests. */
  snapshot(): PerfSnapshot {
    return {
      interactionMs: this.interactionMs, fpsBuckets: this.buckets, longTaskMs: this.longTaskMs,
      heapPct: heapPct(), loadS: this.loadS, contextLost: this.contextLost, failureKind: this.failureKind,
    }
  }

  private noteInput(now: number): void {
    if (!this.opts.hasModel()) return
    if (this.firstInteractionAt == null) this.firstInteractionAt = now
    this.lastInputAt = now
    if (!this.raf) {
      this.lastFrame = now
      this.bucketStart = now
      this.bucketFrames = 0
      this.raf = requestAnimationFrame(this.frame)
    }
  }

  private frame = (t: number): void => {
    const dt = t - this.lastFrame
    this.lastFrame = t
    // A hidden tab or a stall over 1 s is not a frame rate.
    if (dt > 0 && dt < 1000) { this.interactionMs += dt; this.bucketFrames++ }
    if (t - this.bucketStart >= 1000) {
      this.buckets.push((this.bucketFrames * 1000) / (t - this.bucketStart))
      if (this.buckets.length > 30) this.buckets.shift()
      this.bucketStart = t
      this.bucketFrames = 0
      this.check()
    }
    if (t - this.lastInputAt > PERF_INTERACTION_TAIL_MS) { this.raf = 0; return }
    this.raf = requestAnimationFrame(this.frame)
  }

  private check(force = false): void {
    if (!force && !this.opts.hasModel()) return
    const snap = this.snapshot()
    const trigger = evaluateStruggle(snap, this.fired)
    if (!trigger) return
    this.fired.add(trigger)
    this.opts.onStruggle({
      trigger,
      fps: medianFps(snap.fpsBuckets),
      load_s: snap.loadS,
      size_mb: this.sizeMb,
      heap_pct: snap.heapPct,
      ...deviceInfo(),
    })
  }
}
