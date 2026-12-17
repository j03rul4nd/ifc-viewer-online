// ── Programmatic SEO: per-rule "How to fix" landing pages (multi-language) ──────
//
// Generates one static, crawlable HTML page per validation rule per language
// from the remediation corpus (src/i18n/rule-remediation.ts) — the same content
// already shown inside the app's ValidationPanel and shared report. One
// hand-authored page becomes ~34 auto-maintained pages per language, each
// targeting a long-tail keyword ("how to fix <rule> in IFC"), all in the same
// design language and fed entirely from data already in the repo.
//
// Languages ship at:   EN → /fix/<slug>/        ES → /es/fix/<slug>/
// (matching the existing /es/ localized shell). Every page cross-links the other
// language via hreflang. Adding a language = adding one UI block below + the
// corpus already covers 10 locales.
//
// Zero backend, zero privacy tension: pure static HTML on the same GitHub Pages
// host. Invoked from vite.config.ts (closeBundle) — see generateFixPages().

import path from 'path'
import { writeFileSync, mkdirSync, existsSync, readFileSync } from 'fs'
import { RULE_REMEDIATION, AUTHORING_TOOLS, type AuthoringTool } from '../../src/i18n/rule-remediation'
import { RULE_TRANSLATIONS, RULE_METADATA, VALIDATION_CATEGORY_LABELS, RULE_COUNT } from '../../src/types'
import {
  FIX_GUIDE_LANGS, FIX_GUIDE_LANG_PATH, HANDWRITTEN_FIX_GUIDES, fixGuideSlug, fixGuidePath,
  type FixGuideLang,
} from '../../src/lib/fix-guide-url'
import { GUID_COPY } from './guid-page-copy'
import { validatorPath, solibriPath, toolLandings } from '../../src/lib/localized-landings'
import { pricingPath } from '../../src/lib/pricing/pricing-paths'
import { withRights } from './image-metadata'

const SITE = (process.env.VITE_SITE_URL || 'https://www.ifcvieweronline.eu').replace(/\/$/, '')

// ── PostHog analytics snippet for static pages ────────────────────────────────
// Read at build time from the same env vars used by the SPA. If no key is set
// (local dev, CI without secrets) the snippet is omitted — pages still work.
// Uses persistence:'memory' so no cookies are written on content-only pages,
// keeping this GDPR-safe without a consent banner.
const _PH_KEY  = process.env.VITE_POSTHOG_KEY  ?? ''
const _PH_HOST = process.env.VITE_POSTHOG_HOST ?? 'https://eu.i.posthog.com'

const POSTHOG_SNIPPET = _PH_KEY
  ? `<script>
!function(t,e){var o,n,p,r;e.__SV||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]);t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.",".")+ "/static/array.js",(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],u.toString=function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e},u.people.toString=function(){return u.toString(1)+" (stub)"},o="capture identify alias people.set people.set_once set_config register register_once unregister opt_out_capturing has_opted_out_capturing opt_in_capturing reset isFeatureEnabled onFeatureFlags getFeatureFlag getFeatureFlagPayload reloadFeatureFlags group updateEarlyAccessFeatureEnrollment getEarlyAccessFeatures getActiveMatchingSurveys getSurveys getNextSurveyStep onSessionId setPersonProperties".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);
if(!/^(localhost|127\\.0\\.0\\.1|\\[::1\\]|0\\.0\\.0\\.0|.*\\.localhost|.*\\.local)$/i.test(location.hostname)&&!/^https?:\\/\\/(localhost|127\\.0\\.0\\.1|\\[::1\\])[:/]/i.test(document.referrer))posthog.init('${_PH_KEY}',{api_host:'${_PH_HOST}',capture_pageview:true,autocapture:false,persistence:'memory'})
</script>`
  : ''

/**
 * Languages to emit, and where each one's pages live. EN is canonical at root;
 * others get a /<lang>/ prefix. Shared with the app — the ValidationPanel links
 * to these pages and must agree about which ones exist. See fix-guide-url.ts.
 */
const LANGS = FIX_GUIDE_LANGS
type Lang = FixGuideLang
const LANG_PATH = FIX_GUIDE_LANG_PATH

/**
 * Which of those languages we ask Google to index.
 *
 * Every language is still generated and still reachable from the visible
 * language switcher — a Japanese coordinator who lands here gets Japanese. But
 * 42 rules x 10 languages is 420 near-identical templated pages, and Search
 * Console answered that with "Crawled - currently not indexed" across the
 * board: the same template, translated, does not earn 420 index slots.
 *
 * So we concentrate the crawl budget on the six languages whose BIM market we
 * actually sell into, and the other four are emitted `noindex, follow` — they
 * still pass link equity through, they just stop competing with their own
 * siblings for indexation. The `follow` half matters: their internal links
 * still count.
 *
 * A noindex page must NOT appear in an hreflang cluster or in the sitemap
 * (Google discards a cluster whose members it will not index), so this set
 * drives `altLinks`, `catAltLinks` and `sitemapEntries` too — not just the tag.
 *
 * To index a language again, add it back here. Nothing else needs to change.
 */
const INDEXED_LANGS = new Set<Lang>(['en', 'es', 'de', 'fr', 'it', 'pt'])
const indexedLangs = (): Lang[] => LANGS.filter((l) => INDEXED_LANGS.has(l))

/**
 * Where the app shell lives per language. Every language now has its own home:
 * EN at the root, ES as the hand-authored static landing in public/es/, and the
 * remaining eight generated by scripts/seo/generate-lang-shells.ts.
 *
 * This used to point every language except EN and ES at the root, because no
 * /de/, /fr/, … shell existed and the links would have 404-ed. That meant all
 * ~460 localized fix pages sent readers and crawlers to the ENGLISH home,
 * draining link equity out of each language's silo and into the root. Now that
 * the shells exist, each language keeps its own.
 */
const APP_HOME: Record<Lang, string> = { ...LANG_PATH }

/**
 * Languages with a localised OG image present in the build output. Populated by
 * generateFixPages() (checks the file actually exists in dist) so a missing
 * og-image-<lang>.png degrades gracefully to the generic image instead of
 * emitting a broken social-share URL.
 */
const OG_AVAILABLE = new Set<Lang>()

/** Localised OG/Twitter share image with a safe fallback to the generic one. */
function ogImage(lang: Lang): string {
  return OG_AVAILABLE.has(lang) ? `${SITE}/og-image-${lang}.png` : `${SITE}/og-image.png`
}

/**
 * Languages × categories for which a localised fix-cover image was generated
 * and is present in dist (checked at build time). Keys are "lang/cat".
 */
const FIX_COVER_AVAILABLE = new Set<string>()

/**
 * Category-specific OG image for fix pages. Prefers the localised cover
 * (`fix/covers/<lang>/<cat>.png`), then the EN cover, then the generic image.
 */
function fixCoverUrl(lang: Lang, cat: string): string {
  const key = `${lang}/${cat}`
  if (FIX_COVER_AVAILABLE.has(key))     return `${SITE}/fix/covers/${lang}/${cat}.png`
  if (FIX_COVER_AVAILABLE.has(`en/${cat}`)) return `${SITE}/fix/covers/en/${cat}.png`
  return ogImage(lang)
}

/** Browser theme color (matches the app shell) + inline SVG favicon. */
const THEME_COLOR = '#100F0C'
// Rules already covered by a richer, hand-authored page — skip them here so we
// don't publish a thinner competing page. Shared with the app, which links to
// the hand-authored page for exactly these rules.
const SKIP = new Set(Object.keys(HANDWRITTEN_FIX_GUIDES))

/** The GUID rules' guide, after the language prefix. Its words: guid-page-copy.ts. */
const GUID_PAGE = HANDWRITTEN_FIX_GUIDES.RULE_DUPLICATE_GUID

const TOOL_LABEL: Record<AuthoringTool, string> = {
  revit: 'Revit', archicad: 'ArchiCAD', tekla: 'Tekla', allplan: 'Allplan', civil3d: 'Civil 3D',
}

// ── Hand-authored UI chrome (everything that isn't corpus content) ─────────────

/**
 * Google renders roughly 60 characters of a <title> and drops the rest.
 *
 * That made a fixed boilerplate tail actively harmful: it was always the part
 * cut, and cutting it took the end of the useful half with it. Measured on the
 * live site before this changed, 279 of 306 fix pages were over 60, median 77,
 * worst 104 — a French page whose tail alone was 56 characters.
 *
 * So the tail is optional. A page with a short rule name keeps the hook that
 * earns the click; a page with a long one spends every character on the words
 * the searcher actually typed. Neither is truncated.
 */
export const TITLE_BUDGET = 60

export function composeTitle(core: string, suffix: string): string {
  return core.length + suffix.length <= TITLE_BUDGET ? core + suffix : core
}

interface UI {
  htmlLang: string
  ogLocale: string
  navOpen: string
  home: string
  checks: string
  autoFixBadge: string
  // hero
  h1Pre: string; h1Post: string
  heroCta: string; heroNote: string
  // section: what it means
  whatLabel: string; whatTitle: (l: string) => string
  // section: the fix
  fixLabel: string; fixTitle: (l: string) => string; fixSub: string
  thTool: string; thFix: string
  // meta cards
  mCategory: string; mStandard: string; mSeverity: string; mAutofix: string
  autofixOne: string; autofixManual: string
  // section: how it works
  howLabel: string; howTitle: string; howSub: string
  // related
  relatedLabel: string; relatedTitle: (cat: string) => string
  // bottom cta
  ctaTitle: string; ctaBody: (l: string) => string; ctaBtn: string
  // head
  /**
   * The core of the <title>: the part a searcher actually typed.
   *
   * Short and keyword-first, because Google renders about 60 characters and
   * drops the rest. The old templates carried a boilerplate tail — "— Free
   * Online Validator", and in French a 56-character one — so the tail was the
   * first thing cut, and it took the useful half of the title with it.
   * Measured across the live site: 279 of 306 fix pages were over 60, median
   * 77, worst 104.
   */
  pageTitle: (l: string) => string
  /** Appended only when the whole title still fits in 60. See composeTitle. */
  titleSuffix: string
  ogTitle: (l: string) => string
  keywords: (l: string, cat: string) => string
  // footer
  fAllChecks: string; fValidator: string; fGuids: string; fSolibri: string
  footerCopy: string
  // generic how-to steps
  sOpenName: string; sOpenText: string
  sValidateName: string; sValidateText: (l: string, rid: string) => string
  sFixIn: (tool: string) => string
  sAutoName: string; sAutoText: string
  sRevalName: string; sRevalText: string
  // hub
  /** Core of the hub <title>; the count tail is appended when it fits. */
  hubTitle: string
  hubTitleSuffix: string; hubMeta: string; hubBadge: (n: number) => string
  hubH1Pre: string; hubH1Accent: string; hubHeroDesc: string
  hubCta: string; hubNote: string
  /** Link to the blog's model-checker pillar, and to the pricing page. */
  hubGuide: string; hubPlans: string
  /** Links to the page that owns "IFC model validation" (the validator landing) and to the checker comparison. */
  hubValidate: string; hubCompare: string
  /** The table of categories above the list of checks. */
  hubSumTitle: string; hubSumSub: string; thChecks: string; thExamples: string
  /** The capture of a validation result. */
  hubImgAlt: string; hubImgCap: string
  hubRefLabel: string; hubRefTitle: string; hubRefSubPre: string; hubRefLink: string; hubRefSubPost: string
  hubCtaTitle: string; hubCtaBody: string; hubCtaBtn: string
  // category page (everything else is reused from the hub strings above)
  /** Core of a category index <title>; the count is appended when it fits. */
  catTitle: (cat: string, n: number) => string
  /** The count tail — a number in a title earns clicks, when it is visible. */
  catTitleSuffix: (n: number) => string
  catMeta: (cat: string, n: number) => string
}

