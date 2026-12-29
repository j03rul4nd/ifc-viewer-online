// ─── An SVG that only draws ──────────────────────────────────────────────────
// A logo in SVG is a document: it can run code and ask other sites for things.
// Only what draws is copied to a new one, name by name, and it is said how many
// things were left out. What is kept is a picture anyway (logo-file.ts).

export interface Cleaned { svg: string; /** Scripts, and what would run on touching it. */ code: number; /** What it asked of other sites. */ out: number; w: number; h: number; /** What it calls itself. */ title: string }

const DRAWS = new Set('svg g defs symbol use path rect circle ellipse line polyline polygon text tspan textPath linearGradient radialGradient stop clipPath mask pattern title desc style image marker switch filter feGaussianBlur feOffset feBlend feColorMatrix feMerge feMergeNode feFlood feComposite'.split(' '))
const NS = 'http://www.w3.org/2000/svg', XLINK = 'http://www.w3.org/1999/xlink', PICTURE = /^data:image\/(png|jpe?g|gif|webp);base64,[A-Za-z0-9+/=\s]+$/i
/** Something of a style that looks out: another sheet, or an address. `url(#here)` is of the file itself. */
const OUT = /@import[^;]*;?|url\(\s*(['"]?)(?!#|data:image\/)[^)]*\1\s*\)/gi

/** Null: it is not an SVG. */
export function cleanSvg(text: string): Cleaned | null {
  // Before anything reads it: the names it declares may bring in another file, or grow without end.
  const names = new Map([...text.matchAll(/<!ENTITY\s+([\w.-]+)\s+(["'])([^"'<&%]{0,2000})\2\s*>/g)].map((m) => [m[1], m[3]])), outside = [...text.matchAll(/<!ENTITY[^>]*\b(SYSTEM|PUBLIC)\b[^>]*>/g)].length
  const plain = text.replace(/<!DOCTYPE[^>[]*(\[[\s\S]*?\])?[^>]*>/gi, '').replace(/&([\w.-]+);/g, (all, n: string) => (names.has(n) ? names.get(n)!.replace(/&/g, '&amp;').replace(/</g, '&lt;') : all))
  let doc: Document
  try { doc = new DOMParser().parseFromString(plain, 'image/svg+xml') } catch { return null }
  const root = doc.documentElement
  if (doc.querySelector('parsererror') || root?.localName !== 'svg') return null
  let code = 0, out = outside
  const styled = (s: string): string => s.replace(OUT, () => { out++; return '' }).replace(/expression\s*\(|javascript:/gi, () => { code++; return '' })
  const clean = document.implementation.createDocument(NS, 'svg', null)
  const copy = (from: Element, to: Element): void => {
    for (const a of [...from.attributes]) {
      const n = a.name.toLowerCase()
      if (n.startsWith('on')) { code++; continue }
      if (n === 'xmlns' || n.startsWith('xmlns:')) continue
      if (n === 'href' || n === 'xlink:href') { if (a.value.startsWith('#')) to.setAttributeNS(XLINK, 'xlink:href', a.value); else if (from.localName === 'image' && PICTURE.test(a.value)) to.setAttributeNS(XLINK, 'xlink:href', a.value); else if (/^\s*javascript:/i.test(a.value)) code++; else out++; continue }
      const v = styled(a.value); if (!a.name.includes(':')) to.setAttribute(a.name, v)
    }
    for (const c of [...from.childNodes]) {
      if (c.nodeType === 3 || c.nodeType === 4) { to.appendChild(clean.createTextNode(from.localName === 'style' ? styled(c.nodeValue ?? '') : c.nodeValue ?? '')); continue }
      if (c.nodeType !== 1) continue
      const e = c as Element
      // A link is taken away and what is drawn in it stays.
      if (e.localName === 'a') { if (/^\s*javascript:/i.test(hrefOf(e))) code++; else if (hrefOf(e) && !hrefOf(e).startsWith('#')) out++; for (const a of [...e.attributes]) if (a.name.toLowerCase().startsWith('on')) code++; const g = clean.createElementNS(NS, 'g'); for (const a of [...e.attributes]) if (!/href|^on|^xmlns|:/i.test(a.name)) g.setAttribute(a.name, styled(a.value)); to.appendChild(g); inside(e, g); continue }
      if (!DRAWS.has(e.localName) || (e.namespaceURI && e.namespaceURI !== NS)) { if (e.localName === 'script') code++; else if (e.localName === 'foreignObject' || /^(animate|set)/.test(e.localName)) { if (e.localName === 'foreignObject') out += e.querySelectorAll('[src],[href]').length } continue }
      const x = clean.createElementNS(NS, e.localName); to.appendChild(x); copy(e, x)
    }
  }
  const inside = (from: Element, to: Element): void => { const box = from.cloneNode(false) as Element; for (const a of [...box.attributes]) box.removeAttribute(a.name); for (const c of [...from.childNodes]) box.appendChild(c.cloneNode(true)); copy(box, to) }
  copy(root, clean.documentElement)
  const of = clean.documentElement, num = (s: string | null): number => (s && /^\s*[\d.]+(px)?\s*$/.test(s) ? parseFloat(s) : 0), box = (of.getAttribute('viewBox') ?? '').trim().split(/[\s,]+/).map(Number)
  let w = num(of.getAttribute('width')), h = num(of.getAttribute('height'))
  if (box.length === 4 && box[2] > 0 && box[3] > 0) { const k = box[2] / box[3]; if (!w && !h) { w = box[2]; h = box[3] } else { w ||= h * k; h ||= w / k } }
  // Without a size and without a frame, a browser gives it 300 by 150.
  else { w ||= 300; h ||= 150; of.setAttribute('viewBox', `0 0 ${w} ${h}`) }
  of.setAttribute('width', String(w)); of.setAttribute('height', String(h))
  const title = [...of.children].find((c) => c.localName === 'title')?.textContent?.trim().slice(0, 80) ?? ''
  return { svg: new XMLSerializer().serializeToString(clean), code, out, w, h, title }
}
const hrefOf = (e: Element): string => e.getAttribute('href') ?? e.getAttributeNS(XLINK, 'href') ?? ''
