// ─── Plans and prices: the single source ─────────────────────────────────────
// Decision D-370 (2026-12-04). Every price the visitor reads comes from here:
// the /pricing pages (scripts/seo/pricing/pricing-data.ts re-exports PRICES),
// the app catalogues (src/lib/pricing/catalog.ts, src/lib/plans/plans.ts) and
// the content (blog, landings, lifecycle mail), which writes placeholders such
// as {{price.pro.monthly}} that resolvePriceTokens() fills in at build/render.
//
// Change a price  = edit PRICES below, then regenerate:
//   npx tsx scripts/seo/generate-pricing-pages.ts && npx tsx scripts/seo/generate-plan-pages.ts && npm run seo:core && npm run seo:offers && npm run seo:solutions && npm run seo:founder
//   (blog posts and lifecycle mail resolve placeholders at build/render: `npm run build`)
// Rename/retire a plan = edit PLAN_NAMES, add the old name to RETIRED_PLAN_TERMS,
// and run `npx vitest run src/lib/pricing` — the guard lists every place to fix.
//
// Kept free of imports so the app, the build scripts and tests can all load it.

export const PRICES = {
  report: { single: 19, pack5: 69, keptMonths: 12 },
  pro: { monthly: 29, perMonthYearly: 24, yearly: 288 },
  // One price per company, all its projects and 5 seats included. It never grows with the number of projects.
  project: { monthly: 149, perMonthYearly: 119, yearly: 1428, seats: 5 },
  organization: { fromMonthly: 490 },
  api: { monthly: 99, includedChecks: 1000, perCheck: 0.05 },
  enterprise: { fromYearly: 12000 },
  // D-437: 30% off the first year, yearly billing only, Pro and Project, 50 real places, closes 2027-01-31.
  founder: { discountPct: 30, customers: 50, months: 12, yearlyOnly: true, closesOn: '2027-01-31' },
} as const

export type PricedPlan = keyof typeof PRICES

/** Public plan ids, in the order the pricing page lists them. */
export const PLAN_IDS = ['free', 'report', 'pro', 'project', 'organization', 'api', 'enterprise'] as const
export type PublicPlanId = (typeof PLAN_IDS)[number]

/** Display names. Same in every language except where a translation is listed. */
export const PLAN_NAMES: Record<PublicPlanId, string> = {
  free: 'Free', report: 'One-off report', pro: 'Pro', project: 'Project',
  organization: 'Organization', api: 'API', enterprise: 'Enterprise',
}

export const PLAN_NAMES_I18N: Partial<Record<string, Partial<Record<PublicPlanId, string>>>> = {
  es: { report: 'Informe puntual', project: 'Proyecto', organization: 'Organización' },
  de: { report: 'Einzelbericht', project: 'Projekt', organization: 'Organisation' },
  fr: { report: 'Rapport ponctuel', project: 'Projet', organization: 'Organisation' },
  pt: { report: 'Relatório avulso', project: 'Projeto', organization: 'Organização' },
  it: { report: 'Report singolo', project: 'Progetto', organization: 'Organizzazione' },
  ca: { report: 'Informe puntual', project: 'Projecte', organization: 'Organització' },
  zh: { report: '单次报告', project: '项目', organization: '组织' },
  ja: { report: '単発レポート', project: 'プロジェクト', organization: '組織' },
  th: { report: 'รายงานครั้งเดียว', project: 'โครงการ', organization: 'องค์กร' },
}

export function planName(id: PublicPlanId, lang = 'en'): string {
  return PLAN_NAMES_I18N[lang.slice(0, 2)]?.[id] ?? PLAN_NAMES[id]
}

/**
 * Plans and prices that no longer exist. Content must not present them as
 * current offers; the guard test (plans-guard.test.ts) fails on any match.
 * Regexes are matched per string literal in content sources.
 */