export const UIS: Record<Lang, UI> = {
  en: {
    htmlLang: 'en', ogLocale: 'en_US',
    navOpen: 'Open tool →', home: 'Home', checks: 'IFC checks', autoFixBadge: 'Auto-fixable',
    h1Pre: 'How to fix', h1Post: 'in IFC files',
    heroCta: 'Check your IFC file — free',
    heroNote: `No account · No upload · Runs in your browser · ${RULE_COUNT} validation checks`,
    whatLabel: 'What it means', whatTitle: (l) => `The ${l} check`,
    fixLabel: 'The fix', fixTitle: (l) => `How to fix ${l} in your authoring tool`,
    fixSub: 'Concrete, tool-specific steps. The check itself is schema-agnostic and works for IFC2x3, IFC4, IFC4x1 and IFC4x3.',
    thTool: 'Authoring tool', thFix: 'How to fix',
    mCategory: 'Category', mStandard: 'Standard', mSeverity: 'Severity', mAutofix: 'Auto-fix',
    autofixOne: 'One-click', autofixManual: 'In authoring tool',
    howLabel: 'How it works', howTitle: 'Find and fix it in the browser',
    howSub: 'The whole flow runs client-side — your IFC file never leaves your machine.',
    relatedLabel: 'Related checks', relatedTitle: (c) => `Other ${c} checks`,
    ctaTitle: 'Check your whole model, not just one rule.',
    ctaBody: (l) => `${l} is 1 of ${RULE_COUNT} checks. Run the full IFC Health Score to see every issue and a single 0–100 number — free, no account, no upload.`,
    ctaBtn: 'Run the free Health Score →',
    pageTitle: (l) => `How to Fix ${l} in IFC`,
    titleSuffix: ' — Free Validator',
    ogTitle: (l) => `How to Fix ${l} in IFC Files`,
    keywords: (l, c) => `fix ${l} IFC, IFC ${l} error, IFC validation ${c}, how to fix IFC ${l}, Revit IFC ${l}, ArchiCAD IFC ${l}`,
    fAllChecks: 'All IFC checks', fValidator: 'IFC Validator', fGuids: 'Fix duplicate GUIDs', fSolibri: 'Solibri Alternative',
    footerCopy: 'IFC Viewer Online © 2026 · Free · Open source · MIT license',
    sOpenName: 'Open your IFC file',
    sOpenText: 'Open IFC Viewer Online and drag & drop your IFC file. It is parsed locally in your browser via WebAssembly — nothing is uploaded.',
    sValidateName: 'Run the Health Score validation',
    sValidateText: (l, rid) => `Run validation. The "${l}" check (${rid}) flags every affected element and pinpoints it in the model tree.`,
    sFixIn: (t) => `Fix in ${t}`,
    sAutoName: 'Apply auto-fix and re-export',
    sAutoText: 'Apply the one-click fix in the validation panel, then export a corrected IFC — generated in a Web Worker, server-free.',
    sRevalName: 'Re-validate',
    sRevalText: 'Re-export from your authoring tool and re-run validation to confirm the issue is resolved and your Health Score improved.',
    hubTitle: `How to Fix IFC Validation Errors`,
    hubTitleSuffix: ` — ${RULE_COUNT} Checks Explained`,
    hubMeta: 'Every IFC validation check with concrete, tool-specific fixes for Revit, ArchiCAD, Tekla and Allplan. Free, in the browser, nothing uploaded.',
    hubBadge: (n) => `Free · No upload · ${n} checks documented`,
    hubH1Pre: 'How to fix', hubH1Accent: 'IFC validation errors',
    hubHeroDesc: 'The errors an IFC model validation reports, one page each: what the check means, why it fails and how to fix it in Revit, ArchiCAD, Tekla and Allplan. Pick an error below, or open the validator and check your own model.',
    hubCta: 'Check your IFC file — free', hubNote: 'No account · No upload · Runs in your browser',
    hubGuide: "Read the IFC model checker guide", hubPlans: "Checking every delivery as a team? See plans",
    hubValidate: 'IFC model validation online', hubCompare: 'IFC model checkers compared',
    hubSumTitle: 'What an IFC validation checks', hubSumSub: 'The checks by category. An error blocks a delivery; warnings and notes lower the Health Score.',
    thChecks: 'Checks', thExamples: 'Examples',
    hubImgAlt: 'IFC validation errors grouped by rule in IFC Viewer Online: each failing rule with its number of elements, next to the 3D model and the Health Score',
    hubImgCap: 'A validation result in the viewer: the failing rules, how many elements each one affects and the Health Score.',
    hubRefLabel: 'Reference', hubRefTitle: 'IFC checks by category',
    hubRefSubPre: 'Also see the dedicated tool for ', hubRefLink: 'fixing duplicate GUIDs', hubRefSubPost: '.',
    hubCtaTitle: 'Get your IFC Health Score.',
    hubCtaBody: `One 0–100 number across all ${RULE_COUNT} checks — free, no account, no upload. See exactly what to fix and how.`,
    hubCtaBtn: 'Run the free Health Score →',
    catTitle: (cat, _n) => `How to Fix ${cat} Issues in IFC`,
    catTitleSuffix: (n) => ` — ${n} Checks`,
    catMeta: (cat, n) => `${n} IFC ${cat} validation checks with concrete fixes for Revit, ArchiCAD, Tekla and Allplan. Free, browser-based, no upload.`,
  },
  es: {
    htmlLang: 'es', ogLocale: 'es_ES',
    navOpen: 'Abrir herramienta →', home: 'Inicio', checks: 'Comprobaciones IFC', autoFixBadge: 'Corrección automática',
    h1Pre: 'Cómo corregir', h1Post: 'en archivos IFC',
    heroCta: 'Analiza tu archivo IFC — gratis',
    heroNote: `Sin cuenta · Sin subida · Se ejecuta en tu navegador · ${RULE_COUNT} comprobaciones`,
    whatLabel: 'Qué significa', whatTitle: (l) => `La comprobación «${l}»`,
    fixLabel: 'La solución', fixTitle: (l) => `Cómo corregir «${l}» en tu herramienta de autoría`,
    fixSub: 'Pasos concretos por herramienta. La comprobación es independiente del esquema y funciona con IFC2x3, IFC4, IFC4x1 e IFC4x3.',
    thTool: 'Herramienta de autoría', thFix: 'Cómo solucionarlo',
    mCategory: 'Categoría', mStandard: 'Estándar', mSeverity: 'Severidad', mAutofix: 'Corrección',
    autofixOne: 'Un clic', autofixManual: 'En la herramienta',
    howLabel: 'Cómo funciona', howTitle: 'Localízalo y corrígelo en el navegador',
    howSub: 'Todo el proceso se ejecuta en tu navegador — tu archivo IFC nunca sale de tu equipo.',
    relatedLabel: 'Comprobaciones relacionadas', relatedTitle: (c) => `Otras comprobaciones de ${c}`,
    ctaTitle: 'Analiza todo tu modelo, no solo una regla.',
    ctaBody: (l) => `«${l}» es 1 de ${RULE_COUNT} comprobaciones. Ejecuta el IFC Health Score completo para ver cada problema y un único número 0–100 — gratis, sin cuenta, sin subida.`,
    ctaBtn: 'Ejecuta el Health Score gratis →',
    pageTitle: (l) => `Cómo corregir ${l} en IFC`,
    titleSuffix: ' — Validador gratis',
    ogTitle: (l) => `Cómo corregir ${l} en archivos IFC`,
    keywords: (l, c) => `corregir ${l} IFC, error IFC ${l}, validación IFC ${c}, cómo arreglar IFC ${l}, Revit IFC ${l}, ArchiCAD IFC ${l}`,
    fAllChecks: 'Todas las comprobaciones', fValidator: 'Validador IFC', fGuids: 'Corregir GUID duplicados', fSolibri: 'Alternativa a Solibri',
    footerCopy: 'IFC Viewer Online © 2026 · Gratis · Open source · Licencia MIT',
    sOpenName: 'Abre tu archivo IFC',
    sOpenText: 'Abre IFC Viewer Online y arrastra tu archivo IFC. Se procesa localmente en tu navegador con WebAssembly — no se sube nada.',
    sValidateName: 'Ejecuta la validación Health Score',
    sValidateText: (l, rid) => `Ejecuta la validación. La comprobación «${l}» (${rid}) marca cada elemento afectado y lo localiza en el árbol del modelo.`,
    sFixIn: (t) => `Corrige en ${t}`,
    sAutoName: 'Aplica la corrección automática y reexporta',
    sAutoText: 'Aplica la corrección de un clic en el panel de validación y exporta un IFC corregido — generado en un Web Worker, sin servidor.',
    sRevalName: 'Vuelve a validar',
    sRevalText: 'Reexporta desde tu herramienta de autoría y vuelve a validar para confirmar que el problema está resuelto y que tu Health Score ha mejorado.',
    hubTitle: `Cómo corregir errores de validación IFC`,
    hubTitleSuffix: ` — ${RULE_COUNT} comprobaciones explicadas`,
    hubMeta: 'Cada comprobación de validación IFC con soluciones concretas para Revit, ArchiCAD, Tekla y Allplan. Gratis, en el navegador, sin subir nada.',
    hubBadge: (n) => `Gratis · Sin subida · ${n} comprobaciones documentadas`,
    hubH1Pre: 'Cómo corregir', hubH1Accent: 'errores de validación IFC',
    hubHeroDesc: 'Los errores que devuelve una validación de modelos IFC, cada uno en su página: qué significa la comprobación, por qué falla y cómo corregirla en Revit, ArchiCAD, Tekla y Allplan. Elige un error abajo o abre el validador y revisa tu modelo.',
    hubCta: 'Analiza tu archivo IFC — gratis', hubNote: 'Sin cuenta · Sin subida · Se ejecuta en tu navegador',
    hubGuide: "Lee la guía del verificador de modelos IFC", hubPlans: "¿Revisáis cada entrega en equipo? Ver planes",
    hubValidate: 'Validación de modelos IFC online', hubCompare: 'Comparativa de verificadores de modelos IFC',
    hubSumTitle: 'Qué comprueba una validación IFC', hubSumSub: 'Las comprobaciones por categoría. Un error bloquea la entrega; los avisos y las notas bajan el Health Score.',
    thChecks: 'Comprobaciones', thExamples: 'Ejemplos',
    hubImgAlt: 'Errores de validación IFC agrupados por regla en IFC Viewer Online: cada regla que falla con su número de elementos, junto al modelo 3D y el Health Score',
    hubImgCap: 'El resultado de una validación en el visor: las reglas que fallan, cuántos elementos afecta cada una y el Health Score.',
    hubRefLabel: 'Referencia', hubRefTitle: 'Comprobaciones IFC por categoría',
    hubRefSubPre: 'Consulta también la herramienta dedicada para ', hubRefLink: 'corregir GUID duplicados', hubRefSubPost: '.',
    hubCtaTitle: 'Obtén tu IFC Health Score.',
    hubCtaBody: `Un único número 0–100 en las ${RULE_COUNT} comprobaciones — gratis, sin cuenta, sin subida. Verás exactamente qué corregir y cómo.`,
    hubCtaBtn: 'Ejecuta el Health Score gratis →',
    catTitle: (cat, _n) => `Cómo corregir problemas de ${cat} en IFC`,
    catTitleSuffix: (n) => ` — ${n} comprobaciones`,
    catMeta: (cat, n) => `${n} comprobaciones de validación IFC de ${cat} con soluciones concretas para Revit, ArchiCAD, Tekla y Allplan. Gratis, en el navegador, sin subida.`,
  },
  de: {
    htmlLang: 'de', ogLocale: 'de_DE',
    navOpen: 'Tool öffnen →', home: 'Start', checks: 'IFC-Prüfungen', autoFixBadge: 'Automatisch behebbar',
    h1Pre: 'So beheben Sie', h1Post: 'in IFC-Dateien',
    heroCta: 'IFC-Datei prüfen — kostenlos',
    heroNote: `Kein Konto · Kein Upload · Läuft im Browser · ${RULE_COUNT} Prüfungen`,
    whatLabel: 'Was es bedeutet', whatTitle: (l) => `Die Prüfung „${l}“`,
    fixLabel: 'Die Lösung', fixTitle: (l) => `So beheben Sie „${l}“ in Ihrer Autorensoftware`,
    fixSub: 'Konkrete, werkzeugspezifische Schritte. Die Prüfung ist schemaunabhängig und funktioniert mit IFC2x3, IFC4, IFC4x1 und IFC4x3.',
    thTool: 'Autorensoftware', thFix: 'So beheben Sie es',
    mCategory: 'Kategorie', mStandard: 'Standard', mSeverity: 'Schweregrad', mAutofix: 'Behebung',
    autofixOne: 'Ein Klick', autofixManual: 'In der Software',
    howLabel: 'So funktioniert es', howTitle: 'Im Browser finden und beheben',
    howSub: 'Der gesamte Ablauf läuft im Browser — Ihre IFC-Datei verlässt nie Ihr Gerät.',
    relatedLabel: 'Verwandte Prüfungen', relatedTitle: (c) => `Weitere Prüfungen: ${c}`,
    ctaTitle: 'Prüfen Sie Ihr gesamtes Modell, nicht nur eine Regel.',
    ctaBody: (l) => `„${l}“ ist 1 von ${RULE_COUNT} Prüfungen. Führen Sie den vollständigen IFC Health Score aus, um jedes Problem und eine einzige Zahl von 0–100 zu sehen — kostenlos, ohne Konto, ohne Upload.`,
    ctaBtn: 'Kostenlosen Health Score starten →',
    pageTitle: (l) => `${l} in IFC beheben`,
    titleSuffix: ' — Gratis-Validator',
    ogTitle: (l) => `So beheben Sie ${l} in IFC-Dateien`,
    keywords: (l, c) => `${l} IFC beheben, IFC ${l} Fehler, IFC-Validierung ${c}, IFC ${l} Revit, IFC ${l} ArchiCAD`,
    fAllChecks: 'Alle IFC-Prüfungen', fValidator: 'IFC-Validator', fGuids: 'Doppelte GUIDs beheben', fSolibri: 'Solibri-Alternative',
    footerCopy: 'IFC Viewer Online © 2026 · Kostenlos · Open Source · MIT-Lizenz',
    sOpenName: 'IFC-Datei öffnen',
    sOpenText: 'Öffnen Sie IFC Viewer Online und ziehen Sie Ihre IFC-Datei hinein. Sie wird lokal im Browser per WebAssembly verarbeitet — nichts wird hochgeladen.',
    sValidateName: 'Health-Score-Validierung ausführen',
    sValidateText: (l, rid) => `Führen Sie die Validierung aus. Die Prüfung „${l}“ (${rid}) markiert jedes betroffene Element und zeigt es im Modellbaum.`,
    sFixIn: (t) => `In ${t} beheben`,
    sAutoName: 'Automatische Behebung anwenden und neu exportieren',
    sAutoText: 'Wenden Sie die Ein-Klick-Behebung im Validierungspanel an und exportieren Sie eine korrigierte IFC — erzeugt in einem Web Worker, ohne Server.',
    sRevalName: 'Erneut validieren',
    sRevalText: 'Exportieren Sie erneut aus Ihrer Autorensoftware und validieren Sie erneut, um zu bestätigen, dass das Problem behoben ist und Ihr Health Score gestiegen ist.',
    hubTitle: `IFC-Validierungsfehler beheben`,
    hubTitleSuffix: ` — ${RULE_COUNT} Prüfungen erklärt`,
    hubMeta: 'Jede IFC-Validierungsprüfung mit konkreten Lösungen für Revit, ArchiCAD, Tekla und Allplan. Kostenlos, im Browser, ohne Upload.',
    hubBadge: (n) => `Kostenlos · Kein Upload · ${n} Prüfungen dokumentiert`,
    hubH1Pre: 'So beheben Sie', hubH1Accent: 'IFC-Validierungsfehler',
    hubHeroDesc: 'Die Fehler, die eine IFC-Modellvalidierung meldet, jeweils auf einer eigenen Seite: was die Prüfung bedeutet, warum sie fehlschlägt und wie Sie sie in Revit, ArchiCAD, Tekla und Allplan beheben. Wählen Sie unten einen Fehler oder öffnen Sie den Validator und prüfen Sie Ihr Modell.',
    hubCta: 'IFC-Datei prüfen — kostenlos', hubNote: 'Kein Konto · Kein Upload · Läuft im Browser',
    hubGuide: "Zum Leitfaden IFC-Modellprüfung", hubPlans: "Prüfen Sie jede Lieferung im Team? Zu den Tarifen",
    hubValidate: 'IFC-Modellvalidierung online', hubCompare: 'IFC-Modellprüfer im Vergleich',
    hubSumTitle: 'Was eine IFC-Validierung prüft', hubSumSub: 'Die Prüfungen nach Kategorie. Ein Fehler blockiert die Lieferung; Warnungen und Hinweise senken den Health Score.',
    thChecks: 'Prüfungen', thExamples: 'Beispiele',
    hubImgAlt: 'IFC-Validierungsfehler nach Regel gruppiert in IFC Viewer Online: jede verletzte Regel mit der Zahl der betroffenen Elemente, neben dem 3D-Modell und dem Health Score',
    hubImgCap: 'Ein Validierungsergebnis im Viewer: die verletzten Regeln, die Zahl der betroffenen Elemente und der Health Score.',
    hubRefLabel: 'Referenz', hubRefTitle: 'IFC-Prüfungen nach Kategorie',
    hubRefSubPre: 'Siehe auch das spezielle Tool zum ', hubRefLink: 'Beheben doppelter GUIDs', hubRefSubPost: '.',
    hubCtaTitle: 'Holen Sie sich Ihren IFC Health Score.',
    hubCtaBody: `Eine Zahl von 0–100 über alle ${RULE_COUNT} Prüfungen — kostenlos, ohne Konto, ohne Upload. Sehen Sie genau, was und wie zu beheben ist.`,
    hubCtaBtn: 'Kostenlosen Health Score starten →',
    catTitle: (cat, _n) => `${cat}-Probleme in IFC beheben`,
    catTitleSuffix: (n) => ` — ${n} Prüfungen`,
    catMeta: (cat, n) => `${n} IFC-Validierungsprüfungen der Kategorie ${cat} mit konkreten Lösungen für Revit, ArchiCAD, Tekla und Allplan. Kostenlos, im Browser, ohne Upload.`,
  },
  fr: {
    htmlLang: 'fr', ogLocale: 'fr_FR',
    navOpen: 'Ouvrir l’outil →', home: 'Accueil', checks: 'Vérifications IFC', autoFixBadge: 'Correction automatique',
    h1Pre: 'Comment corriger', h1Post: 'dans les fichiers IFC',
    heroCta: 'Vérifiez votre fichier IFC — gratuit',
    heroNote: `Sans compte · Sans téléversement · Dans le navigateur · ${RULE_COUNT} vérifications`,
    whatLabel: 'Ce que cela signifie', whatTitle: (l) => `La vérification « ${l} »`,
    fixLabel: 'La solution', fixTitle: (l) => `Comment corriger « ${l} » dans votre logiciel de conception`,
    fixSub: 'Étapes concrètes par logiciel. La vérification est indépendante du schéma et fonctionne avec IFC2x3, IFC4, IFC4x1 et IFC4x3.',
    thTool: 'Logiciel de conception', thFix: 'Comment corriger',
    mCategory: 'Catégorie', mStandard: 'Norme', mSeverity: 'Gravité', mAutofix: 'Correction',
    autofixOne: 'En un clic', autofixManual: 'Dans le logiciel',
    howLabel: 'Comment ça marche', howTitle: 'Localisez et corrigez dans le navigateur',
    howSub: 'Tout le processus s’exécute dans votre navigateur — votre fichier IFC ne quitte jamais votre machine.',
    relatedLabel: 'Vérifications liées', relatedTitle: (c) => `Autres vérifications : ${c}`,
    ctaTitle: 'Vérifiez tout votre modèle, pas seulement une règle.',
    ctaBody: (l) => `« ${l} » est 1 des ${RULE_COUNT} vérifications. Lancez le IFC Health Score complet pour voir chaque problème et un seul score de 0 à 100 — gratuit, sans compte, sans téléversement.`,
    ctaBtn: 'Lancer le Health Score gratuit →',
    pageTitle: (l) => `Corriger ${l} dans IFC`,
    titleSuffix: ' — Validateur gratuit',
    ogTitle: (l) => `Comment corriger ${l} dans les fichiers IFC`,
    keywords: (l, c) => `corriger ${l} IFC, erreur IFC ${l}, validation IFC ${c}, comment corriger IFC ${l}, Revit IFC ${l}, ArchiCAD IFC ${l}`,
    fAllChecks: 'Toutes les vérifications', fValidator: 'Validateur IFC', fGuids: 'Corriger les GUID en double', fSolibri: 'Alternative à Solibri',
    footerCopy: 'IFC Viewer Online © 2026 · Gratuit · Open source · Licence MIT',
    sOpenName: 'Ouvrez votre fichier IFC',
    sOpenText: 'Ouvrez IFC Viewer Online et glissez-déposez votre fichier IFC. Il est analysé localement dans votre navigateur via WebAssembly — rien n’est téléversé.',
    sValidateName: 'Lancez la validation Health Score',
    sValidateText: (l, rid) => `Lancez la validation. La vérification « ${l} » (${rid}) signale chaque élément concerné et le localise dans l’arborescence du modèle.`,
    sFixIn: (t) => `Corriger dans ${t}`,
    sAutoName: 'Appliquez la correction automatique et réexportez',
    sAutoText: 'Appliquez la correction en un clic dans le panneau de validation, puis exportez un IFC corrigé — généré dans un Web Worker, sans serveur.',
    sRevalName: 'Revalidez',
    sRevalText: 'Réexportez depuis votre logiciel de conception et relancez la validation pour confirmer que le problème est résolu et que votre Health Score a progressé.',
    hubTitle: `Comment corriger les erreurs de validation IFC`,
    hubTitleSuffix: ` — ${RULE_COUNT} vérifications expliquées`,
    hubMeta: 'Chaque vérification de validation IFC avec des corrections concrètes pour Revit, ArchiCAD, Tekla et Allplan. Gratuit, sans téléversement.',
    hubBadge: (n) => `Gratuit · Sans téléversement · ${n} vérifications documentées`,
    hubH1Pre: 'Comment corriger', hubH1Accent: 'les erreurs de validation IFC',
    hubHeroDesc: 'Les erreurs que signale une validation de maquette IFC, chacune sur sa page : ce que signifie la vérification, pourquoi elle échoue et comment la corriger dans Revit, ArchiCAD, Tekla et Allplan. Choisissez une erreur ci-dessous ou ouvrez le validateur et contrôlez votre maquette.',
    hubCta: 'Vérifiez votre fichier IFC — gratuit', hubNote: 'Sans compte · Sans téléversement · Dans le navigateur',
    hubGuide: "Lire le guide du vérificateur de modèles IFC", hubPlans: "Vous contrôlez chaque livrable en équipe ? Voir les offres",
    hubValidate: 'Validation de maquettes IFC en ligne', hubCompare: 'Comparatif des vérificateurs de maquettes IFC',
    hubSumTitle: 'Ce que vérifie une validation IFC', hubSumSub: 'Les vérifications par catégorie. Une erreur bloque la livraison ; les avertissements et les notes font baisser le Health Score.',
    thChecks: 'Vérifications', thExamples: 'Exemples',
    hubImgAlt: 'Erreurs de validation IFC regroupées par règle dans IFC Viewer Online : chaque règle en échec avec son nombre d’éléments, à côté de la maquette 3D et du Health Score',
    hubImgCap: 'Le résultat d’une validation dans la visionneuse : les règles en échec, le nombre d’éléments concernés et le Health Score.',
    hubRefLabel: 'Référence', hubRefTitle: 'Vérifications IFC par catégorie',
    hubRefSubPre: 'Voir aussi l’outil dédié pour ', hubRefLink: 'corriger les GUID en double', hubRefSubPost: '.',
    hubCtaTitle: 'Obtenez votre IFC Health Score.',
    hubCtaBody: `Un seul score de 0 à 100 sur les ${RULE_COUNT} vérifications — gratuit, sans compte, sans téléversement. Voyez exactement quoi corriger et comment.`,
    hubCtaBtn: 'Lancer le Health Score gratuit →',
    catTitle: (cat, _n) => `Corriger les problèmes de ${cat} dans IFC`,
    catTitleSuffix: (n) => ` — ${n} vérifications`,
    catMeta: (cat, n) => `${n} vérifications de validation IFC de ${cat} avec des corrections concrètes pour Revit, ArchiCAD, Tekla et Allplan. Gratuit, dans le navigateur, sans téléversement.`,
  },
  pt: {
    htmlLang: 'pt', ogLocale: 'pt_PT',
    navOpen: 'Abrir ferramenta →', home: 'Início', checks: 'Verificações IFC', autoFixBadge: 'Correção automática',
    h1Pre: 'Como corrigir', h1Post: 'em ficheiros IFC',
    heroCta: 'Verifique o seu ficheiro IFC — grátis',
    heroNote: `Sem conta · Sem upload · Funciona no navegador · ${RULE_COUNT} verificações`,
    whatLabel: 'O que significa', whatTitle: (l) => `A verificação «${l}»`,
    fixLabel: 'A solução', fixTitle: (l) => `Como corrigir «${l}» na sua ferramenta de autoria`,
    fixSub: 'Passos concretos por ferramenta. A verificação é independente do esquema e funciona com IFC2x3, IFC4, IFC4x1 e IFC4x3.',
    thTool: 'Ferramenta de autoria', thFix: 'Como corrigir',
    mCategory: 'Categoria', mStandard: 'Norma', mSeverity: 'Gravidade', mAutofix: 'Correção',
    autofixOne: 'Um clique', autofixManual: 'Na ferramenta',
    howLabel: 'Como funciona', howTitle: 'Localize e corrija no navegador',
    howSub: 'Todo o processo é executado no seu navegador — o seu ficheiro IFC nunca sai do seu dispositivo.',
    relatedLabel: 'Verificações relacionadas', relatedTitle: (c) => `Outras verificações: ${c}`,
    ctaTitle: 'Verifique todo o seu modelo, não apenas uma regra.',
    ctaBody: (l) => `«${l}» é 1 de ${RULE_COUNT} verificações. Execute o IFC Health Score completo para ver cada problema e um único número de 0 a 100 — grátis, sem conta, sem upload.`,
    ctaBtn: 'Executar o Health Score grátis →',
    pageTitle: (l) => `Como corrigir ${l} em IFC`,
    titleSuffix: ' — Validador grátis',
    ogTitle: (l) => `Como corrigir ${l} em ficheiros IFC`,
    keywords: (l, c) => `corrigir ${l} IFC, erro IFC ${l}, validação IFC ${c}, como corrigir IFC ${l}, Revit IFC ${l}, ArchiCAD IFC ${l}`,
    fAllChecks: 'Todas as verificações', fValidator: 'Validador IFC', fGuids: 'Corrigir GUIDs duplicados', fSolibri: 'Alternativa ao Solibri',
    footerCopy: 'IFC Viewer Online © 2026 · Grátis · Open source · Licença MIT',
    sOpenName: 'Abra o seu ficheiro IFC',
    sOpenText: 'Abra o IFC Viewer Online e arraste o seu ficheiro IFC. É processado localmente no seu navegador via WebAssembly — nada é enviado.',
    sValidateName: 'Execute a validação Health Score',
    sValidateText: (l, rid) => `Execute a validação. A verificação «${l}» (${rid}) assinala cada elemento afetado e localiza-o na árvore do modelo.`,
    sFixIn: (t) => `Corrigir no ${t}`,
    sAutoName: 'Aplique a correção automática e reexporte',
    sAutoText: 'Aplique a correção de um clique no painel de validação e exporte um IFC corrigido — gerado num Web Worker, sem servidor.',
    sRevalName: 'Revalide',
    sRevalText: 'Reexporte da sua ferramenta de autoria e execute novamente a validação para confirmar que o problema está resolvido e que o seu Health Score melhorou.',
    hubTitle: `Como corrigir erros de validação IFC`,
    hubTitleSuffix: ` — ${RULE_COUNT} verificações explicadas`,
    hubMeta: 'Cada verificação de validação IFC com soluções concretas para Revit, ArchiCAD, Tekla e Allplan. Grátis, no navegador, sem upload.',
    hubBadge: (n) => `Grátis · Sem upload · ${n} verificações documentadas`,
    hubH1Pre: 'Como corrigir', hubH1Accent: 'erros de validação IFC',
    hubHeroDesc: 'Os erros que uma validação de modelos IFC aponta, cada um na sua página: o que a verificação significa, por que falha e como corrigir no Revit, ArchiCAD, Tekla e Allplan. Escolha um erro abaixo ou abra o validador e verifique o seu modelo.',
    hubCta: 'Verifique o seu ficheiro IFC — grátis', hubNote: 'Sem conta · Sem upload · Funciona no navegador',
    hubGuide: "Ler o guia do verificador de modelos IFC", hubPlans: "Verificam cada entrega em equipa? Ver planos",
    hubValidate: 'Validação de modelos IFC online', hubCompare: 'Comparativo de verificadores de modelos IFC',
    hubSumTitle: 'O que uma validação IFC verifica', hubSumSub: 'As verificações por categoria. Um erro bloqueia a entrega; avisos e notas baixam o Health Score.',
    thChecks: 'Verificações', thExamples: 'Exemplos',
    hubImgAlt: 'Erros de validação IFC agrupados por regra no IFC Viewer Online: cada regra que falha com o número de elementos, ao lado do modelo 3D e do Health Score',
    hubImgCap: 'O resultado de uma validação no visualizador: as regras que falham, quantos elementos cada uma afeta e o Health Score.',
    hubRefLabel: 'Referência', hubRefTitle: 'Verificações IFC por categoria',
    hubRefSubPre: 'Veja também a ferramenta dedicada para ', hubRefLink: 'corrigir GUIDs duplicados', hubRefSubPost: '.',
    hubCtaTitle: 'Obtenha o seu IFC Health Score.',
    hubCtaBody: `Um único número de 0 a 100 nas ${RULE_COUNT} verificações — grátis, sem conta, sem upload. Veja exatamente o que corrigir e como.`,
    hubCtaBtn: 'Executar o Health Score grátis →',
    catTitle: (cat, _n) => `Como corrigir problemas de ${cat} em IFC`,
    catTitleSuffix: (n) => ` — ${n} verificações`,
    catMeta: (cat, n) => `${n} verificações de validação IFC de ${cat} com soluções concretas para Revit, ArchiCAD, Tekla e Allplan. Grátis, no navegador, sem upload.`,
  },
  it: {
    htmlLang: 'it', ogLocale: 'it_IT',
    navOpen: 'Apri lo strumento →', home: 'Home', checks: 'Controlli IFC', autoFixBadge: 'Correzione automatica',
    h1Pre: 'Come correggere', h1Post: 'nei file IFC',
    heroCta: 'Controlla il tuo file IFC — gratis',
    heroNote: `Senza account · Senza caricamento · Funziona nel browser · ${RULE_COUNT} controlli`,
    whatLabel: 'Cosa significa', whatTitle: (l) => `Il controllo «${l}»`,
    fixLabel: 'La soluzione', fixTitle: (l) => `Come correggere «${l}» nel tuo software di authoring`,
    fixSub: 'Passaggi concreti per software. Il controllo è indipendente dallo schema e funziona con IFC2x3, IFC4, IFC4x1 e IFC4x3.',
    thTool: 'Software di authoring', thFix: 'Come correggere',
    mCategory: 'Categoria', mStandard: 'Standard', mSeverity: 'Gravità', mAutofix: 'Correzione',
    autofixOne: 'Un clic', autofixManual: 'Nel software',
    howLabel: 'Come funziona', howTitle: 'Trova e correggi nel browser',
    howSub: 'L’intero processo viene eseguito nel browser — il tuo file IFC non lascia mai il tuo dispositivo.',
    relatedLabel: 'Controlli correlati', relatedTitle: (c) => `Altri controlli: ${c}`,
    ctaTitle: 'Controlla l’intero modello, non solo una regola.',
    ctaBody: (l) => `«${l}» è 1 di ${RULE_COUNT} controlli. Esegui l’IFC Health Score completo per vedere ogni problema e un unico punteggio da 0 a 100 — gratis, senza account, senza caricamento.`,
    ctaBtn: 'Esegui l’Health Score gratis →',
    pageTitle: (l) => `Come correggere ${l} in IFC`,
    titleSuffix: ' — Validatore gratuito',
    ogTitle: (l) => `Come correggere ${l} nei file IFC`,
    keywords: (l, c) => `correggere ${l} IFC, errore IFC ${l}, validazione IFC ${c}, come correggere IFC ${l}, Revit IFC ${l}, ArchiCAD IFC ${l}`,
    fAllChecks: 'Tutti i controlli', fValidator: 'Validatore IFC', fGuids: 'Correggi GUID duplicati', fSolibri: 'Alternativa a Solibri',
    footerCopy: 'IFC Viewer Online © 2026 · Gratis · Open source · Licenza MIT',
    sOpenName: 'Apri il tuo file IFC',
    sOpenText: 'Apri IFC Viewer Online e trascina il tuo file IFC. Viene elaborato localmente nel browser tramite WebAssembly — nulla viene caricato.',
    sValidateName: 'Esegui la validazione Health Score',
    sValidateText: (l, rid) => `Esegui la validazione. Il controllo «${l}» (${rid}) segnala ogni elemento interessato e lo individua nell’albero del modello.`,
    sFixIn: (t) => `Correggi in ${t}`,
    sAutoName: 'Applica la correzione automatica e riesporta',
    sAutoText: 'Applica la correzione con un clic nel pannello di validazione, poi esporta un IFC corretto — generato in un Web Worker, senza server.',
    sRevalName: 'Rivalida',
    sRevalText: 'Riesporta dal tuo software di authoring ed esegui nuovamente la validazione per confermare che il problema è risolto e che il tuo Health Score è migliorato.',
    hubTitle: `Come correggere gli errori di validazione IFC`,
    hubTitleSuffix: ` — ${RULE_COUNT} controlli spiegati`,
    hubMeta: 'Ogni controllo di validazione IFC con correzioni concrete per Revit, ArchiCAD, Tekla e Allplan. Gratis, nel browser, senza caricamento.',
    hubBadge: (n) => `Gratis · Senza caricamento · ${n} controlli documentati`,
    hubH1Pre: 'Come correggere', hubH1Accent: 'gli errori di validazione IFC',
    hubHeroDesc: 'Gli errori segnalati da una validazione di modelli IFC, ognuno nella sua pagina: che cosa significa il controllo, perché fallisce e come correggerlo in Revit, ArchiCAD, Tekla e Allplan. Scegli un errore qui sotto o apri il validatore e controlla il tuo modello.',
    hubCta: 'Controlla il tuo file IFC — gratis', hubNote: 'Senza account · Senza caricamento · Funziona nel browser',
    hubGuide: "Leggi la guida al checker di modelli IFC", hubPlans: "Controllate ogni consegna in team? Vedi i piani",
    hubValidate: 'Validazione di modelli IFC online', hubCompare: 'Confronto tra model checker IFC',
    hubSumTitle: 'Che cosa controlla una validazione IFC', hubSumSub: 'I controlli per categoria. Un errore blocca la consegna; avvisi e note abbassano l’Health Score.',
    thChecks: 'Controlli', thExamples: 'Esempi',
    hubImgAlt: 'Errori di validazione IFC raggruppati per regola in IFC Viewer Online: ogni regola non superata con il numero di elementi, accanto al modello 3D e all’Health Score',
    hubImgCap: 'Il risultato di una validazione nel visualizzatore: le regole non superate, quanti elementi riguarda ciascuna e l’Health Score.',
    hubRefLabel: 'Riferimento', hubRefTitle: 'Controlli IFC per categoria',
    hubRefSubPre: 'Vedi anche lo strumento dedicato per ', hubRefLink: 'correggere i GUID duplicati', hubRefSubPost: '.',
    hubCtaTitle: 'Ottieni il tuo IFC Health Score.',
    hubCtaBody: `Un unico punteggio da 0 a 100 su tutti i ${RULE_COUNT} controlli — gratis, senza account, senza caricamento. Vedi esattamente cosa correggere e come.`,
    hubCtaBtn: 'Esegui l’Health Score gratis →',
    catTitle: (cat, _n) => `Come correggere i problemi di ${cat} in IFC`,
    catTitleSuffix: (n) => ` — ${n} controlli`,
    catMeta: (cat, n) => `${n} controlli di validazione IFC di ${cat} con correzioni concrete per Revit, ArchiCAD, Tekla e Allplan. Gratis, nel browser, senza caricamento.`,
  },
  ca: {
    htmlLang: 'ca', ogLocale: 'ca_ES',
    navOpen: 'Obrir l’eina →', home: 'Inici', checks: 'Comprovacions IFC', autoFixBadge: 'Correcció automàtica',
    h1Pre: 'Com corregir', h1Post: 'en fitxers IFC',
    heroCta: 'Analitza el teu fitxer IFC — gratis',
    heroNote: `Sense compte · Sense pujada · S’executa al navegador · ${RULE_COUNT} comprovacions`,
    whatLabel: 'Què significa', whatTitle: (l) => `La comprovació «${l}»`,
    fixLabel: 'La solució', fixTitle: (l) => `Com corregir «${l}» a la teva eina d’autoria`,
    fixSub: 'Passos concrets per eina. La comprovació és independent de l’esquema i funciona amb IFC2x3, IFC4, IFC4x1 i IFC4x3.',
    thTool: 'Eina d’autoria', thFix: 'Com solucionar-ho',
    mCategory: 'Categoria', mStandard: 'Estàndard', mSeverity: 'Gravetat', mAutofix: 'Correcció',
    autofixOne: 'Un clic', autofixManual: 'A l’eina',
    howLabel: 'Com funciona', howTitle: 'Localitza-ho i corregeix-ho al navegador',
    howSub: 'Tot el procés s’executa al navegador — el teu fitxer IFC mai no surt del teu equip.',
    relatedLabel: 'Comprovacions relacionades', relatedTitle: (c) => `Altres comprovacions de ${c}`,
    ctaTitle: 'Analitza tot el model, no només una regla.',
    ctaBody: (l) => `«${l}» és 1 de ${RULE_COUNT} comprovacions. Executa l’IFC Health Score complet per veure cada problema i un únic número 0–100 — gratis, sense compte, sense pujada.`,
    ctaBtn: 'Executa el Health Score gratis →',
    pageTitle: (l) => `Com corregir ${l} en IFC`,
    titleSuffix: ' — Validador gratis',
    ogTitle: (l) => `Com corregir ${l} en fitxers IFC`,
    keywords: (l, c) => `corregir ${l} IFC, error IFC ${l}, validació IFC ${c}, com arreglar IFC ${l}, Revit IFC ${l}, ArchiCAD IFC ${l}`,
    fAllChecks: 'Totes les comprovacions', fValidator: 'Validador IFC', fGuids: 'Corregir GUID duplicats', fSolibri: 'Alternativa a Solibri',
    footerCopy: 'IFC Viewer Online © 2026 · Gratis · Codi obert · Llicència MIT',
    sOpenName: 'Obre el teu fitxer IFC',
    sOpenText: 'Obre IFC Viewer Online i arrossega el teu fitxer IFC. Es processa localment al navegador amb WebAssembly — no es puja res.',
    sValidateName: 'Executa la validació Health Score',
    sValidateText: (l, rid) => `Executa la validació. La comprovació «${l}» (${rid}) marca cada element afectat i el localitza a l’arbre del model.`,
    sFixIn: (t) => `Corregeix a ${t}`,
    sAutoName: 'Aplica la correcció automàtica i reexporta',
    sAutoText: 'Aplica la correcció d’un clic al panell de validació i exporta un IFC corregit — generat en un Web Worker, sense servidor.',
    sRevalName: 'Torna a validar',
    sRevalText: 'Reexporta des de la teva eina d’autoria i torna a validar per confirmar que el problema està resolt i que el teu Health Score ha millorat.',
    hubTitle: `Com corregir errors de validació IFC`,
    hubTitleSuffix: ` — ${RULE_COUNT} comprovacions explicades`,
    hubMeta: 'Cada comprovació de validació IFC amb solucions concretes per a Revit, ArchiCAD, Tekla i Allplan. Gratis, al navegador, sense pujar res.',
    hubBadge: (n) => `Gratis · Sense pujada · ${n} comprovacions documentades`,
    hubH1Pre: 'Com corregir', hubH1Accent: 'errors de validació IFC',
    hubHeroDesc: 'Els errors que retorna una validació de models IFC, cadascun a la seva pàgina: què significa la comprovació, per què falla i com corregir-la a Revit, ArchiCAD, Tekla i Allplan. Tria un error a sota o obre el validador i revisa el teu model.',
    hubCta: 'Analitza el teu fitxer IFC — gratis', hubNote: 'Sense compte · Sense pujada · S’executa al navegador',
    hubGuide: "Llegeix la guia del verificador de models IFC", hubPlans: "Reviseu cada lliurament en equip? Veure plans",
    hubValidate: 'Validació de models IFC en línia', hubCompare: 'Comparativa de verificadors de models IFC',
    hubSumTitle: 'Què comprova una validació IFC', hubSumSub: 'Les comprovacions per categoria. Un error bloqueja el lliurament; els avisos i les notes abaixen el Health Score.',
    thChecks: 'Comprovacions', thExamples: 'Exemples',
    hubImgAlt: 'Errors de validació IFC agrupats per regla a IFC Viewer Online: cada regla que falla amb el nombre d’elements, al costat del model 3D i el Health Score',
    hubImgCap: 'El resultat d’una validació al visor: les regles que fallen, quants elements afecta cadascuna i el Health Score.',
    hubRefLabel: 'Referència', hubRefTitle: 'Comprovacions IFC per categoria',
    hubRefSubPre: 'Consulta també l’eina dedicada per ', hubRefLink: 'corregir GUID duplicats', hubRefSubPost: '.',
    hubCtaTitle: 'Obtén el teu IFC Health Score.',
    hubCtaBody: `Un únic número 0–100 a les ${RULE_COUNT} comprovacions — gratis, sense compte, sense pujada. Veuràs exactament què corregir i com.`,
    hubCtaBtn: 'Executa el Health Score gratis →',
    catTitle: (cat, _n) => `Com corregir problemes de ${cat} en IFC`,
    catTitleSuffix: (n) => ` — ${n} comprovacions`,
    catMeta: (cat, n) => `${n} comprovacions de validació IFC de ${cat} amb solucions concretes per a Revit, ArchiCAD, Tekla i Allplan. Gratis, al navegador, sense pujada.`,
  },
  zh: {
    htmlLang: 'zh', ogLocale: 'zh_CN',
    navOpen: '打开工具 →', home: '首页', checks: 'IFC 检查', autoFixBadge: '可自动修复',
    h1Pre: '如何修复', h1Post: '（IFC 文件）',
    heroCta: '检查你的 IFC 文件 — 免费',
    heroNote: `无需账户 · 无需上传 · 在浏览器中运行 · ${RULE_COUNT} 项检查`,
    whatLabel: '含义', whatTitle: (l) => `「${l}」检查`,
    fixLabel: '解决方法', fixTitle: (l) => `如何在你的建模软件中修复「${l}」`,
    fixSub: '针对各软件的具体步骤。该检查与模式无关，适用于 IFC2x3、IFC4、IFC4x1 和 IFC4x3。',
    thTool: '建模软件', thFix: '如何修复',
    mCategory: '类别', mStandard: '标准', mSeverity: '严重程度', mAutofix: '修复',
    autofixOne: '一键', autofixManual: '在建模软件中',
    howLabel: '工作原理', howTitle: '在浏览器中查找并修复',
    howSub: '整个流程在浏览器中运行 — 你的 IFC 文件绝不离开你的设备。',
    relatedLabel: '相关检查', relatedTitle: (c) => `其他${c}检查`,
    ctaTitle: '检查整个模型，而不只是一条规则。',
    ctaBody: (l) => `「${l}」是 ${RULE_COUNT} 项检查之一。运行完整的 IFC Health Score，查看每个问题以及一个 0–100 的总分 — 免费、无需账户、无需上传。`,
    ctaBtn: '免费运行 Health Score →',
    pageTitle: (l) => `如何修复 IFC 中的 ${l}`,
    titleSuffix: ' — 免费验证器',
    ogTitle: (l) => `如何修复 IFC 文件中的 ${l}`,
    keywords: (l, c) => `修复 ${l} IFC, IFC ${l} 错误, IFC 验证 ${c}, 如何修复 IFC ${l}, Revit IFC ${l}, ArchiCAD IFC ${l}`,
    fAllChecks: '所有 IFC 检查', fValidator: 'IFC 验证器', fGuids: '修复重复 GUID', fSolibri: 'Solibri 替代方案',
    footerCopy: 'IFC Viewer Online © 2026 · 免费 · 开源 · MIT 许可证',
    sOpenName: '打开你的 IFC 文件',
    sOpenText: '打开 IFC Viewer Online 并拖入你的 IFC 文件。它通过 WebAssembly 在浏览器中本地解析 — 不会上传任何内容。',
    sValidateName: '运行 Health Score 验证',
    sValidateText: (l, rid) => `运行验证。「${l}」检查（${rid}）会标记每个受影响的元素，并在模型树中精确定位。`,
    sFixIn: (t) => `在 ${t} 中修复`,
    sAutoName: '应用自动修复并重新导出',
    sAutoText: '在验证面板中应用一键修复，然后导出修正后的 IFC — 在 Web Worker 中生成，无需服务器。',
    sRevalName: '重新验证',
    sRevalText: '从你的建模软件重新导出并再次运行验证，以确认问题已解决且 Health Score 有所提升。',
    hubTitle: `如何修复 IFC 验证错误`,
    hubTitleSuffix: ` — ${RULE_COUNT} 项检查详解`,
    hubMeta: '浏览每一项 IFC 验证检查，附带针对 Revit、ArchiCAD、Tekla 和 Allplan 的具体修复步骤。免费、基于浏览器、无需上传 — 修复你的 IFC 并提升 Health Score。',
    hubBadge: (n) => `免费 · 无需上传 · 已记录 ${n} 项检查`,
    hubH1Pre: '如何修复', hubH1Accent: 'IFC 验证错误',
    hubHeroDesc: 'IFC 模型验证报告的各类错误，每项一页：这项检查的含义、失败原因，以及在 Revit、ArchiCAD、Tekla 和 Allplan 中的修复方法。在下方选择一个错误，或打开验证器检查你自己的模型。',
    hubCta: '检查你的 IFC 文件 — 免费', hubNote: '无需账户 · 无需上传 · 在浏览器中运行',
    hubGuide: "阅读 IFC 模型检查指南", hubPlans: "团队需要检查每次交付？查看方案",
    hubValidate: '在线 IFC 模型验证', hubCompare: 'IFC 模型检查工具对比',
    hubSumTitle: 'IFC 验证检查哪些内容', hubSumSub: '按类别列出的检查项。错误会阻止交付；警告和提示会拉低 Health Score。',
    thChecks: '检查项', thExamples: '示例',
    hubImgAlt: 'IFC Viewer Online 中按规则分组的 IFC 验证错误：每条未通过的规则及其构件数量，旁边是三维模型和 Health Score',
    hubImgCap: '查看器中的一次验证结果：未通过的规则、各自影响的构件数量和 Health Score。',
    hubRefLabel: '参考', hubRefTitle: '按类别划分的 IFC 检查',
    hubRefSubPre: '另请参阅专用工具：', hubRefLink: '修复重复 GUID', hubRefSubPost: '。',
    hubCtaTitle: '获取你的 IFC Health Score。',
    hubCtaBody: `所有 ${RULE_COUNT} 项检查汇成一个 0–100 的分数 — 免费、无需账户、无需上传。准确了解需要修复什么以及如何修复。`,
    hubCtaBtn: '免费运行 Health Score →',
    catTitle: (cat, _n) => `如何修复 IFC 中的${cat}问题`,
    catTitleSuffix: (n) => ` — ${n} 项检查`,
    catMeta: (cat, n) => `${n} 项 IFC ${cat}校验检查，附带针对 Revit、ArchiCAD、Tekla 和 Allplan 的具体修复方法。免费、基于浏览器、无需上传。`,
  },
  ja: {
    htmlLang: 'ja', ogLocale: 'ja_JP',
    navOpen: 'ツールを開く →', home: 'ホーム', checks: 'IFC チェック', autoFixBadge: '自動修正可能',
    h1Pre: '修正方法：', h1Post: '（IFC ファイル）',
    heroCta: 'IFC ファイルをチェック — 無料',
    heroNote: `アカウント不要 · アップロード不要 · ブラウザで実行 · ${RULE_COUNT} 項目のチェック`,
    whatLabel: '意味', whatTitle: (l) => `「${l}」チェック`,
    fixLabel: '解決方法', fixTitle: (l) => `オーサリングツールで「${l}」を修正する方法`,
    fixSub: 'ツールごとの具体的な手順です。チェック自体はスキーマに依存せず、IFC2x3、IFC4、IFC4x1、IFC4x3 に対応します。',
    thTool: 'オーサリングツール', thFix: '修正方法',
    mCategory: 'カテゴリ', mStandard: '規格', mSeverity: '重大度', mAutofix: '修正',
    autofixOne: 'ワンクリック', autofixManual: 'ツール内で',
    howLabel: '仕組み', howTitle: 'ブラウザで見つけて修正',
    howSub: 'すべての処理がブラウザ内で実行され、IFC ファイルが端末から外に出ることはありません。',
    relatedLabel: '関連チェック', relatedTitle: (c) => `その他の${c}チェック`,
    ctaTitle: '1 つのルールだけでなく、モデル全体をチェック。',
    ctaBody: (l) => `「${l}」は ${RULE_COUNT} 項目のチェックのうちの 1 つです。完全な IFC Health Score を実行すると、すべての問題と 0–100 の単一スコアを確認できます — 無料、アカウント不要、アップロード不要。`,
    ctaBtn: '無料で Health Score を実行 →',
    pageTitle: (l) => `IFC の ${l} を修正する方法`,
    titleSuffix: ' — 無料検証ツール',
    ogTitle: (l) => `IFC ファイルの ${l} を修正する方法`,
    keywords: (l, c) => `${l} IFC 修正, IFC ${l} エラー, IFC 検証 ${c}, IFC ${l} 修正方法, Revit IFC ${l}, ArchiCAD IFC ${l}`,
    fAllChecks: 'すべての IFC チェック', fValidator: 'IFC 検証ツール', fGuids: '重複 GUID を修正', fSolibri: 'Solibri の代替',
    footerCopy: 'IFC Viewer Online © 2026 · 無料 · オープンソース · MIT ライセンス',
    sOpenName: 'IFC ファイルを開く',
    sOpenText: 'IFC Viewer Online を開き、IFC ファイルをドラッグ＆ドロップします。WebAssembly によりブラウザ内でローカルに解析され、何もアップロードされません。',
    sValidateName: 'Health Score 検証を実行',
    sValidateText: (l, rid) => `検証を実行します。「${l}」チェック（${rid}）は影響を受けるすべての要素にフラグを立て、モデルツリー内で特定します。`,
    sFixIn: (t) => `${t} で修正`,
    sAutoName: '自動修正を適用して再エクスポート',
    sAutoText: '検証パネルでワンクリック修正を適用し、修正済みの IFC をエクスポートします — Web Worker で生成され、サーバーは不要です。',
    sRevalName: '再検証',
    sRevalText: 'オーサリングツールから再エクスポートし、再度検証を実行して、問題が解決され Health Score が向上したことを確認します。',
    hubTitle: `IFC 検証エラーの修正方法`,
    hubTitleSuffix: ` — ${RULE_COUNT} 項目のチェックを解説`,
    hubMeta: 'すべての IFC 検証チェックを、Revit、ArchiCAD、Tekla、Allplan 向けの具体的な修正手順とともに確認できます。無料、ブラウザベース、アップロード不要 — IFC を修正して Health Score を向上させましょう。',
    hubBadge: (n) => `無料 · アップロード不要 · ${n} 項目のチェックを掲載`,
    hubH1Pre: '修正方法：', hubH1Accent: 'IFC 検証エラー',
    hubHeroDesc: 'IFCモデルの検証で報告されるエラーを1項目1ページで解説します。チェックの意味、失敗する理由、Revit、ArchiCAD、Tekla、Allplanでの修正方法がわかります。下からエラーを選ぶか、検証ツールを開いて自分のモデルを確認してください。',
    hubCta: 'IFC ファイルをチェック — 無料', hubNote: 'アカウント不要 · アップロード不要 · ブラウザで実行',
    hubGuide: "IFC モデルチェックのガイドを読む", hubPlans: "チームで毎回の納品をチェックするなら：プランを見る",
    hubValidate: 'オンラインIFCモデル検証', hubCompare: 'IFCモデルチェッカーの比較',
    hubSumTitle: 'IFC検証でチェックする内容', hubSumSub: 'カテゴリー別のチェック項目です。エラーは納品を止め、警告と情報はHealth Scoreを下げます。',
    thChecks: 'チェック数', thExamples: '例',
    hubImgAlt: 'IFC Viewer Onlineでルール別にまとめたIFC検証エラー。不合格の各ルールと該当要素数を、3DモデルとHealth Scoreの横に表示',
    hubImgCap: 'ビューアーでの検証結果。不合格のルール、それぞれの該当要素数、Health Scoreが表示されます。',
    hubRefLabel: 'リファレンス', hubRefTitle: 'カテゴリ別の IFC チェック',
    hubRefSubPre: '専用ツールもご覧ください：', hubRefLink: '重複 GUID の修正', hubRefSubPost: '。',
    hubCtaTitle: 'IFC Health Score を取得。',
    hubCtaBody: `${RULE_COUNT} 項目すべてのチェックを 0–100 の単一スコアに — 無料、アカウント不要、アップロード不要。何をどう修正すべきかが正確にわかります。`,
    hubCtaBtn: '無料で Health Score を実行 →',
    catTitle: (cat, _n) => `IFC の${cat}の問題を修正する方法`,
    catTitleSuffix: (n) => ` — ${n} 項目のチェック`,
    catMeta: (cat, n) => `${cat}の IFC 検証チェック ${n} 項目を、Revit、ArchiCAD、Tekla、Allplan 向けの具体的な修正方法とともに紹介。無料、ブラウザベース、アップロード不要。`,
  },
  th: {
    htmlLang: 'th', ogLocale: 'th_TH',
    navOpen: 'เปิดเครื่องมือ →', home: 'หน้าแรก', checks: 'การตรวจสอบ IFC', autoFixBadge: 'แก้ไขอัตโนมัติได้',
    h1Pre: 'วิธีแก้ไข', h1Post: 'ในไฟล์ IFC',
    heroCta: 'ตรวจสอบไฟล์ IFC ของคุณ — ฟรี',
    heroNote: `ไม่ต้องมีบัญชี · ไม่ต้องอัปโหลด · ทำงานในเบราว์เซอร์ · ${RULE_COUNT} การตรวจสอบ`,
    whatLabel: 'ความหมาย', whatTitle: (l) => `การตรวจสอบ «${l}»`,
    fixLabel: 'วิธีแก้ไข', fixTitle: (l) => `วิธีแก้ไข «${l}» ในซอฟต์แวร์ออกแบบของคุณ`,
    fixSub: 'ขั้นตอนที่เฉพาะเจาะจงสำหรับแต่ละซอฟต์แวร์ การตรวจสอบไม่ขึ้นกับสคีมาและใช้ได้กับ IFC2x3, IFC4, IFC4x1 และ IFC4x3',
    thTool: 'ซอฟต์แวร์ออกแบบ', thFix: 'วิธีแก้ไข',
    mCategory: 'หมวดหมู่', mStandard: 'มาตรฐาน', mSeverity: 'ความรุนแรง', mAutofix: 'การแก้ไข',
    autofixOne: 'คลิกเดียว', autofixManual: 'ในซอฟต์แวร์',
    howLabel: 'วิธีการทำงาน', howTitle: 'ค้นหาและแก้ไขในเบราว์เซอร์',
    howSub: 'กระบวนการทั้งหมดทำงานในเบราว์เซอร์ — ไฟล์ IFC ของคุณไม่เคยออกจากเครื่องของคุณ',
    relatedLabel: 'การตรวจสอบที่เกี่ยวข้อง', relatedTitle: (c) => `การตรวจสอบ${c}อื่น ๆ`,
    ctaTitle: 'ตรวจสอบทั้งโมเดล ไม่ใช่แค่กฎเดียว',
    ctaBody: (l) => `«${l}» เป็น 1 ใน ${RULE_COUNT} การตรวจสอบ เรียกใช้ IFC Health Score ฉบับเต็มเพื่อดูทุกปัญหาและคะแนนเดียว 0–100 — ฟรี ไม่ต้องมีบัญชี ไม่ต้องอัปโหลด`,
    ctaBtn: 'เรียกใช้ Health Score ฟรี →',
    pageTitle: (l) => `วิธีแก้ไข ${l} ใน IFC`,
    titleSuffix: ' — ตรวจสอบฟรี',
    ogTitle: (l) => `วิธีแก้ไข ${l} ในไฟล์ IFC`,
    keywords: (l, c) => `แก้ไข ${l} IFC, ข้อผิดพลาด IFC ${l}, การตรวจสอบ IFC ${c}, วิธีแก้ไข IFC ${l}, Revit IFC ${l}, ArchiCAD IFC ${l}`,
    fAllChecks: 'การตรวจสอบทั้งหมด', fValidator: 'เครื่องมือตรวจสอบ IFC', fGuids: 'แก้ไข GUID ที่ซ้ำกัน', fSolibri: 'ทางเลือกแทน Solibri',
    footerCopy: 'IFC Viewer Online © 2026 · ฟรี · โอเพนซอร์ส · สัญญาอนุญาต MIT',
    sOpenName: 'เปิดไฟล์ IFC ของคุณ',
    sOpenText: 'เปิด IFC Viewer Online แล้วลากไฟล์ IFC มาวาง ไฟล์จะถูกประมวลผลในเบราว์เซอร์ของคุณด้วย WebAssembly — ไม่มีการอัปโหลดสิ่งใด',
    sValidateName: 'เรียกใช้การตรวจสอบ Health Score',
    sValidateText: (l, rid) => `เรียกใช้การตรวจสอบ การตรวจสอบ «${l}» (${rid}) จะทำเครื่องหมายทุกองค์ประกอบที่ได้รับผลกระทบและระบุตำแหน่งในแผนผังโมเดล`,
    sFixIn: (t) => `แก้ไขใน ${t}`,
    sAutoName: 'ใช้การแก้ไขอัตโนมัติแล้วส่งออกใหม่',
    sAutoText: 'ใช้การแก้ไขแบบคลิกเดียวในแผงการตรวจสอบ จากนั้นส่งออกไฟล์ IFC ที่แก้ไขแล้ว — สร้างใน Web Worker โดยไม่ต้องใช้เซิร์ฟเวอร์',
    sRevalName: 'ตรวจสอบอีกครั้ง',
    sRevalText: 'ส่งออกจากซอฟต์แวร์ออกแบบของคุณอีกครั้งแล้วเรียกใช้การตรวจสอบใหม่ เพื่อยืนยันว่าปัญหาได้รับการแก้ไขและ Health Score ดีขึ้น',
    hubTitle: `วิธีแก้ไขข้อผิดพลาดการตรวจสอบ IFC`,
    hubTitleSuffix: ` — อธิบาย ${RULE_COUNT} การตรวจสอบ`,
    hubMeta: 'การตรวจสอบ IFC ทุกรายการ พร้อมวิธีแก้ไขเฉพาะสำหรับ Revit, ArchiCAD, Tekla และ Allplan ฟรี ทำงานบนเบราว์เซอร์ ไม่ต้องอัปโหลด',
    hubBadge: (n) => `ฟรี · ไม่ต้องอัปโหลด · บันทึกไว้ ${n} การตรวจสอบ`,
    hubH1Pre: 'วิธีแก้ไข', hubH1Accent: 'ข้อผิดพลาดการตรวจสอบ IFC',
    hubHeroDesc: 'ข้อผิดพลาดที่การตรวจสอบโมเดล IFC รายงาน แยกหน้าละหนึ่งรายการ: การตรวจสอบหมายถึงอะไร ทำไมจึงไม่ผ่าน และแก้ไขอย่างไรใน Revit, ArchiCAD, Tekla และ Allplan เลือกข้อผิดพลาดด้านล่าง หรือเปิดเครื่องมือตรวจสอบเพื่อตรวจโมเดลของคุณ',
    hubCta: 'ตรวจสอบไฟล์ IFC ของคุณ — ฟรี', hubNote: 'ไม่ต้องมีบัญชี · ไม่ต้องอัปโหลด · ทำงานในเบราว์เซอร์',
    hubGuide: "อ่านคู่มือการตรวจสอบโมเดล IFC", hubPlans: "ตรวจทุกงานส่งมอบเป็นทีม? ดูแพ็กเกจ",
    hubValidate: 'ตรวจสอบโมเดล IFC ออนไลน์', hubCompare: 'เปรียบเทียบเครื่องมือตรวจสอบโมเดล IFC',
    hubSumTitle: 'การตรวจสอบ IFC ตรวจอะไรบ้าง', hubSumSub: 'รายการตรวจสอบตามหมวดหมู่ ข้อผิดพลาดทำให้ส่งมอบไม่ได้ ส่วนคำเตือนและหมายเหตุทำให้ Health Score ลดลง',
    thChecks: 'รายการตรวจสอบ', thExamples: 'ตัวอย่าง',
    hubImgAlt: 'ข้อผิดพลาดการตรวจสอบ IFC จัดกลุ่มตามกฎใน IFC Viewer Online แต่ละกฎที่ไม่ผ่านพร้อมจำนวนองค์ประกอบ ข้างโมเดล 3 มิติและ Health Score',
    hubImgCap: 'ผลการตรวจสอบในโปรแกรมดู: กฎที่ไม่ผ่าน จำนวนองค์ประกอบที่เกี่ยวข้อง และ Health Score',
    hubRefLabel: 'ข้อมูลอ้างอิง', hubRefTitle: 'การตรวจสอบ IFC ตามหมวดหมู่',
    hubRefSubPre: 'ดูเครื่องมือเฉพาะสำหรับ ', hubRefLink: 'การแก้ไข GUID ที่ซ้ำกัน', hubRefSubPost: ' ด้วย',
    hubCtaTitle: 'รับ IFC Health Score ของคุณ',
    hubCtaBody: `คะแนนเดียว 0–100 จากการตรวจสอบทั้ง ${RULE_COUNT} รายการ — ฟรี ไม่ต้องมีบัญชี ไม่ต้องอัปโหลด ดูได้ชัดเจนว่าต้องแก้ไขอะไรและอย่างไร`,
    hubCtaBtn: 'เรียกใช้ Health Score ฟรี →',
    catTitle: (cat, _n) => `วิธีแก้ไขปัญหา${cat}ใน IFC`,
    catTitleSuffix: (n) => ` — ${n} การตรวจสอบ`,
    catMeta: (cat, n) => `การตรวจสอบการตรวจสอบ IFC ${cat} จำนวน ${n} รายการ พร้อมวิธีแก้ไขที่เฉพาะเจาะจงสำหรับ Revit, ArchiCAD, Tekla และ Allplan ฟรี ทำงานบนเบราว์เซอร์ ไม่ต้องอัปโหลด`,
  },
}

