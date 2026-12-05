// ─── ClashTeaser ──────────────────────────────────────────────────────────────
// In the free federation summary: one quick clash run with the default matrix,
// the real number of issues and the first three. The full list, the review
// tools and the exports live in the clash panel (Pro, D-371); free users get
// the early-access card instead of a checkout that does not exist yet.

import { useRef, useState } from 'react'
import * as THREE from 'three'
import type { SceneModel } from '../../types'
import type { ViewerAPI } from '../../lib/viewer'
import { useClashT } from '../../lib/clash/i18n'
import { defaultMatrix, groupClashes, type ClashGroup } from '../../lib/clash/model'
import { runMatrix, type RunProgress } from '../../lib/clash/run'
import type { CollectModel } from '../../lib/clash/collect'
import { applyIgnore } from '../../lib/clash/quality'
import { useFederationStore, disciplineOf } from '../../stores/federationStore'
import { useValidationStore } from '../../stores/validationStore'
import { useClashStore } from '../../stores/clashStore'
import { useFeatureAccess } from '../../hooks/usePlan'
import { trackClashPreviewRun } from '../../lib/analytics'
import ClashGate from './ClashGate'

const TEASER_ISSUES = 3

export default function ClashTeaser({ models, viewerApiRef, chipClass }: { models: SceneModel[]; viewerApiRef: React.MutableRefObject<ViewerAPI | null>; chipClass: string }) {
  const { t, lang } = useClashT()
  const pro = useFeatureAccess('clash_detection').state === 'available'
  const disciplineById = useFederationStore((s) => s.disciplineById)
  const [progress, setProgress] = useState<RunProgress | null>(null)
  const [out, setOut] = useState<{ issues: ClashGroup[]; clashes: number; models: number } | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  const run = async () => {
    const viewer = viewerApiRef.current
    if (!viewer) return
    const ac = new AbortController()
    abortRef.current = ac
    try {
      const trees = useValidationStore.getState().spatialTrees
      const visible = models.filter((m) => m.visible)
      const collect: CollectModel[] = visible.flatMap((m) => {
        const fragments = viewer.getFragmentsModel(m.id) as CollectModel['fragments'] | null
        if (!fragments) return []
        const obj = viewer.getModelObject(m.id)
        obj?.updateMatrixWorld(true)
        return [{ id: m.id, fileName: m.fileName, discipline: disciplineOf(m, disciplineById) as string, fragments, matrixWorld: obj ? obj.matrixWorld.clone() as THREE.Matrix4 : null, tree: trees[m.id] ?? [] }]
      })
      const matrix = defaultMatrix(collect.map((c) => c.discipline))
      setProgress({ phase: 'collect', done: 0, total: 1 })
      const r = await runMatrix(collect, matrix, setProgress, ac.signal)
      const kept = applyIgnore(r.results).kept
      const issues = groupClashes(kept, 'issue')
      setOut({ issues, clashes: kept.length, models: collect.length })
      trackClashPreviewRun({ surface: 'federation_summary', issues: issues.length, clashes: kept.length, ms: r.collectMs + r.testMs })
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') setOut(null)
    } finally {
      setProgress(null)
      abortRef.current = null
    }
  }

  const pct = progress && progress.total ? Math.round((progress.done / progress.total) * 100) : 0
  return (
    <div className="space-y-1" data-testid="clash-teaser">
      <div className="flex items-center gap-1.5 pt-0.5">
        <span className="flex-1 text-[9.5px] uppercase tracking-[0.08em] text-[var(--text-muted)] font-medium">{t('quickTitle')}</span>
        {progress
          ? <button className={chipClass} onClick={() => abortRef.current?.abort()}>{t('cancel')}</button>
          : <button className={chipClass} onClick={() => { void run() }} disabled={models.length < 2} data-testid="clash-teaser-run">{t('quickRun')}</button>}
      </div>
      {progress && <div className="h-[3px] rounded bg-[var(--surface-2)] overflow-hidden" role="status"><div className="h-full bg-[var(--accent)] transition-[width]" style={{ width: `${progress.phase === 'collect' ? pct / 2 : 50 + pct / 2}%` }} /></div>}
      {out && (
        <>
          <p className="text-[10.5px] text-[var(--text)]" data-testid="clash-teaser-count">
            {out.issues.length ? t('quickResult', { n: out.issues.length.toLocaleString(lang), c: out.clashes.toLocaleString(lang), m: out.models }) : t('quickNone')}
          </p>
          <ul className="space-y-0.5">
            {out.issues.slice(0, TEASER_ISSUES).map((g) => (
              <li key={g.key} className="text-[10.5px] text-[var(--text-dim)] truncate font-mono" title={g.label}>{g.label} <span className="text-[var(--text-faint)]">×{g.clashes.length}</span></li>
            ))}
          </ul>
          {out.issues.length > TEASER_ISSUES && !pro && <ClashGate surface="federation_summary" hidden={out.issues.length - TEASER_ISSUES} t={t} />}
          {(pro || out.issues.length > 0) && <button className={chipClass} onClick={() => useClashStore.getState().setOpen(true)}>{t('quickOpen')}</button>}
        </>
      )}
    </div>
  )
}
