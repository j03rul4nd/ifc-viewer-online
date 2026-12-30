// One model's own score, to stand beside its name (lib/score-scope.ts). Only with
// several scored models: the panel then shows the joint score, and this is where
// each one's is read. With a single model both are the same number.

import { useResultForModel, useScoredModelCount } from '../lib/score-scope'

export function scoreColor(score: number): string {
  if (score >= 90) return 'var(--ok)'
  if (score >= 70) return 'var(--warn)'
  return 'var(--danger)'
}

export function ModelScore({ modelId, fileName }: { modelId: string | undefined; fileName: string | undefined }) {
  const score = useResultForModel(modelId)?.qualityScore ?? null
  if (useScoredModelCount() < 2 || score === null) return null
  return (
    <span data-testid="model-score" title={`${fileName ?? ''} · Health Score: ${score}/100`} className="inline-flex items-center gap-1 shrink-0 text-[11px] font-semibold tabular-nums text-[var(--text-dim)]">
      <span aria-hidden className="w-[5px] h-[5px] rounded-full" style={{ background: scoreColor(score) }} />{score}
    </span>
  )
}
