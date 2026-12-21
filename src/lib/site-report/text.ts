// ─── site-report/text ─────────────────────────────────────────────────────────
// Provenance strings are written in English by the providers (stable in the
// JSON); readers get them through `siteReport.txt.<slug>` templates.

/** Provenance text in the report's language: numbers become {{n0}}… and the template is looked up by slug. */
export function textKey(s: string): { key: string; vars: Record<string, string> } {
  const vars: Record<string, string> = {}
  let i = 0
  const tpl = s.replace(/(?:(?<=\s)-)?\d+(?:[.,]\d+)?/g, (m) => { vars[`n${i}`] = m; return `{{n${i++}}}` })
  const slug = tpl.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60)
  return { key: `siteReport.txt.${slug}`, vars }
}

export function localizeText(s: string, t: (key: string, vars?: Record<string, unknown>) => string): string {
  const { key, vars } = textKey(s)
  if (key === 'siteReport.txt.') return s
  return t(key, { ...vars, defaultValue: s, interpolation: { escapeValue: false } })
}
