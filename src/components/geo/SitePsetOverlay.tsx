// ─── SitePsetOverlay ──────────────────────────────────────────────────────────
// `Pset_IfcvoSite` in the properties panel for the GUID the site report was
// built for. Read-only and in the viewer only (ADR D-343b): it is not in the
// IFC file, and says so. Each value carries its provenance label.

import { useTranslation } from 'react-i18next'
import { withUnit } from '../../lib/site-report/units'
import { SITE_PSET_NAME, useSitePsetOverlay } from '../../lib/site-report/pset-overlay'

export function SitePsetOverlay({ guid }: { guid: string }) {
  const { t, i18n } = useTranslation('geo')
  const tt = (k: string, v?: Record<string, unknown>): string => String(t(k, v as never))
  const props = useSitePsetOverlay((s) => s.byGuid[guid])
  if (!props?.length) return null
  return (
    <div className="border-b border-[var(--border)] px-3 py-2" data-testid="site-pset-overlay">
      <div className="flex items-center gap-2 text-[11px] font-semibold">
        {SITE_PSET_NAME}
        <span className="text-[9px] font-normal text-[var(--text-faint)]">{t('siteReport.overlayNote')}</span>
      </div>
      <table className="w-full text-[10.5px] mt-1">
        <tbody>
          {props.map((p) => (
            <tr key={p.name}>
              <td className="text-[var(--text-dim)] pr-2">{p.name}</td>
              <td className="text-right tabular-nums">
                {p.value === null ? '—' : typeof p.value === 'boolean' ? (p.value ? t('siteReport.yes') : t('siteReport.no'))
                  : typeof p.value === 'number' ? withUnit(p.value.toLocaleString(i18n.language, { maximumFractionDigits: 3 }), p.unit, tt) : String(p.value)}
              </td>
              <td className="pl-2 text-[9px] text-[var(--text-faint)]">{p.label ? t(`siteReport.label.${p.label}`) : ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
