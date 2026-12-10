import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import type { ValidationIssue } from '../../types'
import { modelRegistry } from '../../lib/model-registry'
import { headerTextFromBuffer, headerToOriginInput, parseIfcHeader, type IfcHeader } from '../../lib/autofix/ifc-header'
import { detectAuthoringTool, disciplineWhy, type AuthoringOrigin, type DisciplineWhy, type ProjectAdviceInput } from '../../lib/autofix/origin'
import { diagnose, type Diagnosis } from '../../lib/autofix/diagnose'
import { diagnosisStats, issuesForModel } from '../../lib/autofix/diagnosis-stats'
import type { CrossFinding } from '../../lib/project/checks'
import type { ProjectContext } from '../../lib/project/types'
import { useProjectContextStore } from '../../stores/projectContextStore'

/** Project input for one model, or undefined (single model / model not in the federation). */
export function projectAdviceFor(modelId: string | null, ctx: ProjectContext | null, findings: CrossFinding[]): ProjectAdviceInput | undefined {
  if (!modelId || !ctx || ctx.models.length < 2 || !ctx.models.some((m) => m.modelId === modelId)) return undefined
  return { ctx, findings, modelId }
}

/** English fallbacks for the project causes (locales may override probableCause.advice.<id>). */
const PROJECT_ADVICE: Record<string, string> = {
  'project-georef-mismatch': 'Georeferencing differs from the reference model {{reference}}. Export with the same shared coordinates / map conversion as the reference.',
  'project-storey-offset': 'Storey levels differ from the reference model {{reference}}. Align the levels with the reference before exporting.',
  'project-origin-shift': 'This model is placed away from the reference model {{reference}}. Check units and use the shared origin of the reference.',
}

/** Parsed header of a loaded model from the first 64 KB of its retained bytes (no copy). */
function headerForModel(modelId: string | null): { parsed: IfcHeader; text: string } | undefined {
  const buf = modelId ? modelRegistry.getBuffer(modelId) : null
  if (!buf || buf.byteLength === 0) return undefined
  const text = headerTextFromBuffer(buf)
  return { parsed: parseIfcHeader(text), text }
}

/** Origin of a loaded model from the first 64 KB of its retained bytes. */
export function originForModel(modelId: string | null): AuthoringOrigin {
  const h = headerForModel(modelId)
  return detectAuthoringTool(h ? headerToOriginInput(h.parsed) : {})
}

/**
 * Top diagnosis for one model. Only that model's issues count; issues without
 * a modelId are ignored when more than one model is loaded (see issuesForModel).
 */
export function topDiagnosisForModel(
  modelId: string | null,
  issues: ValidationIssue[],
  modelCount: number = modelRegistry.size(),
  project?: ProjectAdviceInput,
): { origin: AuthoringOrigin; top: Diagnosis | undefined; why?: DisciplineWhy } {
  const header = headerForModel(modelId)
  const origin = detectAuthoringTool(header ? headerToOriginInput(header.parsed) : {})
  const own = issuesForModel(issues, modelId, modelCount)
  const top = diagnose(own, origin, diagnosisStats(own, header), project)[0]
  if (!project) return { origin, top }
  const why = disciplineWhy(project, [...new Set(own.map((i) => i.ruleId))])
  return why ? { origin, top, why } : { origin, top }
}

interface Props {
  modelId: string | null
  issues: ValidationIssue[]
}

/** "Probable cause" card (T-453 F1): detected tool + top root-cause diagnosis. Hidden when none. */
export default function ProbableCauseCard({ modelId, issues }: Props) {
  const { t } = useTranslation('validation')
  const { t: tp } = useTranslation('project')
  const tProject = tp as unknown as (key: string, opts?: Record<string, unknown>) => string
  const modelCount = modelRegistry.size()
  const ctx = useProjectContextStore((s) => s.ctx)
  const findings = useProjectContextStore((s) => s.findings)
  const project = useMemo(() => projectAdviceFor(modelId, ctx, findings), [modelId, ctx, findings])
  const { origin, top, why } = useMemo(() => topDiagnosisForModel(modelId, issues, modelCount, project), [modelId, issues, modelCount, project])
  if (!top && !why) return null

  const toolName = t(`probableCause.tools.${origin.tool}`)
  return (
    <div
      role="note"
      data-testid="probable-cause-card"
      className="mx-3 mb-2 rounded-md border border-[var(--border)] px-3 py-2 text-xs"
    >
      <div className="flex items-baseline justify-between gap-2">
        <strong className="text-[13px]">{t('probableCause.title')}</strong>
        <span className="opacity-70">
          {origin.version
            ? t('probableCause.toolVersion', { tool: toolName, version: origin.version })
            : t('probableCause.tool', { tool: toolName })}
        </span>
      </div>
      {top && (
        <p className="mt-1 leading-snug">
          {t(`probableCause.advice.${top.id}`, { defaultValue: PROJECT_ADVICE[top.id], reference: top.project?.referenceFileName })}
        </p>
      )}
      {top && top.evidenceRuleIds.length > 0 && (
        <p className="mt-1 opacity-60">{t('probableCause.evidence', { rules: top.evidenceRuleIds.join(', ') })}</p>
      )}
      {top?.project && (
        <p className="mt-1 opacity-80" data-testid="probable-cause-project">
          <span className="font-medium">{tProject('ui.evidence')} ({top.project.finding.id}): </span>
          {tProject(top.project.finding.messageKey, top.project.finding.params)}
        </p>
      )}
      {why && (
        <p className="mt-1 opacity-80" data-testid="probable-cause-why">
          {why.text} <span className="opacity-60">[{why.source}]</span>
        </p>
      )}
    </div>
  )
}
