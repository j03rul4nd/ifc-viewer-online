// ─── LayerFileImport ──────────────────────────────────────────────────────────
// The two questions a GIS file can raise, asked inside the Data layers panel:
// which of its layers to add (a GeoPackage holds many), and which coordinate
// system it is in when the file does not say. Everything else just loads.

import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { FileLayer } from '../lib/layers/formats/types'
import { isSolidLayer, suggestedLayers } from '../lib/layers/formats/read'

export interface LayerChoice { file: string; size: number; layers: FileLayer[] }
/** A layer that parsed but has no place: `add` tries again with the CRS given. */
export interface MissingCrs { name: string; add: (crs: string) => boolean }

const box = 'flex flex-col gap-1.5 p-2.5 rounded-[8px] border border-[var(--accent)] bg-[var(--surface-2)]'
const primary = 'px-2.5 py-1.5 max-md:py-2.5 rounded-[7px] text-[11px] max-md:text-[13px] font-medium bg-[var(--accent)] text-[var(--accent-contrast)] disabled:opacity-40'
const quiet = 'px-2.5 py-1.5 max-md:py-2.5 rounded-[7px] text-[11px] max-md:text-[13px] text-[var(--text-dim)] hover:text-[var(--text)]'

export function LayerPicker({ choice, onAdd, onCancel }: {
  choice: LayerChoice; onAdd: (layers: FileLayer[]) => void; onCancel: () => void
}) {
  const { t } = useTranslation('layers')
  const [picked, setPicked] = useState(() => new Set(suggestedLayers(choice.layers)))
  const toggle = (i: number): void => setPicked((p) => { const n = new Set(p); if (!n.delete(i)) n.add(i); return n })
  return (
    <div className={box} role="group" aria-label={t('import.title', { file: choice.file })} data-testid="layers-picker">
      <div className="text-[11px] font-medium text-[var(--text)] break-words">{t('import.title', { file: choice.file })}</div>
      <div className="text-[10px] text-[var(--text-dim)] leading-snug">{t('import.hint')}</div>
      <div className="flex flex-col max-h-[220px] overflow-y-auto">
        {choice.layers.map((l, i) => (
          <label key={l.name} className="flex items-center gap-2 py-1 max-md:py-2 cursor-pointer text-[11px] max-md:text-[13px]">
            <input type="checkbox" checked={picked.has(i)} onChange={() => toggle(i)} className="accent-[var(--accent)]" />
            <span className="flex-1 min-w-0 truncate">{l.name}</span>
            <span className="shrink-0 text-[10px] text-[var(--text-dim)] tabular-nums">
              {isSolidLayer(l) ? '3D · ' : ''}{(l.features.length + (l.truncated ?? 0)).toLocaleString()}
            </span>
          </label>
        ))}
      </div>
      <div className="flex gap-1">
        <button className={primary} disabled={picked.size === 0} onClick={() => onAdd(choice.layers.filter((_, i) => picked.has(i)))}>
          {t('import.add', { count: picked.size })}
        </button>
        <button className={quiet} onClick={onCancel}>{t('import.cancel')}</button>
      </div>
    </div>
  )
}

export function CrsPrompt({ missing, onDone }: { missing: MissingCrs; onDone: () => void }) {
  const { t } = useTranslation('layers')
  const [code, setCode] = useState('')
  const [failed, setFailed] = useState(false)
  const epsg = /(\d{4,6})/.exec(code)?.[1]
  return (
    <form className={box} data-testid="layers-crs" onSubmit={(e) => {
      e.preventDefault()
      if (epsg && missing.add(`EPSG:${epsg}`)) onDone(); else setFailed(true)
    }}>
      <div className="text-[11px] font-medium text-[var(--text)] break-words">{t('import.crsTitle', { name: missing.name })}</div>
      <label className="text-[10px] text-[var(--text-dim)] leading-snug" htmlFor="layer-crs">{t('import.crsHint')}</label>
      <input id="layer-crs" value={code} onChange={(e) => { setCode(e.target.value); setFailed(false) }} placeholder="EPSG:25831" autoFocus
        className="w-full px-2 py-1.5 max-md:py-2.5 rounded-[7px] text-[11px] max-md:text-[16px] bg-[var(--surface-1)] border border-[var(--border)] text-[var(--text)] focus:outline-none focus:border-[var(--accent)]" />
      {failed && <div role="alert" className="text-[10px] text-[var(--danger)]">{t('error.unknownCrs')}</div>}
      <div className="flex gap-1">
        <button type="submit" className={primary} disabled={!epsg}>{t('import.crsApply')}</button>
        <button type="button" className={quiet} onClick={onDone}>{t('import.cancel')}</button>
      </div>
    </form>
  )
}
