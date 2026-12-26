// The report of a visit as a page: to print, or a file that opens on a phone
// with its photos inside. Made with the pages that the minutes already use.

import { esc, header, PAGE, type Brand } from '../pro/pro-reports'

export interface ReportPhoto { src: string; under: string; note: string; /** Its number on the plan of its level. */ n?: number }
/** The things that were looked at along an axis. */
export interface InspectionTable { title: string; sub: string; /** Where each thing is, with its number: one for each level that is drawn. */ plans?: string[]; heads: [string, string, string, string]; rows: Array<{ /** Its number on the plan. */ n?: number; where: string; what: string; now: ReportPhoto[]; /** Said when nobody looked at it this time. */ missing: string; /** From the newest. */ before: Array<{ photos?: ReportPhoto[]; when: string; notes: string }> }> }
export interface ReportPage {
  /** With it the photos go in its rows, and not by place. */
  table?: InspectionTable
  title: string; sub: string; written: string[]
  /** Titles are said by who knows the language. */
  out: { title: string; none: string; items: Array<{ what: string; why: string; since: string }> }
  walks: { title: string; items: string[] }
  photos: { title: string; groups: Array<{ level: string; /** What is only supposed of that level; empty when somebody said it. */ sure?: string; /** The level with the numbers of its photos, a JPEG; empty when nothing is drawn. */ plan?: string; places: Array<{ name: string; /** "4 photos". */ count: string; photos: ReportPhoto[] }> }> }
  foot: string
}

// theme-allow-color: a printed report is always on white paper
const STYLE = '<meta name="viewport" content="width=device-width,initial-scale=1"><style>@page{size:A4;margin:14mm;@bottom-right{content:counter(page) " / " counter(pages);font:11px sans-serif;color:#5f5f5b}}body{margin:20px auto;padding:0 16px}h2{font-size:16px;margin:24px 0 8px;break-after:avoid}h3{font-size:14px;margin:16px 0 2px;break-after:avoid}h4{font-size:13px;font-weight:600;margin:10px 0 6px;break-after:avoid}p{overflow-wrap:anywhere;white-space:pre-line;margin:6px 0}.written{font-size:14.5px}.t{width:100%;border-collapse:collapse;font-size:12.5px;table-layout:fixed}.t th,.t td{text-align:left;vertical-align:top;padding:7px 8px 7px 0;border-top:1px solid #ddd;overflow-wrap:anywhere}.t tr{break-inside:avoid}.t th:nth-child(3){width:38%}@media screen and (max-width:560px){.t thead{display:none}.t,.t tbody,.t tr,.t td{display:block}.t td{border:0;padding:0 0 4px}.t td:empty{display:none}.t tr{border-top:1px solid #ddd;padding:10px 0}}.t figure{margin:0 0 8px}.t img{width:auto;height:auto;max-width:100%;max-height:190px;border-radius:4px}.out li{margin:6px 0}.out b{color:#b42318}ul{padding-left:18px;margin:4px 0}.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:12px}figure{margin:0;break-inside:avoid}figure img{display:block;width:100%;aspect-ratio:4/3;object-fit:contain;border-radius:6px;background:#eee}figcaption{font-size:12px;color:#666;margin-top:4px;overflow-wrap:anywhere}.plan{display:block;width:100%;max-height:120mm;object-fit:contain;margin:6px 0 10px;break-inside:avoid;border:1px solid #ddd;border-radius:6px;box-sizing:border-box}.n{float:left;min-width:18px;height:18px;line-height:18px;margin:0 6px 2px 0;border-radius:9px;background:#00696a;color:#fff;font-size:11px;font-weight:600;text-align:center;print-color-adjust:exact;-webkit-print-color-adjust:exact}figcaption b{display:block;color:#1d1d1b;font-weight:500;font-size:13px}</style>'
const picture = (s: string): string => (/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(s) ? s : '')