// ── Translated labels harvested from the locale JSON (with EN fallback) ─────────

interface LocaleData {
  catFull: Record<string, string>
  severity: Record<string, string>
}

function loadLocaleData(localesDir: string): Record<Lang, LocaleData> {
  const out = {} as Record<Lang, LocaleData>
  for (const lang of LANGS) {
    let catFull: Record<string, string> = {}
    let severity: Record<string, string> = {}
    try {
      const v = JSON.parse(readFileSync(path.join(localesDir, lang, 'validation.json'), 'utf-8'))
      catFull = v.catFull ?? {}
    } catch { /* fall back below */ }
    try {
      const c = JSON.parse(readFileSync(path.join(localesDir, lang, 'common.json'), 'utf-8'))
      severity = c.severity ?? {}
    } catch { /* fall back below */ }
    out[lang] = { catFull, severity }
  }
  return out
}

// ── Helpers ─────────────────────────────────────────────────────────────────

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

/** RULE_MISSING_PROPERTY_SET → missing-property-set. Shared with the app. */
const slugOf = fixGuideSlug

function clip(s: string, n: number): string {
  if (s.length <= n) return s
  return s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…'
}

function labelOf(ruleId: string, lang: Lang): string {
  return RULE_TRANSLATIONS[lang]?.[ruleId]?.label
    ?? RULE_TRANSLATIONS['en']?.[ruleId]?.label
    ?? RULE_METADATA[ruleId]?.label ?? ruleId
}
function descOf(ruleId: string, lang: Lang): string {
  return RULE_TRANSLATIONS[lang]?.[ruleId]?.description
    ?? RULE_TRANSLATIONS['en']?.[ruleId]?.description
    ?? RULE_METADATA[ruleId]?.description ?? ''
}

