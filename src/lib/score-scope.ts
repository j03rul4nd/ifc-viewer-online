// ─── score-scope.ts ───────────────────────────────────────────────────────────
// Whose score is it? The validation store shows ONE result, and with several
// models in the scene that result covers all of them. A score written beside a
// model's name must be that model's own (the same as when it is opened alone);
// a score that covers several says how many. With one model both are the same
// object, so nothing changes there.

import type { ValidationResult } from '../types'
import { useSceneStore } from '../stores/sceneStore'
import { useValidationStore } from '../stores/validationStore'

export interface ScoredResults {
  /** The displayed result (the aggregate, with several models). */
  result: ValidationResult | null
  cachedResultsByModel: Record<string, ValidationResult>
}

interface NamedModel { id: string; fileName: string }

/** One model's own result, or null when it has none on screen to show. */
export function resultForModel(
  modelId: string | null | undefined,
  s: ScoredResults,
  sceneModelCount: number,
): ValidationResult | null {
  if (!s.result) return null
  const own = modelId ? s.cachedResultsByModel[modelId] ?? null : null
  if (sceneModelCount > 1) return own
  // One model in the scene: the displayed result is its own, unless it is known
  // to be another model's (a file validated without 3D next to this one).
  const other = Object.entries(s.cachedResultsByModel).some(([id, r]) => id !== modelId && r === s.result)
  return other ? own : s.result
}

export interface ScoreScope {
  result: ValidationResult
  /** The model the result belongs to; null when it covers several. */
  modelId: string | null
  /** That model's file name; null when it covers several (or none is known). */
  fileName: string | null
  /** How many models the score covers. */
  count: number
  /** With several: each model and its own result, in scene order. */
  parts: Array<NamedModel & { result: ValidationResult }>
}

/**
 * What the validation panel's score is about: the model picked in its filter,
 * the only validated model, or every validated model together.
 */
export function scoreScope(
  selectedId: string | null,
  s: ScoredResults,
  models: readonly NamedModel[],
): ScoreScope | null {
  if (!s.result) return null
  const one = (m: NamedModel, result: ValidationResult): ScoreScope =>
    ({ result, modelId: m.id, fileName: m.fileName, count: 1, parts: [] })
  if (models.length === 1) {
    const own = resultForModel(models[0].id, s, 1)
    if (own === s.result) return one(models[0], own)
  }
  if (models.length > 1) {
    const parts = models.flatMap((m) => {
      const result = s.cachedResultsByModel[m.id]
      return result ? [{ id: m.id, fileName: m.fileName, result }] : []
    })
    const picked = parts.find((p) => p.id === selectedId) ?? (parts.length === 1 ? parts[0] : undefined)
    if (picked) return one(picked, picked.result)
    if (parts.length > 1) return { result: s.result, modelId: null, fileName: null, count: parts.length, parts }
  }
  return { result: s.result, modelId: null, fileName: null, count: 1, parts: [] }
}

/** How many models in the scene the displayed (aggregate) score covers. */
export function scoredModelCount(s: ScoredResults, models: readonly { id: string }[]): number {
  if (!s.result) return 0
  return Math.max(1, models.filter((m) => s.cachedResultsByModel[m.id]).length)
}

/** The store's answer right now, for code that is not a component. */
export function currentResultForModel(modelId: string | null | undefined): ValidationResult | null {
  return resultForModel(modelId, useValidationStore.getState(), useSceneStore.getState().models.length)
}

export function useResultForModel(modelId: string | null | undefined): ValidationResult | null {
  const count = useSceneStore((s) => s.models.length)
  return useValidationStore((s) => resultForModel(modelId, s, count))
}

export function useScoredModelCount(): number {
  const models = useSceneStore((s) => s.models)
  return useValidationStore((s) => scoredModelCount(s, models))
}

/**
 * The runs to add to the project history: one per model, with its own result.
 * `recorded` remembers what was saved, because with several models the displayed
 * result is recomposed after each run and carries the earlier models again.
 * With one model every published run is saved, as always.
 */
export function runsToRecord<M extends { id: string }>(
  models: readonly M[],
  s: ScoredResults,
  recorded: WeakSet<ValidationResult>,
  activeId: string | null = null,
): Array<{ model: M; result: ValidationResult }> {
  if (!s.result) return []
  const runs: Array<{ model: M; result: ValidationResult }> = []
  for (const model of models) {
    const result = resultForModel(model.id, s, models.length)
    if (!result) continue
    if (recorded.has(result) && !(models.length === 1 && result === s.result)) continue
    recorded.add(result)
    runs.push({ model, result })
  }
  // The history bar shows the last one saved: leave it on the active model.
  return runs.sort((a, b) => Number(a.model.id === activeId) - Number(b.model.id === activeId))
}
