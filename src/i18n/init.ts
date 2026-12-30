// ─── i18n/init.ts ─────────────────────────────────────────────────────────────
// How translations start, shared by the app (config.ts, every English text) and by
// the reader of the blog (reader.ts, the few it shows). It imports no texts itself.

import i18n, { type ResourceLanguage } from 'i18next'
import LanguageDetector from 'i18next-browser-languagedetector'
import { initReactI18next } from 'react-i18next'
import resourcesToBackend from 'i18next-resources-to-backend'

import { SUPPORTED_LOCALES, DEFAULT_LOCALE } from './registry'
import { isPinnedDefaultPath } from './pinnedDefault'
import { billingLanguage } from '../lib/billing/billing-lang'

// '/' and '/delivery/' are served in English; they ignore stored and browser
// languages (see pinnedDefault.ts) and do not overwrite the stored choice.
// A shared report (`/#report=…`) is opened by a person, not a crawler: it follows
// the reader's own language like every other screen.
const PINNED_DEFAULT = typeof window !== 'undefined'
  && isPinnedDefaultPath(window.location.pathname)
  && !window.location.hash.includes('report=')

// Buying, and coming back from it, stay in the language of the page the buyer came
// from. Like the pinned pages, that does not overwrite the stored choice.
const PURCHASE = typeof window === 'undefined' ? null : billingLanguage(window.location)

/** `resources`: the English texts in the bundle. `load`: fetches any other. */
export function initI18n(resources: ResourceLanguage, load: (language: string, namespace: string) => Promise<unknown>): void {
  void i18n
    .use(LanguageDetector)
    .use(initReactI18next)
    // Lazy-load any locale that is NOT already in `resources` below.
    // What to fetch for the default locale is the caller's business (config.ts, reader.ts).
    .use(resourcesToBackend(load))
    .init({
      // EN is pre-bundled — no async fetch needed for the default locale.
      resources: { [DEFAULT_LOCALE]: resources },
      ...(PURCHASE ? { lng: PURCHASE } : {}),

      // REQUIRED when mixing pre-bundled resources with a lazy-load backend.
      // Without this flag, i18next's loadResources() short-circuits to a no-op
      // whenever `options.resources` is set — meaning changeLanguage('fr') never
      // calls the backend, FR namespaces are never loaded, and t() always falls
      // back to English regardless of which language the user selects.
      partialBundledLanguages: true,

      detection: {
        // 'path' comes FIRST so a localized URL always wins over a stale stored
        // preference. The static shells at /<lang>/ (see
        // scripts/seo/generate-lang-shells.ts) and the ~460 localized fix pages at
        // /<lang>/fix/<slug>/ declare <html lang> + hreflang for that language;
        // without path detection they would boot in whatever localStorage or the
        // browser says, so Google would see hreflang pointing at a page rendered
        // in the wrong language and drop the whole cluster.
        //
        // Non-locale first segments ('fix', 'blog', 'tools', 'sdk', …) are ignored
        // because supportedLngs below filters anything not in the registry, so
        // /fix/<slug>/ falls through to localStorage exactly as before.
        //
        // `?lang=` goes before all of them: it is a host's explicit request (an
        // embed, a blog demo, the SDK). Applied only later, from App, it raced the
        // namespaces the detected language had already started loading, and an
        // `?lang=en` iframe in a Spanish browser could stay Spanish.
        order:              PINNED_DEFAULT ? ['querystring', 'path'] : ['querystring', 'path', 'localStorage', 'navigator'],
        lookupQuerystring:  'lang',
        lookupFromPathIndex: 0,
        lookupLocalStorage: 'ifc-locale',
        caches:             PINNED_DEFAULT || PURCHASE ? [] : ['localStorage'],
      },
      fallbackLng:   DEFAULT_LOCALE,
      supportedLngs: SUPPORTED_LOCALES,
      defaultNS:     'common',
      ns:            Object.keys(resources),
      interpolation: {
        escapeValue: false,
      },
      react: {
        useSuspense: false,
        // react-i18next v17 changed the default bindI18n to only 'languageChanged',
        // dropping 'loaded'. This means components never re-render when a lazily-loaded
        // namespace finishes fetching — the UI stays in the fallback (English) forever.
        // Restoring 'loaded' ensures re-renders after changeLanguage resolves all namespaces.
        bindI18n: 'languageChanged loaded',
        // bindI18nStore subscribes to i18n.store events. 'added' fires whenever a
        // resource bundle is added to the store — the most direct signal that a
        // dynamically-loaded namespace is now available. This is the belt-and-suspenders
        // companion to bindI18n:'loaded', covering timing edge-cases where the i18n-level
        // event propagation is delayed (e.g. backendConnector → i18n wildcard relay).
        bindI18nStore: 'added',
      },
      saveMissing: import.meta.env.DEV,
      missingKeyHandler: import.meta.env.DEV
        ? (lngs, ns, key) => {
            console.warn(`[i18n] Missing key  ${ns}:${key}  for lang(s): ${lngs.join(', ')}`)
          }
        : undefined,
    })
}