interface RuleBase {
  ruleId: string
  slug: string
  category: string
  standard: string
  severity: string
  autoFixable: boolean
}

function buildBases(): RuleBase[] {
  const en = RULE_REMEDIATION['en'] ?? {}
  const bases: RuleBase[] = []
  for (const ruleId of Object.keys(en)) {
    if (SKIP.has(ruleId)) continue
    if (!en[ruleId]) continue
    const meta = RULE_METADATA[ruleId]
    bases.push({
      ruleId,
      slug: slugOf(ruleId),
      category: meta?.category ?? 'quality',
      standard: meta?.standard ?? 'IFC schema',
      severity: meta?.defaultSeverity ?? 'warning',
      autoFixable: meta?.autoFixable ?? false,
    })
  }
  return bases
}

/** Localised summary + tool steps for a rule (EN fallback). */
function remOf(ruleId: string, lang: Lang) {
  const rem = RULE_REMEDIATION[lang]?.[ruleId] ?? RULE_REMEDIATION['en']?.[ruleId]
  const summary = rem?.summary ?? RULE_REMEDIATION['en']?.[ruleId]?.summary ?? ''
  const tools = AUTHORING_TOOLS
    .map((t) => ({ tool: t, label: TOOL_LABEL[t], steps: rem?.tools?.[t] }))
    .filter((x): x is { tool: AuthoringTool; label: string; steps: string } => Boolean(x.steps))
  return { summary, tools }
}

