// ─── A paper dressed by who sends it ─────────────────────────────────────────
// The makers of papers are the ones there were (pro-reports PAGE and header): with
// a dress they print the cover before, their colour in it and the company's texts
// after. Without one they print, letter by letter, what they printed.

import type { CompanyBrand } from './company-brand'
import { accentOf } from './accent'
import { COVERS, coverOf } from './covers/six'
import { esc, kitOf, W, H, u, type CoverFacts, type CoverWords } from './covers/paper'
import { logoCss } from './logo-on'
import { COVERED, type Doc } from './look'
import { fill, textFor, type Filled, type TextKind } from './texts'
import { paperWords } from './paper-words'

export interface Dress { /** With the name of the paper, that who makes it knows. */ cover: (title: string) => string; /** The style of the logo at the top of the page. */ logo: string; /** After everything: its texts, and the style that wins over the one of the paper. */ tail: string }
export type Facts = Omit<CoverFacts, 'title' | 'company'> & { /** Who makes the paper, when it goes with the look of another. */ maker?: string; /** Not told who: the cover says the company. */ names?: boolean }
/** How we call each paper, where the company writes {document}. */
const NAMES: Record<Doc, string> = { client: 'Report', minutes: 'Minutes', visit: 'Visit report', issues: 'Issues', check: 'Check of the model' }
export const docWord = (d: Doc, lang: string): string => paperWords(lang)(NAMES[d])
/** A cut in a page: the words that go at its foot are only letters. */
const quoted = (s: string): string => `"${s.replace(/\s+/g, ' ').replace(/[\\"<>]/g, (c) => `\\${c.charCodeAt(0).toString(16)} `)}"`

function valuesOf(b: Pick<CompanyBrand, 'name'>, f: Facts, title: string): Record<'project' | 'client' | 'version' | 'date' | 'who' | 'company' | 'document', string> { return { project: f.project, client: f.client, version: f.version, date: f.date, who: f.who, company: f.maker || b.name, document: title } }
/** Every text of that paper, filled, and what has no value. */
export function textsOf(b: CompanyBrand, doc: Doc, f: Facts, lang: string, typed?: Readonly<Record<string, string>>): { of: Partial<Record<TextKind, string>>; missing: string[] } {
  const of: Partial<Record<TextKind, string>> = {}, missing = new Set<string>()
  for (const kind of ['conditions', 'confidentiality', 'foot', 'signature', 'legal'] as const) {
    const t = textFor(b.texts ?? [], kind, doc, lang), said: Filled = t ? fill(t.text, valuesOf(b, f, docWord(doc, lang)), lang, typed) : { text: kind === 'foot' ? b.footer ?? '' : '', missing: [] }
    if (said.text) of[kind] = said.text
    said.missing.forEach((x) => missing.add(x))
  }
  return { of, missing: [...missing] }
}

/** The title of a paper without the project, that the cover already says bigger. */
const paperName = (title: string, project: string): string => (project ? title.split(project).join('') : title).replace(/^[\s·:–—-]+|[\s·:–—-]+$/g, '')

const INK = '#1b1b1d', TEXT = '#3a3a3d', DIM = '#5f5f63', SIGN = '#8a8a8d', LINE = '#dcdcde' // theme-allow-color: printed on white paper
export function dressOf(b: CompanyBrand, doc: Doc, f: Facts, lang: string, typed?: Readonly<Record<string, string>>): Dress | undefined {
  const look = b.look; if (!look) return undefined
  const a = accentOf(b.accent ?? INK, 'light'), w = paperWords(lang), cover = look.cover && look.on.includes(doc) && COVERED.includes(doc) ? coverOf(look.cover, look.work) : ''
  const words: CoverWords = { project: w('Project'), client: w('Client'), version: w('Version'), date: w('Date'), who: w('Prepared by'), document: w('Document') }
  const foot = textsOf(b, doc, f, lang, typed).of.foot ?? '', p = (s: string): string => s.split(/\n{2,}/).map((x) => `<p>${esc(x).replace(/\n/g, '<br>')}</p>`).join('')
  const css = `<style>@page{size:A4;margin:15mm 14mm 17mm;@bottom-left{content:${quoted(foot.length > 110 ? `${foot.slice(0, 109)}…` : foot)} ${foot ? '"\\a" ' : ''}${quoted(w('Made with IFC Viewer Online'))};white-space:pre-wrap;font:10px/1.35 system-ui,sans-serif;color:${DIM};width:80%;text-align:left}@bottom-right{content:counter(page) " / " counter(pages);font:10px system-ui,sans-serif;color:${DIM}}}@page cv{margin:14mm;@bottom-left{content:none}@bottom-right{content:none}}
.cv{--u:1mm;position:relative;width:${u(W)};height:${u(H)};page:cv;break-after:page;color:${INK};font-family:system-ui,"Helvetica Neue",Arial,"Hiragino Sans","Yu Gothic","Noto Sans CJK JP","Noto Sans",sans-serif;line-height:1.25;overflow:hidden;-webkit-print-color-adjust:exact;print-color-adjust:exact}
@media screen{.cv{margin:0 auto 40px}}@media screen and (max-width:740px){.cv{--u:calc((100vw - 40px)/${W})}}
@media print{body{margin:0!important;max-width:none!important;padding:0!important}p,li{orphans:3;widows:3}}
.head{border-bottom:.6mm solid ${a.edge}!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}.n:is(span){background:${a.fill}!important;color:${a.on}!important}.logo{max-height:14mm}
.own{margin-top:26px;padding-top:10px;border-top:1px solid ${LINE};font-size:11.5px;line-height:1.5;color:${TEXT};overflow-wrap:anywhere}.own section{break-inside:avoid-page;margin-top:12px}.own h2{font-size:12px!important;margin:0 0 3px!important;break-after:avoid}.own p{margin:0 0 5px}.own .sign{margin-top:22px;break-inside:avoid;font-size:13px}.own .sign i{display:block;width:62mm;height:16mm;border-bottom:1px solid ${SIGN}}.own .made{margin-top:14px;color:${DIM};font-size:10.5px}
/* On paper it is at the foot of each page: at the end it could be a page of one line. */
@media print{.own .made{display:none}.own.bare{display:none}}</style>`
  return {
    logo: logoCss(look, '#ffffff'), // theme-allow-color: paper
    cover: (title) => (cover ? `<div class="cv" lang="${lang}" data-cover="${cover}">${COVERS[cover].draw(kitOf({ ...f, who: f.names === false ? f.maker || b.name : f.who, title: paperName(title, f.project) || docWord(doc, lang), company: f.maker || b.name }, words, lang, b))}</div>` : ''),
    tail: tailOf(),
  }
  function tailOf(): string {
    const { of } = textsOf(b, doc, f, lang, typed), part = (k: TextKind, title: string): string => (of[k] ? `<section><h2>${esc(title)}</h2>${p(of[k]!)}</section>` : '')
    // What does not fit at the foot of each page is said once, whole.
    const bare = !of.signature && !of.conditions && !of.confidentiality && !of.legal && foot.length <= 110
    return `${css}<div class="own${bare ? ' bare' : ''}">${of.signature ? `<div class="sign"><i></i>${p(of.signature)}</div>` : ''}${part('conditions', w('Conditions'))}${part('confidentiality', w('Confidentiality'))}${part('legal', w('Legal notice'))}${foot.length > 110 ? p(foot) : ''}<p class="made">${esc(w('Made with IFC Viewer Online'))}</p></div>`
  }
}
