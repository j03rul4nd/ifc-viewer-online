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
  | { status: 'error'; message: string }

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

  const buffer = modelRegistry.getBuffer(modelId)
  const gate = useMemo(() => (buffer ? verifyLoopGate(buffer.byteLength) : null), [buffer])

  useEffect(() => {
    if (!buffer || !gate) { setProbeState({ status: 'error', message: t('confirmFix.noModel') }); return }
    if (gate.mode === 'blocked') { setProbeState({ status: 'blocked', reason: gate.reason ?? 'too_large' }); return }
    const abort = new AbortController()
    requestProbe({ kind: fixer.kind, buffer, mode: gate.mode, ids: fixer.probeIds?.(issues), signal: abort.signal })
      .then((probe) => setProbeState({ status: 'ready', probe }))
      .catch((err: unknown) => {
        if (abort.signal.aborted) return
        setProbeState({ status: 'error', message: err instanceof Error ? err.message : String(err) })
      })
    return () => abort.abort()
    // The probe runs once per opening; issues/fixer are fixed for the dialog's life.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buffer, gate])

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
      .catch((err: unknown) => setFixState({ status: 'error', message: err instanceof Error ? err.message : String(err) }))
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
            className="h-9 px-4 rounded-[8px] border border-[var(--border-strong)] text-[12px] text-[var(--text)] hover:bg-[var(--surface-2)] disabled:opacity-40"
          >
            {done ? t('confirmFix.close') : t('confirmFix.cancel')}
          </button>
          {!done && (
            <button
              type="button"
              data-testid="confirm-fix-apply"
              onClick={apply}
              disabled={busy || probeState.status !== 'ready' || selection === null}
              className="h-9 px-4 rounded-[8px] text-[12px] font-semibold text-[var(--accent-contrast)] bg-[var(--accent)] disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {busy ? t('confirmFix.applying') : t('confirmFix.apply')}
            </button>
          )}
        </>
      )}
    >
      <div className="flex flex-col gap-3" data-testid="confirm-fix-body">
        {probeState.status === 'loading' && (
          <p className="text-[12px] text-[var(--text-dim)]">{t('confirmFix.loading')}</p>
        )}
        {probeState.status === 'blocked' && (
          <p className="text-[12px] text-[var(--text-dim)]">{t(`confirmFix.blocked.${probeState.reason === 'device_too_large' ? 'device' : 'size'}`)}</p>
        )}
        {probeState.status === 'error' && (
          <p className="text-[12px] text-[var(--danger)]">{t('confirmFix.error', { message: probeState.message })}</p>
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
