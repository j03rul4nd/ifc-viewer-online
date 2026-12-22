// ─── Cinematic easing presets ──────────────────────────────────────────────────
// Pure, clamped to 0–1 and monotonic, so a camera never backs up mid-move.

export type EasingName = 'linear' | 'easeInOutCubic' | 'smooth' | 'easeOutCubic' | 'easeInCubic'

export const EASINGS: readonly EasingName[] = ['linear', 'easeInOutCubic', 'smooth', 'easeOutCubic', 'easeInCubic']

export function clamp01(v: number): number {
  return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0
}

export function applyEasing(name: EasingName, p: number): number {
  const x = clamp01(p)
  switch (name) {
    case 'linear': return x
    case 'easeInCubic': return x * x * x
    case 'easeOutCubic': return 1 - Math.pow(1 - x, 3)
    // Smootherstep: zero velocity AND acceleration at both ends — the slow,
    // floaty start/stop of a drone move.
    case 'smooth': return x * x * x * (x * (x * 6 - 15) + 10)
    case 'easeInOutCubic':
    default: return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2
  }
}