// ── hreflang + sitemap helpers (EN ↔ ES alternates on every page) ──────────────

function fixUrl(langPath: string, slug: string | null): string {
  return slug ? `${SITE}/${langPath}fix/${slug}/` : `${SITE}/${langPath}fix/`
}

function altLinks(slug: string | null): string {
  const lines = indexedLangs().map((l) => `  <link rel="alternate" hreflang="${l}" href="${fixUrl(LANG_PATH[l], slug)}" />`)
  lines.push(`  <link rel="alternate" hreflang="x-default" href="${fixUrl('', slug)}" />`)
  return lines.join('\n')
}

/** Category page lives at /[lang/]fix/category/<cat>/ — its own URL + hreflang space. */
function catUrl(langPath: string, cat: string): string {
  return `${SITE}/${langPath}fix/category/${cat}/`
}

function catAltLinks(cat: string): string {
  const lines = indexedLangs().map((l) => `  <link rel="alternate" hreflang="${l}" href="${catUrl(LANG_PATH[l], cat)}" />`)
  lines.push(`  <link rel="alternate" hreflang="x-default" href="${catUrl('', cat)}" />`)
  return lines.join('\n')
}

// ── Shared CSS ─────────────────────────────────────────────────────────────────

const STYLE = `
    /* docs/COLOR_SYSTEM.md roles. Dark is the default; light follows the system. */
    :root { color-scheme: dark light;
      --bg: #100f0c; --panel: #181714; --raised: #21201d; --line: #34332e;
      --text-3: #94928d; --text-2: #b2b1ab; --text: #ecebe7;
      --accent: #0a8481; --accent-text: #55cac3;
      --warn: #f2af48; --danger: #f66e60; }
    @media (prefers-color-scheme: light) { :root {
      --bg: #f4f3f0; --panel: #fefdfc; --raised: #e9e8e4; --line: #d5d4d0;
      --text-3: #65635e; --text-2: #4e4d48; --text: #1c1b16;
      --accent-text: #00696a; --warn: #915c08; --danger: #af2b25; } }
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { background: var(--bg); color: var(--text); font-family: 'Geist', -apple-system, BlinkMacSystemFont, sans-serif; min-height: 100vh; line-height: 1.5; }
    a { color: inherit; text-decoration: none; }
    .container { max-width: 860px; margin: 0 auto; padding: 0 24px; }
    header { border-bottom: 1px solid var(--line); padding: 18px 0; }
    .header-inner { display: flex; align-items: center; justify-content: space-between; }
    .logo { font-size: 14px; font-weight: 600; color: var(--accent-text); }
    .nav-cta { font-size: 13px; color: var(--text-2); padding: 6px 14px; border: 1px solid var(--line); border-radius: 6px; transition: color 0.15s, border-color 0.15s; white-space: nowrap; }
    .nav-cta:hover { color: var(--text); border-color: var(--line); }
    .header-right { display: flex; align-items: center; gap: 12px; }
    .lang-switch { display: flex; align-items: center; gap: 1px; }
    .lang-link { font-size: 11px; font-weight: 500; color: var(--text-3); padding: 3px 6px; border-radius: 5px; transition: color 0.15s, background 0.15s; }
    .lang-link:hover { color: var(--text-2); background: var(--raised); }
    .lang-active { color: var(--accent-text); background: rgba(10,132,129,0.12); }
    @media (max-width: 560px) { .lang-switch { display: none; } }
    .breadcrumb { font-size: 12px; color: var(--text-3); padding: 16px 0 0; }
    .breadcrumb a:hover { color: var(--text-2); }
    .hero { padding: 48px 0 44px; }
    .tool-badge { display: inline-flex; align-items: center; gap: 6px; background: rgba(10,132,129,0.1); border: 1px solid rgba(10,132,129,0.22); border-radius: 100px; padding: 5px 14px; font-size: 12px; color: var(--accent-text); margin-bottom: 24px; font-weight: 500; }
    .sev-error { background: rgba(255,77,79,0.1); border-color: rgba(255,77,79,0.25); color: var(--danger); }
    .sev-warning { background: rgba(250,173,20,0.1); border-color: rgba(250,173,20,0.25); color: var(--warn); }
    .sev-info { background: rgba(10,132,129,0.1); border-color: rgba(10,132,129,0.22); color: var(--accent-text); }
    .hero h1 { font-size: clamp(1.7rem, 5vw, 2.7rem); font-weight: 700; line-height: 1.1; letter-spacing: -0.03em; margin-bottom: 18px; }
    .accent { color: var(--accent-text); }
    .hero-desc { font-size: 17px; line-height: 1.65; color: var(--text-2); max-width: 640px; margin: 0 0 32px; }
    .cta-row { display: flex; flex-direction: column; align-items: flex-start; gap: 10px; }
    .cta-primary { display: inline-flex; align-items: center; gap: 8px; background: var(--accent); color: #fff; padding: 13px 28px; border-radius: 8px; font-size: 15px; font-weight: 600; transition: background 0.15s; }
    .cta-primary:hover { background: var(--accent); }
    .cta-note { font-size: 12px; color: var(--text-3); }
    .hub-next { margin-top: 18px; font-size: 14px; line-height: 1.7; color: var(--text-2); }
    .hub-next a { color: var(--accent-text); text-decoration: underline; text-underline-offset: 3px; }
    .hub-next a:hover { color: var(--text); }
    .section { padding: 52px 0; }
    .section-label { font-size: 11px; font-weight: 600; letter-spacing: 0.12em; color: var(--accent-text); text-transform: uppercase; margin-bottom: 12px; }
    .section-title { font-size: clamp(1.35rem, 3vw, 1.75rem); font-weight: 700; letter-spacing: -0.02em; margin-bottom: 10px; }
    .section-sub { font-size: 15px; color: var(--text-3); margin-bottom: 32px; max-width: 580px; }
    .divider { border-top: 1px solid var(--line); }
    .meta-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 14px; margin-top: 8px; }
    .meta-card { background: var(--panel); border: 1px solid var(--line); border-radius: 10px; padding: 14px 16px; }
    .meta-k { font-size: 10px; font-weight: 600; letter-spacing: 0.08em; color: var(--text-3); text-transform: uppercase; margin-bottom: 6px; }
    .meta-v { font-size: 13px; font-weight: 500; color: var(--text); }
    .causes-table { width: 100%; border-collapse: collapse; border: 1px solid var(--line); border-radius: 10px; overflow: hidden; font-size: 13px; margin-top: 8px; }
    .causes-table th { background: var(--panel); padding: 11px 16px; text-align: left; font-size: 11px; font-weight: 600; letter-spacing: 0.06em; color: var(--text-3); text-transform: uppercase; border-bottom: 1px solid var(--line); }
    .causes-table td { padding: 14px 16px; border-bottom: 1px solid var(--line); vertical-align: top; color: var(--text-2); line-height: 1.6; }
    .causes-table tr:last-child td { border-bottom: none; }
    .causes-table tr:hover td { background: var(--panel); }
    .tool-name { font-weight: 600; color: var(--text); white-space: nowrap; }
    .steps { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 20px; }
    .step { background: var(--panel); border: 1px solid var(--line); border-radius: 10px; padding: 20px; }
    .step-n { font-size: 11px; font-weight: 700; color: var(--accent-text); letter-spacing: 0.08em; margin-bottom: 10px; }
    .step-title { font-size: 14px; font-weight: 600; margin-bottom: 6px; }
    .step-desc { font-size: 12px; color: var(--text-3); line-height: 1.6; }
    .related { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 8px; }
    .related a { font-size: 13px; color: var(--text-2); background: var(--panel); border: 1px solid var(--line); border-radius: 8px; padding: 9px 14px; transition: color 0.15s, border-color 0.15s; }
    .related a:hover { color: var(--text); border-color: rgba(10,132,129,0.4); }
    .cta-bottom { padding: 56px 0 76px; border-top: 1px solid var(--line); }
    .cta-bottom h2 { font-size: clamp(1.4rem, 3vw, 2rem); font-weight: 700; letter-spacing: -0.025em; margin-bottom: 12px; }
    .cta-bottom p { font-size: 15px; color: var(--text-3); margin-bottom: 28px; max-width: 560px; }
    footer { border-top: 1px solid var(--line); padding: 26px 0; }
    .footer-links { display: flex; align-items: center; justify-content: flex-start; gap: 20px; flex-wrap: wrap; margin-bottom: 10px; }
    .footer-link { font-size: 12px; color: var(--text-3); transition: color 0.15s; }
    .footer-link:hover { color: var(--text-2); }
    .footer-copy { font-size: 11px; color: var(--text-3); }
    .cat-group { margin-bottom: 36px; }
    .cat-h { font-size: 13px; font-weight: 600; color: var(--accent-text); margin-bottom: 14px; letter-spacing: -0.01em; }
    .cat-h a { transition: color 0.15s; }
    .cat-h a:hover { color: var(--text); }
    .cat-link { color: inherit; transition: color 0.15s; }
    .cat-link:hover { color: var(--accent-text); }
    .rule-list { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 12px; }
    .rule-card { display: block; background: var(--panel); border: 1px solid var(--line); border-radius: 10px; padding: 16px 18px; transition: border-color 0.15s, transform 0.15s; }
    .rule-card:hover { border-color: rgba(10,132,129,0.4); transform: translateY(-1px); }
    .rule-card .rc-t { font-size: 14px; font-weight: 600; color: var(--text); margin-bottom: 5px; }
    .rule-card .rc-d { font-size: 12px; color: var(--text-3); line-height: 1.55; }
    .rc-sev { display: inline-block; margin-left: 6px; padding: 1px 7px; border: 1px solid; border-radius: 999px; font-size: 10px; font-weight: 600; letter-spacing: 0.02em; vertical-align: 1px; white-space: nowrap; }
    td .rc-sev { margin: 0 4px 4px 0; }
    .hub-owners { margin-top: 6px; }
    .table-scroll { overflow-x: auto; -webkit-overflow-scrolling: touch; }
    .hub-table { min-width: 560px; }
    .hub-table th[scope="row"] { background: none; text-transform: none; letter-spacing: 0; font-size: 13px; font-weight: 600; color: var(--text); border-bottom: 1px solid var(--line); white-space: nowrap; }
    .hub-table tr:last-child th[scope="row"] { border-bottom: none; }
    .hub-table a { color: var(--accent-text); text-decoration: underline; text-underline-offset: 3px; }
    .hub-figure { margin: 28px 0 0; }
    .hub-figure img { display: block; width: 100%; height: auto; border: 1px solid var(--line); border-radius: 10px; }
    .hub-figure figcaption { margin-top: 10px; font-size: 13px; color: var(--text-3); }
    .meta-grid { grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 0; border: 1px solid var(--line); border-radius: 8px; overflow: hidden; }
    .meta-card { background: none; border: none; border-radius: 0; box-shadow: inset -1px -1px 0 var(--line); }
    .meta-k { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; letter-spacing: 0.06em; }
`

