// ─── pc-reveal ────────────────────────────────────────────────────────────────
// Timing for the "settle in" every freshly decoded chunk gets, and for the
// staggered appearance of capture frustums. Pure: no three, no DOM — the
// callers pass `now` and whether motion is reduced, so every curve is testable.
//
// The effect is deliberately quiet. A chunk does not fly in or bounce; it
// dissolves in (a stable per-point dither, so no transparency sorting), its
// points grow from a little under their final size, and its colour settles
// from a slightly lifted tone. Short ease-out, nothing that loops.

/** Full-strength reveal on desktop. Long enough to read as care, short enough not to wait on. */
export const REVEAL_MS_DESKTOP = 650
/** Phones get a shorter, cheaper settle: fewer frames spent re-uploading uniforms. */
export const REVEAL_MS_MOBILE = 380

/** Cubic ease-out: fast start, soft landing. Clamped to [0, 1]. */
export function easeOutCubic(t: number): number {
  if (!(t > 0)) return 0
  if (t >= 1) return 1
  const u = 1 - t
  return 1 - u * u * u
}

/** Smooth ease-in-out (cubic), for camera-free UI transitions. Clamped. */
export function easeInOutCubic(t: number): number {
  if (!(t > 0)) return 0
  if (t >= 1) return 1
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
}

/** Reveal length for this device. 0 means "appear instantly" (reduced motion). */
export function revealDurationMs(opts: { mobile: boolean; reducedMotion: boolean }): number {
  if (opts.reducedMotion) return 0
  return opts.mobile ? REVEAL_MS_MOBILE : REVEAL_MS_DESKTOP
}

/** Eased reveal 0..1 for something that started at `startedAt`. */
export function revealProgress(startedAt: number, now: number, durationMs: number): number {
  if (durationMs <= 0) return 1
  return easeOutCubic((now - startedAt) / durationMs)
}

/**
 * Tracks which items are still settling. Items that finished are dropped, so
 * `active()` is how the renderer knows it may stop doing per-draw work.
 */
export class RevealClock<K> {
  private readonly started = new Map<K, number>()
  constructor(private durationMs: number) {}

  setDuration(ms: number): void { this.durationMs = Math.max(0, ms) }
  get duration(): number { return this.durationMs }

  start(key: K, now: number): void {
    if (this.durationMs <= 0) return
    // Forget anything long finished (an item removed before it was ever drawn
    // again would otherwise sit here for the session).
    for (const [k, t0] of this.started) if (now - t0 > this.durationMs) this.started.delete(k)
    this.started.set(key, now)
  }

  /** 1 for unknown / finished items. Finished ones are forgotten. */
  progress(key: K, now: number): number {
    const t0 = this.started.get(key)
    if (t0 === undefined) return 1
    const p = revealProgress(t0, now, this.durationMs)
    if (p >= 1) this.started.delete(key)
    return p
  }

  forget(key: K): void { this.started.delete(key) }
  active(): boolean { return this.started.size > 0 }
  clear(): void { this.started.clear() }
}

/**
 * Start offset for item `index` of `count` appearing in sequence (capture
 * frustums along the path). The whole sequence fits `totalMs`, however many
 * items there are, so a 1,000-image capture is not a minute of animation.
 */
export function staggerDelayMs(index: number, count: number, totalMs: number): number {
  if (count <= 1 || totalMs <= 0) return 0
  const i = Math.min(Math.max(0, index), count - 1)
  return (i / (count - 1)) * totalMs
}

/** Respect the OS "reduce motion" setting. False outside a browser. */
export function prefersReducedMotion(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

/** Coarse phone check for the lighter effect: narrow viewport or a coarse pointer. */
export function isLightMotionDevice(): boolean {
  try {
    if (typeof window === 'undefined') return false
    if (window.innerWidth > 0 && window.innerWidth < 640) return true
    return typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches
  } catch {
    return false
  }
}

/** Capture reveal length: frustums appear along the path in this window. */
export const SEQUENCE_REVEAL_MS = 1_600

export interface RevealTweenDeps {
  now(): number
  raf(cb: () => void): unknown
  cancel?(handle: unknown): void
}

const browserTweenDeps = (): RevealTweenDeps => typeof requestAnimationFrame === 'function'
  ? {
      now: () => performance.now(),
      raf: (cb) => requestAnimationFrame(cb),
      cancel: (h) => cancelAnimationFrame(h as number),
    }
  : {
      now: () => Date.now(),
      raf: (cb) => setTimeout(cb, 16),
      cancel: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
    }

/**
 * Drive `apply(progress)` from 0 to 1 over `durationMs` with an ease-out, one
 * call per frame, always ending on exactly 1. Duration 0 applies 1 at once.
 * Returns a stop function that jumps straight to the end state.
 */
export function runRevealTween(
  apply: (progress: number) => void, durationMs: number,
  deps: RevealTweenDeps = browserTweenDeps(),
  ease: (t: number) => number = easeOutCubic,
): () => void {
  if (durationMs <= 0) { apply(1); return () => undefined }
  const t0 = deps.now()
  let done = false
  let handle: unknown = null
  const step = (): void => {
    if (done) return
    const t = (deps.now() - t0) / durationMs
    if (t >= 1) { done = true; apply(1); return }
    apply(ease(t))
    handle = deps.raf(step)
  }
  apply(0)
  handle = deps.raf(step)
  return () => {
    if (done) return
    done = true
    if (handle !== null) deps.cancel?.(handle)
    apply(1)
  }
}
