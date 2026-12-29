// ── A switch that may be a moment ────────────────────────────────────────────
// "true" or "1": on. "2027-01-01T00:00:00+01:00": off until then and on from then,
// with nothing to publish that day. Anything else: off. The API reads its
// FEATURE_BILLING the same way (openNow in its src/config.ts) and has the last
// word: a visitor whose clock is ahead gets "not open yet", never a payment.
// Read by the app, by the page generators and by the build.

/** A day, an hour and its zone. Without the zone it would open at another hour. */
const DATED = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/i

const text = (value: unknown): string => String(value ?? '').trim()

/** The moment in a switch, or null when it holds none. */
export function opensAt(value: unknown): number | null {
  const v = text(value)
  const t = DATED.test(v) ? Date.parse(v) : NaN
  return Number.isFinite(t) ? t : null
}

export function openNow(value: unknown, now = Date.now()): boolean {
  const at = opensAt(value)
  return at === null ? /^(1|true)$/i.test(text(value)) : now >= at
}

/** Closed now, and it will open by itself. */
export function opensLater(value: unknown, now = Date.now()): boolean {
  const at = opensAt(value)
  return at !== null && now < at
}
