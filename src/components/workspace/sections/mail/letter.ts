// The message a person writes to a client: a heading, their words, an optional
// result from a real delivery and an optional button. Nothing is filled in with
// sample figures. Table layout with inline styles, a dark scheme, and a text
// version written alongside; no images and no tracking.

import { esc } from './editorial/render'
import { labels } from './editorial/labels'
import { PAIRINGS, palette, type Scheme } from './editorial/tokens'

/** The server puts each contact's own link here (ifc-cloud-api src/lib/mail.ts). */
export const UNSUBSCRIBE_PLACEHOLDER = '{{unsubscribe_url}}'

export interface Letter {
  /** The sender, as the client reads it. */
  company: string
  headline: string
  /** Plain text; blank lines separate paragraphs. */
  body: string
  result?: { file: string; score: number | null }
  button?: { label: string; href: string }
  accent: string
  /** The contact's language: only the fixed words of the frame use it. */
  lang: string
}

/** A button only leads to a web address. */
export const isWebLink = (href: string) => { try { return ['https:', 'http:'].includes(new URL(href).protocol) } catch { return false } }

export function renderLetter(l: Letter, scheme: 'auto' | Scheme = 'auto'): { html: string; text: string } {
  const L = labels(l.lang)
  const F = PAIRINGS.editorial
  const p = palette(scheme === 'dark' ? 'dark' : 'light', l.accent)
  const d = palette('dark', l.accent)
  const paragraphs = l.body.trim().split(/\n\s*\n/).filter(Boolean)
  const button = l.button && l.button.label.trim() && isWebLink(l.button.href) ? { label: l.button.label.trim(), href: l.button.href } : null
  const score = l.result?.score ?? null
  const row = (inner: string, pad = '0 32px 16px') => `<tr><td class="px" style="padding:${pad}">${inner}</td></tr>`
  const rows = [
    row(`<p class="dim" style="margin:0;font:700 13px/18px ${F.body};color:${p.dim}">${esc(l.company)}</p>`, '28px 32px 12px'),
    row(`<h1 class="ink" style="margin:0;font:400 28px/34px ${F.display};color:${p.ink}">${esc(l.headline)}</h1>`),
    ...paragraphs.map((x) => row(`<p class="ink" style="margin:0;font:15px/24px ${F.body};color:${p.ink}">${esc(x).replace(/\n/g, '<br>')}</p>`)),
    ...(l.result ? [row(`<table role="presentation" width="100%"><tr><td class="band" style="padding:14px 16px;background:${p.band}"><p class="ink" style="margin:0;font:700 14px/20px ${F.body};color:${p.ink};word-break:break-all">${esc(l.result.file)}</p>${score === null ? '' : `<p class="dim" style="margin:2px 0 0;font:13px/18px ${F.body};color:${p.dim}">${esc(L.health)}: ${Math.round(score)}/100</p>`}</td></tr></table>`)] : []),
    ...(button ? [row(`<a href="${esc(button.href)}" style="display:inline-block;background:${p.fill};color:${p.onFill};font:700 14px/20px ${F.body};padding:12px 22px;text-decoration:none">${esc(button.label)}</a>`, '4px 32px 20px')] : []),
    `<tr><td class="px" style="padding:16px 32px 24px;border-top:1px solid ${p.hair}"><p class="dim" style="margin:0;font:12px/18px ${F.body};color:${p.dim}">${esc(l.company)} · <a class="dim" href="${UNSUBSCRIBE_PLACEHOLDER}" style="color:${p.dim};text-decoration:underline">${esc(L.unsubscribe)}</a></p></td></tr>`,
  ]
  const dark = scheme === 'auto' ? `@media (prefers-color-scheme:dark){.canvas{background:${d.canvas}!important}.paper{background:${d.paper}!important}.band{background:${d.band}!important}.ink{color:${d.ink}!important}.dim{color:${d.dim}!important}}` : ''
  const cs = scheme === 'auto' ? 'light dark' : scheme
  const html = `<!doctype html><html lang="${esc(l.lang)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="${cs}"><title>${esc(l.headline)}</title>`
    + `<style>body{margin:0;padding:0}table{border-collapse:collapse}@media (max-width:620px){.px{padding-left:20px!important;padding-right:20px!important}}${dark}</style></head>`
    + `<body class="canvas" style="margin:0;padding:0;background:${p.canvas}"><table role="presentation" width="100%" class="canvas" style="background:${p.canvas}"><tr><td align="center" style="padding:16px 0">`
    + `<table role="presentation" width="600" class="paper" style="width:100%;max-width:600px;background:${p.paper}">${rows.join('')}</table></td></tr></table></body></html>`
  const text = [
    l.headline, '', paragraphs.join('\n\n'),
    ...(l.result ? ['', l.result.file, ...(score === null ? [] : [`${L.health}: ${Math.round(score)}/100`])] : []),
    ...(button ? ['', `${button.label}: ${button.href}`] : []),
    '', '—', l.company, `${L.unsubscribe}: ${UNSUBSCRIBE_PLACEHOLDER}`,
  ].join('\n')
  return { html, text }
}