// Self-hosted fonts (GDPR: never hit Google's CDN, so no visitor IP leaves to
// Google US). Served from our own origin via /fonts.css (see /public/fonts.css).
const FONT_LINKS = `
  <link rel="preload" href="/fonts/geist-400.woff2" as="font" type="font/woff2" crossorigin />
  <link rel="stylesheet" href="/fonts.css" />`

// ── Shared <head> ──────────────────────────────────────────────────────────────
// Single source of truth for the document head so every page type (rule page,
// hub, and any future page) stays consistent and gets the full SEO + browser
// integration treatment (theme-color, favicon, canonical, OG/Twitter, hreflang,
// JSON-LD). Returns `<!doctype html><html><head>…</head>` — callers append <body>.

interface HeadParams {
  htmlLang: string
  url: string
  title: string
  desc: string
  ogTitle: string
  ogLocale: string
  ogImg: string
  ogImgAlt: string
  slug: string | null
  jsonLd: unknown
  keywords?: string
  /** Emit `noindex, follow` instead of `index, follow` — see INDEXED_LANGS. */
  noindex?: boolean
  /** Pre-rendered hreflang block. Overrides the default `altLinks(slug)` when set
   *  (e.g. category pages, whose alternates live under a different path). */
  altLinksHtml?: string
}

function pageHead(p: HeadParams): string {
  return `<!doctype html>
<html lang="${p.htmlLang}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <meta name="theme-color" content="${THEME_COLOR}" media="(prefers-color-scheme: dark)" />
  <meta name="theme-color" content="#f4f3f0" media="(prefers-color-scheme: light)" />
  <title>${esc(p.title)}</title>
  <meta name="description" content="${esc(p.desc)}" />
${p.keywords ? `  <meta name="keywords" content="${esc(p.keywords)}" />\n` : ''}  <meta name="author" content="Joel Benitez" />
  <meta name="robots" content="${p.noindex ? 'noindex, follow' : 'index, follow'}" />
  <link rel="canonical" href="${p.url}" />
  <meta property="og:type" content="website" />
  <meta property="og:url" content="${p.url}" />
  <meta property="og:title" content="${esc(p.ogTitle)}" />
  <meta property="og:description" content="${esc(p.desc)}" />
  <meta property="og:site_name" content="IFC Viewer Online" />
  <meta property="og:locale" content="${p.ogLocale}" />
  <meta property="og:image" content="${p.ogImg}" />
  <meta property="og:image:alt" content="${esc(p.ogImgAlt)}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(p.ogTitle)}" />
  <meta name="twitter:description" content="${esc(p.desc)}" />
  <meta name="twitter:image" content="${p.ogImg}" />
${p.altLinksHtml ?? altLinks(p.slug)}
  <link rel="icon" href="/favicon.ico" sizes="48x48" />
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
${FONT_LINKS}
  <script type="application/ld+json">
${JSON.stringify(p.jsonLd, null, 2)}
  </script>
  <style>${STYLE}</style>
${POSTHOG_SNIPPET}</head>`
}

// ── Shared header + visible language switcher ──────────────────────────────────
// The hreflang tags help crawlers; this gives *humans* a visible way to jump to
// the same page in another language. `sub` is the path after `fix/` ("" for the
// hub, "<slug>/" for a rule page).

function langSwitcher(current: Lang, root: string, sub: string): string {
  const items = LANGS.map((l) => {
    const href = `${root}${LANG_PATH[l]}fix/${sub}`
    const active = l === current
    return `<a href="${href}" class="lang-link${active ? ' lang-active' : ''}"${active ? ' aria-current="true"' : ''}>${l.toUpperCase()}</a>`
  }).join('')
  return `<nav class="lang-switch" aria-label="Language">${items}</nav>`
}

function renderHeader(ui: UI, root: string, appHome: string, switcher: string): string {
  return `
  <header>
    <div class="container">
      <div class="header-inner">
        <a href="${root}${appHome}" class="logo">IFC Viewer Online</a>
        <div class="header-right">
          ${switcher}
          <a href="${root}${appHome}" class="nav-cta">${esc(ui.navOpen)}</a>
        </div>
      </div>
    </div>
  </header>`
}

function footer(ui: UI, root: string, appHome: string, langPath: string): string {
  // Every language has its own home, validator landing and Solibri page; see
  // scripts/seo/localized-landings.ts for the slug map.
  const lang = langPath.replace(/\/$/, '')
  return `
  <footer>
    <div class="container">
      <div class="footer-links">
        <a href="${root}${appHome}" class="footer-link">IFC Viewer Online</a>
        <a href="${root}${langPath}fix/" class="footer-link">${esc(ui.fAllChecks)}</a>
        <a href="${root}${validatorPath(lang)}" class="footer-link">${esc(ui.fValidator)}</a>
        <a href="${root}${langPath}${GUID_PAGE}" class="footer-link">${esc(ui.fGuids)}</a>
        <a href="${root}${solibriPath(lang)}" class="footer-link">${esc(ui.fSolibri)}</a>
${toolLandings(lang || 'en').map((t) => `        <a href="${root}${t.path}" class="footer-link">${esc(t.label)}</a>
`).join('')}        <a href="https://github.com/j03rul4nd/ifc-viewer-online" class="footer-link" rel="noopener noreferrer">GitHub</a>
      </div>
      <p class="footer-copy">${esc(ui.footerCopy)}</p>
    </div>
  </footer>`
}

// ── Per-rule page ──────────────────────────────────────────────────────────────

function renderRulePage(base: RuleBase, lang: Lang, loc: LocaleData, related: { slug: string; label: string }[]): string {
  const ui = UIS[lang]
  const langPath = LANG_PATH[lang]
  const appHome = APP_HOME[lang]
  const root = langPath === '' ? '../../' : '../../../' // page is /[lang/]fix/<slug>/
  const url = `${SITE}/${langPath}fix/${base.slug}/`
  // The app opens on THIS rule once the dropped model is validated (?rule=):
  // its group open, its elements alone in 3D, or "your model passes".
  const checkHref = `${root}${appHome}?rule=${base.ruleId}`
  const label = labelOf(base.ruleId, lang)
  const description = descOf(base.ruleId, lang)
  const { summary, tools } = remOf(base.ruleId, lang)
  const catLabel = loc.catFull[base.category] ?? VALIDATION_CATEGORY_LABELS[base.category as keyof typeof VALIDATION_CATEGORY_LABELS] ?? base.category
  const sevLabel = loc.severity[base.severity] ?? base.severity
  const title = composeTitle(ui.pageTitle(label), ui.titleSuffix)
  // A one-line remediation summary makes a thin snippet (missing-storey was
  // 51 chars); pad it with the rule description so the SERP has something to sell.
  const metaDesc = clip(summary.length < 90 && description && description !== summary ? `${summary} ${description}` : summary, 158)
  const ogImg = fixCoverUrl(lang, base.category)

  const toolStepNames = new Set(tools.map((t) => ui.sFixIn(t.label)))

  const howToSteps: { name: string; text: string }[] = [
    { name: ui.sOpenName, text: ui.sOpenText },
    { name: ui.sValidateName, text: ui.sValidateText(label, base.ruleId) },
    ...tools.map((t) => ({ name: ui.sFixIn(t.label), text: t.steps })),
    base.autoFixable
      ? { name: ui.sAutoName, text: ui.sAutoText }
      : { name: ui.sRevalName, text: ui.sRevalText },
  ]

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebPage', '@id': url, url, name: title, description: metaDesc, isPartOf: { '@id': `${SITE}/` }, inLanguage: lang },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'IFC Viewer Online', item: `${SITE}/${appHome}` },
          { '@type': 'ListItem', position: 2, name: ui.checks, item: `${SITE}/${langPath}fix/` },
          { '@type': 'ListItem', position: 3, name: label, item: url },
        ],
      },
      {
        '@type': 'HowTo',
        name: ui.fixTitle(label),
        description: summary,
        inLanguage: lang,
        step: howToSteps.map((s) => ({ '@type': 'HowToStep', name: s.name, text: s.text })),
      },
    ],
  }

  const toolRows = tools.length > 0
    ? tools.map((t) => `
            <tr>
              <td><span class="tool-name">${esc(t.label)}</span></td>
              <td>${esc(t.steps)}</td>
            </tr>`).join('')
    : `
            <tr><td colspan="2">${esc(summary)}</td></tr>`

  // The per-tool rows already carry the authoring-tool fixes verbatim in the
  // table above. Repeating them here (clipped to 150 chars) padded every page
  // with a second, truncated copy of its only unique paragraphs — which is what
  // a duplicate-content check sees. The JSON-LD HowTo keeps the full sequence;
  // the visible cards show the workflow steps only.
  const workflowSteps = howToSteps.filter((s) => !toolStepNames.has(s.name))

  const stepCards = workflowSteps.map((s, i) => `
          <div class="step">
            <div class="step-n">${String(i + 1).padStart(2, '0')}</div>
            <div class="step-title">${esc(s.name)}</div>
            <div class="step-desc">${esc(clip(s.text, 150))}</div>
          </div>`).join('')

  const relatedLinks = related.map((r) => `<a href="../${r.slug}/">${esc(r.label)}</a>`).join('\n          ')

  return `${pageHead({
    htmlLang: ui.htmlLang,
    noindex: !INDEXED_LANGS.has(lang),
    url,
    title,
    desc: metaDesc,
    keywords: ui.keywords(label, catLabel),
    ogTitle: ui.ogTitle(label),
    ogLocale: ui.ogLocale,
    ogImg,
    ogImgAlt: ui.ogTitle(label),
    slug: base.slug,
    jsonLd,
  })}
<body>
${renderHeader(ui, root, appHome, langSwitcher(lang, root, `${base.slug}/`))}

  <div class="container">
    <nav class="breadcrumb"><a href="${root}${appHome}">${esc(ui.home)}</a> · <a href="../">${esc(ui.checks)}</a> · <a href="../category/${base.category}/">${esc(catLabel)}</a> · <span>${esc(label)}</span></nav>
  </div>

  <main>

    <section class="hero">
      <div class="container">
        <div class="tool-badge sev-${base.severity}">${esc(sevLabel)} · ${esc(catLabel)}${base.autoFixable ? ` · ${esc(ui.autoFixBadge)}` : ''}</div>
        <h1>${esc(ui.h1Pre)} <span class="accent">${esc(label)}</span><br>${esc(ui.h1Post)}</h1>
        <p class="hero-desc">${esc(summary)}</p>
        <div class="cta-row">
          <a href="${checkHref}" class="cta-primary">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
            ${esc(ui.heroCta)}
          </a>
          <span class="cta-note">${esc(ui.heroNote)}</span>
        </div>
      </div>
    </section>

    <section class="section divider">
      <div class="container">
        <h2 class="section-title">${esc(ui.whatTitle(label))}</h2>
        <p class="section-sub">${esc(description)}</p>
        <div class="meta-grid">
          <div class="meta-card"><div class="meta-k">${esc(ui.mCategory)}</div><div class="meta-v">${esc(catLabel)}</div></div>
          <div class="meta-card"><div class="meta-k">${esc(ui.mStandard)}</div><div class="meta-v">${esc(base.standard)}</div></div>
          <div class="meta-card"><div class="meta-k">${esc(ui.mSeverity)}</div><div class="meta-v">${esc(sevLabel)}</div></div>
          <div class="meta-card"><div class="meta-k">${esc(ui.mAutofix)}</div><div class="meta-v">${esc(base.autoFixable ? ui.autofixOne : ui.autofixManual)}</div></div>
        </div>
      </div>
    </section>

    <section class="section divider">
      <div class="container">
        <h2 class="section-title">${esc(ui.fixTitle(label))}</h2>
        <p class="section-sub">${esc(ui.fixSub)}</p>
        <table class="causes-table">
          <thead><tr><th>${esc(ui.thTool)}</th><th>${esc(ui.thFix)}</th></tr></thead>
          <tbody>${toolRows}
          </tbody>
        </table>
      </div>
    </section>

    <section class="section divider">
      <div class="container">
        <h2 class="section-title">${esc(ui.howTitle)}</h2>
        <p class="section-sub">${esc(ui.howSub)}</p>
        <div class="steps">${stepCards}
        </div>
      </div>
    </section>
${related.length > 0 ? `
    <section class="section divider">
      <div class="container">
        <h2 class="section-title"><a class="cat-link" href="../category/${base.category}/">${esc(ui.relatedTitle(catLabel))} →</a></h2>
        <div class="related">
          ${relatedLinks}
        </div>
      </div>
    </section>
` : ''}
    <section class="cta-bottom">
      <div class="container">
        <h2>${esc(ui.ctaTitle)}</h2>
        <p>${esc(ui.ctaBody(label))}</p>
        <a href="${checkHref}" class="cta-primary">${esc(ui.ctaBtn)}</a>
      </div>
    </section>

  </main>
${footer(ui, root, appHome, langPath)}
</body>
</html>
`
}

// ── GUID guide, with a checker in the page ────────────────────────────────────

const guidUrl = (lang: Lang) => `${SITE}/${LANG_PATH[lang]}${GUID_PAGE}`
const guidAlternates = (tag: string): string =>
  [...indexedLangs().map((l) => [l, guidUrl(l)]), ['x-default', guidUrl('en')]].map(([l, u]) => `${tag} rel="alternate" hreflang="${l}" href="${u}" />`).join('\n')

