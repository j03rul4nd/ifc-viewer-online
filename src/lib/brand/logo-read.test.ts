// @vitest-environment jsdom
// Small pictures drawn here by hand: the 24 files of docs/YOURS.md are read in a browser, with the same code.
import { describe, expect, it } from 'vitest'
import { logoOn } from './logo-on'
import { likely, piecesOf, together } from './logo-pdf'
import { readLogo, type Points } from './logo-read'
import { accentsFrom, INK, nameFrom, workFrom } from './propose'
import { cleanSvg } from './svg-clean'

type C = [number, number, number, number?]
/** Rectangles over a ground, with an edge of one point halfway between both, as any browser draws it. */
function draw(w: number, h: number, ground: C | null, boxes: Array<{ x: number; y: number; w: number; h: number; c: C }>, noise = 0): Points {
  const data = new Uint8ClampedArray(w * h * 4); let s = 7
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let c: number[] = ground ? [ground[0], ground[1], ground[2], 255] : [0, 0, 0, 0]
    for (const b of boxes) { const dx = Math.min(x - b.x + 1, b.x + b.w - x), dy = Math.min(y - b.y + 1, b.y + b.h - y), d = Math.min(dx, dy); if (d <= 0) continue; const t = d === 1 ? 0.5 : 1; c = c[3] ? [0, 1, 2].map((k) => b.c[k]! * t + c[k] * (1 - t)).concat(255) : [b.c[0], b.c[1], b.c[2], t * 255] }
    if (noise) for (let k = 0; k < 3; k++) { s = (s * 1103515245 + 12345) % 2147483648; c[k] += (s / 2147483648 - 0.5) * 2 * noise }
    data.set(c, (y * w + x) * 4)
  }
  return { data, w, h }
}
const NAVY: C = [18, 53, 91], ORANGE: C = [242, 107, 29], WHITE: C = [255, 255, 255], alphaAt = (p: Points, x: number, y: number): number => p.data[(y * p.w + x) * 4 + 3]

