// ── Pages that always render in the default language ─────────────────────────
//
// "/" and "/delivery/" are served with <html lang="en">, an English <title> and
// English meta. Letting a stored preference (localStorage 'ifc-locale') or the
// browser language rewrite their body produced mixed-language pages: German
// text under an English title. On these paths the content stays English and a
// small banner offers the visitor's language instead (see LocaleSuggestion).
// Every other path keeps the normal detection order.

import { SUPPORTED_LOCALES, DEFAULT_LOCALE } from './registry'

const PINNED = /^\/(?:index\.html|delivery\/?)?$/

export function isPinnedDefaultPath(pathname: string): boolean {
  return PINNED.test(pathname)
}

/** The language the visitor would rather read, or null when it is the default. */
export function suggestedLocale(
  stored: string | null,
  navigatorLangs: readonly string[] = [],
): string | null {
  const pick = (raw: string | null | undefined): string | null => {
    if (!raw) return null
    const code = raw.split('-')[0].toLowerCase()
    return SUPPORTED_LOCALES.includes(code) ? code : null
  }
  const fromStore = pick(stored)
  if (fromStore) return fromStore === DEFAULT_LOCALE ? null : fromStore
  for (const l of navigatorLangs) {
    const c = pick(l)
    if (c) return c === DEFAULT_LOCALE ? null : c
  }
  return null
}

/** "Switch to …" in the language being offered, so the reader recognises it. */
export const SWITCH_TO: Record<string, string> = {
  es: 'Ver esta página en español',
  fr: 'Voir cette page en français',
  de: 'Diese Seite auf Deutsch ansehen',
  pt: 'Ver esta página em português',
  it: 'Vedi questa pagina in italiano',
  zh: '查看中文版本',
  ja: '日本語で表示',
  th: 'ดูหน้านี้เป็นภาษาไทย',
  ca: 'Mostra aquesta pàgina en català',
}
