import { useTranslation } from 'react-i18next'

/**
 * The way back from a partial scene, over the 3D view. Selecting nothing (Escape)
 * leaves an isolation in place on purpose, so the undo cannot live only in the
 * element's own menu.
 */
export function ShowAllPill({ hiddenCount, isolated, onShowAll }: {
  /** Elements hidden one by one. */
  hiddenCount: number
  /** Something is isolated, or whole categories are hidden: the count would not tell. */
  isolated: boolean
  onShowAll: () => void
}) {
  const { t } = useTranslation('viewer')
  if (!isolated && hiddenCount === 0) return null
  return (
    <button
      type="button"
      data-testid="show-all-pill"
      title={isolated ? undefined : 'Shift+H'}
      onClick={onShowAll}
      className="absolute top-3 max-md:top-[calc(env(safe-area-inset-top)+68px)] left-1/2 -translate-x-1/2 z-10 h-8 [@media(pointer:coarse)]:min-h-10 px-3 inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg-surface)] text-[12px] font-medium text-[var(--text)] whitespace-nowrap shadow-md hover:bg-[var(--surface-2)] transition-colors"
    >
      <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
        <path d="M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8z" />
        <circle cx="8" cy="8" r="2" />
      </svg>
      {isolated ? t('contextMenu.showFullModel') : t('contextMenu.showAllHidden', { count: hiddenCount })}
    </button>
  )
}
