// ─── ConfirmFixDialog (F4, D-444) ─────────────────────────────────────────────
// Host for the "confirm" fixers: georeference/units, proxy -> class, computed
// quantities. It runs the fixer's probe in the validation worker, shows the
// kind's preview (lazy chunk), and on Apply sends the planned diffs through the
// verified loop (write, re-validate, roll back what regresses, audit pset).
// Only the kept batches reach the editor; the outcome is FixResultSummary.
//
// Phones: Modal is a bottom sheet there. verifyLoopGate decides up front:
// 'blocked' shows the notice and never probes; 'lean' caps the probe ids.
// No paid gating yet — `paidCandidate` is metadata until billing opens (D-437).

import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState, type ComponentType } from 'react'
import { useTranslation } from 'react-i18next'
import { Modal } from '../Modal'
import FixResultSummary, { type VerifiedFixState } from './FixResultSummary'
import type { EditorCommand, ValidationIssue } from '../../types'
import type { ConfirmFixer, ConfirmKind, ConfirmPreviewProps } from '../../lib/autofix/types'
import { confirmBatchesToCommands } from '../../lib/autofix/registry'
import { applyAndRevalidate, verifyLoopGate } from '../../lib/autofix/verify-loop'
import { requestProbe } from '../../lib/autofix/probe-client'
import { classifyFixFailure, isUsableBuffer, type FixFailureKind } from '../../lib/autofix/worker-failure'
import { fixedFileName } from '../../lib/fix/fix-run'
import { generateIfcGuid, getDiffsForModel } from '../../lib/diffStore'
import { modelRegistry } from '../../lib/model-registry'
import { useValidationStore } from '../../stores/validationStore'

const PREVIEWS: Record<ConfirmKind, ComponentType<ConfirmPreviewProps>> = {
  geo: lazy(() => import('./GeoFixPreview')),
  proxy: lazy(() => import('./ProxyFixPreview')),
  qto: lazy(() => import('./QtoFixPreview')),
}

type ProbeState =
  | { status: 'loading' }
  | { status: 'ready'; probe: unknown }
  | { status: 'blocked'; reason: string }
  | { status: 'error'; kind: FixFailureKind }

export interface ConfirmFixDialogProps {
  fixer: ConfirmFixer
  modelId: string
  /** The issues of the fixer's rules on this model. */
  issues: readonly ValidationIssue[]
  fileName: string
  addCommand: (cmd: EditorCommand) => void
  onClose: () => void
}

