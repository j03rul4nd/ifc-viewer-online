// Georeference + units preview (F4a, D-444). Loaded lazily by ConfirmFixDialog
// for kind 'geo'. Shows every proposed fix as a ticked row with a
// before -> after table (coordinates, Scale, CRS, site Location, unit, distance
// of the model from the origin) and warns when a fix moves the model in other
// tools. What cannot be fixed safely is listed as a note. Pure UI over the
// probe: planning is planGeoFixes, no model access here.
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ConfirmPreviewProps } from '../../lib/autofix/types'
import type { GeoProbeResult } from '../../workers/probes/geo'
import { normalizeEpsg, planGeoFixes, type GeoFixId, type GeoSelection } from '../../lib/autofix/confirm/geo'

// The dialog hosts every kind with unknown probe/selection; this one is always 'geo'.
export default function GeoFixPreview(props: ConfirmPreviewProps) {
  const { probe, selection, onSelectionChange } = props as ConfirmPreviewProps<GeoProbeResult, GeoSelection>
  const { t } = useTranslation('autofix-geo')
  const [epsgText, setEpsgText] = useState<string>(selection?.epsg ?? probe.extraction?.epsgCode ?? '')
  const epsg = normalizeEpsg(epsgText)

  // First pass: which fixes exist at all (with everything selected, so later fixes see the unit fix).
  const allIds = useMemo(
    () => planGeoFixes(probe, { epsg, selected: ['lengthUnit', 'epsgPrefix', 'mapScale', 'doubleOffset', 'createMapConversion'] }).fixes.map((f) => f.id),
    [probe, epsg],
  )
  const [chosen, setChosen] = useState<Set<GeoFixId>>(() => new Set(selection?.fixes ?? allIds))
  const plan = useMemo(() => planGeoFixes(probe, { epsg, selected: [...chosen] }), [probe, epsg, chosen])

  useEffect(() => {
    const fixes = plan.fixes.filter((f) => chosen.has(f.id) && f.diffs.length > 0).map((f) => f.id)
    onSelectionChange(fixes.length > 0 ? { fixes, epsg } : null)
    // onSelectionChange is a state setter from the dialog.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan, chosen, epsg])

  const toggle = (id: GeoFixId) => setChosen((s) => {
    const next = new Set(s)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    return next
  })

  const moves = plan.fixes.some((f) => f.moves && chosen.has(f.id))
  const needsEpsg = plan.fixes.some((f) => f.id === 'createMapConversion') || plan.reports.includes('crsNotMetre')

  return (
    <div className="flex flex-col gap-3 text-[12px] text-[var(--text)]" data-testid="geo-fix-preview">
      <p className="text-[var(--text-dim)]">
        {t('current', {
          unit: probe.unit.unitId === null ? t('unitMissing') : `${probe.unit.prefix ?? ''}${probe.unit.name ?? ''}`,
          crs: probe.mapConversion?.crsName ?? t('none'),
        })}
      </p>

      {plan.fixes.length === 0 && <p data-testid="geo-fix-none">{t('nothing')}</p>}

      {needsEpsg && (
        <label className="flex flex-col gap-1">
          <span>{t('epsgLabel')}</span>
          <input
            type="text"
            inputMode="text"
            data-testid="geo-fix-epsg"
            value={epsgText}
            onChange={(e) => setEpsgText(e.target.value)}
            placeholder="EPSG:25831"
            className="h-9 px-2 rounded-[8px] border border-[var(--border-strong)] bg-[var(--surface)] text-[13px]"
          />
          <span className="text-[var(--text-dim)]">{epsg ? t('epsgOk', { code: epsg }) : t('epsgHint')}</span>
        </label>
      )}

      {plan.fixes.map((fx) => (
        <section key={fx.id} className="rounded-[8px] border border-[var(--border)] p-2 flex flex-col gap-2" data-testid={`geo-fix-${fx.id}`}>
          <label className="flex items-start gap-2 cursor-pointer">
            <input type="checkbox" checked={chosen.has(fx.id)} onChange={() => toggle(fx.id)} className="mt-0.5" />
            <span className="flex flex-col">
              <span className="font-semibold">{t(`fix.${fx.id}.title`)}</span>
              <span className="text-[var(--text-dim)]">{t(`fix.${fx.id}.why`)}</span>
            </span>
          </label>
          <div className="overflow-x-auto">
            <table className="w-full text-left tabular-nums">
              <thead className="text-[var(--text-dim)]">
                <tr><th className="pr-2 font-normal">{t('col.field')}</th><th className="pr-2 font-normal">{t('col.before')}</th><th className="font-normal">{t('col.after')}</th></tr>
              </thead>
              <tbody>
                {fx.changes.map((c) => (
                  <tr key={c.field}>
                    <td className="pr-2 text-[var(--text-dim)]">{t(`field.${c.field}`)}</td>
                    <td className="pr-2 break-all">{c.before}</td>
                    <td className="break-all font-semibold">{c.after}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}

      {moves && (
        <p role="note" className="rounded-[8px] border border-[var(--warn,#b80)] p-2" data-testid="geo-fix-moves">
          {t('movesWarning')}
        </p>
      )}

      {plan.reports.filter((r) => r !== 'needsEpsg').map((r) => (
        <p key={r} className="text-[var(--text-dim)]" data-testid={`geo-report-${r}`}>{t(`report.${r}`)}</p>
      ))}
    </div>
  )
}