const GUID_STYLE = `
    .steps { grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); }
    .guid-tool { display: grid; grid-template-columns: 3fr 2fr; gap: 24px; }
    .guid-tool label { display: block; font-size: 13px; font-weight: 600; margin-bottom: 8px; }
    .guid-tool textarea, .guid-tool input { width: 100%; background: var(--panel); color: var(--text); border: 1px solid var(--line); border-radius: 8px; padding: 12px; font: 14px/1.6 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
    .guid-tool textarea { resize: vertical; min-height: 132px; }
    .guid-tool :is(textarea, input, button):focus-visible { outline: 2px solid var(--accent-text); outline-offset: 2px; }
    .guid-btns { display: flex; gap: 10px; margin-top: 10px; }
    .guid-btns button { min-height: 44px; padding: 0 18px; border-radius: 8px; border: 1px solid var(--line); background: var(--panel); color: var(--text); font: inherit; font-size: 14px; font-weight: 600; cursor: pointer; }
    .guid-btns button:first-child { background: var(--accent); border-color: var(--accent); color: #fff; }
    .guid-btns button:disabled { opacity: 0.5; cursor: default; }
    .guid-summary { min-height: 22px; margin-top: 10px; font-size: 14px; color: var(--text-2); }
    .guid-summary.ok { color: var(--accent-text); } .guid-summary.bad { color: var(--danger); }
    .guid-list { list-style: none; max-height: 220px; overflow: auto; margin-top: 6px; font-size: 13px; color: var(--text-2); }
    .guid-list li { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 4px 16px; padding: 7px 0; border-top: 1px solid var(--line); }
    .guid-list code { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; color: var(--text); overflow-wrap: anywhere; }
    .two { display: grid; grid-template-columns: 1fr 1fr; gap: 32px; }
    .two h3 { font-size: 15px; margin-bottom: 8px; } .two ul { padding-left: 18px; font-size: 14px; line-height: 1.8; color: var(--text-2); }
    .guid-warn { margin-top: 24px; max-width: 640px; font-size: 14px; line-height: 1.65; color: var(--text-2); }
    .guid-faq h3 { font-size: 15px; margin: 22px 0 6px; } .guid-faq p { max-width: 640px; font-size: 14px; line-height: 1.65; color: var(--text-2); }
    @media (max-width: 640px) { .guid-tool, .two { grid-template-columns: 1fr; } }
`

function renderGuidPage(lang: Lang): string {
  const ui = UIS[lang], c = GUID_COPY[lang], t = c.tool
  const langPath = LANG_PATH[lang], appHome = APP_HOME[lang]
  const root = langPath === '' ? '../../' : '../../../'
  const url = guidUrl(lang)
  const open = `${root}${appHome}?rule=RULE_DUPLICATE_GUID`
  const h1 = c.h1.map((x, i) => (i === 1 ? `<span class="accent">${esc(x)}</span>` : esc(x))).filter(Boolean).join(/zh|ja/.test(lang) ? '' : ' ')
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebPage', '@id': url, url, name: c.title, description: c.desc, isPartOf: { '@id': `${SITE}/` }, inLanguage: lang },
      { '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'IFC Viewer Online', item: `${SITE}/${appHome}` },
        { '@type': 'ListItem', position: 2, name: ui.checks, item: `${SITE}/${langPath}fix/` },
        { '@type': 'ListItem', position: 3, name: ui.fGuids, item: url },
      ] },
      { '@type': 'FAQPage', inLanguage: lang, mainEntity: c.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
    ],
  }
  const words = { fine: t.fine, problems: t.problems, repeated: t.repeated, wrong: t.wrong, copy: t.copy, copied: t.copied }
  const switcher = `<nav class="lang-switch" aria-label="Language">${LANGS.map((l) => `<a href="${root}${LANG_PATH[l]}${GUID_PAGE}" class="lang-link${l === lang ? ' lang-active' : ''}"${l === lang ? ' aria-current="true"' : ''}>${l.toUpperCase()}</a>`).join('')}</nav>`
  const list = (items: string[]) => `<ul>${items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`
  return `${pageHead({
    htmlLang: ui.htmlLang, noindex: !INDEXED_LANGS.has(lang), url, title: c.title, desc: c.desc, ogTitle: c.title, ogLocale: ui.ogLocale,
    ogImg: fixCoverUrl(lang, 'schema'), ogImgAlt: c.title, slug: null, jsonLd, altLinksHtml: guidAlternates('  <link'),
  }).replace('</style>', `${GUID_STYLE}</style>`)}
<body>
${renderHeader(ui, root, appHome, switcher)}
  <div class="container">
    <nav class="breadcrumb"><a href="${root}${appHome}">${esc(ui.home)}</a> · <a href="${root}${langPath}fix/">${esc(ui.checks)}</a> · <span>${esc(ui.fGuids)}</span></nav>
  </div>
  <main>
    <section class="hero"><div class="container">
      <div class="tool-badge">${esc(c.badge)}</div>
      <h1>${h1}</h1>
      <p class="hero-desc">${esc(c.hero)}</p>
      <div class="cta-row"><a href="${open}" class="cta-primary">${esc(c.cta)}</a><span class="cta-note">${esc(c.note)}</span></div>
    </div></section>

    <section class="section divider"><div class="container">
      <h2 class="section-title">${esc(t.title)}</h2>
      <p class="section-sub">${esc(t.sub)}</p>
      <div class="guid-tool" id="guidTool" data-t="${esc(JSON.stringify(words))}">
        <div>
          <label for="guidIn">${esc(t.label)}</label>
          <textarea id="guidIn" rows="5" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="2O2Fr$t4X7Zf8NOew3FLOH&#10;0YvctVUKr0kugbFTf53O9L"></textarea>
          <p id="guidSummary" class="guid-summary" role="status"></p>
          <ul id="guidList" class="guid-list"></ul>
        </div>
        <div>
          <label for="guidOut">${esc(t.genLabel)}</label>
          <input id="guidOut" type="text" readonly />
          <div class="guid-btns"><button id="guidGen" type="button">${esc(t.gen)}</button><button id="guidCopy" type="button" disabled>${esc(t.copy)}</button></div>
        </div>
      </div>
    </div></section>

    <section class="section divider"><div class="container">
      <h2 class="section-title" style="margin-bottom:24px">${esc(c.stepsTitle)}</h2>
      <div class="steps">${c.steps.map(([n, x], i) => `
        <div class="step"><div class="step-n">${i + 1}</div><div class="step-title">${esc(n)}</div><div class="step-desc">${esc(x)}</div></div>`).join('')}
      </div>
    </div></section>

    <section class="section divider"><div class="container">
      <h2 class="section-title">${esc(c.causesTitle)}</h2>
      <p class="section-sub">${esc(c.causesSub)}</p>
      <table class="causes-table"><thead><tr><th>${esc(c.th[0])}</th><th>${esc(c.th[1])}</th></tr></thead>
        <tbody>${c.causes.map(([a, b]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td></tr>`).join('')}</tbody></table>
    </div></section>

    <section class="section divider"><div class="container">
      <h2 class="section-title" style="margin-bottom:24px">${esc(c.fixTitle)}</h2>
      <div class="two"><div><h3>${esc(c.changes)}</h3>${list(c.changed)}</div><div><h3>${esc(c.same)}</h3>${list(c.kept)}</div></div>
      <p class="guid-warn">${esc(c.warn)}</p>
    </div></section>

    <section class="section divider"><div class="container guid-faq">
      <h2 class="section-title">${esc(c.faqTitle)}</h2>${c.faq.map(([q, a]) => `
      <h3>${esc(q)}</h3><p>${esc(a)}</p>`).join('')}
    </div></section>

    <section class="cta-bottom"><div class="container">
      <h2>${esc(c.endTitle)}</h2>
      <p>${esc(c.endBody.replace('{rules}', String(RULE_COUNT)))}</p>
      <a href="${root}${appHome}" class="cta-primary">${esc(c.endCta)}</a>
    </div></section>
  </main>
${footer(ui, root, appHome, langPath)}
  <script defer src="${root}seo/guid-tool.js"></script>
</body>
</html>
`
}

// ── Hub page ───────────────────────────────────────────────────────────────────

/** Fixed display order for categories; unknown categories sort last. Shared by
 *  the hub, the category pages and the sitemap so the silo stays consistent. */
const CATEGORY_ORDER = ['schema', 'spatial', 'quality', 'classification', 'lod', 'iso19650', 'mep', 'clash']

/** Group rule bases by category, returning the categories in CATEGORY_ORDER. */
function categoriesOf(bases: RuleBase[]): { cats: string[]; byCat: Map<string, RuleBase[]> } {
  const byCat = new Map<string, RuleBase[]>()
  for (const b of bases) {
    const arr = byCat.get(b.category) ?? []
    arr.push(b)
    byCat.set(b.category, arr)
  }
  const cats = [...byCat.keys()].sort((a, b) => {
    const ia = CATEGORY_ORDER.indexOf(a), ib = CATEGORY_ORDER.indexOf(b)
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib)
  })
  return { cats, byCat }
}

/**
 * Every rule that has a guide, grouped by category in CATEGORY_ORDER, with its
 * label in `lang` and the root-relative path of its guide in that language.
 * The validator landings (generate-core-landings.ts) list it so the page that
 * owns "IFC validator" states what is checked and links each rule to its fix.
 */
export interface RuleIndexGroup { cat: string; label: string; rules: { ruleId: string; label: string; path: string; severity: string }[] }
export function ruleIndex(lang: Lang, localesDir: string): RuleIndexGroup[] {
  const loc = loadLocaleData(localesDir)[lang]
  // The rules with a hand-written guide (GUIDs) have no generated page but are
  // checked all the same; they keep their place, linked to that guide.
  const handwritten: RuleBase[] = [...SKIP].filter((id) => RULE_METADATA[id]).map((ruleId) => ({
    ruleId, slug: slugOf(ruleId), category: RULE_METADATA[ruleId].category ?? 'quality',
    standard: '', severity: RULE_METADATA[ruleId].defaultSeverity ?? 'warning', autoFixable: true,
  }))
  const { cats, byCat } = categoriesOf([...buildBases(), ...handwritten])
  return cats.map((cat) => ({
    cat,
    label: catLabelOf(cat, loc),
    rules: (byCat.get(cat) ?? []).map((b) => ({
      ruleId: b.ruleId,
      label: labelOf(b.ruleId, lang),
      path: `/${fixGuidePath(b.ruleId, lang)}`,
      severity: b.severity,
    })),
  }))
}

function catLabelOf(cat: string, loc: LocaleData): string {
  return loc.catFull[cat] ?? VALIDATION_CATEGORY_LABELS[cat as keyof typeof VALIDATION_CATEGORY_LABELS] ?? cat
}

/**
 * Where a hub reader goes next besides the checker: the blog's model-checker
 * pillar (the page meant to win "IFC model checker" / "IFC model validation"),
 * the plans, and on the classification category the classification checker.
 * Search Console (2026-11-10): /fix/ and /fix/category/classification/ had
 * 2,500 impressions and 6 clicks, and linked to neither.
 */
function hubNextLinks(ui: UI, lang: Lang, root: string, cat?: string): string {
  const langPath = LANG_PATH[lang]
  const links = [
    `<a href="${root}${langPath}blog/ifc-model-checker/">${esc(ui.hubGuide)}</a>`,
    `<a href="${root}${pricingPath(lang).slice(1)}">${esc(ui.hubPlans)}</a>`,
  ]
  if (cat === 'classification') {
    const tool = toolLandings(lang).find((t) => t.key === 'classification')
    if (tool) links.unshift(`<a href="${root}${tool.path}">${esc(tool.label)}</a>`)
  }
  return `<p class="hub-next">${links.join(' <span aria-hidden="true">·</span> ')}</p>`
}

/**
 * Search Console (2026-11-10, query × page): Google showed the hub for
 * "ifc model validation" (768 impressions, position 67) and other tool
 * queries, none of which it answers. The hub is the reference of the errors;
 * the validator landing owns the tool query, and the comparison post owns
 * "best IFC model checkers". Both get a link with the query as its anchor.
 */
function hubOwnerLinks(ui: UI, lang: Lang, root: string): string {
  const langPath = LANG_PATH[lang]
  const links = [
    `<a href="${root}${validatorPath(lang)}">${esc(ui.hubValidate)}</a>`,
    `<a href="${root}${langPath}blog/best-ifc-model-checkers-2026/">${esc(ui.hubCompare)}</a>`,
  ]
  return `<p class="hub-next hub-owners">${links.join(' <span aria-hidden="true">·</span> ')}</p>`
}

/** The capture shown on the hub in the reader's language, and its WebP cuts. */
export function hubImage(lang: string) {
  const base = `images/fix/ifc-validation-errors-by-rule${lang === 'en' ? '' : `-${lang}`}`
  return { src: `${base}.jpg`, large: `${base}.webp`, small: `${base}-800.webp`, width: 1600, height: 900 }
}

function renderHub(bases: RuleBase[], lang: Lang, loc: LocaleData): string {
  const ui = UIS[lang]
  const langPath = LANG_PATH[lang]
  const appHome = APP_HOME[lang]
  const root = langPath === '' ? '../' : '../../' // page is /[lang/]fix/
  const url = `${SITE}/${langPath}fix/`
  const ogImg = ogImage(lang)

  const { cats, byCat } = categoriesOf(bases)

  const groupsHtml = cats.map((cat) => {
    const rules = byCat.get(cat) ?? []
    const catLabel = catLabelOf(cat, loc)
    const cards = rules.map((r) => {
      const label = labelOf(r.ruleId, lang)
      const { summary } = remOf(r.ruleId, lang)
      const sev = loc.severity[r.severity] ?? r.severity
      return `
          <a class="rule-card" href="./${r.slug}/">
            <div class="rc-t">${esc(label)} <span class="rc-sev sev-${r.severity}">${esc(sev)}</span></div>
            <div class="rc-d">${esc(clip(summary, 180))}</div>
          </a>`
    }).join('')
    // Heading links to the dedicated category silo page.
    return `
      <div class="cat-group">
        <h3 class="cat-h"><a href="./category/${cat}/">${esc(catLabel)} →</a></h3>
        <div class="rule-list">${cards}
        </div>
      </div>`
  }).join('')

  // What a validation checks, by category: how many checks, how severe, and
  // three of them by name. Built from the rule metadata, so it cannot drift.
  const sevCount = (rules: RuleBase[]): string => (['error', 'warning', 'info'] as const)
    .map((k) => ({ k, n: rules.filter((r) => r.severity === k).length }))
    .filter((x) => x.n > 0)
    .map((x) => `<span class="rc-sev sev-${x.k}">${x.n} ${esc(loc.severity[x.k] ?? x.k)}</span>`)
    .join(' ')
  const summaryRows = cats.map((cat) => {
    const rules = byCat.get(cat) ?? []
    const examples = rules.slice(0, 3).map((r) => `<a href="./${r.slug}/">${esc(labelOf(r.ruleId, lang))}</a>`).join(', ')
    return `
            <tr><th scope="row"><a href="./category/${cat}/">${esc(catLabelOf(cat, loc))}</a></th><td>${rules.length}</td><td>${sevCount(rules)}</td><td>${examples}</td></tr>`
  }).join('')
  const steps = [
    { name: ui.sOpenName, text: ui.sOpenText },
    { name: ui.sValidateName, text: ui.hubCtaBody },
    { name: ui.sRevalName, text: ui.sRevalText },
  ].map((st, i) => `
          <div class="step">
            <div class="step-n">${String(i + 1).padStart(2, '0')}</div>
            <div class="step-title">${esc(st.name)}</div>
            <div class="step-desc">${esc(st.text)}</div>
          </div>`).join('')
  const img = hubImage(lang)
  const imgUrl = `${SITE}/${img.src}`

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'CollectionPage', '@id': url, url, name: ui.hubTitle + ui.hubTitleSuffix, description: ui.hubMeta, isPartOf: { '@id': `${SITE}/` }, inLanguage: lang, primaryImageOfPage: { '@id': `${imgUrl}#image` } },
      {
        '@type': 'ImageObject', '@id': `${imgUrl}#image`, contentUrl: imgUrl, url: imgUrl, width: img.width, height: img.height,
        name: ui.hubImgAlt, caption: ui.hubImgCap, representativeOfPage: true, inLanguage: lang,
        creator: { '@type': 'Organization', name: 'IFC Viewer Online', url: `${SITE}/` },
        creditText: 'IFC Viewer Online', copyrightNotice: '© 2026 IFC Viewer Online',
        license: `${SITE}/terms/`, acquireLicensePage: `${SITE}/terms/`,
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'IFC Viewer Online', item: `${SITE}/${appHome}` },
          { '@type': 'ListItem', position: 2, name: ui.checks, item: url },
        ],
      },
      {
        '@type': 'ItemList',
        itemListElement: bases.map((b, i) => ({ '@type': 'ListItem', position: i + 1, name: labelOf(b.ruleId, lang), url: `${SITE}/${langPath}fix/${b.slug}/` })),
      },
    ],
  }

  return `${pageHead({
    htmlLang: ui.htmlLang,
    noindex: !INDEXED_LANGS.has(lang),
    url,
    // Only the <title> is budget-bound: og:title and the JSON-LD name are shown
    // in full by the surfaces that read them, so they keep the count.
    title: composeTitle(ui.hubTitle, ui.hubTitleSuffix),
    desc: ui.hubMeta,
    ogTitle: ui.hubTitle + ui.hubTitleSuffix,
    ogLocale: ui.ogLocale,
    ogImg,
    ogImgAlt: ui.hubTitle + ui.hubTitleSuffix,
    slug: null,
    jsonLd,
  })}
<body>
${renderHeader(ui, root, appHome, langSwitcher(lang, root, ''))}

  <main>

    <section class="hero">
      <div class="container">
        <div class="tool-badge">${esc(ui.hubBadge(bases.length + 2))}</div>
        <h1>${esc(ui.hubH1Pre)} <span class="accent">${esc(ui.hubH1Accent)}</span></h1>
        <p class="hero-desc">${esc(ui.hubHeroDesc)}</p>
        <div class="cta-row">
          <a href="${root}${appHome}" class="cta-primary">${esc(ui.hubCta)}</a>
          <span class="cta-note">${esc(ui.hubNote)}</span>
        </div>
        ${hubNextLinks(ui, lang, root)}
        ${hubOwnerLinks(ui, lang, root)}
      </div>
    </section>

    <section class="section divider">
      <div class="container">
        <h2 class="section-title">${esc(ui.hubSumTitle)}</h2>
        <p class="section-sub">${esc(ui.hubSumSub)}</p>
        <div class="table-scroll">
        <table class="causes-table hub-table">
          <thead><tr><th>${esc(ui.mCategory)}</th><th>${esc(ui.thChecks)}</th><th>${esc(ui.mSeverity)}</th><th>${esc(ui.thExamples)}</th></tr></thead>
          <tbody>${summaryRows}
          </tbody>
        </table>
        </div>
        <figure class="hub-figure">
          <img src="${root}${img.src}" srcset="${root}${img.small} 800w, ${root}${img.large} 1600w" sizes="(max-width: 1100px) 100vw, 1040px" width="${img.width}" height="${img.height}" alt="${esc(ui.hubImgAlt)}" loading="lazy" decoding="async">
          <figcaption>${esc(ui.hubImgCap)}</figcaption>
        </figure>
      </div>
    </section>

    <section class="section divider">
      <div class="container">
        <h2 class="section-title">${esc(ui.howTitle)}</h2>
        <p class="section-sub">${esc(ui.howSub)}</p>
        <div class="steps">${steps}
        </div>
      </div>
    </section>

    <section class="section divider">
      <div class="container">
        <h2 class="section-title">${esc(ui.hubRefTitle)}</h2>
        <p class="section-sub">${esc(ui.hubRefSubPre)}<a class="accent" href="${root}${LANG_PATH[lang]}${GUID_PAGE}">${esc(ui.hubRefLink)}</a>${esc(ui.hubRefSubPost)}</p>
${groupsHtml}
      </div>
    </section>

    <section class="cta-bottom">
      <div class="container">
        <h2>${esc(ui.hubCtaTitle)}</h2>
        <p>${esc(ui.hubCtaBody)}</p>
        <a href="${root}${appHome}" class="cta-primary">${esc(ui.hubCtaBtn)}</a>
      </div>
    </section>

  </main>
${footer(ui, root, appHome, langPath)}
</body>
</html>
`
}

