// Project mail renderer. One issue reads as a letter from a person: small logo
// top left, the fact as the headline, the data, one button, the signature and
// a quiet footer. One left-aligned 600 px column in the system sans, light
// rules that survive a client inverting the colours, no decoration. The two
// registers differ only in detail: "technical" sets codes and figures in mono.
// HTML is table-based with inline styles; text is written block by block, not
// stripped from the HTML. No tracking pixel, ever. See docs/EMAIL_DESIGN.md.

import { DISCIPLINES, pairingOf, palette, type Disc, type Pairing, type Palette, type Scheme } from './tokens'
import { fontFaceCss, type PaletteId } from '../../../../../lib/client-pages/type'

/** Where the mail's web fonts are served from (our own origin, never a font CDN). */
export const FONT_ORIGIN = 'https://ifcvieweronline.eu'
import { labels, type Lang, type LabelKey } from './labels'
import { buildIcs, type IcsEvent } from './ics'

export type Audience = 'client' | 'trades' | 'coordinators' | 'internal'
export type Register = 'editorial' | 'technical'

interface Base { id: string; hidden?: boolean; title?: string }
export type EBlock = Base & (
  | { k: 'editor'; headline: string; lede: string; sign?: boolean }
  | { k: 'kpis'; items: { label: string; value: string; delta?: string }[] }
  | { k: 'stamp'; score: number; prev?: number; against: string; reqs?: number; pass?: string; cert?: string; note?: string }
  | { k: 'clashes'; rows: { a: Disc; b: Disc; prev: number; open: number; owner: string; due: string }[] }
  | { k: 'bcf'; items: { ref: string; title: string; disc: Disc; status: 'open' | 'review' | 'closed'; owner: string; due: string; where: string }[] }
  | { k: 'changes'; rows: { disc: Disc; file: string; from: string; to: string; note: string }[] }
  | { k: 'milestones'; items: { name: string; date: string; state: 'done' | 'next' | 'later' }[] }
  | { k: 'capture'; src?: string; w: number; h: number; caption: string; href: string }
  | { k: 'actions'; to?: string; items: { who: string; what: string; due: string }[] }
  | { k: 'note'; text: string; quote?: boolean; by?: string }
  | { k: 'decision'; question: string; options: { label: string; impact: string }[]; deadline: string; owner: string }
  | { k: 'requirements'; spec: string; rows: { req: string; entity: string; failing: number; example: string }[] }
  | { k: 'list'; items: { term: string; text: string }[] }
  | { k: 'cta'; label: string; href: string; note?: string }
  /** Money: one row per line, amounts right-aligned, total in bold. */
  | { k: 'amounts'; rows: { label: string; value: string; note?: string }[]; total: { label: string; value: string }; meta?: { term: string; text: string }[] }
  /** A meeting or inspection: when, where, who, what to bring, and a calendar file. */
  | { k: 'event'; when: string; where: string; mapHref?: string; who: string[]; bring: string[]; ics?: IcsEvent; calendarHref?: string }
  /** A shared model or document: name, what it is, and when the link stops working. */
  | { k: 'file'; name: string; meta: string; expires?: string; href: string }
)
export type BlockKind = EBlock['k']

export interface Publication {
  name: string
  tagline: string
  project: string
  phase: string
  rev: string
  code: string
  editor: { name: string; role: string }
  /** Logo size in pixels when known, so the aspect ratio is kept; height is capped at 40. */
  studio: { name: string; logoUrl?: string; logoW?: number; logoH?: number }
  client?: { name: string; logoUrl?: string; logoW?: number; logoH?: number }
  accent: string
  pairing: Pairing
  /** Paper-and-ink preset; the accent, when set, replaces its colour. Defaults to the client page's default. */
  palette?: PaletteId
  address: string
}

export interface Issue {
  templateId: string
  audience: Audience
  register: Register
  /** Who it is for, in words: "Instal·lacions Garraf (MEP)". */
  to: string
  kicker: string
  subject: string
  preheader: string
  number: number
  date: string
  range?: string
  blocks: EBlock[]
}

export interface RenderOptions {
  lang: Lang | string
  /** auto = light inline + dark via prefers-color-scheme; light/dark force one (previews). */
  scheme?: 'auto' | Scheme
  utm?: { source: string; medium: string; campaign: string }
  unsubscribeUrl: string
  /** Overrides for the footer when the caller has its own words (legacy templates). */
  footer?: { why?: string; unsubscribe?: string; signature?: string }
}

