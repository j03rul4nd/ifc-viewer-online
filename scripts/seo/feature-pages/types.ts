// Shape of the copy behind scripts/seo/generate-feature-pages.ts.
//
// One page per feature, written to be the link in a forum thread or a post:
// the pain and a measured number first, a real capture, before/after, three
// proofs, then one call to action. Text is plain; prices and plan names are
// {{price.…}} / {{plan.…}} tokens (src/lib/pricing/plans.ts). Every figure is
// what the app printed in the capture it sits next to (pages.ts says which).

export type Feature = 'clash' | 'delivery' | 'report' | 'heavy' | 'autofix'
export type Lang = 'en' | 'es' | 'de' | 'fr' | 'pt' | 'it' | 'ca' | 'zh' | 'ja' | 'th'

export interface FeatureCopy {
  /** <title>, at most 60 characters. */
  title: string
  /** Meta description, at most 160 characters. */
  desc: string
  /** Short feature name, for links between the pages. */
  nav: string
  /** One-line value statement shown above the h1. */
  kicker: string
  /** h1: the pain, then the result. */
  h1: [string, string]
  lead: string
  /** The one button: try it free. */
  cta: string
  /** Line under the button: what is free today, what is early access. */
  note: string
  /** Hero capture and second capture: alt text and caption. */
  shots: [{ alt: string; cap: string }, { alt: string; cap: string }]
  /** Before / after, three items each. */
  before: [string, string, string]
  after: [string, string, string]
  /** Three proofs: a figure and what it measures. */
  proofs: [[string, string], [string, string], [string, string]]
  /** Three steps. */
  how: [[string, string], [string, string], [string, string]]
  faq: [[string, string], [string, string], [string, string]]
  /** Email block: heading and line under it. */
  formH: string
  formSub: string
}

export interface UiCopy {
  home: string
  beforeLabel: string
  beforeH: string
  afterH: string
  proofLabel: string
  proofH: string
  howLabel: string
  howH: string
  faqTitle: string
  related: string
  emailLabel: string
  emailPh: string
  emailBtn: string
  saving: string
  ok: string
  err: string
  /** Line under the form. */
  privacy: string
  /** Second, quieter link next to the email form. */
  tryFree: string
  /** Badge on early-access features. */
  early: string
}

export interface LangCopy { ui: UiCopy; pages: Record<Feature, FeatureCopy> }
