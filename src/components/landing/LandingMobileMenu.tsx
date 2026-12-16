/**
 * Collapsed nav for the home below md (768px): one "Menu" button that opens a
 * panel with the secondary links, the theme toggle and the language list, so the
 * bar only holds logo + menu + primary CTA and never overflows a 320px screen.
 * Keyboard: Escape closes and returns focus, Tab is trapped inside the panel,
 * any link or language choice closes it.
 */
import React, { useCallback, useEffect, useId, useRef, useState } from 'react'
import { useLocale } from '../../i18n/hooks/useLocale'
import { LOCALE_REGISTRY, type SupportedLocale } from '../../i18n/registry'

export interface MobileMenuLink {
  href: string
  label: string
  external?: boolean
  onClick?: (e: React.MouseEvent<HTMLAnchorElement>) => void
}

interface Props {
  links: MobileMenuLink[]
  theme: 'dark' | 'light'
  onToggleTheme: () => void
  menuLabel?: string
  lightLabel?: string
  darkLabel?: string
}

const FOCUSABLE = 'a[href],button:not([disabled])'

export function LandingMobileMenu({ links, theme, onToggleTheme, menuLabel = 'Menu', lightLabel = 'Light mode', darkLabel = 'Dark mode' }: Props) {
  const [open, setOpen] = useState(false)
  const btnRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const panelId = useId()
  const { locale, setLocale } = useLocale()

  const close = useCallback((refocus: boolean) => {
    setOpen(false)
    if (refocus) btnRef.current?.focus()
  }, [])

  useEffect(() => {
    if (!open) return
    const panel = panelRef.current
    panel?.querySelector<HTMLElement>(FOCUSABLE)?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); close(true); return }
      if (e.key !== 'Tab' || !panel) return
      const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE))
      if (!items.length) return
      const first = items[0], last = items[items.length - 1]
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
    }
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node
      if (!panel?.contains(t) && !btnRef.current?.contains(t)) close(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onDown)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onDown)
    }
  }, [open, close])

  const itemCls = 'block px-3 py-2.5 rounded-lg text-[15px] text-[var(--text)] no-underline hover:bg-[var(--surface-2)]'

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={menuLabel}
        onClick={() => setOpen((o) => !o)}
        className="w-9 h-9 flex items-center justify-center rounded-lg border border-[var(--border)] text-[var(--text)] flex-shrink-0"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
        </svg>
      </button>
      {open && (
        <div
          ref={panelRef}
          id={panelId}
          role="dialog"
          aria-modal="true"
          aria-label={menuLabel}
          data-testid="landing-mobile-menu"
          className="absolute left-3 right-3 top-full mt-1 max-h-[calc(100dvh-80px)] overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--bg)] p-2 shadow-xl"
        >
          <ul className="m-0 p-0 list-none">
            {links.map((l) => (
              <li key={l.href + l.label}>
                <a
                  href={l.href}
                  className={itemCls}
                  {...(l.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                  onClick={(e) => { l.onClick?.(e); close(false) }}
                >{l.label}</a>
              </li>
            ))}
          </ul>
          <div className="mt-2 border-t border-[var(--border)] pt-2">
            <button type="button" className={`${itemCls} w-full text-left bg-transparent border-0 cursor-pointer`} onClick={onToggleTheme}>
              {theme === 'dark' ? lightLabel : darkLabel}
            </button>
            <div role="group" aria-label="Language" className="flex flex-wrap gap-1 px-2 pt-1 pb-1">
              {LOCALE_REGISTRY.map((l) => (
                <button
                  key={l.code}
                  type="button"
                  lang={l.code}
                  aria-pressed={locale === l.code}
                  aria-label={l.label}
                  onClick={() => { setLocale(l.code as SupportedLocale); close(true) }}
                  className={`px-2.5 py-1.5 rounded-md text-[13px] border cursor-pointer ${locale === l.code ? 'border-[var(--accent)] text-[var(--text)]' : 'border-[var(--border)] text-[var(--text-dim)] bg-transparent'}`}
                >{l.labelNative ?? l.short}</button>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
