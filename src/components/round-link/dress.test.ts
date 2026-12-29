import { expect, it } from 'vitest'
import { dress } from './dress'

const C = 'b3261effffffb3261eb3261ed14538fffffffa7666d14538', L = 'png,iVBORw0KGgo='
function over(look: unknown): Element[] { document.body.innerHTML = '<header><h1>Mercado</h1></header>'; dress(document.body, { look, from: 'Estudio Inventado' } as never); return [...document.querySelectorAll('header > :not(h1)')] }
it('the colours of who sends it, for light and for dark, and the logo with its name, over the title', () => {
  const [sheet, logo] = over({ c: C, l: L, m: 'aw' })
  expect(sheet.textContent).toContain('--accent:#b3261e!important'); expect(sheet.textContent).toContain('--accent:#d14538!important')
  expect([logo.getAttribute('src'), logo.getAttribute('alt'), logo.nextElementSibling?.tagName]).toEqual(['data:image/png;base64,iVBORw0KGgo=', 'Estudio Inventado', 'H1'])
})
it('what is not colours and one small picture is not put, and the list stays', () => {
  for (const bad of [undefined, null, 1, 'x', [], {}, { c: 'red' }, { c: `${C.slice(0, 40)}}body{` }, { c: [C] }]) { expect(over(bad), JSON.stringify(bad)).toEqual([]); expect(document.querySelector('h1')).toBeTruthy() }
  for (const l of ['https://example.com/a.png', 'svg+xml,PHN2Zz4=', 'png,a"onerror="x', `png,${'A'.repeat(1900)}`, 7]) expect(over({ c: C, l }), String(l)).toHaveLength(1)
})