export interface Attachment { filename: string; content: string; contentType: string }
export interface Rendered { subject: string; preheader: string; html: string; text: string; attachments?: Attachment[] }

// ── Helpers ────────────────────────────────────────────────────────────────────

export const esc = (s: string | number) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]!))

export function withUtm(href: string, utm?: RenderOptions['utm']) {
  if (!utm || !/^https?:/i.test(href)) return href
  const [base, hash] = href.split('#')
  const q = `utm_source=${encodeURIComponent(utm.source)}&utm_medium=${encodeURIComponent(utm.medium)}&utm_campaign=${encodeURIComponent(utm.campaign)}`
  return `${base}${base.includes('?') ? '&' : '?'}${q}${hash ? `#${hash}` : ''}`
}


/** A style fragment and the class that lets the dark media query flip it. */
type Part = { c: string; s: string } | string
/** ` class="…" style="…"` from parts; strings are raw CSS, classes merge into one attribute. */
const at = (...parts: Part[]) => {
  const c = parts.map((x) => (typeof x === 'string' ? '' : x.c)).filter(Boolean).join(' ')
  const s = parts.map((x) => (typeof x === 'string' ? x : x.s)).join('')
  return `${c ? ` class="${c}"` : ''}${s ? ` style="${s}"` : ''}`
}
const K = (c: string): Part => ({ c, s: '' })

function painter(p: Palette, auto: boolean) {
  const cl = (r: string) => (auto ? `e-${r}` : '')
  return {
    fg: (r: 'ink' | 'dim' | 'faint' | 'accent' | 'ok' | 'warn' | 'danger'): Part => ({ c: cl(r), s: `color:${p[r]};` }),
    bg: (r: 'canvas' | 'paper' | 'band'): Part => ({ c: cl(`bg-${r}`), s: `background:${p[r]};` }),
    bd: (r: 'rule' | 'hair', side = 'border', w = '1px solid'): Part => ({ c: cl(`bd-${r}`), s: `${side}:${w} ${p[r]};` }),
  }
}

function darkCss(dark: Palette) {
  const roles = ['ink', 'dim', 'faint', 'accent', 'ok', 'warn', 'danger'] as const
  const sel = (pre: string) => [
    ...roles.map((r) => `${pre}.e-${r}{color:${dark[r]}!important}`),
    ...(['paper', 'band', 'canvas'] as const).map((r) => `${pre}.e-bg-${r}{background:${dark[r]}!important}`),
    `${pre}.e-bd-rule{border-color:${dark.rule}!important}`, `${pre}.e-bd-hair{border-color:${dark.hair}!important}`,
    ...(Object.keys(DISCIPLINES) as Disc[]).map((d) => `${pre}.e-d-${d}{color:${DISCIPLINES[d].dark}!important;border-color:${DISCIPLINES[d].dark}!important}`),
  ].join('')
  return `@media (prefers-color-scheme:dark){${sel('')}}`
}

// ── Renderer ───────────────────────────────────────────────────────────────────

/** Logo as an <img> that keeps its aspect ratio: height capped at 40, width at 160. */
function logoImg(l: { name: string; logoUrl?: string; logoW?: number; logoH?: number }) {
  if (!l.logoUrl) return ''
  const H = 32
  if (l.logoW && l.logoH) {
    let h = Math.min(40, H), w = Math.round(h * l.logoW / l.logoH)
    if (w > 160) { w = 160; h = Math.round(160 * l.logoH / l.logoW) }
    return `<img class="logo" src="${esc(l.logoUrl)}" width="${w}" height="${h}" alt="${esc(l.name)}" style="display:block;width:${w}px;height:${h}px;border:0">`
  }
  // Unknown size: fix the height only and let the width follow the image.
  return `<img class="logo" src="${esc(l.logoUrl)}" height="${H}" alt="${esc(l.name)}" style="display:block;height:${H}px;width:auto;max-width:160px;border:0">`
}

