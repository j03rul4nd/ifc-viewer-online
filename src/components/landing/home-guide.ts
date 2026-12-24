// ─── Home page: where its «open an IFC file» answers lead, and the ten homes ──
// The answers themselves are in home-open.ts.

import { pricingPath } from '../../lib/pricing/pricing-paths'
import { validatorPath } from '../../lib/localized-landings'
import { HOME_LANGS, type HomeLang } from './home-copy'
import { examplesPath } from './home-showcase'

export type GuideTarget = 'examples' | 'validator' | 'pricing'

/** Site-root-relative path (no leading slash) a guide link leads to. */
export function guideHref(lang: HomeLang, to: GuideTarget): string {
  if (to === 'examples') return examplesPath(lang)
  if (to === 'validator') return validatorPath(lang)
  return pricingPath(lang).slice(1)
}

// ── The ten homes, by the name each language calls itself ────────────────────
// Rendered as plain links in the footer of every home. The language switcher
// in the header changes language in place, without a URL a crawler can follow;
// these are the only links from one home to the other nine.

export const HOME_LANGUAGE_NAMES: Record<HomeLang, string> = {
  en: 'English', es: 'Español', de: 'Deutsch', fr: 'Français', pt: 'Português',
  it: 'Italiano', ca: 'Català', zh: '中文', ja: '日本語', th: 'ภาษาไทย',
}

/** Site-root-relative path (no leading slash) of a language's home. */
export function homePath(lang: HomeLang): string {
  return lang === 'en' ? '' : `${lang}/`
}

export { HOME_LANGS }
