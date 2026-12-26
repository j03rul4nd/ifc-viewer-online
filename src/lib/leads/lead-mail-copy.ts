/**
 * Copy and renderer for the lead mails (waitlist confirmation per interest,
 * and the welcome a signed-in user gets when they reserve Pro).
 *
 * Voice: a personal letter from Joel, not a newsletter. Short lines, a small
 * true story, one thing worth doing today, one real capture of the product
 * with a caption, the honest status and a P.S. that asks for a reply.
 * Visual: a quiet masthead (wordmark + rule), a framed product capture with
 * an italic caption, a signature block. No tracking pixel, no buttons that
 * look like ads. Works in Gmail/Outlook and follows the reader's dark mode.
 * Copy lives per language in ./mail-copy/<lang>.ts, one file per site
 * language (src/i18n/registry.ts). Unknown locales get English.
 */
import { shotSrc } from '../blog-hero'
import { pricingPath } from '../pricing/pricing-paths'
import { founderOfferOpen } from '../pricing/founder-offer'
import { founderTerms } from '../pricing/founder-terms'
import { MAIL_LANGS, type LangPack, type MailKind, type MailLang } from './mail-copy/types'
import en from './mail-copy/en'
import { resolvePriceTokensDeep } from '../pricing/plans'
import es from './mail-copy/es'
import fr from './mail-copy/fr'
import de from './mail-copy/de'
import pt from './mail-copy/pt'
import it from './mail-copy/it'
import zh from './mail-copy/zh'
import ja from './mail-copy/ja'
import th from './mail-copy/th'
import ca from './mail-copy/ca'

export type { MailInterest, MailKind, LifecycleKind, MailLang } from './mail-copy/types'
export { MAIL_LANGS } from './mail-copy/types'

// Prices in the copy are {{price.…}} placeholders filled from src/lib/pricing/plans.ts.
const PACKS = Object.fromEntries(
  Object.entries({ en, es, fr, de, pt, it, zh, ja, th, ca }).map(([l, p]) => [l, resolvePriceTokensDeep(p, l)]),
) as Record<MailLang, LangPack>

/**
 * `[[founder:…]]` is said only while the founder offer is open, and so is a step
 * with `founder: true`; `{{founder}}` is the offer in full (founder-terms.ts).
 */
function atDate<T>(v: T, open: boolean, terms: string): T {
  if (typeof v === 'string') return v.replace(/\[\[founder:(.*?)\]\]/g, open ? '$1' : '').replace(/\{\{founder\}\}/g, () => terms) as T
  if (Array.isArray(v)) return v.filter((x) => open || !(x as { founder?: boolean } | null)?.founder).map((x) => atDate(x, open, terms)) as T
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, atDate(x, open, terms)])) as T
  return v
}

/** Letters to people with an account; their footer says so. */
const ACCOUNT_KINDS: ReadonlySet<MailKind> = new Set<MailKind>(['signin_welcome', 'first_upload', 'performance_tips', 'error_tips', 'checkout_abandoned', 'purchase_receipt'])

export function mailLang(locale: string): MailLang {
  const l = (locale || '').toLowerCase().split(/[-_]/)[0]
  return (MAIL_LANGS as readonly string[]).includes(l) ? (l as MailLang) : 'en'
}

/** A bare name is a blog picture; with a folder, a path from the root. Each letter shows its reader's language. */
const IMG = (f: string, lang: string) => `/${shotSrc(f.includes('/') ? f : `blog/images/${f}`, lang)}`

export interface RenderedMail { subject: string; preheader: string; html: string; text: string }

const esc = (s: string) => s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]!))

