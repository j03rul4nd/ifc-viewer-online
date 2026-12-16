// ─── "Shared by <company>" bar (W7) ──────────────────────────────────────────
// Shown above the viewer when the link carries `?by=` (added by the sharer's
// workspace brand). The link is untrusted: decodeSharedBy drops anything bad.
// Light, dismissible, never blocks the scene.

import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { decodeSharedBy, textOn } from '../lib/brand/company-brand'

export default function SharedByBar() {
  const { t } = useTranslation('common')
  const brand = useMemo(() => {
    try { return decodeSharedBy(new URLSearchParams(window.location.search).get('by')) } catch { return null }
  }, [])
  const [hidden, setHidden] = useState(false)
  if (!brand || hidden) return null
  const bg = brand.accent
  const fg = bg ? textOn(bg) : undefined
  return (
    <div data-testid="shared-by" role="note"
      className="flex-none z-20 flex items-center gap-2 px-3 h-8 text-[12px] border-b border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
      // theme-allow-color: user accent is data
      style={bg ? { background: bg, color: fg } : undefined}>
      {/* theme-allow-color: logos are drawn for white paper */}
      {brand.logo && <img src={brand.logo} alt="" className="h-5 max-w-[96px] object-contain rounded-sm bg-white px-0.5" />}
      <span className="truncate">{t('sharedLink.by', { company: brand.name })}</span>
      <button type="button" onClick={() => setHidden(true)} aria-label={t('sharedLink.hide')} className="ml-auto opacity-70 hover:opacity-100 px-1">×</button>
    </div>
  )
}