describe('reading a logo', () => {
  it('two colours on nothing: both, and none made up from the edges', () => {
    const r = readLogo(draw(120, 60, null, [{ x: 10, y: 10, w: 60, h: 40, c: NAVY }, { x: 75, y: 10, w: 30, h: 40, c: ORANGE }]))!
    expect(r.inks.map((i) => i.hex)).toEqual(['#12355b', '#f26b1d']); expect(r.clear).toBe(true); expect([r.picture.w, r.picture.h]).toEqual([97, 42]) // 95 by 40, and one of air round it
  })
  it('a dirty white is taken out, and the hole of a letter too when there is one ink', () => {
    const r = readLogo(draw(120, 80, [250, 249, 246], [{ x: 20, y: 20, w: 60, h: 40, c: NAVY }, { x: 40, y: 32, w: 16, h: 16, c: [250, 249, 246] }], 4))!
    expect(r.ground.was).toBe('taken'); expect(r.inks).toHaveLength(1); expect(alphaAt(r.picture, 28, 20)).toBe(0); expect(alphaAt(r.picture, 8, 8)).toBe(255)
  })
  it('of two inks the white inside stays: it may be meant', () => {
    const r = readLogo(draw(140, 80, WHITE, [{ x: 20, y: 20, w: 60, h: 40, c: NAVY }, { x: 40, y: 32, w: 16, h: 16, c: WHITE }, { x: 90, y: 20, w: 30, h: 40, c: ORANGE }]))!
    expect(r.clear).toBe(true); expect(alphaAt(r.picture, 28, 20)).toBe(255); expect(alphaAt(r.picture, 65, 5)).toBe(0)
  })
  it('a box of colour to the edge is of the brand and stays', () => { const r = readLogo(draw(80, 80, [0, 109, 119], [{ x: 20, y: 30, w: 40, h: 20, c: WHITE }]))!; expect(r.ground).toMatchObject({ was: 'box', hex: '#006d77' }); expect(r.clear).toBe(false); expect(r.inks[0].hex).toBe('#006d77') })
  it('over a photo nothing is taken out, and its colours are nobody’s', () => {
    const p = draw(80, 60, WHITE, []); for (let i = 0; i < p.data.length; i += 4) { const v = 60 + ((i / 4) % 80) * 2; p.data.set([v, v * 0.9, v * 0.6, 255], i) }
    const r = readLogo(p)!; expect(r.ground.was).toBe('busy'); expect(accentsFrom(r.inks, true)).toEqual([INK])
  })
  it('nothing painted is not a logo', () => { expect(readLogo(draw(40, 40, null, []))).toBeNull(); expect(readLogo(draw(40, 40, WHITE, []))).toBeNull() })
  it('a drawing of one point of width still has its colour', () => { expect(readLogo(draw(60, 20, null, [{ x: 5, y: 5, w: 50, h: 1, c: NAVY }]))!.inks[0].hex).toBe('#12355b') })
})
describe('what is proposed', () => {
  it('the liveliest first, one of each, and ink always at the end', () => { expect(accentsFrom([{ hex: '#4a4a4a', share: 0.64 }, { hex: '#7ab800', share: 0.36 }])).toEqual(['#7ab800', INK]); expect(accentsFrom([{ hex: '#ffffff', share: 1 }])).toEqual([INK]); expect(accentsFrom([{ hex: '#1d4e89', share: 0.5 }, { hex: '#1f5a9c', share: 0.5 }])).toHaveLength(2) })
  it('the logo on a ground: white of its own on black, a plate for two that are lost, as it is on paper', () => {
    expect(logoOn({ inks: ['#12355b'], clear: true }, '#1f1f21')).toBe('white'); expect(logoOn({ inks: ['#ffffff'], clear: true }, '#ffffff')).toBe('ink'); expect(logoOn({ inks: ['#14213d', '#f26b1d'], clear: true }, '#1f1f21')).toBe('plate')
    expect(logoOn({ inks: ['#ffd400', '#111111'], clear: true }, '#ffffff')).toBe('as'); expect(logoOn({ inks: ['#006d77', '#ffffff'], clear: false }, '#1f1f21')).toBe('as'); expect(logoOn(undefined, '#000000')).toBe('as')
  })
  it('a name from its file, or none', () => { expect(['logo_taller-brezo.svg', 'LOGO FINAL v2.png', 'OndaviraIngenieria_CMYK.pdf', 'scan0012.pdf'].map(nameFrom)).toEqual(['Taller Brezo', '', 'Ondavira Ingenieria', '']) })
  it('what it does from its name', () => { expect(['Ondavira Ingeniería', 'Salverna Arquitectes', 'Construcciones Quermina', 'Zubrelia', 'Talvexa Facility Services'].map(workFrom)).toEqual(['engineering', 'architect', 'builder', null, 'facilities']) })
})
describe('an SVG that only draws', () => {
  const bad = `<!DOCTYPE svg [<!ENTITY n "Morvela">]><svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 40 10" onload="x()"><title>Morvela</title><script>x()</script><style>@import url(https://o.example/a.css);.a{fill:url(#g)}</style><image href="https://o.example/p.png"/><a href="javascript:x()"><rect class="a" onclick="x()" width="9" height="9"/></a><use xlink:href="https://o.example/b.svg#z"/><foreignObject><iframe xmlns="http://www.w3.org/1999/xhtml" src="https://o.example"/></foreignObject><text>&n;</text></svg>`
  it('no code, nothing of outside, and it counts what it took', () => {
    const c = cleanSvg(bad)!
    expect(c.svg).not.toMatch(/script|onload|onclick|https?:\/\/o\.|@import|foreignObject|iframe|ENTITY|javascript/i)
    expect(c.svg).toContain('url(#g)'); expect(c.svg).toContain('<rect'); expect(c.svg).toContain('Morvela</text>'); expect(c).toMatchObject({ code: 4, out: 4, w: 40, h: 10, title: 'Morvela' })
  })
  it('one that is not an SVG, or grows without end, is none', () => { expect(cleanSvg('<html><body/></html>')).toBeNull(); expect(cleanSvg('<svg')).toBeNull(); expect(cleanSvg('<!DOCTYPE svg [<!ENTITY a "&#38;b;"><!ENTITY x SYSTEM "file:///etc/passwd">]><svg xmlns="http://www.w3.org/2000/svg"><text>&x;</text></svg>')).toBeNull() })
})
describe('the logos of a page', () => {
  it('pieces apart, a rule is none, and the name beside its mark goes with it', () => {
    const cols = 60, rows = 80, ink = new Uint8Array(cols * rows), word = new Uint8Array(cols * rows), fill = (a: Uint8Array, x: number, y: number, w: number, h: number): void => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) a[j * cols + i] = 1 }
    fill(ink, 4, 3, 8, 6); fill(ink, 2, 14, 56, 1); fill(ink, 45, 70, 7, 7); fill(ink, 5, 30, 20, 3); fill(word, 5, 30, 20, 3)
    const all = together(piecesOf(ink, word, cols, rows), [{ x: 14, y: 4, w: 9, h: 4 }], cols)
    expect(likely(all, cols, rows)).toEqual([{ x: 4, y: 3, w: 19, h: 6 }, { x: 45, y: 70, w: 7, h: 7 }])
  })
})
