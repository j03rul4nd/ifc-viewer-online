/**
 * Theme state outside React: read/write the stored mode, resolve 'system',
 * and stamp data-theme on <html>. The inline script in index.html mirrors
 * readMode/resolve so the first paint already has the right palette.
 */
export type ThemeMode = 'light' | 'dark' | 'system'
export type ResolvedTheme = 'light' | 'dark'

export const THEME_STORAGE_KEY = 'ifc-theme'
/** The landing/static pages' key. Kept in step so the whole site shares one theme. */
export const SITE_THEME_KEY = 'lp-theme'
/** Default 'system', the same default the landing and static pages use. */
export const DEFAULT_MODE: ThemeMode = 'system'

export function isThemeMode(v: unknown): v is ThemeMode {
  return v === 'light' || v === 'dark' || v === 'system'
}

/** `?theme=light|dark` wins for this page view (embeds/SDK), not persisted. */
export function urlThemeOverride(search: string = typeof location !== 'undefined' ? location.search : ''): ResolvedTheme | null {
  try {
    const v = new URLSearchParams(search).get('theme')
    return v === 'light' || v === 'dark' ? v : null
  } catch {
    return null
  }
}

export function readStoredMode(): ThemeMode {
  try {
    // An explicit light/dark picked on the landing or a static page wins:
    // it is the choice the user last saw, and the static pages only write it.
    const site = localStorage.getItem(SITE_THEME_KEY)
    if (site === 'light' || site === 'dark') return site
    const v = localStorage.getItem(THEME_STORAGE_KEY)
    return isThemeMode(v) ? v : DEFAULT_MODE
  } catch {
    return DEFAULT_MODE
  }
}

export function writeStoredMode(mode: ThemeMode): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, mode)
    if (mode === 'system') localStorage.removeItem(SITE_THEME_KEY)
    else localStorage.setItem(SITE_THEME_KEY, mode)
  } catch { /* storage blocked */ }
}

export function systemPrefersLight(): boolean {
  try {
    return typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: light)').matches
  } catch {
    return false
  }
}

export function resolveTheme(mode: ThemeMode, prefersLight = systemPrefersLight()): ResolvedTheme {
  if (mode === 'system') return prefersLight ? 'light' : 'dark'
  return mode
}

export function applyTheme(theme: ResolvedTheme): void {
  if (typeof document === 'undefined') return
  document.documentElement.setAttribute('data-theme', theme)
}
