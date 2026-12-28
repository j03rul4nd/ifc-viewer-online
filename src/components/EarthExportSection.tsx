// Google Earth, inside the export window: the models in their place, as KMZ for Earth Pro
// or as GLB for Earth on the web. The place comes from the map, so the map has to be on.

import React, { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useGeoStore } from '../stores/geoStore'
import { useSceneStore } from '../stores/sceneStore'
import { toast } from '../stores/toastStore'
import { trackExportClicked } from '../lib/analytics'
import { downloadBlob } from '../lib/diffStore'
import { createLogger } from '../lib/logger'
import type { EarthPlace } from '../lib/earth-export'
import type { ViewerAPI } from '../lib/viewer'

const log = createLogger('EarthExport')

export default function EarthExportSection({ viewerApiRef }: { viewerApiRef: React.MutableRefObject<ViewerAPI | null> }): React.ReactElement {
  const { t } = useTranslation('toolbar')
  const mapOn = useGeoStore((s) => s.mapMode === 'on')
  const models = useSceneStore((s) => s.models)
  const [busy, setBusy] = useState<'kmz' | 'glb' | null>(null)
  const [height, setHeight] = useState<'ground' | 'sea'>('ground')
  const [made, setMade] = useState<{ format: 'kmz' | 'glb'; place: EarthPlace; dropped: number } | null>(null)

  const save = async (format: 'kmz' | 'glb'): Promise<void> => {
    trackExportClicked({ format: format === 'kmz' ? 'earth_kmz' : 'earth_glb', model_count: models.length, source: 'export_modal' })
    setBusy(format); setMade(null)
    try {
      const viewer = viewerApiRef.current
      if (!viewer) throw new Error('Viewer is not ready')
      const geo = await viewer.getGeo()
      const list = models.filter((m) => m.visible).flatMap((m) => { const object = viewer.getModelObject(m.id); return object ? [{ object, fragments: viewer.getFragmentsModel(m.id) }] : [] })
      const stem = (models.find((m) => m.visible)?.fileName ?? 'model').replace(/\.ifc(zip)?$/i, '')
      const { exportForEarth } = await import('../lib/earth-export')
      const file = list.length === 0 ? null : await exportForEarth(list, stem, format, { geoOf: (p, on) => geo.geoOfScenePoint(p, on), groundY: (x, z) => geo.groundAtWorld(x, z) }, { height })
      if (!file) { toast(t('exportModal.earth.noPlace'), 'warning'); return }
      await downloadBlob(file.blob, `${stem}${format === 'kmz' ? '.kmz' : '-google-earth.glb'}`)
      setMade({ format, place: file.place, dropped: file.droppedParts })
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      log.error('Google Earth export failed:', msg)
      toast(t('exportFailed', { message: msg }), 'error')
    } finally { setBusy(null) }
  }

  const coords = made ? `${made.place.lat.toFixed(6)}, ${made.place.lon.toFixed(6)}` : ''
  const button = 'flex-1 h-8 rounded-lg border border-[var(--border)] text-[11px] font-medium text-[var(--text-dim)] hover:text-[var(--text)] hover:border-[var(--accent)] transition-colors disabled:opacity-40 disabled:cursor-not-allowed'
  return (
    <section className="px-4 py-3 border-t border-[var(--border)]" aria-label="Google Earth">
      <p className="text-[12px] font-medium text-[var(--text)]">Google Earth</p>
      <p className="mt-0.5 mb-2 text-[11px] leading-snug text-[var(--text-dim)]">{t(mapOn ? 'exportModal.earth.hint' : 'exportModal.earth.needsMap')}</p>
      <div className="flex gap-2">
        <button type="button" disabled={!mapOn || busy !== null} onClick={() => void save('kmz')} className={button}>
          {busy === 'kmz' ? t('exportModal.exporting') : t('exportModal.earth.pro')}
        </button>
        <button type="button" disabled={!mapOn || busy !== null} onClick={() => void save('glb')} className={button}>
          {busy === 'glb' ? t('exportModal.exporting') : t('exportModal.earth.web')}
        </button>
      </div>
      {mapOn && (
        <label className="mt-2 flex items-center justify-between gap-2 text-[11px] text-[var(--text-dim)]">
          <span>{t('exportModal.earth.height')}</span>
          <select value={height} onChange={(e) => setHeight(e.target.value as 'ground' | 'sea')}
            className="h-7 px-1.5 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-[11px] text-[var(--text)]">
            <option value="ground">{t('exportModal.earth.onGround')}</option>
            <option value="sea">{t('exportModal.earth.overSea')}</option>
          </select>
        </label>
      )}
      <div role="status" aria-live="polite">
        {made && (
          <div className="mt-2 text-[11px] leading-snug text-[var(--text-dim)]">
            {made.format === 'glb' && <p>{t('exportModal.earth.placeIt')}</p>}
            <p className="mt-1 flex items-center justify-between gap-2">
              <span className="font-mono text-[var(--text)]">{coords}{made.place.groundM !== null && ` · ${made.place.groundM.toFixed(1)} m`}</span>
              <button type="button" className="underline hover:text-[var(--text)]"
                onClick={() => { void navigator.clipboard?.writeText(coords).then(() => toast(t('exportModal.earth.copied'), 'success'), () => {}) }}>
                {t('exportModal.earth.copy')}
              </button>
            </p>
            {made.dropped > 0 && <p className="mt-1">{t('exportModal.earth.dropped', { count: made.dropped })}</p>}
          </div>
        )}
      </div>
    </section>
  )
}
