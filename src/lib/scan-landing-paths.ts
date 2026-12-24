// Where the scan viewer pages (LAS/LAZ and E57) live in each language. The
// pages are written by scripts/seo/generate-core-landings.ts; the blog links
// to them from here.

export type ScanLandingLang = 'en' | 'es' | 'de' | 'fr' | 'pt' | 'it' | 'ca' | 'zh' | 'ja' | 'th'

/** Path of each page, without slashes at the ends. */
export const LAS_SLUG: Record<ScanLandingLang, string> = {
  en: 'las-laz-viewer',
  es: 'es/visor-las-laz',
  de: 'de/las-laz-viewer',
  fr: 'fr/visionneuse-las-laz',
  pt: 'pt/visualizador-las-laz',
  it: 'it/visualizzatore-las-laz',
  ca: 'ca/visor-las-laz',
  zh: 'zh/las-laz-viewer',
  ja: 'ja/las-laz-viewer',
  th: 'th/las-laz-viewer',
}

export const E57_SLUG: Record<ScanLandingLang, string> = {
  en: 'e57-viewer',
  es: 'es/visor-e57',
  de: 'de/e57-viewer',
  fr: 'fr/visionneuse-e57',
  pt: 'pt/visualizador-e57',
  it: 'it/visualizzatore-e57',
  ca: 'ca/visor-e57',
  zh: 'zh/e57-viewer',
  ja: 'ja/e57-viewer',
  th: 'th/e57-viewer',
}
