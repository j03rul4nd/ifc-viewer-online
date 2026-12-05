/**
 * Client-side PostHog budget: keeps us far below the free event quota even if
 * a bug fires an event in a loop. Per page session: at most `perEvent` of the
 * same name and `total` overall; listed high-volume events are sampled.
 */
export interface EventBudgetOptions { perEvent?: number; total?: number; sample?: Record<string, number>; random?: () => number }

export function createEventBudget(o: EventBudgetOptions = {}) {
  const perEvent = o.perEvent ?? 20
  const total = o.total ?? 200
  const sample = o.sample ?? {}
  const rnd = o.random ?? Math.random
  const counts = new Map<string, number>()
  let sent = 0
  return {
    allow(event: string): boolean {
      if (sent >= total) return false
      const c = counts.get(event) ?? 0
      if (c >= perEvent) return false
      const rate = sample[event]
      if (rate !== undefined && rnd() >= rate) return false
      counts.set(event, c + 1)
      sent++
      return true
    },
  }
}

/** Events that can fire many times per session (diagnostics): send a fraction. */
export const HIGH_VOLUME_SAMPLE: Record<string, number> = {
  perf_struggle_detected: 0.25,
}
