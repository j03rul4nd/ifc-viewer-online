// ─── Server conversion (IFC → .frag): the limits, once ───────────────────────
// The app, the static page generators and the tests read these. The server has
// its own copy (cf-jobs/worker.js, PRO_MONTHLY_JOBS in cf-jobs/wrangler.toml);
// conversion-limits.test.ts fails when they differ or when a page states
// another number.
//
// Checking files on our servers is another service and does not exist yet: no
// plan offers it, and the test fails if one does without "(coming)".

/** Largest IFC a free account can have converted. */
export const FREE_CONVERT_MAX_MB = 150
/** Largest IFC Pro converts. */
export const PRO_CONVERT_MAX_MB = 600
/** Conversions a month with Pro. */
export const PRO_CONVERT_PER_MONTH = 20
/** Conversions a month a Project company shares. */
export const PROJECT_CONVERT_PER_MONTH = 150

// Undefined under tsx (the page generators), whatever the types say.
const viteEnv = (): Record<string, unknown> => import.meta.env ?? {}

/**
 * Pro's conversion is on sale: the same switch as payments (VITE_BILLING_ENABLED).
 * Until then every page marks it as coming. The static generators pass their own
 * switch (BUY_ONLINE), which follows the same variable.
 */
export function proConversionLive(env: Record<string, unknown> = viteEnv()): boolean {
  return /^(1|true)$/i.test(String(env.VITE_BILLING_ENABLED ?? '').trim())
}

/**
 * Fills the conversion placeholders of a text:
 *   {convMax} {convMonth}   Pro's limits
 *   {freeMax}               the free account's largest file
 *   {projectMonth}          what a Project company shares a month
 *   {soon| (coming)}        kept until Pro is on sale, dropped after
 */
export function fillConversion(s: string, live: boolean): string {
  return s
    .replace(/\{soon\|([^{}]*)\}/g, (_, mark: string) => (live ? '' : mark))
    .replace(/\{convMax\}/g, String(PRO_CONVERT_MAX_MB))
    .replace(/\{convMonth\}/g, String(PRO_CONVERT_PER_MONTH))
    .replace(/\{freeMax\}/g, String(FREE_CONVERT_MAX_MB))
    .replace(/\{projectMonth\}/g, String(PROJECT_CONVERT_PER_MONTH))
}

/** The same over every string of a copy object. */
export function fillConversionDeep<T>(v: T, live: boolean): T {
  if (typeof v === 'string') return fillConversion(v, live) as T
  if (Array.isArray(v)) return v.map((x) => fillConversionDeep(x, live)) as T
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fillConversionDeep(x, live)])) as T
  return v
}
