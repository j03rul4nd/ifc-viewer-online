// Computed quantities preview (F4c, D-444): per class, how many elements get a
// Qto_*BaseQuantities, an example and totals (m³, kg); editable density, the
// weight tick, and the elements left out (open meshes, unsupported classes).
// Loaded lazily by ConfirmFixDialog for kind 'qto'.
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ConfirmPreviewProps } from '../../lib/autofix/types'
import type { QtoProbeResult } from '../../workers/probes/qto'
import {
  DEFAULT_QTO_DENSITY, isSteelClass, summariseQto, writableQtoIds, type QtoSelection,
} from '../../lib/autofix/confirm/qto'

const fmt = (n: number | null, digits = 3): string =>
  n === null ? '—' : n.toLocaleString(undefined, { maximumFractionDigits: digits })

export default function QtoFixPreview({ probe, onSelectionChange }: ConfirmPreviewProps) {
  const { t } = useTranslation('autofix-qto')
  const p = probe as QtoProbeResult
  const ids = useMemo(() => writableQtoIds(p), [p])
  const anySteel = useMemo(() => (p.elements ?? []).some((e) => e.steel && isSteelClass(e.ifcClass)), [p])
  const [density, setDensity] = useState(DEFAULT_QTO_DENSITY)
  const [weight, setWeight] = useState(anySteel)
  const rows = useMemo(() => summariseQto(p, { density, weight }), [p, density, weight])
  const existing = (p.elements ?? []).length - ids.length

  useEffect(() => {
    const sel: QtoSelection = { ids, density, weight }
    onSelectionChange(ids.length > 0 && density > 0 ? sel : null)
  }, [ids, density, weight, onSelectionChange])

  const totalVolume = rows.reduce((s, r) => s + r.totalVolume, 0)
  const totalWeight = rows.some((r) => r.totalWeight !== null) ? rows.reduce((s, r) => s + (r.totalWeight ?? 0), 0) : null

  return (
    <div className="flex flex-col gap-3 text-[12px] text-[var(--text)]" data-testid="qto-preview">
      <p className="text-[var(--text-dim)]">{t('intro', { count: ids.length })}</p>
      {rows.length > 0 && (
        <div className="overflow-x-auto">
        <table className="w-full border-collapse" data-testid="qto-table">
          <thead>
            <tr className="text-left text-[11px] text-[var(--text-dim)]">
              <th className="py-1 pr-2 font-medium">{t('col.class')}</th>
              <th className="py-1 pr-2 font-medium text-right">{t('col.count')}</th>
              {/* Phones: the worked sample is dropped; the totals are what is applied. */}
              <th className="py-1 pr-2 font-medium hidden sm:table-cell">{t('col.sample')}</th>
              <th className="py-1 pr-2 font-medium text-right">{t('col.volume')}</th>
              <th className="py-1 font-medium text-right">{t('col.weight')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.ifcClass} className="border-t border-[var(--border)]">
                <td className="py-1 pr-2">{r.ifcClass}</td>
                <td className="py-1 pr-2 text-right tabular-nums">{r.count}</td>
                <td className="py-1 pr-2 text-[var(--text-dim)] hidden sm:table-cell">
                  {t('sample', { name: r.sample.name, length: fmt(r.sample.length, 2), volume: fmt(r.sample.volume, 4) })}
                </td>
                <td className="py-1 pr-2 text-right tabular-nums">{fmt(r.totalVolume)}</td>
                <td className="py-1 text-right tabular-nums">{fmt(r.totalWeight, 0)}</td>
              </tr>
            ))}
            <tr className="border-t border-[var(--border-strong)] font-semibold">
              <td className="py-1 pr-2">{t('total')}</td>
              <td className="py-1 pr-2 text-right tabular-nums">{ids.length}</td>
              <td className="hidden sm:table-cell" />
              <td className="py-1 pr-2 text-right tabular-nums">{fmt(totalVolume)}</td>
              <td className="py-1 text-right tabular-nums">{fmt(totalWeight, 0)}</td>
            </tr>
          </tbody>
        </table>
        </div>
      )}
      {anySteel && (
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={weight} onChange={(e) => setWeight(e.target.checked)} data-testid="qto-weight" />
            {t('weight')}
          </label>
          <label className="flex items-center gap-2">
            {t('density')}
            <input
              type="number" min={1} step={10} value={density} data-testid="qto-density"
              onChange={(e) => setDensity(Number(e.target.value))}
              className="w-20 h-7 px-2 rounded-[6px] border border-[var(--border-strong)] bg-transparent"
            />
            kg/m³
          </label>
        </div>
      )}
      <p className="text-[11px] text-[var(--text-dim)]">{t('method')}</p>
      {existing > 0 && <p className="text-[11px] text-[var(--text-dim)]">{t('existing', { count: existing })}</p>}
      {(p.excluded ?? []).length > 0 && (
        <details className="text-[11px] text-[var(--text-dim)]">
          <summary>{t('excluded', { count: p.excluded!.length })}</summary>
          <ul className="mt-1 max-h-32 overflow-auto">
            {p.excluded!.map((x) => (
              <li key={x.expressId}>#{x.expressId} {x.ifcClass} — {t(`reason.${x.reason}`)}</li>
            ))}
          </ul>
        </details>
      )}
    </div>
  )
}
