// A graph taken out of the page: as a picture with its title, how it is counted
// and its names, or as a table that a spreadsheet understands. Nothing is sent.

import { cellOf, type Column } from './FigureTable'

const AROUND = 24, XML = 'http://www.w3.org/2000/svg'
const look = (from: Element, to: Element): void => {
  const c = getComputedStyle(from)
  for (const k of ['fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-linecap', 'stroke-linejoin', 'opacity', 'font-size', 'font-weight', 'text-anchor']) to.setAttribute(k, c.getPropertyValue(k))
  to.removeAttribute('class'); [...from.children].forEach((x, i) => { if (to.children[i]) look(x, to.children[i]) })
}
const text = (x: number, y: number, s: string, size: number, fill: string, bold = false): SVGTextElement => { const t = document.createElementNS(XML, 'text'); t.textContent = s; for (const [k, v] of Object.entries({ x, y, 'font-size': size, fill, 'font-weight': bold ? 600 : 400 })) t.setAttribute(k, `${v}`); return t }
/** One line after another, cut where they do not fit. */
function wrap(s: string, width: number, size: number): string[] { const most = Math.max(20, Math.floor(width / (size * 0.52))), out: string[] = []; let now = ''; for (const w of s.split(' ')) { if (now && `${now} ${w}`.length > most) { out.push(now); now = w } else now = now ? `${now} ${w}` : w } return now ? [...out, now] : out }

/** The graphs inside of an element, one under another, with nothing pointed at. */
export function svgOf(box: HTMLElement, title: string, how: string, pad = AROUND): { svg: string; w: number; h: number } {
  const all = [...box.querySelectorAll<HTMLElement>('[data-testid=fig]')], css = getComputedStyle(box), ink = css.color
  const root = document.createElementNS(XML, 'svg'), home = box.getBoundingClientRect(), W = Math.round(home.width) + pad * 2, put = (s: string, y: number, size: number, bold: boolean): number => { for (const l of wrap(s, W - pad * 2, size)) { root.append(text(pad, y, l, size, ink, bold)); y += size + 6 } return y }
  // theme-allow-color: on paper the ground is white; else, the one of the page.
  const kit = box.closest<HTMLElement>('[data-kit]'), ground0 = kit?.dataset.white !== undefined ? '#fff' : getComputedStyle(kit ?? document.body).backgroundColor
  let y = put(how, put(title, pad + 15, 18, true), 13, false) + 8
  const top = y
  for (const g of all) {
    const r = g.getBoundingClientRect(), svg = g.querySelector('svg')!, copy = svg.cloneNode(true) as SVGSVGElement, at = document.createElementNS(XML, 'g'); look(svg, copy)
    at.setAttribute('transform', `translate(${pad + r.left - home.left} ${top + r.top - home.top})`); at.append(...[...copy.childNodes])
    for (const s of g.querySelectorAll<HTMLElement>(':scope > span')) { const b = s.getBoundingClientRect(); at.append(text(b.left - r.left, b.top - r.top + 12, s.textContent ?? '', 13, ink)) }
    root.append(at)
  }
  // The names over the graphs and the ones of the lines are words of the page.
  for (const s of box.querySelectorAll<HTMLElement>('[data-testid=fig-one] > p > span, [data-testid=fig-legend] li, .grid > div > p > span')) { const b = s.getBoundingClientRect(), k = s.querySelector('svg'), dx = k ? 24 : 0; if (k) { const c = k.cloneNode(true) as SVGSVGElement; look(k, c); const g = document.createElementNS(XML, 'g'); g.setAttribute('transform', `translate(${pad + b.left - home.left} ${top + b.top - home.top + 6})`); g.append(...[...c.childNodes]); root.append(g) } root.append(text(pad + b.left - home.left + dx, top + b.top - home.top + 14, s.textContent ?? '', 13, ink)) }
  y = top + home.height + pad
  const h = Math.round(y), ground = document.createElementNS(XML, 'rect'); for (const [k, v] of Object.entries({ width: W, height: h, fill: ground0 })) ground.setAttribute(k, `${v}`)
  root.prepend(ground); for (const [k, v] of Object.entries({ width: W, height: h, viewBox: `0 0 ${W} ${h}`, 'font-family': 'system-ui, sans-serif' })) root.setAttribute(k, `${v}`)
  return { svg: new XMLSerializer().serializeToString(root), w: W, h }
}
export async function pictureOf(box: HTMLElement, title: string, how: string, around = AROUND): Promise<Blob | null> {
  const { svg, w, h } = svgOf(box, title, how, around), url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
  try {
    const i = new Image(); i.src = url; await i.decode(); const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2
    const d = c.getContext('2d')!; d.scale(2, 2); d.drawImage(i, 0, 0); return await new Promise((r) => { c.toBlob(r, 'image/png') })
  } catch { return null } finally { URL.revokeObjectURL(url) }
}
/** With tabs: pasted in a spreadsheet, each figure goes in its cell. */
export function tableOf(first: string, columns: readonly Column[], rows: readonly string[]): string {
  const clean = (s: string): string => s.replace(/[\t\n]+/g, ' ')
  return [[first, ...columns.map((c) => c.name)], ...rows.map((r, i) => [r, ...columns.map((c) => { const x = cellOf(c, i); return x === '–' ? '' : x })])].map((l) => l.map(clean).join('\t')).join('\n')
}