export const RETIRED_PLAN_TERMS: readonly { term: string; re: RegExp }[] = [
  { term: 'Team plan', re: /\b(Team|Teams?-?)\s*(plan|tier|Tarif|Plan)\b|\bplan (Team|Equipo|Équipe|Equip)\b|\bTeam\s*(€\s*\d|\d+\s*€)/i },
  { term: 'per-editor / per-seat Team price', re: /(35|59|71)\s*€?\s*(\/|per|por|pro|par)\s*(editor|seat|puesto|user|usuario)/i },
  { term: 'Developer plan', re: /\bDeveloper\s+(plan|tier|API from)\b|\bplan Developer\b/i },
  { term: 'Business plan', re: /\b(our|the|el|plan)\s+Business\s+(plan|tier)\b/i },
  { term: 'Enterprise 6,000', re: /Enterprise[^.]{0,40}(6[.,\s  ]?000)|(6[.,\s  ]?000)\s*€[^.]{0,30}Enterprise/i },
  { term: 'conforma 39/119/299', re: /39\s*\/\s*119\s*\/\s*299/ },
  { term: 'Pro at 19 a month', re: /\bPro\b[^.;]{0,25}(€\s?19\b|\b19\s?€)[^.;]{0,15}(month|mes|Monat|mois|mese|mês|月|เดือน)/i },
  // 24 Dec 2026: Project is one price per company with all its projects. A price that grew with each project
  // punished exactly the coordinators who would use it most.
  { term: 'Project priced per active project', re: /\b(per active project|por proyecto activo|per projecte actiu|(pro|je) aktivem Projekt|par projet actif|per progetto attivo|por projeto ativo)\b|每个活跃项目|按活跃项目|アクティブなプロジェクト(ごと|1件)|ต่อโครงการที่ใช้งาน/i },
  { term: 'Project price multiplied by projects', re: /\{\{price\.project\.\w+\}\}[^.;,|]{0,25}?(per project\b|por proyecto\b|per projecte\b|pro (Monat und )?Projekt\b|par projet\b|per progetto\b|por projeto\b|ต่อ(โครงการ|โปรเจกต์))|(每个项目每月|プロジェクト(あたり|につき)?月額?)\s*\{\{price\.project/i },
  { term: 'public credit packs 5/19/49', re: /(€\s?5|5\s?€)[^.]{0,30}(€\s?19|19\s?€)[^.]{0,30}(€\s?49|49\s?€)/ },
]

// ─── Formatting ──────────────────────────────────────────────────────────────

/** Languages that write the euro sign after the number ("149 €"). */
const SUFFIX_LANGS = new Set(['es', 'de', 'fr', 'it', 'pt', 'ca'])
const THOUSANDS: Record<string, string> = { en: ',', ja: ',', zh: ',', th: ',', fr: ' ' }
const DECIMAL: Record<string, string> = { en: '.', ja: '.', zh: '.', th: '.' }

/** A number written the way the language writes it ("12,000", "12.000", "0,05"). */
export function formatNumber(n: number, lang = 'en'): string {
  const l = lang.slice(0, 2)
  const [int, frac] = String(n).split('.')
  const sep = THOUSANDS[l] ?? '.'
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, sep)
  return frac ? `${grouped}${DECIMAL[l] ?? ','}${frac.padEnd(2, '0')}` : grouped
}

/** Euros the way the language writes them: "€149" (en, ja, zh, th) or "149 €". */
export function formatEur(n: number, lang = 'en'): string {
  const num = formatNumber(n, lang)
  return SUFFIX_LANGS.has(lang.slice(0, 2)) ? `${num} €` : `€${num}`
}

// ─── Placeholders ────────────────────────────────────────────────────────────
//   {{price.<plan>.<field>}}  euros, e.g. {{price.project.monthly}} → "149 €"
//   {{n.<plan>.<field>}}      bare number, e.g. {{n.project.seats}} → "5"
//   {{plan.<id>}}             plan name, e.g. {{plan.project}} → "Proyecto"

export const TOKEN_RE = /\{\{\s*(price|n|plan)\.([a-z]+)(?:\.([a-zA-Z0-9]+))?\s*\}\}/g
const ANY_TOKEN_RE = /\{\{\s*(price|n|plan)\.[^}]*\}\}/g

function lookup(kind: string, plan: string, field: string | undefined, lang: string): string | null {
  if (kind === 'plan') return (PLAN_IDS as readonly string[]).includes(plan) && !field ? planName(plan as PublicPlanId, lang) : null
  const group = (PRICES as unknown as Record<string, Record<string, unknown>>)[plan]
  const v = field ? group?.[field] : undefined
  if (typeof v !== 'number') return null
  return kind === 'price' ? formatEur(v, lang) : formatNumber(v, lang)
}

/** Every placeholder in `text` that does not resolve (typos, removed fields). */
export function unknownPriceTokens(text: string): string[] {
  const bad: string[] = []
  for (const m of text.matchAll(ANY_TOKEN_RE)) {
    const t = m[0]
    const parsed = /^\{\{\s*(price|n|plan)\.([a-z]+)(?:\.([a-zA-Z0-9]+))?\s*\}\}$/.exec(t)
    if (!parsed || lookup(parsed[1], parsed[2], parsed[3], 'en') == null) bad.push(t)
  }
  return bad
}

