// ─── FloodOfficialPanel ───────────────────────────────────────────────────────
// Official flood zones (SNCZI) over the building: one row per return period
// with hit, area in the footprint (m², %), area in the plot and max sampled
// depth, plus JRC surface-water occurrence. Badged "official" with source,
// date and licence. The simulated flood (features/flood) is a separate tool and
// is never drawn here. JRC water is badged "observed" (D-343c). Mounted by
// sections/FloodOfficialSection. FREE.

import { useTranslation } from 'react-i18next'
import type { FloodOfficialResult, FloodPeriod } from '../../lib/geo/flood-official/snczi'
import type { GswResult } from '../../lib/geo/flood-official/jrc-gsw'

export interface FloodOfficialPanelProps {
  result: FloodOfficialResult | null
  gsw?: GswResult | null
  loading?: boolean
}

const PERIOD_DEFAULT: Record<FloodPeriod, string> = {
  T10: 'T10 (10 yr)', T100: 'T100 (100 yr)', T500: 'T500 (500 yr)', MarinaT100: 'Marine T100',
}

const fmtM2 = (v: number | null) => (v === null ? '—' : `${Math.round(v).toLocaleString()} m²`)
const fmtPct = (v: number | null) => (v === null ? '—' : `${v.toFixed(v > 0 && v < 1 ? 1 : 0)} %`)

export function FloodOfficialPanel({ result, gsw, loading }: FloodOfficialPanelProps) {
  const { t } = useTranslation('geo')
  const tt = (k: string, d: string, o?: Record<string, unknown>) => t(`floodOfficial.${k}`, { defaultValue: d, ...o })

  return (
    <section aria-label={tt('title', 'Official flood zones')} data-testid="flood-official-panel">
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-sm font-medium">{tt('title', 'Official flood zones')}</h3>
        <span className="text-[10px] px-1.5 py-0.5 rounded border" data-testid="flood-official-badge" data-label="official">
          {tt('official', 'Official')}
        </span>
      </div>
      {loading && <p className="text-xs" data-testid="flood-official-loading">{tt('loading', 'Querying SNCZI…')}</p>}
      {!loading && result?.status === 'no-data' && (
        <p className="text-xs" data-testid="flood-official-nodata">
          {result.reason === 'service-unavailable'
            ? tt('unavailable', 'No official data: the SNCZI service did not answer.')
            : tt('noData', 'No official data for this site.')}
        </p>
      )}
      {!loading && result?.status === 'ok' && (
        <table className="w-full text-xs" data-testid="flood-official-table">
          <thead>
            <tr className="text-left text-[var(--text-muted,#8a93a0)]">
              <th>{tt('period', 'Return period')}</th>
              <th>{tt('building', 'Building')}</th>
              <th>{tt('plot', 'Plot')}</th>
              <th>{tt('depth', 'Max depth')}</th>
            </tr>
          </thead>
          <tbody>
            {result.rows.map((r) => (
              <tr key={r.period} data-testid={`flood-row-${r.period}`} data-hit={String(r.hit)}>
                <td>{tt(`periods.${r.period}`, PERIOD_DEFAULT[r.period])}</td>
                <td className="whitespace-nowrap">
                  {r.hit === null ? tt('noAnswer', 'no answer')
                    : r.hit ? `${fmtM2(r.areaM2)} · ${fmtPct(r.pctFootprint)}`
                    : tt('outside', 'outside zone')}
                </td>
                <td className="whitespace-nowrap">{r.hit === null ? '—' : `${fmtM2(r.plotAreaM2)} · ${fmtPct(r.plotPct)}`}</td>
                <td>{r.maxDepthM !== undefined ? `${r.maxDepthM.toFixed(2)} m` : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {result && (
        <p className="mt-2 text-[10px] text-[var(--text-muted,#8a93a0)]" data-testid="flood-official-attribution">
          {result.provenance.attribution} · {result.provenance.licence} · {tt('retrieved', 'retrieved')} {result.provenance.retrievedAt.slice(0, 10)}
          {result.status === 'ok' && ` · ${tt('method', 'grid')} ${result.provenance.resolutionM.toFixed(1)} m`}
        </p>
      )}
      {gsw && (
        <p className="mt-2 text-xs" data-testid="flood-official-gsw">
          {gsw.status === 'ok'
            ? tt('gsw', 'Surface water seen 1984–2021: max {{max}} %, mean {{mean}} % (not flood hazard)', {
              max: Math.round(gsw.maxPct ?? 0), mean: Math.round(gsw.meanPct ?? 0),
            })
            : tt('gswNoData', 'Surface water (JRC): no data')}
          <span className="block text-[10px] text-[var(--text-muted,#8a93a0)]">
            <span className="mr-1 px-1 rounded border" data-testid="flood-official-gsw-badge" data-label={gsw.provenance.label}>
              {tt('observed', 'Observed')}
            </span>
            {gsw.provenance.attribution}
          </span>
        </p>
      )}
    </section>
  )
}