export function renderIssue(issue: Issue, pub: Publication, o: RenderOptions): Rendered {
  const L = labels(String(o.lang))
  const lab = (k: LabelKey) => L[k]
  const scheme = o.scheme ?? 'auto'
  const auto = scheme === 'auto'
  const p = palette(scheme === 'dark' ? 'dark' : 'light', pub.accent, pub.palette)
  const P = painter(p, auto)
  const F = pairingOf(pub.pairing)
  const tech = issue.register === 'technical'
  const G = 32, W = 600
  const link = (h: string) => esc(withUtm(h, o.utm))
  const html: string[] = []
  const text: string[] = []
  const attachments: Attachment[] = []

  const ink = P.fg('ink'), dim = P.fg('dim'), faint = P.fg('faint'), acc = P.fg('accent')
  const hairB = P.bd('hair', 'border-bottom'), hairT = P.bd('hair', 'border-top')
  const body = (size: string) => `font:${size} ${F.body};`
  // Codes and figures: mono in the technical register, tabular sans otherwise.
  const num = (size: string) => (tech ? `font:${size} ${F.mono};font-variant-numeric:tabular-nums;` : `font:${size} ${F.body};font-variant-numeric:tabular-nums;`)
  const code = (size: string) => `font:${size} ${F.mono};`
  const a = (href: string, label: string) => `<a href="${link(href)}"${at(acc, 'text-decoration:underline;')}>${label}</a>`

  const tag = (d: Disc) => {
    const col = DISCIPLINES[d]?.[scheme === 'dark' ? 'dark' : 'light'] ?? p.dim
    return `<span${at(K(auto ? `e-d-${d}` : ''), `display:inline-block;border:1px solid ${col};color:${col};${code('600 13px/20px')}padding:0 4px;border-radius:3px;`)}>${esc(d)}</span>`
  }
  const row = (inner: string, padding = `0 ${G}px`) => html.push(`<tr><td class="px" style="padding:${padding}">${inner}</td></tr>`)
  const top = (b: { title?: string }, fallback = 24) => `${b.title ? 0 : fallback}px ${G}px 8px`
  const dl = (items: { term: string; text: string; raw?: boolean }[]) => `<table role="presentation" width="100%">${items.map((x) => `<tr><td class="st" width="30%" valign="top"${at(dim, hairB, 'padding:10px 12px 10px 0;', body('13px/20px'))}>${esc(x.term)}</td>`
    + `<td class="st" valign="top"${at(ink, hairB, 'padding:10px 0;', body('16px/24px'))}>${x.raw ? x.text : esc(x.text)}</td></tr>`).join('')}</table>`

  const head = (title?: string) => {
    if (!title) return
    text.push('', title, '-'.repeat(Math.min(40, title.length)))
    row(`<h2${at(ink, 'margin:0;', body('600 16px/24px'))}>${esc(title)}</h2>`, `28px ${G}px 10px`)
  }

  // ── Header: logo (or the studio's name) top left, date top right ──
  const dateline = esc(issue.range ?? issue.date)
  const brand = logoImg(pub.studio) || `<span${at(ink, body('600 16px/24px'))}>${esc(pub.studio.name)}</span>`
  row(`<table role="presentation" width="100%"><tr><td valign="middle">${brand}</td><td valign="middle" align="right"${at(faint, body('13px/20px'), 'white-space:nowrap;padding-left:12px;')}>${dateline}</td></tr></table>`, `28px ${G}px 20px`)
  row(`<p${at(dim, 'margin:0;', body('13px/20px'))}>${esc(lab('to'))}: <span${at(ink)}>${esc(issue.to)}</span> · ${esc(lab('from'))}: <span${at(ink)}>${esc(pub.editor.name)}</span> · ${esc(pub.name)}</p>`, `0 ${G}px 4px`)
  text.push(`${pub.name} · ${issue.range ?? issue.date}`, `${lab('to')}: ${issue.to} · ${lab('from')}: ${pub.editor.name}`)

  // ── Blocks ──
  for (const b of issue.blocks) {
    if (b.hidden) continue
    switch (b.k) {
      case 'editor': {
        row(`<h1${at(ink, K('e-h1'), `margin:0;font:600 25px/32px ${F.display};`)}>${esc(b.headline)}</h1>`
          + (b.lede ? `<p${at(ink, 'margin:12px 0 0;', body('16px/24px'))}>${esc(b.lede)}</p>` : ''), `20px ${G}px 6px`)
        text.push('', b.headline, ...(b.lede ? ['', b.lede] : []))
        break
      }
      case 'kpis': {
        head(b.title)
        row(`<table role="presentation" width="100%"${at(hairT)}><tr>${b.items.map((k, i) => `<td class="st" valign="top" width="${Math.floor(100 / b.items.length)}%" style="padding:14px ${i < b.items.length - 1 ? 16 : 0}px 6px 0">`
          + `<p${at(ink, 'margin:0;', num('600 25px/32px'))}>${esc(k.value)}</p>`
          + `<p${at(dim, 'margin:4px 0 0;', body('13px/20px'))}>${esc(k.label)}${k.delta ? ` <span${at(ink, 'white-space:nowrap;')}>${esc(k.delta)}</span>` : ''}</p></td>`).join('')}</tr></table>`, top(b))
        text.push(...b.items.map((k) => `- ${k.label}: ${k.value}${k.delta ? ` (${k.delta})` : ''}`))
        break
      }
      case 'stamp': {
        head(b.title)
        const d = b.prev != null ? b.score - b.prev : null
        const tone = P.fg(b.score >= 80 ? 'ok' : b.score >= 60 ? 'warn' : 'danger')
        row(`<table role="presentation" width="100%"${at(P.bd('hair'), 'border-radius:6px;')}><tr>`
          + `<td class="st" width="34%" valign="top" style="padding:16px 20px"><p${at(dim, 'margin:0;', body('13px/20px'))}>${esc(b.cert ? `${lab('health')} · ${b.cert}` : lab('health'))}</p>`
          + `<p${at(ink, 'margin:4px 0 0;', num('600 39px/44px'))}>${b.score}</p>`
          + (d != null ? `<p${at(dim, 'margin:2px 0 0;', body('13px/20px'))}>${d >= 0 ? '+' : '−'}${Math.abs(d)} (${b.prev} → ${b.score})</p>` : '')
          + `</td><td class="st" valign="top" style="padding:16px 20px 16px 0">`
          + `<p${at(dim, 'margin:0;', body('13px/20px'))}>${esc(lab('measured'))}</p><p${at(ink, 'margin:2px 0 0;', code('13px/20px'), 'word-break:break-all;')}>${esc(b.against)}</p>`
          + (b.reqs ? `<p${at(dim, 'margin:8px 0 0;', body('13px/20px'))}><b${at(ink)}>${b.reqs}</b> ${esc(lab('reqs'))}${b.pass ? ` · <b${at(tone)}>${esc(b.pass)}</b>` : ''}</p>` : '')
          + (b.note ? `<p${at(dim, 'margin:8px 0 0;', body('13px/20px'))}>${esc(b.note)}</p>` : '')
          + `</td></tr></table>`, top(b))
        text.push(`${lab('health')}: ${b.score}${d != null ? ` (${d >= 0 ? '+' : ''}${d})` : ''} · ${lab('measured')} ${b.against}${b.reqs ? ` · ${b.reqs} ${lab('reqs')}${b.pass ? ` ${b.pass}` : ''}` : ''}${b.note ? ` · ${b.note}` : ''}`)
        break
      }
      case 'clashes': {
        head(b.title)
        const th = (t: string, al = '', cls = '', pad = '') => `<td${al}${at(K(cls), dim, hairB, 'padding:6px 0;', pad, body('600 13px/20px'))}>${esc(t)}</td>`
        row(`<table role="presentation" width="100%"><tr>${th(lab('pair'))}${th('←', ' align="right"')}${th('→', ' align="right"')}${th(lab('owner'), '', 'hide-m', 'padding-left:16px;')}${th(lab('due'), ' align="right"')}</tr>`
          + b.rows.map((r) => `<tr><td${at(hairB, 'padding:10px 0;white-space:nowrap;')}>${tag(r.a)} ${tag(r.b)}</td>`
            + `<td align="right"${at(faint, hairB, num('13px/20px'))}>${r.prev}</td>`
            + `<td align="right"${at(ink, hairB, num('600 13px/20px'))}>${r.open}</td>`
            + `<td${at(K('hide-m'), ink, hairB, 'padding-left:16px;', body('13px/20px'))}>${esc(r.owner)}</td>`
            + `<td align="right"${at(ink, hairB, num('13px/20px'), 'white-space:nowrap;padding-left:8px;')}>${esc(r.due)}</td></tr>`).join('')
          + `</table>`, top(b))
        text.push(...b.rows.map((r) => `- ${r.a} × ${r.b}: ${r.prev} → ${r.open} · ${r.owner} · ${lab('due')} ${r.due}`))
        break
      }
      case 'bcf': {
        head(b.title)
        const st = { open: ['statusOpen', 'danger'], review: ['statusReview', 'warn'], closed: ['statusClosed', 'ok'] } as const
        row(`<table role="presentation" width="100%">${b.items.map((x) => {
          const [sk, tone] = st[x.status]
          return `<tr><td${at(hairB, 'padding:12px 0;')}><p${at(ink, 'margin:0;', body('16px/24px'))}>${esc(x.title)}</p>`
            + `<p${at(dim, 'margin:4px 0 0;', body('13px/20px'))}>${tag(x.disc)} <span${at(code('13px/20px'))}>${esc(x.ref)}</span> · <span${at(P.fg(tone), 'font-weight:600;')}>● ${esc(lab(sk))}</span> · ${esc(x.where)} · ${esc(x.owner)}</p></td>`
            + `<td valign="top" align="right"${at(ink, hairB, 'padding:12px 0 12px 12px;', num('600 13px/20px'), 'white-space:nowrap;')}>${esc(x.due)}</td></tr>`
        }).join('')}</table>`, top(b))
        text.push(...b.items.map((x) => `- [${x.disc}] ${x.ref} ${x.title} (${lab(st[x.status][0])}) · ${x.where} · ${x.owner} · ${x.due}`))
        break
      }
      case 'changes': {
        head(b.title)
        row(b.rows.map((v) => `<p${at(hairB, 'margin:0;padding:10px 0;')}>${tag(v.disc)} <span${at(ink, code('13px/20px'), 'word-break:break-all;')}>${esc(v.file)}</span> <span${at(dim, code('13px/20px'))}>${esc(v.from)} → ${esc(v.to)}</span><br><span${at(ink, body('16px/24px'))}>${esc(v.note)}</span></p>`).join(''), top(b))
        text.push(...b.rows.map((v) => `- [${v.disc}] ${v.file} ${v.from}→${v.to}: ${v.note}`))
        break
      }
      case 'milestones': {
        head(b.title)
        const st = { done: 'done', next: 'next', later: 'later' } as const
        row(`<table role="presentation" width="100%">${b.items.map((m) => {
          const T = m.state === 'later' ? dim : ink
          return `<tr><td${at(T, hairB, 'padding:10px 0;', body(`${m.state === 'next' ? 600 : 400} 16px/24px`))}>${esc(m.name)}</td>`
            + `<td align="right"${at(m.state === 'next' ? acc : dim, hairB, 'padding:10px 0 10px 12px;white-space:nowrap;', body(`${m.state === 'next' ? 600 : 400} 13px/20px`))}>${esc(lab(st[m.state]))}</td>`
            + `<td align="right" width="96"${at(T, hairB, num('13px/20px'), 'white-space:nowrap;padding-left:12px;')}>${esc(m.date)}</td></tr>`
        }).join('')}</table>`, top(b))
        text.push(...b.items.map((m) => `- ${m.date} ${m.name} (${lab(st[m.state])})`))
        break
      }
      case 'capture': {
        head(b.title)
        const w = W - 2 * G
        const h = Math.round(w * b.h / b.w)
        const img = b.src
          ? `<a href="${link(b.href)}"><img class="img" src="${esc(b.src)}" width="${w}" height="${h}" alt="${esc(b.caption)}"${at(`width:${w}px;height:${h}px;max-width:100%;border-radius:6px;`)}></a>`
          : `<a href="${link(b.href)}"${at(dim, P.bd('hair'), 'display:block;padding:48px 12px;text-align:center;text-decoration:none;border-radius:6px;', body('13px/20px'))}>${esc(b.caption)}</a>`
        row(img + `<p${at(dim, 'margin:8px 0 0;', body('13px/20px'))}>${esc(b.caption)} · ${a(b.href, esc(lab('openView')))}</p>`, `${b.title ? 0 : 20}px ${G}px 8px`)
        text.push(`[${b.caption}]`, `${lab('openView')}: ${withUtm(b.href, o.utm)}`)
        break
      }
      case 'actions': {
        head(b.title)
        row((b.to ? `<p${at(dim, 'margin:0 0 6px;', body('13px/20px'))}>${esc(b.to)}</p>` : '') + `<table role="presentation" width="100%">${b.items.map((x) => `<tr>`
          + `<td valign="top"${at(hairB, 'padding:10px 0;')}><p${at(ink, 'margin:0;', body('16px/24px'))}>${esc(x.what)}</p><p${at(dim, 'margin:2px 0 0;', body('13px/20px'))}>${esc(x.who)}</p></td>`
          + `<td valign="top" align="right"${at(ink, hairB, 'padding:10px 0 10px 12px;', num('600 13px/20px'), 'white-space:nowrap;')}>${esc(x.due)}</td></tr>`).join('')}</table>`, top(b))
        text.push(...b.items.map((x) => `[ ] ${x.what} — ${x.who} — ${x.due}`))
        break
      }
      case 'note': {
        head(b.title)
        row(b.quote
          ? `<table role="presentation" width="100%"><tr><td style="border-left:3px solid ${p.fill};padding:2px 0 2px 16px"><p${at(ink, 'margin:0;', body('16px/24px'))}>${esc(b.text)}</p>${b.by ? `<p${at(dim, 'margin:6px 0 0;', body('13px/20px'))}>${esc(b.by)}</p>` : ''}</td></tr></table>`
          : `<p${at(ink, 'margin:0;', body('16px/24px'))}>${esc(b.text).replace(/\n/g, '<br>')}</p>`, top(b, 20))
        text.push(b.quote ? `“${b.text}”${b.by ? ` — ${b.by}` : ''}` : b.text)
        break
      }
      case 'decision': {
        head(b.title)
        row(`<p${at(ink, 'margin:0 0 8px;', body('600 16px/24px'))}>${esc(b.question)}</p>`
          + `<table role="presentation" width="100%">${b.options.map((x, i) => `<tr><td width="28" valign="top"${at(ink, hairT, 'padding:10px 0;', body('600 16px/24px'))}>${String.fromCharCode(65 + i)}</td>`
            + `<td${at(hairT, 'padding:10px 0;')}><p${at(ink, 'margin:0;', body('16px/24px'))}>${esc(x.label)}</p><p${at(dim, 'margin:2px 0 0;', body('13px/20px'))}>${esc(x.impact)}</p></td></tr>`).join('')}</table>`
          + `<p${at(ink, hairT, 'margin:0;padding-top:10px;', body('16px/24px'))}>${esc(lab('decideBy'))} <b>${esc(b.deadline)}</b> <span${at(dim)}>· ${esc(b.owner)}</span></p>`, top(b))
        text.push(b.question, ...b.options.map((x, i) => `  ${String.fromCharCode(65 + i)}) ${x.label} — ${x.impact}`), `${lab('decideBy')} ${b.deadline} · ${b.owner}`)
        break
      }
      case 'requirements': {
        head(b.title)
        row(`<p${at(dim, 'margin:0 0 4px;', code('13px/20px'), 'word-break:break-all;')}>${esc(b.spec)}</p><table role="presentation" width="100%">` + b.rows.map((r) => `<tr><td${at(hairB, 'padding:10px 0;')}>`
          + `<p${at(ink, 'margin:0;', body('16px/24px'), 'overflow-wrap:anywhere;')}>${esc(r.req)}</p><p${at(dim, 'margin:2px 0 0;', code('13px/20px'), 'word-break:break-all;')}>${esc(r.entity)} · ${esc(lab('example'))} ${esc(r.example)}</p></td>`
          + `<td align="right" valign="top"${at(hairB, 'padding:10px 0 10px 12px;white-space:nowrap;')}><b${at(P.fg('danger'), num('600 16px/24px'))}>${r.failing}</b><br><span${at(dim, body('13px/20px'))}>${esc(lab('elements'))}</span></td></tr>`).join('') + '</table>', top(b))
        text.push(b.spec, ...b.rows.map((r) => `- ${r.req}: ${r.failing} ${lab('elements')} (${r.entity}, ${lab('example')} ${r.example})`))
        break
      }
      case 'list': {
        head(b.title)
        row(dl(b.items), top(b))
        text.push(...b.items.map((x) => `- ${x.term}: ${x.text}`))
        break
      }
      case 'amounts': {
        head(b.title)
        row((b.meta?.length ? dl(b.meta) + '<div style="height:12px;line-height:12px;font-size:0">&nbsp;</div>' : '')
          + `<table role="presentation" width="100%">${b.rows.map((r) => `<tr><td valign="top"${at(hairB, 'padding:10px 0;')}><p${at(ink, 'margin:0;', body('16px/24px'))}>${esc(r.label)}</p>${r.note ? `<p${at(dim, 'margin:2px 0 0;', body('13px/20px'))}>${esc(r.note)}</p>` : ''}</td>`
            + `<td valign="top" align="right"${at(ink, hairB, 'padding:10px 0 10px 12px;white-space:nowrap;', num('16px/24px'))}>${esc(r.value)}</td></tr>`).join('')}`
          + `<tr><td${at(ink, 'padding:12px 0 0;', body('600 16px/24px'))}>${esc(b.total.label)}</td><td align="right"${at(ink, 'padding:12px 0 0 12px;white-space:nowrap;', num('600 20px/28px'))}>${esc(b.total.value)}</td></tr></table>`, top(b))
        text.push(...(b.meta ?? []).map((x) => `${x.term}: ${x.text}`), ...b.rows.map((r) => `- ${r.label}${r.note ? ` (${r.note})` : ''}: ${r.value}`), `${b.total.label}: ${b.total.value}`)
        break
      }
      case 'event': {
        head(b.title)
        const where = b.mapHref ? a(b.mapHref, esc(b.where)) : esc(b.where)
        row(dl([
          { term: lab('when'), text: `<b>${esc(b.when)}</b>`, raw: true },
          { term: lab('where'), text: where, raw: true },
          ...(b.who.length ? [{ term: lab('attendees'), text: b.who.map(esc).join('<br>'), raw: true }] : []),
          ...(b.bring.length ? [{ term: lab('bring'), text: b.bring.map((x) => `· ${esc(x)}`).join('<br>'), raw: true }] : []),
        ]) + (b.calendarHref || b.ics ? `<p${at(dim, 'margin:10px 0 0;', body('13px/20px'))}>${[...(b.calendarHref ? [a(b.calendarHref, esc(lab('addToCalendar')))] : []), ...(b.ics ? [esc(lab('icsAttached'))] : [])].join(' · ')}</p>` : ''), top(b))
        text.push(`${lab('when')}: ${b.when}`, `${lab('where')}: ${b.where}${b.mapHref ? ` (${withUtm(b.mapHref, o.utm)})` : ''}`,
          ...(b.who.length ? [`${lab('attendees')}: ${b.who.join(', ')}`] : []), ...(b.bring.length ? [`${lab('bring')}:`, ...b.bring.map((x) => `- ${x}`)] : []),
          ...(b.calendarHref ? [`${lab('addToCalendar')}: ${withUtm(b.calendarHref, o.utm)}`] : []), ...(b.ics ? [lab('icsAttached')] : []))
        if (b.ics) attachments.push({ filename: `${b.ics.uid.replace(/[^\w.-]+/g, '-').slice(0, 60) || 'event'}.ics`, content: buildIcs(b.ics), contentType: 'text/calendar; charset=utf-8; method=PUBLISH' })
        break
      }
      case 'file': {
        head(b.title)
        row(`<table role="presentation" width="100%"${at(P.bd('hair'), 'border-radius:6px;')}><tr><td style="padding:14px 16px">`
          + `<p${at(ink, 'margin:0;', code('600 13px/20px'), 'word-break:break-all;')}><a href="${link(b.href)}"${at(ink, 'text-decoration:none;')}>${esc(b.name)}</a></p>`
          + `<p${at(dim, 'margin:4px 0 0;', body('13px/20px'))}>${esc(b.meta)}</p>`
          + (b.expires ? `<p${at(dim, 'margin:4px 0 0;', body('13px/20px'))}>${esc(b.expires)}</p>` : '')
          + `</td></tr></table>`, top(b))
        text.push(b.name, b.meta, ...(b.expires ? [b.expires] : []), withUtm(b.href, o.utm))
        break
      }
      case 'cta': {
        head(b.title)
        // Padding + border button: whole area clickable in most clients, square
        // corners in classic Outlook, no VML. Text colour picked by contrast.
        const btn = `<table role="presentation"><tr><td bgcolor="${p.fill}" style="background:${p.fill};border-radius:6px">`
          + `<a href="${link(b.href)}" style="display:inline-block;padding:12px 20px;border:1px solid ${p.fill};border-radius:6px;background:${p.fill};color:${p.onFill};font:600 16px/24px ${F.body};text-decoration:none;mso-padding-alt:0">${esc(b.label)}</a></td></tr></table>`
        row(btn + (b.note ? `<p${at(dim, 'margin:12px 0 0;', body('13px/20px'))}>${esc(b.note)}</p>` : ''), `${b.title ? 4 : 24}px ${G}px 8px`)
        text.push('', `${b.label}: ${withUtm(b.href, o.utm)}`, ...(b.note ? [b.note] : []))
        break
      }
    }
  }

  // ── Signature: a person, not "the team" ──
  row(`<p${at(ink, 'margin:0;', body('16px/24px'))}>${esc(pub.editor.name)}</p><p${at(dim, 'margin:2px 0 0;', body('13px/20px'))}>${esc(pub.editor.role)}</p>`, `28px ${G}px 28px`)
  text.push('', '—', pub.editor.name, pub.editor.role)

  // ── Footer: project reference, sender, why you get it, unsubscribe ──
  const why = o.footer?.why ?? lab('why'), unsub = o.footer?.unsubscribe ?? lab('unsubscribe')
  const ref = `${lab('project')}: ${pub.project} · ${pub.phase} · ${lab('rev')} ${pub.rev} · ${lab('code')} ${pub.code}`
  html.push(`<tr><td${at(K('px'), hairT, `padding:16px ${G}px 24px;`)}><p${at(faint, 'margin:0;', body('13px/20px'))}>${esc(ref)}<br>${o.footer?.signature ? `${esc(o.footer.signature)}<br>` : ''}${esc(pub.studio.name)} · ${esc(pub.address)}<br>${esc(why)} <a href="${esc(o.unsubscribeUrl)}"${at(faint, 'text-decoration:underline;')}>${esc(unsub)}</a></p></td></tr>`)
  text.push('', ref, ...(o.footer?.signature ? [o.footer.signature] : []), `${pub.studio.name} · ${pub.address}`, `${why} ${unsub}: ${o.unsubscribeUrl}`)

  const css = '*{font-synthesis:none}body{margin:0;padding:0;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%}table{border-collapse:collapse;mso-table-lspace:0;mso-table-rspace:0}img{border:0;outline:none;-ms-interpolation-mode:bicubic}a{color:inherit}'
    + `@media (max-width:620px){.w{width:100%!important}.px{padding-left:20px!important;padding-right:20px!important}.st{display:block!important;width:100%!important;box-sizing:border-box}.hide-m{display:none!important}.img{width:100%!important;height:auto!important}.e-h1{font-size:20px!important;line-height:28px!important}}`
    + (auto ? darkCss(palette('dark', pub.accent, pub.palette)) : '')
    // Web fonts only where @font-face works; classic Outlook skips @media and gets the override below.
    + `@media screen{${fontFaceCss(F.type, FONT_ORIGIN, { upright: true, mono: tech })}}`
  const lang = String(o.lang).split('-')[0]
  const cs = auto ? 'light dark' : scheme
  const doc = `<!doctype html><html lang="${esc(lang)}" xmlns:o="urn:schemas-microsoft-com:office:office"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="x-apple-disable-message-reformatting">`
    + `<meta name="color-scheme" content="${cs}"><meta name="supported-color-schemes" content="${cs}"><title>${esc(issue.subject)}</title>`
    + `<!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><![endif]--><style>${css}</style><!--[if mso]><style>*{font-family:${F.mso}!important}</style><![endif]--></head>`
    + `<body${at(P.bg('canvas'), 'margin:0;padding:0;')}>`
    + `<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:${p.canvas}">${esc(issue.preheader)}${'&#8199;&#65279;&#847;'.repeat(30)}</div>`
    + `<table role="presentation" width="100%"${at(P.bg('canvas'))}><tr><td align="center" style="padding:16px 0">`
    + `<!--[if mso]><table role="presentation" width="${W}" align="center"><tr><td><![endif]-->`
    + `<table role="presentation" width="${W}"${at(K('w'), P.bg('paper'), `width:${W}px;max-width:${W}px;text-align:left;`)}>${html.join('')}</table>`
    + `<!--[if mso]></td></tr></table><![endif]--></td></tr></table></body></html>`
  const plain = text.filter((l, i, arr) => !(l === '' && arr[i - 1] === '')).join('\n').trim() + '\n'
  return { subject: issue.subject, preheader: issue.preheader, html: doc, text: plain, ...(attachments.length ? { attachments } : {}) }
}
