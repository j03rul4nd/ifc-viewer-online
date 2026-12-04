import { useMemo, useState } from 'react'
import { useLocale } from '../i18n/hooks/useLocale'
import { DEFAULT_LOCALE, LOCALE_MAP } from '../i18n/registry'
import type { SupportedLocale } from '../i18n/registry'
import { suggestedLocale, SWITCH_TO } from '../i18n/pinnedDefault'

interface Props {
  /** 'navigate' goes to the localized home (/<lang>/); 'switch' changes language in place. */
  mode: 'navigate' | 'switch'
  className?: string
}

/**
 * A one-line offer to read the page in the visitor's language, shown only on the
 * pages pinned to English ('/' and '/delivery/'). The page itself stays English so
 * its title, meta and <html lang> agree with the content.
 */
export function LocaleSuggestion({ mode, className }: Props) {
  const { locale, setLocale } = useLocale()
  const [dismissed, setDismissed] = useState(false)
  const target = useMemo(() => {
    let stored: string | null = null
    try { stored = localStorage.getItem('ifc-locale') } catch { /* private mode */ }
    const nav = typeof navigator === 'undefined' ? [] : (navigator.languages ?? [navigator.language])
    return suggestedLocale(stored, nav)
  }, [])

  if (!target || dismissed || locale !== DEFAULT_LOCALE) return null
  const text = SWITCH_TO[target]
  if (!text) return null
  const label = LOCALE_MAP.get(target)?.labelNative ?? target

  return (
    <div
      lang={target}
      className={className ?? 'mx-auto mt-3 flex max-w-xl items-center justify-center gap-3 rounded-md px-3 py-1.5 text-[13px] text-[var(--text-muted,inherit)]'}
      data-testid="locale-suggestion"
    >
      {mode === 'navigate' ? (
        <a href={`/${target}/`} className="underline underline-offset-2" hrefLang={target}>{text}</a>
      ) : (
        <button type="button" className="underline underline-offset-2" onClick={() => setLocale(target as SupportedLocale)}>{text}</button>
      )}
      <button type="button" aria-label={`Close (${label})`} className="opacity-60 hover:opacity-100" onClick={() => setDismissed(true)}>×</button>
    </div>
  )
}
