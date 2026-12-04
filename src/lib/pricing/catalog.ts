// ─── Paid catalogue (draft) ───────────────────────────────────────────────────
// Single source for the hidden pricing section and the post-score upsell.
// Numbers follow docs-planning/08-monetizacion-creditos-y-b2b.md and are NOT
// final (DA-8 open). 1 credit ≈ €0.10 of sale price.

export type PaidFeatureId =
  | 'auto_fix'
  | 'certificate'
  | 'server_validation'
  | 'version_compare'
  | 'clash'
  | 'geometry_deep'
  | 'cobie'

export interface PaidFeature {
  id: PaidFeatureId
  title: string
  description: string
  /** Credits per run; null = included in a plan, not sold per use. */
  credits: number | null
  creditsNote?: string
}

export const PAID_FEATURES: PaidFeature[] = [
  { id: 'auto_fix',          title: 'Auto-fix, get a clean IFC back',      description: 'Missing types and proxies reclassified — fixed on our EU servers and returned as a new IFC.', credits: 30 },
  { id: 'certificate',       title: 'Verifiable conformity certificate',    description: 'Signed result with file hash and a public verification URL your client can check.', credits: 20 },
  { id: 'server_validation', title: 'Large-file validation',               description: 'Models your browser cannot handle (200 MB+) validated on EU servers. The file is deleted when the run ends.', credits: 10, creditsNote: 'per 100 MB' },
  { id: 'version_compare',   title: 'Version comparison & history',        description: 'What changed between deliveries by GlobalId, score regressions and new issues — kept per project.', credits: null },
  { id: 'clash',             title: 'Server clash detection',              description: 'Tolerances, discipline rules and BCF export without Navisworks or Solibri.', credits: 40, creditsNote: 'from' },
  { id: 'geometry_deep',     title: 'Deep geometry tests',                 description: 'Open solids, self-intersections, duplicated geometry, elements outside the georeference, inconsistent units.', credits: 30 },
  { id: 'cobie',             title: 'Validated COBie handover',            description: 'COBie export checked against the handover requirements.', credits: 30 },
]

export interface CreditPack {
  id: string
  name: string
  priceEur: number
  credits: number
  bonus?: string
}

export const CREDIT_PACKS: CreditPack[] = [
  { id: 'pack_5',  name: 'One-off', priceEur: 5,  credits: 50 },
  { id: 'pack_19', name: 'Project', priceEur: 19, credits: 220, bonus: '+15%' },
  { id: 'pack_49', name: 'Studio',  priceEur: 49, credits: 650, bonus: '+30%' },
]

export type PlanId = 'free' | 'pro' | 'team' | 'business'
export type BillingPeriod = 'monthly' | 'yearly'

export interface Plan {
  id: PlanId
  name: string
  audience: string
  /** null = contact sales. */
  monthlyEur: number | null
  yearlyEur: number | null
  features: string[]
  highlighted?: boolean
}

// Prices follow D-370 (2026-12-04, docs/business-growth/06 §3), the same list as
// the public /pricing pages (scripts/seo/pricing/pricing-data.ts). Ids are
// internal and kept stable for the workspace preview: 'team' is sold as Project
// (per active project, 5 seats included) and 'business' as Organization. Billing
// is off: every paid plan is early access, and features not built yet are
// marked "coming" where they are shown.
export const PLANS: Plan[] = [
  {
    id: 'free', name: 'Free', audience: 'Anyone with an IFC', monthlyEur: 0, yearlyEur: 0,
    features: ['Viewer, measure, section, multi-model', 'Health Score, rule checks and IDS', 'Requirements links, delivery report, BCF', 'Runs 100% in your browser — files never leave it'],
  },
  {
    id: 'pro', name: 'Pro', audience: 'Freelancers, 1 person', monthlyEur: 29, yearlyEur: 288, highlighted: true,
    features: ['Reports with your logo (early access)', 'Large files checked on EU servers, 20 a month (coming)', 'Cloud projects, 20 GB (coming)', 'Auto-fix on the server (coming)'],
  },
  {
    id: 'team', name: 'Project', audience: 'Per active project — 5 seats included', monthlyEur: 149, yearlyEur: 1428,
    features: ['IDS requirements per project (early access)', 'Delivery link that checks before accepting (coming)', 'Auditable delivery history (coming)', 'Subcontractors deliver free, not counted as seats'],
  },
  {
    id: 'business', name: 'Organization', audience: 'From €490 a month — unlimited projects', monthlyEur: null, yearlyEur: null,
    features: ['Company IDS templates (coming)', 'Roles and portfolio reports (coming)', 'Priority support', 'Enterprise with SSO, DPA and on-premise: from €12,000 a year, on request'],
  },
]

/** One-off report (D-370): one model, server-checked, shareable report kept 12 months. Early access. */
export const ONE_OFF_REPORT = { priceEur: 19, pack5Eur: 69, keptMonths: 12 } as const

/** Organization and Enterprise are "from" prices, sold through a conversation. */
export const ORGANIZATION_FROM_EUR = 490
export const ENTERPRISE_FROM_EUR_YEAR = 12000

/** Founder offer (D-370): −30 % for 12 months, Project and Organization only, first 10 customers. */
export const FOUNDER_OFFER = { discountPct: 30, months: 12, customers: 10, plans: ['team', 'business'] as PlanId[] } as const

/**
 * Rules the validation panel fixes free, in the browser (GUID regeneration and
 * the batch rename). Never offered as a paid feature: asking someone to pay
 * for a fix that is one click away in the same panel is a fake door in the bad
 * sense. Kept free of imports from lib/fix on purpose; a test checks that the
 * batch-rename rules are a subset of this set.
 */
export const BROWSER_FIXABLE_RULES: ReadonlySet<string> = new Set([
  'RULE_DUPLICATE_GUID', 'RULE_INVALID_GUID_FORMAT', 'RULE_DUPLICATE_NAME', 'RULE_EMPTY_NAME',
])

/** Feature the upsell suggests for a validation's dominant rule. */
export function featureForRule(ruleId: string | undefined): PaidFeatureId {
  switch (ruleId) {
    case 'RULE_MISSING_TYPE':
    case 'RULE_PROXY_OVERUSE':
      return 'auto_fix'
    default:
      return 'certificate'
  }
}

/**
 * The dominant rule for the upsell, skipping rules the browser already fixes
 * free — so the pitch names a problem it could actually solve. Undefined when
 * every rule with issues is browser-fixable.
 */
export function pickUpsellRule(byRule: Record<string, number>): string | undefined {
  return Object.entries(byRule)
    .filter(([rule]) => !BROWSER_FIXABLE_RULES.has(rule))
    .sort((a, b) => b[1] - a[1])[0]?.[0]
}