// ── Category page ────────────────────────────────────────────────────────────
// /[lang/]fix/category/<cat>/ — a focused silo for one validation category. Lists
// every rule in that category, links back up to the hub and across to its rule
// pages, and carries CollectionPage + BreadcrumbList + ItemList JSON-LD. Adds a
// middle tier to the internal-link graph (hub → category → rule) for topical
// authority, all from data already in the repo.

function renderCategoryPage(cat: string, rules: RuleBase[], lang: Lang, loc: LocaleData): string {
  const ui = UIS[lang]
  const langPath = LANG_PATH[lang]
  const appHome = APP_HOME[lang]
  const root = langPath === '' ? '../../../' : '../../../../' // page is /[lang/]fix/category/<cat>/
  const fixRoot = '../../' // /[lang/]fix/category/<cat>/ is always two levels below /[lang/]fix/
  const url = catUrl(langPath, cat)
  const ogImg = fixCoverUrl(lang, cat)
  const catLabel = catLabelOf(cat, loc)
  const n = rules.length
  const title = composeTitle(ui.catTitle(catLabel, n), ui.catTitleSuffix(n))
  const metaDesc = clip(ui.catMeta(catLabel, n), 158)

  const cards = rules.map((r) => {
    const label = labelOf(r.ruleId, lang)
    const { summary } = remOf(r.ruleId, lang)
    return `
          <a class="rule-card" href="${fixRoot}${r.slug}/">
            <div class="rc-t">${esc(label)}</div>
            <div class="rc-d">${esc(clip(summary, 96))}</div>
          </a>`
  }).join('')

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'CollectionPage', '@id': url, url, name: title, description: metaDesc, isPartOf: { '@id': `${SITE}/${langPath}fix/` }, inLanguage: lang },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'IFC Viewer Online', item: `${SITE}/${appHome}` },
          { '@type': 'ListItem', position: 2, name: ui.checks, item: `${SITE}/${langPath}fix/` },
          { '@type': 'ListItem', position: 3, name: catLabel, item: url },
        ],
      },
      {
        '@type': 'ItemList',
        itemListElement: rules.map((r, i) => ({ '@type': 'ListItem', position: i + 1, name: labelOf(r.ruleId, lang), url: `${SITE}/${langPath}fix/${r.slug}/` })),
      },
    ],
  }

  return `${pageHead({
    htmlLang: ui.htmlLang,
    noindex: !INDEXED_LANGS.has(lang),
    url,
    title,
    desc: metaDesc,
    keywords: ui.keywords(catLabel, catLabel),
    ogTitle: title,
    ogLocale: ui.ogLocale,
    ogImg,
    ogImgAlt: title,
    slug: null,
    altLinksHtml: catAltLinks(cat),
    jsonLd,
  })}
<body>
${renderHeader(ui, root, appHome, langSwitcher(lang, root, `category/${cat}/`))}

  <div class="container">
    <nav class="breadcrumb"><a href="${root}${appHome}">${esc(ui.home)}</a> · <a href="${fixRoot}">${esc(ui.checks)}</a> · <span>${esc(catLabel)}</span></nav>
  </div>

  <main>

    <section class="hero">
      <div class="container">
        <div class="tool-badge">${esc(catLabel)} · ${esc(ui.hubBadge(n))}</div>
        <h1>${esc(ui.hubH1Pre)} <span class="accent">${esc(catLabel)}</span></h1>
        <p class="hero-desc">${esc(ui.catMeta(catLabel, n))}</p>
        <div class="cta-row">
          <a href="${root}${appHome}" class="cta-primary">${esc(ui.hubCta)}</a>
          <span class="cta-note">${esc(ui.hubNote)}</span>
        </div>
        ${hubNextLinks(ui, lang, root, cat)}
      </div>
    </section>

    <section class="section divider">
      <div class="container">
        <h2 class="section-title">${esc(ui.relatedTitle(catLabel))}</h2>
        <div class="rule-list">${cards}
        </div>
      </div>
    </section>

    <section class="cta-bottom">
      <div class="container">
        <h2>${esc(ui.hubCtaTitle)}</h2>
        <p>${esc(ui.hubCtaBody)}</p>
        <a href="${root}${appHome}" class="cta-primary">${esc(ui.hubCtaBtn)}</a>
      </div>
    </section>

  </main>
${footer(ui, root, appHome, langPath)}
</body>
</html>
`
}

// ── Sitemap injection (EN + ES, each with both alternates) ─────────────────────

function sitemapEntries(bases: RuleBase[], lastmod: string): string {
  const alternates = (slug: string | null): string => {
    const lines = indexedLangs().map((l) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${fixUrl(LANG_PATH[l], slug)}" />`)
    lines.push(`    <xhtml:link rel="alternate" hreflang="x-default" href="${fixUrl('', slug)}" />`)
    return lines.join('\n')
  }
  const entry = (langPath: string, slug: string | null, prio: string) => `
  <url>
    <loc>${fixUrl(langPath, slug)}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>${prio}</priority>
${alternates(slug)}
  </url>`
  // Category pages have their own URL space (/fix/category/<cat>/) + alternates.
  const catAlternates = (cat: string): string => {
    const lines = indexedLangs().map((l) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${catUrl(LANG_PATH[l], cat)}" />`)
    lines.push(`    <xhtml:link rel="alternate" hreflang="x-default" href="${catUrl('', cat)}" />`)
    return lines.join('\n')
  }
  const catEntry = (langPath: string, cat: string) => `
  <url>
    <loc>${catUrl(langPath, cat)}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.65</priority>
${catAlternates(cat)}
  </url>`

  const { cats } = categoriesOf(bases)
  // Only indexable languages are listed: submitting a noindex URL in a sitemap
  // is a contradictory signal and spends the crawl budget we are trying to save.
  let xml = `\n  <!-- Programmatic: IFC checks hub + category pages + per-rule fix pages (${indexedLangs().map((l) => l.toUpperCase()).join(' + ')}) -->`
  for (const lang of indexedLangs()) {
    const lp = LANG_PATH[lang]
    xml += entry(lp, null, '0.7')
    xml += `\n  <url>\n    <loc>${guidUrl(lang)}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>0.8</priority>\n${guidAlternates('    <xhtml:link')}\n  </url>`
    for (const cat of cats) xml += catEntry(lp, cat)
    for (const b of bases) xml += entry(lp, b.slug, '0.6')
  }
  return xml
}

// ── Public entry point ─────────────────────────────────────────────────────────

export interface FixPagesResult {
  /** Number of per-rule pages written (excludes hubs). */
  pages: number
  /** Number of hub pages written. */
  hubs: number
  /** Number of GUID guide pages written (one per language). */
  guid: number
  /** Number of per-category silo pages written (across all languages). */
  categories: number
  /** Languages emitted. */
  langs: number
  /** Pages that failed to render/write (0 = clean). */
  errors: number
  /** Whether the sitemap was updated this run. */
  sitemap: boolean
  /** Whether llms.txt got the "how to fix" section this run. */
  llms: boolean
}

/**
 * A markdown section for llms.txt mapping "how to fix <X>" intents to the static
 * guide URLs — so LLM-based search (ChatGPT, Perplexity, etc.) can surface the
 * right remediation page. EN URLs only (the canonical entry points).
 */
function llmsFixSection(bases: RuleBase[]): string {
  const lines = [
    '',
    '## How to fix IFC validation errors',
    '',
    `Per-rule "how to fix" guides with concrete steps for Revit, ArchiCAD, Tekla and Allplan. Available in ${LANGS.length} languages (${LANGS.map((l) => l.toUpperCase()).join(', ')}).`,
    '',
    `- All checks (hub): ${SITE}/fix/`,
  ]
  const { cats } = categoriesOf(bases)
  for (const cat of cats) {
    const catLabel = VALIDATION_CATEGORY_LABELS[cat as keyof typeof VALIDATION_CATEGORY_LABELS] ?? cat
    lines.push(`- Fix ${catLabel} issues in IFC (category): ${catUrl('', cat)}`)
  }
  for (const b of bases) {
    lines.push(`- Fix ${labelOf(b.ruleId, 'en')} in IFC: ${SITE}/fix/${b.slug}/`)
  }
  lines.push(`- Fix duplicate GUIDs in IFC: ${SITE}/tools/fix-duplicate-guids/`)
  lines.push('')
  return lines.join('\n')
}

/**
 * Fail-fast validation that every declared language is fully configured. Catches
 * the most common mistake when adding a language (forgetting a UI block) at the
 * start of the build with a clear message, instead of emitting `undefined` HTML.
 */
function assertConfig(): void {
  for (const lang of LANGS) {
    if (!UIS[lang]) throw new Error(`[fix-pages] Missing UI block (UIS) for language "${lang}". Add it before building.`)
    if (LANG_PATH[lang] === undefined) throw new Error(`[fix-pages] Missing LANG_PATH for language "${lang}".`)
    if (APP_HOME[lang] === undefined) throw new Error(`[fix-pages] Missing APP_HOME for language "${lang}".`)
  }
}

/**
 * Generate, for every language in LANGS: a /<lang>/fix/ hub + one
 * /<lang>/fix/<slug>/ page per rule into `distDir`, and inject all URLs into
 * distDir/sitemap.xml. Returns a summary of what was written.
 */
export function generateFixPages(distDir: string): FixPagesResult {
  assertConfig()

  const bases = buildBases()
  const result: FixPagesResult = { pages: 0, hubs: 0, guid: 0, categories: 0, langs: LANGS.length, errors: 0, sitemap: false, llms: false }
  if (bases.length === 0) return result

  // Detect which localised OG images actually shipped to dist (graceful fallback).
  OG_AVAILABLE.clear()
  for (const lang of LANGS) {
    if (existsSync(path.join(distDir, `og-image-${lang}.png`))) OG_AVAILABLE.add(lang)
  }

  // Detect which fix-cover images were generated (public/fix/covers/<lang>/<cat>.png
  // are copied to dist by Vite's public-dir handling).
  FIX_COVER_AVAILABLE.clear()
  const COVER_CATS = ['schema', 'spatial', 'quality', 'classification', 'lod', 'iso19650', 'mep', 'clash']
  for (const lang of LANGS) {
    for (const cat of COVER_CATS) {
      if (existsSync(path.join(distDir, 'fix', 'covers', lang, `${cat}.png`)))
        FIX_COVER_AVAILABLE.add(`${lang}/${cat}`)
    }
  }

  // The hub's capture carries its credit and licence inside the file, like the
  // blog's pictures (image-metadata.ts).
  for (const lang of LANGS) {
    const rel = hubImage(lang).src
    const file = path.join(distDir, rel)
    if (!existsSync(file)) continue
    try {
      writeFileSync(file, withRights(readFileSync(file), {
        creator: 'IFC Viewer Online',
        credit: 'IFC Viewer Online',
        copyright: '© 2026 IFC Viewer Online',
        webStatement: `${SITE}/terms/`,
        licensorUrl: `${SITE}/terms/`,
        description: UIS[lang].hubImgCap,
        sourceType: 'screenCapture',
      }))
    } catch (err) {
      // eslint-disable-next-line no-console
      console.warn(`[fix-pages] could not write rights metadata into ${rel}: ${(err as Error).message}`)
    }
  }

  const localesDir = path.resolve(distDir, '..', 'src', 'locales')
  const localeData = loadLocaleData(localesDir)

  for (const lang of LANGS) {
    const langPath = LANG_PATH[lang]
    const loc = localeData[lang]

    for (const b of bases) {
      try {
        const related = bases
          .filter((r) => r.category === b.category && r.ruleId !== b.ruleId)
          .slice(0, 5)
          .map((r) => ({ slug: r.slug, label: labelOf(r.ruleId, lang) }))
        const dir = path.join(distDir, langPath, 'fix', b.slug)
        mkdirSync(dir, { recursive: true })
        writeFileSync(path.join(dir, 'index.html'), renderRulePage(b, lang, loc, related))
        result.pages++
      } catch (err) {
        result.errors++
        // eslint-disable-next-line no-console
        console.warn(`[fix-pages] failed to write ${lang}/fix/${b.slug}/: ${(err as Error).message}`)
      }
    }

    try {
      const dir = path.join(distDir, langPath, GUID_PAGE)
      mkdirSync(dir, { recursive: true })
      writeFileSync(path.join(dir, 'index.html'), renderGuidPage(lang))
      result.guid++
    } catch (err) {
      result.errors++
      // eslint-disable-next-line no-console
      console.warn(`[fix-pages] failed to write ${lang}/${GUID_PAGE}: ${(err as Error).message}`)
    }

    // Per-category silo pages: /[lang/]fix/category/<cat>/
    const { cats, byCat } = categoriesOf(bases)
    for (const cat of cats) {
      try {
        const rules = byCat.get(cat) ?? []
        const dir = path.join(distDir, langPath, 'fix', 'category', cat)
        mkdirSync(dir, { recursive: true })
        writeFileSync(path.join(dir, 'index.html'), renderCategoryPage(cat, rules, lang, loc))
        result.categories++
      } catch (err) {
        result.errors++
        // eslint-disable-next-line no-console
        console.warn(`[fix-pages] failed to write ${lang}/fix/category/${cat}/: ${(err as Error).message}`)
      }
    }

    try {
      const hubDir = path.join(distDir, langPath, 'fix')
      mkdirSync(hubDir, { recursive: true })
      writeFileSync(path.join(hubDir, 'index.html'), renderHub(bases, lang, loc))
      result.hubs++
    } catch (err) {
      result.errors++
      // eslint-disable-next-line no-console
      console.warn(`[fix-pages] failed to write ${lang}/fix/ hub: ${(err as Error).message}`)
    }
  }

  // Sitemap injection (idempotent — skips if already injected this build).
  const sitemapPath = path.join(distDir, 'sitemap.xml')
  if (existsSync(sitemapPath)) {
    const xml = readFileSync(sitemapPath, 'utf-8')
    if (!xml.includes(`${SITE}/fix/`)) {
      const lastmod = new Date().toISOString().slice(0, 10)
      writeFileSync(sitemapPath, xml.replace('</urlset>', `${sitemapEntries(bases, lastmod)}\n\n</urlset>`))
      result.sitemap = true
    }
  } else {
    // eslint-disable-next-line no-console
    console.warn('[fix-pages] dist/sitemap.xml not found — fix pages were not added to the sitemap.')
  }

  // llms.txt injection — AI/LLM discoverability (idempotent).
  const llmsPath = path.join(distDir, 'llms.txt')
  if (existsSync(llmsPath)) {
    const txt = readFileSync(llmsPath, 'utf-8')
    if (!txt.includes('## How to fix IFC validation errors')) {
      writeFileSync(llmsPath, `${txt.trimEnd()}\n${llmsFixSection(bases)}`)
      result.llms = true
    }
  }

  return result
}
