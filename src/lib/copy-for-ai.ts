import type { ValidationIssue } from '../types'
import type { ScoreScope } from './score-scope'

// ── Copy for AI — plain-text report optimised for pasting into Claude / ChatGPT ──
// Pure function, no side-effects. Formats Health Score + issues into structured
// text that any LLM can consume without needing to parse JSON or HTML.
export function buildCopyForAIText(scope: ScoreScope): string {
  const { result } = scope
  const score = result.qualityScore ?? 0
  const grade =
    score >= 85 ? 'Excellent' :
    score >= 70 ? 'Good'      :
    score >= 50 ? 'Fair'      :
    score >= 30 ? 'Poor'      : 'Critical'
  const { errors, warnings, info, total } = result.stats

  const lines: string[] = [
    `IFC Health Score: ${score}/100 (${grade})`,
    ...(scope.count > 1
      ? [
          `Files: ${scope.count} models (this score covers all of them together)`,
          ...scope.parts.map((p) => `• ${p.fileName}: ${p.result.qualityScore ?? 0}/100 on its own`),
        ]
      : [`File: ${scope.fileName ?? 'model.ifc'}`]),
    `Issues: ${total === 0 ? 'none — model is clean' : `${total} found — ${errors} error${errors !== 1 ? 's' : ''}, ${warnings} warning${warnings !== 1 ? 's' : ''}, ${info} info`}`,
    `Validation time: ${result.durationMs} ms`,
    '',
  ]

  if (total === 0) {
    lines.push('No issues detected. Model passed all validation rules.')
    return lines.join('\n')
  }

  const groups: [ValidationIssue['severity'], string][] = [
    ['error',   'ERRORS'],
    ['warning', 'WARNINGS'],
    ['info',    'INFO'],
  ]

  const MAX_PER_GROUP = 15

  for (const [sev, heading] of groups) {
    const bucket = result.issues.filter(i => i.severity === sev)
    if (bucket.length === 0) continue

    lines.push(`${heading} (${bucket.length})`)
    lines.push('─'.repeat(36))

    bucket.slice(0, MAX_PER_GROUP).forEach(iss => {
      const name = iss.elementName ? ` "${iss.elementName}"` : ''
      lines.push(`• [${iss.ruleId}] ${iss.ifcClass}${name}`)
      lines.push(`  ${iss.message}`)
    })
    if (bucket.length > MAX_PER_GROUP) {
      lines.push(`  … and ${bucket.length - MAX_PER_GROUP} more`)
    }
    lines.push('')
  }

  lines.push('─'.repeat(36))
  lines.push('Source: IFC Viewer Online')

  return lines.join('\n')
}
