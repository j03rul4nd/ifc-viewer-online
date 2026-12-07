// Shape of the copy behind scripts/seo/generate-terrain-landing.ts.
//
// Text is plain, with one piece of markup: [link text](key), where key is one
// of the keys linkTarget() knows (viewer, gis, blogTerrain). The generator turns
// it into a link in the page's own language, so a translation never carries a URL.

export type Lang = 'en' | 'es' | 'de' | 'fr' | 'pt' | 'it' | 'ca' | 'zh' | 'ja' | 'th'

export interface TerrainCopy {
  /** <title>, at most 60 characters. */
  title: string
  /** Meta description, at most 160 characters. */
  desc: string
  /** Short name for links (home, footer). */
  nav: string
  kicker: string
  h1: [string, string]
  lead: string
  /** Button: opens the live scene below. */
  cta: string
  /** Second link: the free viewer. */
  cta2: string
  hero: { alt: string; cap: string }
  /** Before/after slider: the same view in the Simple and the Presentation look. */
  compare: { label: string; h2: string; sub: string; before: string; after: string; range: string; alt: [string, string] }
  /** What Presentation adds, one card each. */
  features: { label: string; h2: string; items: { h: string; p: string }[] }
  /** Gallery, in the order of pages.ts GALLERY. */
  gallery: { label: string; h2: string; shots: { alt: string; cap: string }[] }
  /** The live scene behind a click (facade). */
  live: { label: string; h2: string; p: string; button: string; note: string; title: string }
  steps: { label: string; h2: string; items: { h: string; p: string }[] }
  /** What is measured data and what is drawn for the picture. */
  honest: { label: string; h2: string; ps: string[] }
  faqLabel: string
  faqTitle: string
  faq: [string, string][]
  credits: { label: string; p: string }
  home: string
  /** Link text to the georeferencing post. */
  georef: string
  related: string
  bottom: [string, string]
}
