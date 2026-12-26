// Shape of the copy behind scripts/seo/generate-offer-landings.ts.
//
// Text is plain, with one piece of markup: [link text](key), where key is one
// of LINK_KEYS (pages.ts). The generator turns it into a link in the page's own
// language, so a translation never carries a URL.

export type Offer = 'delivery' | 'report'
export type Lang = 'en' | 'es' | 'de' | 'fr' | 'pt' | 'it' | 'ca' | 'zh' | 'ja' | 'th'

export interface OfferCopy {
  /** <title>, at most 60 characters. */
  title: string
  /** Meta description, at most 160 characters. */
  desc: string
  /** Short name for links. */
  nav: string
  kicker: string
  /** h1 in two parts: the result, then how. */
  h1: [string, string]
  lead: string
  /** Primary button: jumps to the early-access form. */
  cta: string
  /** Second link: the live demo / free check. */
  cta2: string
  /** Says plainly what exists today and what is early access. */
  note: string
  hero: { alt: string; cap: string }
  /** Three measurable outcomes. `n` is the figure, always labelled as an estimate. */
  outcomes: { label: string; h2: string; items: { n: string; h: string; p: string }[] }
  /** The cost of doing nothing. */
  cost: { label: string; h2: string; ps: string[] }
  video: { label: string; h2: string; sub: string; title: string; cues: string[] }
  /** Interactive step demo: four steps, one still each. */
  steps: { label: string; h2: string; sub: string; items: { h: string; p: string; alt: string }[] }
  /** Plans that apply, as rows [plan, price, what you get]. */
  price: { label: string; h2: string; rows: ([string, string, string] | 'founder')[]; after: string }
  objections: { label: string; h2: string; items: [string, string][] }
  trust: { label: string; h2: string; items: string[] }
  faq: [string, string][]
  capture: { h2: string; p: string }
  bottom: [string, string]
}

/** The ROI calculator (delivery page). */
export interface RoiCopy {
  label: string
  h2: string
  sub: string
  models: string
  hours: string
  returned: string
  rate: string
  outHours: string
  outMoney: string
  outNet: string
  /** "{plan}" is replaced by the plan price. */
  vsPlan: string
  assumptionsH: string
  assumptions: string[]
  disclaimer: string
}

/** Strings shared by both pages of a language. */
export interface UiCopy {
  home: string
  pricing: string
  related: string
  faqLabel: string
  faqTitle: string
  earlyAccess: string
  /** "Step" before the number on the step demo tabs. */
  step: string
  prev: string
  next: string
  transcript: string
  email: string
  emailPlaceholder: string
  company: string
  send: string
  saving: string
  ok: string
  err: string
  privacy: string
  /** "Shown with sample data" under every capture. */
  sample: string
}

export interface LangCopy { ui: UiCopy; roi: RoiCopy; pages: Record<Offer, OfferCopy> }
