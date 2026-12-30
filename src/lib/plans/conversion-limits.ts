// ─── Server conversion (IFC → .frag): the limits, once ───────────────────────
// The app, the static page generators and the tests read these. The server has
// its own copy (cf-jobs/worker.js and the [vars] of cf-jobs/wrangler.toml);
// conversion-limits.test.ts fails when they differ or when a page states
// another number.
//
// Checking files on our servers is another service and does not exist yet: no
// plan offers it, and the test fails if one does without "(coming)".

import { openNow } from '../cloud/opens-at'

/** Largest IFC a free account can have converted. */
export const FREE_CONVERT_MAX_MB = 150
/** Largest IFC Pro converts. */
export const PRO_CONVERT_MAX_MB = 600
/** Conversions a month with Pro. */
export const PRO_CONVERT_PER_MONTH = 20
/** Conversions a month a Project company shares. */
export const PROJECT_CONVERT_PER_MONTH = 150
/** Jobs a day, every kind and cancelled ones included: per person, or for the whole Project company. */
export const CONVERT_PER_DAY = 10
/** Uploads under way at a time, counted the same way. */
export const CONVERT_UPLOADS_AT_ONCE = 2
/** Days a paid plan's result is kept. */
export const CONVERT_KEPT_DAYS = 90
/** Space for the results kept: a person with Pro, and a whole Project company. */
export const PRO_RESULTS_GB = 1
export const PROJECT_RESULTS_GB = 2

/** The numbers of `buy.limits.pro` and `buy.limits.project` (billing.json), read by the buy page and the plan pages. */
export function conversionLimitValues(plan: 'pro' | 'project') {
  const pro = plan === 'pro'
  return {
    max: PRO_CONVERT_MAX_MB, month: pro ? PRO_CONVERT_PER_MONTH : PROJECT_CONVERT_PER_MONTH, day: CONVERT_PER_DAY,
    uploads: CONVERT_UPLOADS_AT_ONCE, days: CONVERT_KEPT_DAYS, gb: pro ? PRO_RESULTS_GB : PROJECT_RESULTS_GB,
  }
}

// Undefined under tsx (the page generators), whatever the types say.
const viteEnv = (): Record<string, unknown> => import.meta.env ?? {}

/**
 * Pro's conversion is on sale: the same switch as payments (VITE_BILLING_ENABLED).
 * Until then every page marks it as coming. The static generators pass their own
 * switch (BUY_ONLINE), which follows the same variable.
 */
export function proConversionLive(env: Record<string, unknown> = viteEnv()): boolean {
  return openNow(env.VITE_BILLING_ENABLED)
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
