// ─── "Show model": the clean model derived from the inspected scan ────────────
// Appears only when the scan has a companion model.glb (reality/scan-model).

import { useEffect, useState, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'
import { Switch } from '../pointcloud/pc-ui'
import { formatScanModelFit } from '../../lib/reality/scan-model-meta'
import type { ScanModelEntry, ScanModelTarget } from '../../lib/reality/scan-model'

type Runtime = typeof import('../../lib/reality/scan-model')

// The runtime stays out of the inspector chunk until a model is actually open.
let runtime: Runtime | null = null
const noop = () => () => {}

export function ScanModelSection({ target, section, sectionTitle }: { target: ScanModelTarget; section: string; sectionTitle: string }) {
  const { t } = useTranslation('sidebar')
  const [rt, setRt] = useState<Runtime | null>(runtime)
  useEffect(() => {
    if (rt) return
    let live = true
    void import('../../lib/reality/scan-model').then((m) => { runtime = m; if (live) setRt(m) })
    return () => { live = false }
  }, [rt])
  useSyncExternalStore(rt ? rt.onScanModelsChange : noop, () => rt?.scanModelsVersion() ?? 0)
  const entry: ScanModelEntry | null = rt?.scanModelFor(target) ?? null
  if (!rt || !entry) return null
  return (
    <div className={section} data-testid="layer-scan-model">
      <div className={sectionTitle}>{t('layer.model.title')}</div>
      <Switch label={t('layer.model.show')} checked={entry.shown} onChange={() => rt.setScanModelShown(entry.id, !entry.shown)} />
      {entry.shown && (
        <Switch label={t('layer.model.seeThrough')} checked={entry.seeThrough} onChange={() => rt.setScanModelSeeThrough(entry.id, !entry.seeThrough)} />
      )}
      <div className="text-[11px] text-[var(--text-faint)]">{t('layer.model.fit', { fit: formatScanModelFit(entry.meta) })}</div>
    </div>
  )
}
