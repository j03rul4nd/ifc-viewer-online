// ─── Plans and prices for the public pricing page ─────────────────────────────
// Source of truth: decision D-370 (2026-12-04) and
// docs/business-growth/06-pricing-and-packaging.md §3. The app catalogue
// (src/lib/pricing/catalog.ts) carries the same numbers; pricing-pages.test.ts
// pins these values so a slip shows up as a failing test, not on the live page.
//
// Monthly is the price month to month; yearly billing lowers it (Pro 24, Project
// 119). Organization and Enterprise are "from" prices sold through a
// conversation. Billing is off: every paid plan is early access / waitlist.
export const PRICES = {
  report: { single: 19, pack5: 69, keptMonths: 12 },
  pro: { monthly: 29, perMonthYearly: 24, yearly: 288 },
  project: { monthly: 149, perMonthYearly: 119, yearly: 1428, seats: 5 },
  organization: { fromMonthly: 490 },
  api: { monthly: 99, includedChecks: 1000, perCheck: 0.05 },
  enterprise: { fromYearly: 12000 },
  founder: { discountPct: 30, customers: 10, months: 12 },
} as const

/** Plans compared side by side in the table. */
export const TABLE_PLANS = ['free', 'pro', 'project'] as const
export type TablePlan = (typeof TABLE_PLANS)[number]

export type Plan = TablePlan | 'report' | 'organization' | 'api' | 'enterprise'

/** What the visitor does with IFC files — the answer picks the plan. */
export const ROLES = ['open', 'once', 'solo', 'receive', 'build'] as const
export type Role = (typeof ROLES)[number]

export const PLAN_FOR_ROLE: Record<Role, Plan> = {
  open: 'free',
  once: 'report',
  solo: 'pro',
  receive: 'project',
  build: 'api',
}

/** The waitlist form's role, pre-filled from the plan the visitor joins. */
export function waitlistRoleFor(plan: Plan): 'deliver' | 'receive' | 'build' {
  if (plan === 'project' || plan === 'organization' || plan === 'enterprise') return 'receive'
  if (plan === 'api') return 'build'
  return 'deliver'
}

/** Cell values: `true` included, `false` not included, or a string key into the row's copy. */
export type Cell = boolean | 'pro' | 'project'

export interface Row { id: RowId; cells: Record<TablePlan, Cell> }
export interface Group { id: GroupId; rows: Row[] }

export type GroupId = 'files' | 'share' | 'quality' | 'contract'
export type RowId =
  | 'browser' | 'storage' | 'checks'
  | 'link' | 'guests'
  | 'ids' | 'history'
  | 'seats' | 'dpa'

// Doc 06 §3. 'pro' / 'project' mean "the text this row has for that plan".
export const GROUPS: Group[] = [
  { id: 'files', rows: [
    { id: 'browser', cells: { free: true, pro: true, project: true } },
    { id: 'storage', cells: { free: false, pro: 'pro', project: 'project' } },
    { id: 'checks', cells: { free: false, pro: 'pro', project: 'project' } },
  ] },
  { id: 'share', rows: [
    { id: 'link', cells: { free: false, pro: 'pro', project: 'project' } },
    { id: 'guests', cells: { free: false, pro: false, project: 'project' } },
  ] },
  { id: 'quality', rows: [
    { id: 'ids', cells: { free: false, pro: false, project: true } },
    { id: 'history', cells: { free: false, pro: false, project: true } },
  ] },
  { id: 'contract', rows: [
    { id: 'seats', cells: { free: false, pro: 'pro', project: 'project' } },
    { id: 'dpa', cells: { free: false, pro: false, project: true } },
  ] },
]
