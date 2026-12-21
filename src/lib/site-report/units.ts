// ─── site-report/units ────────────────────────────────────────────────────────
// Machine units of the report rows (`m2`, `deg`, `h/yr`…) as a reader sees
// them: °, m², m³, h/año, kWh/m²·año. The JSON keeps the machine unit.

type T = (key: string, vars?: Record<string, unknown>) => string

/** Unit text for display, or '' when there is none to show. */
export function humanUnit(u: string, t: T): string {
  switch (u) {
    case 'm2': return 'm²'
    case 'm3': return 'm³'
    case 'deg': return '°'
    case 'h/yr': return t('siteReport.unit.hoursPerYear')
    case 'kWh/m2/yr': return t('siteReport.unit.kwhPerM2Year')
    case 'count': case '': return ''
    default: return u
  }
}

/** Number + unit, with no space before ° and %. */
export function withUnit(value: string, u: string, t: T): string {
  const h = humanUnit(u, t)
  if (!h) return value
  return h === '°' || h === '%' ? `${value}${h}` : `${value} ${h}`
}
