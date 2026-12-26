// The minutes of a version as a page to print: A4, for a client.

import { PAGE, esc, header, type Brand } from '../pro/pro-reports'
import { minutesBlocks, type Block, type ClashWords, type MinutesData } from '../../../../lib/workspace/round-send/minutes'
import type { Tr } from '../../../../lib/workspace/round-send/strings'

// theme-allow-color: a printed report is always on white paper
const STYLE = '<style>.card{display:flex;gap:12px;align-items:flex-start;break-inside:avoid;padding:8px 0;border-bottom:1px solid #eee;overflow-wrap:anywhere}.card img{width:46mm;height:30mm;object-fit:cover;border-radius:4px;flex:none}.card p{margin:3px 0 0}@page{size:A4;margin:16mm;@bottom-right{content:counter(page) " / " counter(pages);font:11px sans-serif;color:#5f5f5b}}h2{font-size:15px;margin:22px 0 6px;break-after:avoid}h3{font-size:12.5px;margin:10px 0 2px;break-after:avoid}p{margin:4px 0;overflow-wrap:anywhere}.sum{font-size:14.5px;font-weight:600;margin:10px 0}ul{margin:2px 0 6px;padding-left:18px}li{margin:2px 0;overflow-wrap:anywhere;break-inside:avoid}table{margin:8px 0}th,td{padding:5px 8px;vertical-align:top}th.n{white-space:nowrap}td.n{white-space:nowrap}td:first-child{overflow-wrap:anywhere;min-width:8.5em}tr{break-inside:avoid}thead{display:table-header-group}.muted{color:#5f5f5b;overflow-wrap:anywhere}h1{overflow-wrap:anywhere}.head div{min-width:0}@media print{body{margin:0;max-width:none}}@media screen and (max-width:560px){body{margin:16px}th,td{padding:5px 4px}th.n,td.n{white-space:normal}td:first-child{min-width:0}table{table-layout:auto;width:100%}}</style>'

function block(b: Block): string {
  const row = (cells: readonly string[], tag: 'td' | 'th'): string => `<tr>${cells.map((c, i) => `<${tag}${i ? ' class="n"' : ''}>${esc(c)}</${tag}>`).join('')}</tr>`
  switch (b.is) {
    case 'title': return ''
    case 'head': return `<h2>${esc(b.text)}</h2>`
    case 'small-head': return `<h3>${esc(b.text)}</h3>`
    case 'strong': return `<p class="sum">${esc(b.text)}</p>`
    case 'note': return `<p class="muted">${esc(b.text)}</p>`
    case 'list': return `<ul>${b.items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`
    case 'table': return `<table><thead>${row(b.head, 'th')}</thead><tbody>${b.rows.map((r) => row(r, 'td')).join('')}</tbody></table>`
    // Only a picture can be a picture: whatever else is there is not written.
    case 'cards': return b.items.map((x) => `<div class="card">${x.picture && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(x.picture) ? `<img src="${x.picture}" alt="">` : ''}<div><b>${esc(x.title)}</b><p class="muted">${esc(x.sub)}</p></div></div>`).join('')
    default: return `<p>${esc(b.text)}</p>`
  }
}

export const minutesHtml = (d: MinutesData, tr: Tr, brand: Brand, lang: string, words?: ClashWords): string => paperHtml(minutesBlocks(d, tr, lang, words), d.project, brand, lang)
export function paperHtml(blocks: readonly Block[], project: string, brand: Brand, lang: string): string {
  const top = blocks[0] as Extract<Block, { is: 'title' }>
  // Only a picture can be the logo: whatever else is there is not written.
  const logo = brand.logo && /^data:image\/(png|jpeg|webp|svg\+xml)[;,]/.test(brand.logo) ? brand.logo : null
  return PAGE(`${project} · ${top.text}`, STYLE + header({ studio: brand.studio, logo }, top.text, top.sub) + blocks.map(block).join('')).replace('<html>', `<html lang="${esc(lang)}">`)
}