/** Fills the placeholders of one string. Unknown ones are left as written (the guard catches them). */
export function resolvePriceTokens(text: string, lang = 'en'): string {
  if (!text.includes('{{')) return text
  return text.replace(TOKEN_RE, (all, kind: string, plan: string, field: string | undefined) => lookup(kind, plan, field, lang) ?? all)
}

/** Fills the placeholders in every string of a value (posts, landing copy), returning a copy only where something changed. */
export function resolvePriceTokensDeep<T>(value: T, lang = 'en'): T {
  if (typeof value === 'string') return resolvePriceTokens(value, lang) as T
  if (Array.isArray(value)) {
    let changed = false
    const out = value.map((v) => { const r = resolvePriceTokensDeep(v, lang); if (r !== v) changed = true; return r })
    return (changed ? out : value) as T
  }
  if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    let changed = false
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      const r = resolvePriceTokensDeep(v, lang)
      if (r !== v) changed = true
      out[k] = r
    }
    return (changed ? out : value) as T
  }
  return value
}

// ─── Literal prices in content (shared by the guard and the tokenizer) ───────

/** Names that mark a string as being about someone else's prices (competitors and their plan names). */
export const FOREIGN_PRICE_CONTEXT = /Solibri|Starter|Essential|Advanced|Premium|Revizto|BIMcollab|Basic|Dalux|Catenda|Trimble|Autodesk|Navisworks|Procore|Bentley|usBIM|Shopify|2[.,\s  ]?(?:700|772|109)(?!\d)/

/** Our plan figures, with the placeholder each one stands for. Order matters (longest first). */
export const PLAN_FIGURES: readonly { n: number; token: string }[] = [
  { n: PRICES.enterprise.fromYearly, token: '{{price.enterprise.fromYearly}}' },
  { n: PRICES.project.yearly, token: '{{price.project.yearly}}' },
  { n: PRICES.organization.fromMonthly, token: '{{price.organization.fromMonthly}}' },
  { n: PRICES.pro.yearly, token: '{{price.pro.yearly}}' },
  { n: PRICES.project.monthly, token: '{{price.project.monthly}}' },
  { n: PRICES.project.perMonthYearly, token: '{{price.project.perMonthYearly}}' },
  { n: PRICES.api.monthly, token: '{{price.api.monthly}}' },
  { n: PRICES.report.pack5, token: '{{price.report.pack5}}' },
  { n: PRICES.pro.monthly, token: '{{price.pro.monthly}}' },
  { n: PRICES.pro.perMonthYearly, token: '{{price.pro.perMonthYearly}}' },
  { n: PRICES.report.single, token: '{{price.report.single}}' },
  { n: PRICES.api.perCheck, token: '{{price.api.perCheck}}' },
]

function figurePattern(n: number): string {
  const [int, frac] = String(n).split('.')
  const intPat = int.length > 3 ? `${int.slice(0, -3)}[.,\\s\\u202f\\u00a0]?${int.slice(-3)}` : int
  const num = frac ? `${intPat}[.,]${frac.padEnd(2, '0')}` : intPat
  return `(?<![\\d.,])${num}(?![\\d]|[.,]\\d)`
}

/** Regex for one euro amount: "€149", "€ 149", "149 €", "149€", "149 euros", "EUR 149". */
export function amountRegex(n: number): RegExp {
  const num = figurePattern(n)
  return new RegExp(`(?:€|EUR)[\\s\\u202f\\u00a0]?${num}|${num}[\\s\\u202f\\u00a0]?(?:€|EUR\\b|euros?\\b|ユーロ|欧元|ยูโร)`, 'g')
}

/** Plan figures written literally in a string that is not about someone else's prices. */
export function literalPlanPrices(text: string): string[] {
  if (FOREIGN_PRICE_CONTEXT.test(text)) return []
  const hits: string[] = []
  for (const f of PLAN_FIGURES) for (const m of text.matchAll(amountRegex(f.n))) hits.push(m[0])
  return hits
}

/** Replaces literal plan figures by their placeholders (used once to migrate content). */
export function tokenizePlanPrices(text: string): string {
  if (FOREIGN_PRICE_CONTEXT.test(text)) return text
  let out = text
  for (const f of PLAN_FIGURES) out = out.replace(amountRegex(f.n), f.token)
  return out
}