export function reportHtml(d: ReportPage, brand: Brand, lang: string): string {
  const fig = (p: ReportPhoto): string => `<figure>${picture(p.src) ? `<img src="${picture(p.src)}" alt="">` : ''}<figcaption>${p.n ? `<span class="n">${p.n}</span>` : ''}${p.note ? `<b>${esc(p.note)}</b>` : ''}${esc(p.under)}</figcaption></figure>`
  const logo = brand.logo && /^data:image\/(png|jpeg|webp|svg\+xml)[;,]/.test(brand.logo) ? brand.logo : null
  return PAGE(d.title, STYLE + header({ studio: brand.studio, logo }, d.title, d.sub)
    + d.written.map((x) => `<p class="written">${esc(x)}</p>`).join('')
    + `<h2>${esc(d.out.title)}</h2>${d.out.items.length ? `<ul class="out">${d.out.items.map((x) => `<li><b>${esc(x.what)}</b>${x.why ? `: ${esc(x.why)}` : ''} <span class="muted">${esc(x.since)}</span></li>`).join('')}</ul>` : `<p>${esc(d.out.none)}</p>`}`
    + (d.table ? `<h2>${esc(d.table.title)}</h2><p class="muted">${esc(d.table.sub)}</p>${(d.table.plans ?? []).filter(picture).map((p) => `<img class="plan" src="${picture(p)}" alt="">`).join('')}<table class="t"><thead><tr>${d.table.heads.map((x) => `<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${d.table.rows.map((r) => `<tr><td>${r.n ? `<span class="n">${r.n}</span>` : ''}${esc(r.where)}</td><td>${esc(r.what)}</td><td>${r.now.length ? r.now.map(fig).join('') : `<b>${esc(r.missing)}</b>`}</td><td>${r.before.map((b) => `<p>${esc(b.when)}<br>${esc(b.notes)}</p>${(b.photos ?? []).filter((p) => picture(p.src)).map((p) => `<figure><img src="${picture(p.src)}" alt=""></figure>`).join('')}`).join('')}</td></tr>`).join('')}</tbody></table>` : '')
    + (!d.table && d.photos.groups.length ? `<h2>${esc(d.photos.title)}</h2>${d.photos.groups.map((g) => `<h3>${esc(g.level)}</h3>${g.sure ? `<p class="muted">${esc(g.sure)}</p>` : ''}${picture(g.plan ?? '') ? `<img class="plan" src="${picture(g.plan!)}" alt="">` : ''}${g.places.map((p) => `${p.name ? `<h4>${esc(p.name)}</h4>` : ''}<div class="g">${p.photos.map(fig).join('')}</div>`).join('')}`).join('')}` : '')
    + (d.walks.items.length ? `<h2>${esc(d.walks.title)}</h2><ul>${d.walks.items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '')
    + (d.foot ? `<p class="muted">${esc(d.foot)}</p>` : '')).replace('<html>', `<html lang="${esc(lang)}">`)
}

/** The same without pictures, to paste in a message. */
export function reportText(d: ReportPage): string {
  const l = [d.title, d.sub, '', ...d.written, ...(d.written.length ? [''] : []), d.out.title.toLocaleUpperCase(), ...(d.out.items.length ? d.out.items.map((x) => `- ${x.what}${x.why ? `: ${x.why}` : ''} (${x.since})`) : [d.out.none])]
  if (d.table) { l.push('', d.table.title.toLocaleUpperCase(), d.table.sub); for (const r of d.table.rows) { const said = [...new Set(r.now.map((x) => x.note).filter(Boolean))].join('; ') || r.missing; l.push(`- ${r.where}${r.what ? `: ${r.what}` : ''}${said ? `. ${said}` : ''}${r.before.length ? ` (${r.before.map((b) => `${b.when}: ${b.notes}`).join('; ')})` : ''}`) } }
  else for (const g of d.photos.groups) { l.push('', g.level.toLocaleUpperCase(), ...(g.sure ? [g.sure] : [])); for (const p of g.places) { const said = p.photos.map((x) => x.note).filter(Boolean); l.push(`- ${[p.name, p.count].filter(Boolean).join(' · ')}${said.length ? `: ${said.join('; ')}` : ''}`) } }
  if (d.walks.items.length) l.push('', d.walks.title.toLocaleUpperCase(), ...d.walks.items.map((x) => `- ${x}`))
  return l.join('\n')
}

/** A small copy, drawn again: without the place nor anything of the phone. */
export async function smallCopy(b: Blob | null, side = 1000): Promise<string> {
  if (!b) return ''
  try {
    const i = await createImageBitmap(b, { imageOrientation: 'from-image' }), k = Math.min(1, side / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(i.width * k)); c.height = Math.max(1, Math.round(i.height * k))
    const x = c.getContext('2d'); if (!x) return ''
    x.drawImage(i, 0, 0, c.width, c.height); i.close(); return c.toDataURL('image/jpeg', 0.78)
  } catch { return '' }
}
