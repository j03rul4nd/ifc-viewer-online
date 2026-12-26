/**
 * Shapes shared by the per-language mail copy files (./en.ts, ./es.ts, …).
 * Each language is written natively, not translated line by line.
 */

export type MailInterest = 'delivery_control' | 'clash' | 'streaming' | 'report_19' | 'project_plan' | 'pro' | 'other'

/**
 * Lifecycle letters. `welcome` = signed-in user who reserved Pro (source
 * `checkout_disabled:*`); the rest are sent on product events or, for
 * `payments_open`, once to the waitlist.
 */
export type LifecycleKind =
  | 'welcome'
  | 'signin_welcome'
  | 'first_upload'
  | 'performance_tips'
  | 'error_tips'
  | 'checkout_abandoned'
  | 'purchase_receipt'
  | 'payments_open'

export type MailKind = MailInterest | LifecycleKind

export const MAIL_LANGS = ['en', 'es', 'fr', 'de', 'pt', 'it', 'zh', 'ja', 'th', 'ca'] as const
export type MailLang = (typeof MAIL_LANGS)[number]

/** `path` is site-relative; the special value `@pricing` resolves to the localized pricing page. */
export interface Step { lead: string; text: string; link?: { label: string; path: string }; /** Only while the founder offer is open. */ founder?: true }

export interface Copy {
  subject: string
  pre: string
  /** Opening lines, one idea per paragraph. */
  open: string[]
  stepsTitle: string
  steps: Step[]
  image: { file: string; alt: string; caption: string }
  /** Optional personal photo shown after the opening (served from /email/). */
  photo?: { file: string; caption: string }
  /** After the picture: why it matters, then the honest status. */
  close: string[]
  ps: string
}

export interface Frame {
  reply: string
  sign: string
  place: string
  /** Footer for people who left their email on a waitlist. */
  why: string
  /** Footer for people who have an account (lifecycle letters). */
  whyAccount: string
  unsub: string
}

export interface LangPack { frame: Frame; copy: Record<MailKind, Copy> }
