// ─── NavStyleSelect ───────────────────────────────────────────────────────────
// Whose mouse buttons to follow (lib/nav-style). In the camera popover and in the
// shortcuts help; the viewer reads the choice at every press, so nothing to wire.

import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { getNavStyle, NAV_STYLES, NAV_STYLE_NAMES, setNavStyle, type NavStyle } from '../lib/nav-style'

export default function NavStyleSelect({ onChange }: { onChange?: (style: NavStyle) => void }) {
  const { t } = useTranslation('viewer')
  const [style, setStyle] = useState(getNavStyle)
  return (
    <label className="flex items-center justify-between gap-2 w-full text-[11px] text-[var(--text-dim)]" title={t('navStyle.hint')}>
      <span>{t('navStyle.label')}</span>
      <select
        data-testid="nav-style"
        value={style}
        onChange={(e) => {
          const next = e.target.value as NavStyle
          setNavStyle(next)
          setStyle(next)
          onChange?.(next)
          // The keys go back to the scene.
          e.target.blur()
        }}
        className="rounded-md border border-[var(--border)] bg-[var(--bg-app)] text-[var(--text)] text-[11px] px-1.5 py-1 cursor-pointer"
      >
        {NAV_STYLES.map((s) => (
          <option key={s} value={s}>{s === 'default' ? t('navStyle.default') : NAV_STYLE_NAMES[s]}</option>
        ))}
      </select>
    </label>
  )
}