export default function ConfirmFixDialog({ fixer, modelId, issues, fileName, addCommand, onClose }: ConfirmFixDialogProps) {
  const { t } = useTranslation('validation')
  const [probeState, setProbeState] = useState<ProbeState>({ status: 'loading' })
  const [selection, setSelection] = useState<unknown>(null)
  const [fixState, setFixState] = useState<VerifiedFixState>(null)
  const running = useRef(false)
  // Bumped by "Try again" after a failed probe.
  const [attempt, setAttempt] = useState(0)

  const buffer = modelRegistry.getBuffer(modelId)
  const gate = useMemo(() => (buffer ? verifyLoopGate(buffer.byteLength) : null), [buffer])

  useEffect(() => {
    if (!isUsableBuffer(buffer) || !gate) { setProbeState({ status: 'error', kind: 'noModel' }); return }
    if (gate.mode === 'blocked') { setProbeState({ status: 'blocked', reason: gate.reason ?? 'too_large' }); return }
    setProbeState({ status: 'loading' })
    const abort = new AbortController()
    requestProbe({ kind: fixer.kind, buffer, mode: gate.mode, ids: fixer.probeIds?.(issues), signal: abort.signal })
      .then((probe) => setProbeState({ status: 'ready', probe }))
      .catch((err: unknown) => {
        if (abort.signal.aborted) return
        console.warn('[ConfirmFix] probe failed:', err)
        setProbeState({ status: 'error', kind: classifyFixFailure(err) })
      })
    return () => abort.abort()
    // The probe runs once per opening (or "Try again"); issues/fixer are fixed for the dialog's life.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buffer, gate, attempt])

  const apply = useCallback((): void => {
    if (running.current || probeState.status !== 'ready' || selection === null || !buffer || !gate || gate.mode === 'blocked') return
    const batches = fixer.planConfirmed(probeState.probe, selection, { generateGuid: generateIfcGuid, issues })
      .filter((b) => b.diffs.length > 0)
    if (batches.length === 0) return
    running.current = true
    setFixState({ status: 'running' })
    const store = useValidationStore.getState()
    applyAndRevalidate(buffer, batches, {
      modelId,
      before: store.cachedResultsByModel[modelId],
      baseDiffs: getDiffsForModel(modelId),
      mode: gate.mode,
      rules: store.rules,
    })
      .then((result) => {
        // Rolled back or left for review: not added to the editor.
        for (const cmd of confirmBatchesToCommands(batches, modelId, new Set([...result.rejected, ...result.review]))) addCommand(cmd)
        setFixState({ status: 'done', result, modelId, fileName: fixedFileName(fileName) })
      })
      .catch((err: unknown) => {
        console.warn('[ConfirmFix] verified apply failed:', err)
        const kind = classifyFixFailure(err)
        if (kind === 'noModel' || kind === 'aborted') { setFixState({ status: 'error', message: 'noModel' }); return }
        // The re-check could not run (worker lost, out of memory on a phone):
        // the planned fixes are still sound, so add them unverified and say so,
        // rather than dropping the user's choice behind a raw error.
        for (const cmd of confirmBatchesToCommands(batches, modelId, new Set())) addCommand(cmd)
        setFixState({ status: 'error', message: kind === 'generic' && gate.mode === 'lean' ? 'memory' : kind })
      })
      .finally(() => { running.current = false })
  }, [probeState, selection, buffer, gate, fixer, issues, modelId, addCommand, fileName])

  const Preview = PREVIEWS[fixer.kind]
  const busy = fixState?.status === 'running'
  const done = fixState !== null && !busy

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      dismissible={!busy}
      title={t(`confirmFix.title.${fixer.kind}`)}
      description={t('confirmFix.description')}
      footer={(
        <>
          <button
            type="button"
            data-testid="confirm-fix-cancel"
            onClick={onClose}
            disabled={busy}
            className="h-11 sm:h-9 px-4 rounded-[8px] border border-[var(--border-strong)] text-[12px] text-[var(--text)] hover:bg-[var(--surface-2)] disabled:opacity-40"
          >
            {done ? t('confirmFix.close') : t('confirmFix.cancel')}
          </button>
          {!done && (
            <button
              type="button"
              data-testid="confirm-fix-apply"
              onClick={apply}
              disabled={busy || probeState.status !== 'ready' || selection === null}
              className="h-11 sm:h-9 px-4 rounded-[8px] text-[12px] font-semibold text-[var(--accent-contrast)] bg-[var(--accent)] disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {busy ? t('confirmFix.applying') : t('confirmFix.apply')}
            </button>
          )}
        </>
      )}
    >
      {/* min-w-0 + overflow-x-hidden: nothing in a preview may widen a phone sheet;
          wide tables scroll inside their own box. */}
      <div className="flex flex-col gap-3 px-4 py-3 min-w-0 overflow-x-hidden" data-testid="confirm-fix-body">
        {probeState.status === 'loading' && (
          <p className="text-[12px] text-[var(--text-dim)]">{t('confirmFix.loading')}</p>
        )}
        {probeState.status === 'blocked' && (
          <p className="text-[12px] text-[var(--text-dim)]">{t(`confirmFix.blocked.${probeState.reason === 'device_too_large' ? 'device' : 'size'}`)}</p>
        )}
        {probeState.status === 'error' && (
          <div className="flex flex-col items-start gap-2" role="alert" data-testid="confirm-fix-error">
            <p className="text-[12px] text-[var(--danger)]">{t(`confirmFix.errors.${probeState.kind === 'aborted' ? 'generic' : probeState.kind}`)}</p>
            {probeState.kind !== 'noModel' && (
              <button
                type="button"
                data-testid="confirm-fix-retry"
                onClick={() => setAttempt((n) => n + 1)}
                className="h-11 sm:h-9 px-4 rounded-[8px] border border-[var(--border-strong)] text-[12px] text-[var(--text)] hover:bg-[var(--surface-2)]"
              >
                {t('confirmFix.retry')}
              </button>
            )}
          </div>
        )}
        {probeState.status === 'ready' && !done && (
          <Suspense fallback={<p className="text-[12px] text-[var(--text-dim)]">{t('confirmFix.loading')}</p>}>
            <Preview probe={probeState.probe} issues={issues} selection={selection} onSelectionChange={setSelection} />
          </Suspense>
        )}
        {fixState && <FixResultSummary state={fixState} onDismiss={onClose} />}
      </div>
    </Modal>
  )
}