/** `scheme` only forces colours for previews; sent mail uses 'auto' (follows the reader). `now`: the day it is sent. */
export function renderLeadMail(
  kind: MailKind,
  locale: string,
  o: { base: string; unsubscribeUrl: string; scheme?: 'auto' | 'light' | 'dark'; now?: Date },
): RenderedMail {
  const lang = mailLang(locale)
  const pack = PACKS[lang]
  if (!pack.copy[kind]) throw new Error(`unknown mail kind: ${kind}`)
  const c = atDate(pack.copy[kind], founderOfferOpen(o.now ?? new Date()), founderTerms(lang).full)
  const f = { ...pack.frame, why: ACCOUNT_KINDS.has(kind) ? pack.frame.whyAccount : pack.frame.why }
  const url = (raw: string) => {
    const path = raw === '@pricing' ? pricingPath(lang) : raw
    const u = new URL(path, o.base)
    u.searchParams.set('utm_source', 'email')
    u.searchParams.set('utm_medium', 'lead')
    u.searchParams.set('utm_campaign', kind)
    return u.toString()
  }
  const img = new URL(IMG(c.image.file, lang), o.base).toString()
  const dark = o.scheme === 'dark'
  const fg = dark ? '#e8e6e1' : '#1b1b19' // theme-allow-color: email client
  const bg = dark ? '#151514' : '#ffffff' // theme-allow-color: email client
  const muted = dark ? '#9b9890' : '#6b6a65' // theme-allow-color: email client
  const rule = dark ? '#2e2d2a' : '#e7e5df' // theme-allow-color: email client
  const link = dark ? '#7cc4c4' : '#00696a' // theme-allow-color: email client
  const frBg = dark ? '#1d1c1a' : '#faf9f6' // theme-allow-color: email client
  const DARK_CSS = '@media (prefers-color-scheme: dark){body,.w{background:#151514!important}.t{color:#e8e6e1!important}.m{color:#9b9890!important}.l{color:#7cc4c4!important}.r{border-color:#2e2d2a!important}.fr{border-color:#2e2d2a!important;background:#1d1c1a!important}}' // theme-allow-color: email client
  const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif"
  const P = `margin:0 0 18px;font-size:17px;line-height:1.65;color:${fg}`
  const A = `color:${link};text-decoration:underline`
  const steps = c.steps.map((s) =>
    `<li class="t" style="margin:0 0 12px;font-size:17px;line-height:1.6;color:${fg}"><strong>${esc(s.lead)}</strong> ${esc(s.text)}${s.link ? ` <a class="l" href="${esc(url(s.link.path))}" style="${A}">${esc(s.link.label)}&nbsp;&rarr;</a>` : ''}</li>`,
  ).join('')
  const para = (ps: string[]) => ps.map((p) => `<p class="t" style="${P}">${esc(p)}</p>`).join('\n')
  const auto = o.scheme === 'light' || o.scheme === 'dark' ? '' : `
${DARK_CSS}`
  const html = `<!DOCTYPE html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><title>${esc(c.subject)}</title><style>${auto}</style></head>
<body style="margin:0;padding:0;background:${bg}">
<div style="display:none;max-height:0;overflow:hidden">${esc(c.pre)}</div>
<table role="presentation" class="w" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${bg}"><tr><td align="center" style="padding:32px 20px">
<div style="max-width:580px;margin:0 auto;text-align:left;font-family:${FONT};color:${fg}">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 28px"><tr><td style="padding-right:12px;vertical-align:middle"><img src="${esc(new URL('/email/joel-avatar.png', o.base).toString())}" alt="" width="40" height="40" style="display:block;width:40px;height:40px;border-radius:50%;border:0"></td><td style="vertical-align:middle;font-family:${FONT}"><span class="t" style="font-size:15px;font-weight:600;color:${fg}">Joel</span><br><span class="m" style="font-size:13px;color:${muted}">IFC Viewer Online</span></td></tr></table>
${para(c.open)}
${c.photo ? `<img src="${esc(new URL('/email/' + c.photo.file, o.base).toString())}" alt="" width="580" style="display:block;width:100%;max-width:580px;height:auto;border:0;border-radius:4px;margin:6px 0 8px"><p class="m" style="margin:0 0 28px;font-size:13px;line-height:1.5;font-style:italic;color:${muted}">${esc(c.photo.caption)}</p>` : ''}
<p class="t" style="${P};margin-bottom:10px"><strong>${esc(c.stepsTitle)}</strong></p>
<ol class="t" style="margin:0 0 26px;padding-left:22px">${steps}</ol>
<div class="fr" style="border:1px solid ${rule};border-radius:6px;padding:6px;background:${frBg};margin:0 0 8px"><img src="${esc(img)}" alt="${esc(c.image.alt)}" width="566" style="display:block;width:100%;max-width:566px;height:auto;border:0;border-radius:3px"></div>
<p class="m" style="margin:0 0 28px;font-size:13px;line-height:1.5;font-style:italic;color:${muted}">${esc(c.image.caption)}</p>
${para(c.close)}
<p class="t" style="${P};margin-bottom:4px">${esc(f.sign)}</p>
<p class="m" style="margin:0 0 26px;font-size:14px;font-style:italic;color:${muted}">${esc(f.place)}</p>
<div class="r" style="border-top:1px solid ${rule};margin:0 0 22px"></div>
<p class="t" style="${P}">${esc(c.ps)} ${esc(f.reply)}</p>
<p class="m" style="margin:36px 0 0;font-size:12px;line-height:1.55;color:${muted}">${esc(f.why)} <a class="l" href="${esc(o.unsubscribeUrl)}" style="${A}">${esc(f.unsub)}</a></p>
</div></td></tr></table></body></html>`
  const text = [
    ...c.open.flatMap((p) => [p, '']),
    c.stepsTitle,
    ...c.steps.map((s, i) => `${i + 1}. ${s.lead} ${s.text}${s.link ? `\n   ${s.link.label}: ${url(s.link.path)}` : ''}`), '',
    `[${c.image.caption}]`, '',
    ...c.close.flatMap((p) => [p, '']),
    f.sign, f.place, '',
    `${c.ps} ${f.reply}`, '', '--',
    f.why,
    `${f.unsub}: ${o.unsubscribeUrl}`,
  ].join('\n')
  return { subject: c.subject, preheader: c.pre, html, text }
}

export const MAIL_KINDS = Object.keys(en.copy) as MailKind[]
