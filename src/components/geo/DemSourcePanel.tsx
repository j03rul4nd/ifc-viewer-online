// ─── DemSourcePanel ───────────────────────────────────────────────────────────
// Which elevation model the relief is built from, and its "ficha": resolution,
// coverage, licence, attribution, vertical datum, CRS, date, surface vs bare
// earth and the provenance label. FREE: Terrarium, IGN MDT, the user's own
// GeoTIFF/COG/ASC. PAID, DARK: Copernicus GLO-30 is listed only when the paid
// flag is on (locked until the proxy URL exists too); absent otherwise.
//
// The file is never read here — it travels as a Blob in the ProviderRef and
// the terrain worker reads it (UserRasterProvider).

import { useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { localizeText } from '../../lib/site-report/text'
import { buildRegistry } from '../../lib/geo/elevation/providers'
import type { ElevationMeta, Provenance, ProviderRef } from '../../lib/geo/elevation/types'

export const DEM_IDS = { terrarium: 'terrarium', ign: 'ign-mdt', user: 'user-raster', copernicus: 'copernicus-glo30' } as const

export interface DemSourcePanelProps {
  /** Site, to grey out sources that do not cover it. */
  lat: number | null
  lon: number | null
  /** Current choice; null = automatic (the site's default tiles). */
  value: ProviderRef | null
  onChange(ref: ProviderRef | null): void
  /** Provenance of the relief actually built (wins over the static meta). */
  provenance?: Provenance | null
  /** The paid feature flag — passed explicitly, never inferred. */
  paidEnabled?: boolean
  /** Paid proxy URL (VITE_GEO_PAID_PROXY); without it Copernicus stays locked. */
  paidProxyUrl?: string | null
  /**
   * The RGB source the automatic (default) path actually used, e.g.
   * 'icgc-met5' in Catalonia (geo-system getTerrainInfo().source).
   */
  defaultSourceId?: string | null
  /** A rebuild for `value` is running: show a neutral loading state. */
  loading?: boolean
  /** The rebuild did not finish: why. */
  failed?: false | 'timeout' | 'fetch'
}

const ACCEPT = '.tif,.tiff,.asc,image/tiff'

/** Display names for the RGB tile sources, whose provider label is their bare id. */
const RGB_NAMES: Record<string, string> = {
  'icgc-met5': 'ICGC MET 5 m (Catalunya)',
  'gsi-dem10b': 'GSI DEM10B (Japan)',
  mapterhorn: 'Mapterhorn 5 m (Pyrenees)',
}

function coverageText(meta: ElevationMeta, t: (key: string, opts?: Record<string, unknown>) => string): string {
  if (meta.coverage === 'global') return t('dem.coverageGlobal')
  return meta.coverage.map((b) => `${b[0].toFixed(1)}…${b[2].toFixed(1)}°E, ${b[1].toFixed(1)}…${b[3].toFixed(1)}°N`).join(' · ')
}

export function DemSourcePanel(props: DemSourcePanelProps) {
  const { t: tTyped } = useTranslation('geo')
  // Keys here are built at runtime (field/surface/label ids). Calling the
  // resource-typed t() with template-literal keys crashes tsc's overload
  // resolution ("No error for last overload signature"), so go through a
  // plain string signature; geo-parity guards the keys exist.
  const t = tTyped as unknown as (key: string, opts?: Record<string, unknown>) => string
  const fileInput = useRef<HTMLInputElement>(null)
  const paidEnabled = props.paidEnabled === true
  const proxy = props.paidProxyUrl ?? null
  const userFile = props.value?.id === DEM_IDS.user && props.value.params?.file instanceof Blob
    ? (props.value.params.file as File) : null

  const metas = useMemo(() => {
    const reg = buildRegistry({ paidEnabled, paidProxyUrl: proxy })
    const byId = new Map(reg.map((p) => [p.meta.id, p]))
    return byId
  }, [paidEnabled, proxy])

  const autoId = props.defaultSourceId ?? DEM_IDS.terrarium
  const nameOf = (id: string, fallback?: string): string =>
    id === DEM_IDS.terrarium ? t('dem.terrarium') : id === DEM_IDS.user ? (userFile?.name ?? t('dem.user')) : RGB_NAMES[id] ?? fallback ?? metas.get(id)?.meta.label ?? id
  const selectedId = props.value?.id ?? DEM_IDS.terrarium
  // Automatic + a built mosaic: describe the source that really leads the patch.
  const builtLead = props.loading !== true && props.provenance?.mosaic?.length ? props.provenance.sourceId : null
  const cardId = props.value ? selectedId : builtLead ?? autoId
  const covers = (id: string): boolean => {
    const p = metas.get(id)
    if (!p || props.lat === null || props.lon === null) return true
    return p.covers(props.lat, props.lon)
  }

  const choose = (id: string): void => {
    if (id === DEM_IDS.user) { fileInput.current?.click(); return }
    if (id === DEM_IDS.terrarium) { props.onChange(null); return }
    const params: Record<string, unknown> = {}
    if (id === DEM_IDS.copernicus) { params.paidEnabled = true; params.paidProxyUrl = proxy }
    props.onChange({ id, params })
  }

  const onFile = (f: File | undefined): void => {
    if (!f) return
    props.onChange({ id: DEM_IDS.user, params: { file: f, meta: { label: f.name } } })
  }

  const options: Array<{ id: string; label: string; locked?: boolean }> = [
    { id: DEM_IDS.terrarium, label: t('dem.auto', { source: nameOf(autoId) }) },
    { id: DEM_IDS.ign, label: t('dem.ign') },
    { id: DEM_IDS.user, label: userFile ? t('dem.userNamed', { name: userFile.name }) : t('dem.user') },
  ]
  if (paidEnabled) options.push({ id: DEM_IDS.copernicus, label: t('dem.copernicus'), locked: !proxy })

  // The card: the built relief's provenance when it belongs to this choice,
  // otherwise the source's static description.
  const meta: ElevationMeta | null = metas.get(cardId)?.meta
    ?? (selectedId === DEM_IDS.user ? {
      id: DEM_IDS.user, label: userFile?.name ?? t('dem.user'), resolutionM: 0, coverage: 'global', licence: t('dem.asSupplied'),
      attribution: t('dem.asSupplied'), verticalDatum: 'unknown', crs: 4326, date: '—', surface: 'mixed', tier: 'free', kind: 'dem-derived',
    } : null)
  const loading = props.loading === true
  const prov = loading ? null : props.provenance ?? null
  // The automatic relief is a ranked mosaic (T-356): several sources by design, not a fallback.
  const mosaic = !props.value && prov?.mosaic?.length ? prov.mosaic : null
  const fallback = prov !== null && !mosaic && prov.sourceId !== cardId
  // The worker tags its fallback limitation with a reason code.
  const reasonMatch = prov?.limitations.map((l) => /^Fallback to Terrarium: \((\w+)\)/.exec(l)).find(Boolean)
  const reason = reasonMatch?.[1] ?? 'unavailable'
  // Partial sources: the worker records how much of the patch and of the
  // building they really covered.
  const covMatch = prov?.limitations.map((l) => /^Coverage: ([\d.]+)% of the patch, ([\d.]+)% of the model footprint/.exec(l)).find(Boolean)
  const coverageShare = covMatch ? { area: Math.round(Number(covMatch[1])), building: Math.round(Number(covMatch[2])) } : null
  const tx = (s: string): string => localizeText(s, (k, v) => String(t(k, v)))
  const row = (k: string, v: string) => (
    <div className="flex justify-between gap-3 text-xs" key={k}>
      <dt className="text-[var(--text-muted,#8a93a0)]">{t(`dem.field.${k}`)}</dt>
      <dd className="text-right break-words" data-testid={`dem-field-${k}`}>{v}</dd>
    </div>
  )
  const surfaceText = (s: string) => t(`dem.surface.${s}`)
  const label = prov?.label ?? meta?.kind ?? 'dem-derived'

  return (
    <section aria-label={t('dem.title')} data-testid="dem-source-panel">
      <h3 className="text-sm font-medium mb-2">{t('dem.title')}</h3>
      <div role="radiogroup" aria-label={t('dem.title')} className="flex flex-col gap-1">
        {options.map((o) => {
          const disabled = o.locked === true || (o.id !== DEM_IDS.user && !covers(o.id))
          return (
            <label key={o.id} className={`flex items-center gap-2 text-sm ${disabled ? 'opacity-50' : ''}`}>
              <input
                type="radio" name="dem-source" value={o.id} checked={selectedId === o.id} disabled={disabled}
                onChange={() => choose(o.id)}
                onClick={() => { if (o.id === DEM_IDS.user && selectedId === DEM_IDS.user) fileInput.current?.click() }}
              />
              <span>{o.label}</span>
              {o.locked && <span className="text-[10px] uppercase tracking-wide" data-testid="dem-locked">{t('dem.paidLocked')}</span>}
              {!o.locked && o.id !== DEM_IDS.user && !covers(o.id) && <span className="text-[10px]">{t('dem.outOfCoverage')}</span>}
            </label>
          )
        })}
      </div>
      <input
        ref={fileInput} type="file" accept={ACCEPT} hidden data-testid="dem-file-input"
        onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = '' }}
      />
      {meta && (
        <div className="mt-3 rounded border border-[var(--border,#2a3038)] p-2" data-testid="dem-ficha">
          <div className="flex items-center justify-between mb-1">
            <strong className="text-xs" data-testid="dem-ficha-source">{prov ? nameOf(prov.sourceId, prov.sourceLabel) : nameOf(meta.id, meta.label)}</strong>
            <span className="text-[10px] px-1.5 py-0.5 rounded border" data-testid="dem-label-badge" data-label={label}>
              {t(`dem.label.${label}`)}
            </span>
          </div>
          {props.failed && !loading && <p className="text-xs mb-1" role="alert" data-testid="dem-failed">{t(`dem.reason.${props.failed}`, { source: nameOf(meta.id, meta.label), used: '' })}</p>}
          {loading && <p className="text-xs mb-1" role="status" data-testid="dem-loading">{t('dem.loading', { source: nameOf(meta.id, meta.label) })}</p>}
          {fallback && <p className="text-xs mb-1" data-testid="dem-fallback" data-reason={reason}>{t(`dem.reason.${reason}`, { source: nameOf(cardId), used: nameOf(prov!.sourceId, prov!.sourceLabel) })}</p>}
          {!loading && <dl className="flex flex-col gap-0.5">
            {row('resolution', `${(prov?.resolutionM ?? meta.resolutionM) > 0 ? (prov?.resolutionM ?? meta.resolutionM).toFixed(1) + ' m' : '—'}`)}
            {row('coverage', coverageShare ? t('dem.coverageShare', coverageShare) : coverageText(meta, t))}
            {row('licence', tx(prov?.licence ?? meta.licence))}
            {row('attribution', tx(prov?.attribution ?? meta.attribution))}
            {row('datum', (prov?.verticalDatum ?? meta.verticalDatum) === 'unknown' ? t('siteReport.datumUnknown') : (prov?.verticalDatum ?? meta.verticalDatum))}
            {row('crs', `EPSG:${prov?.crs ?? meta.crs}`)}
            {row('date', tx(prov?.sourceDate ?? meta.date))}
            {row('surface', surfaceText(prov?.surface ?? meta.surface))}
          </dl>}
          {!loading && mosaic && (
            <div className="mt-1" data-testid="dem-mosaic">
              <div className="text-[11px] text-[var(--text-muted,#8a93a0)]">{t('dem.mosaic')}</div>
              <ul className="text-[11px]">
                {mosaic.map((m) => (
                  <li key={m.sourceId} className="flex justify-between gap-3" data-testid={`dem-mosaic-${m.sourceId}`}>
                    <span>{nameOf(m.sourceId, m.label)}{m.resolutionM > 0 ? ` · ${m.resolutionM.toFixed(m.resolutionM < 10 ? 1 : 0)} m` : ''}</span>
                    <span>{(m.share * 100).toFixed(m.share < 0.01 ? 2 : 1)}%</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {prov && prov.limitations.some((l) => !(covMatch && l === covMatch.input)) && (
            <ul className="mt-1 text-[11px] list-disc pl-4" data-testid="dem-limitations">
              {prov.limitations.filter((l) => !(covMatch && l === covMatch.input)).map((l) => <li key={l}>{tx(l)}</li>)}
            </ul>
          )}
        </div>
      )}
    </section>
  )
}

export default DemSourcePanel
