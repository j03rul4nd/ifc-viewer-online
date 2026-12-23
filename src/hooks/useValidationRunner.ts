import { useCallback } from 'react'
import { useValidationStore } from '../stores/validationStore'
import { useModelStore } from '../stores/modelStore'
import { modelRegistry } from '../lib/model-registry'
import { runValidation, runValidationAll, cancelValidation } from '../lib/validator'
import type { ValidationStatus, ValidationResult, RulesConfig } from '../types'

export interface ValidationRunnerResult {
  run:          (rules?: RulesConfig, modelId?: string, force?: boolean) => Promise<void>
  /** Validate every model in the scene and show the aggregate result. */
  runAll:       (rules?: RulesConfig, force?: boolean) => Promise<void>
  cancel:       () => void
  canRun:       boolean
  /** Every loaded model lacks its original IFC (converted models): nothing can be validated. */
  needsIfc:     boolean
  status:       ValidationStatus
  error:        string | null
  isRunning:    boolean
  progress:     number
  result:       ValidationResult | null
  issueCount:   number
  errorCount:   number
  warningCount: number
  hasIssues:    boolean
}

function canRunNow(): boolean {
  return useValidationStore.getState().validationStatus !== 'running'
    && (modelRegistry.size() > 0 || !!useModelStore.getState().ifcBuffer)
}

export function useValidationRunner(): ValidationRunnerResult {
  const { validationStatus, validationError, result, progress } = useValidationStore()
  const { ifcBuffer } = useModelStore()

  const isRunning = validationStatus === 'running'
  // canRun if any model buffer is available (registry or active store buffer)
  const needsIfc  = modelRegistry.size() > 0 && modelRegistry.getAll().every((e) => e.ifcBuffer.byteLength === 0)
  const canRun    = (!isRunning) && !needsIfc && (modelRegistry.size() > 0 || !!ifcBuffer)

  const run = useCallback(async (rules?: RulesConfig, modelId?: string, force = false) => {
    // Decided now, not at the render this closure came from: a caller holding
    // an older closure (a load that committed between renders) would otherwise
    // be told "no model" about a model that is right there.
    if (!canRunNow()) return
    try {
      await runValidation(modelId, rules, force)
    } catch {
      // validator.ts already sets status + fires toasts — nothing to do here
    }
  }, [])

  const runAll = useCallback(async (rules?: RulesConfig, force = false) => {
    if (!canRunNow()) return
    try {
      await runValidationAll(rules, force)
    } catch {
      // validator.ts already sets status + fires toasts — nothing to do here
    }
  }, [])

  return {
    run,
    runAll,
    cancel: cancelValidation,
    canRun,
    needsIfc,
    status:       validationStatus,
    error:        validationError,
    isRunning,
    progress,
    result,
    issueCount:   result?.stats.total    ?? 0,
    errorCount:   result?.stats.errors   ?? 0,
    warningCount: result?.stats.warnings ?? 0,
    hasIssues:    (result?.stats.total   ?? 0) > 0,
  }
}
