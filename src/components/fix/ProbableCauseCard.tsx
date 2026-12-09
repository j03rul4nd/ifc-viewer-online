import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import type { ValidationIssue } from '../../types'
import { modelRegistry } from '../../lib/model-registry'
import { headerTextFromBuffer, headerToOriginInput, parseIfcHeader } from '../../lib/autofix/ifc-header'
import { detectAuthoringTool, type AuthoringOrigin } from '../../lib/autofix/origin'
import { diagnose } from '../../lib/autofix/diagnose'

/** Origin of a loaded model from the first 64 KB of its retained bytes. */
export function originForModel(modelId: string | null): AuthoringOrigin {
  const buf = modelId ? modelRegistry.getBuffer(modelId) : null
  if (!buf || buf.byteLength === 0) return detectAuthoringTool({})
  return detectAuthoringTool(headerToOriginInput(parseIfcHeader(headerTextFromBuffer(buf))))
}

interface Props {
  modelId: string | null
  issues: ValidationIssue[]
}

/** "Probable cause" card (T-453 F1): detected tool + top root-cause diagnosis. Hidden when none. */
export default function ProbableCauseCard({ modelId, issues }: Props) {
  const { t } = useTranslation('validation')
  const origin = useMemo(() => originForModel(modelId), [modelId])
  const top = useMemo(() => {
    const own = modelId ? issues.filter((i) => i.modelId === undefined || i.modelId === modelId) : issues
    return diagnose(own, origin)[0]
  }, [issues, origin, modelId])
  if (!top) return null

  const toolName = t(`probableCause.tools.${origin.tool}`)
  return (
    <div
      role="note"
      data-testid="probable-cause-card"
      className="mx-3 mb-2 rounded-md border border-[var(--border,#333)] px-3 py-2 text-xs"
    >
      <div className="flex items-baseline justify-between gap-2">
        <strong className="text-[13px]">{t('probableCause.title')}</strong>
        <span className="opacity-70">
          {origin.version
            ? t('probableCause.toolVersion', { tool: toolName, version: origin.version })
            : t('probableCause.tool', { tool: toolName })}
        </span>
      </div>
      <p className="mt-1 leading-snug">{t(`probableCause.advice.${top.id}`)}</p>
      {top.evidenceRuleIds.length > 0 && (
        <p className="mt-1 opacity-60">{t('probableCause.evidence', { rules: top.evidenceRuleIds.join(', ') })}</p>
      )}
    </div>
  )
}
