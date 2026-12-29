import { expect, it, describe } from 'vitest'
import { normalizeBrand, type CompanyBrand } from './company-brand'
import { COVERS, coversOf } from './covers/six'
import { fit } from './covers/paper'
import { docWord, dressOf, textsOf, type Facts } from './dress'
import { DOCS, WORKS } from './look'
import { logoOn } from './logo-on'
import { brandFor, clientKey, readOwns } from './own'
import { PAPER_ROWS } from './paper-words'
import { blanksOf, fieldWord, FIELDS, fill, readTexts, textFor } from './texts'
import { header, PAGE } from '../../components/workspace/sections/pro/pro-reports'

const LANGS = ['en', 'es', 'ca', 'fr', 'de', 'it', 'pt', 'ja', 'zh', 'th']
const facts: Facts = { project: 'Mercado <Inventado>', client: 'Cliente "Uno"', version: 'V03', date: '12 de diciembre de 2026', day: '12', who: 'Marta', picture: '' }
const brand = (more: Partial<CompanyBrand> = {}): CompanyBrand => ({ name: 'Ondavira', accent: '#ffd400', logo: 'data:image/png;base64,AAAA', look: { inks: ['#111111'], clear: true, workspace: true, work: 'builder', cover: 'board', on: ['client', 'minutes', 'visit'] }, ...more })

describe('the texts of the company', () => {
  it('fills the blanks, in any language, and leaves out the line of an empty one', () => {
    const r = fill('Obra {proyecto} para {cliente}\nPedido {referencia}\nFirma {firma}', { project: 'A', client: 'B', who: '' }, 'es')
    expect(r).toEqual({ text: 'Obra A para B', missing: ['referencia', 'firma'] })
    expect(fill('Pedido {Referencia}', {}, 'es', { referencia: '77' }).text).toBe('Pedido 77')
    expect(fill('{firma}', { company: 'C', who: 'W' }, 'de').text).toBe('C')
    expect(fill('{firma}', { company: 'C', who: 'W' }, 'es').text).toBe('W')
  })
  it('every word that is offered is understood in its language', () => { for (const l of LANGS) for (const f of FIELDS) expect(blanksOf(`{${fieldWord(f, l)}}`, l)).toEqual([{ said: fieldWord(f, l), field: f }]) })
  it('the most exact one goes: language, then paper', () => {
    const l = readTexts([{ id: 'a', kind: 'foot', text: 'all' }, { id: 'b', kind: 'foot', doc: 'visit', text: 'visit' }, { id: 'c', kind: 'foot', lang: 'es', text: 'es' }, { id: 'd', kind: 'nonsense', text: 'x' }, { id: 'e', kind: 'foot', text: '  ' }])
    expect(l.length).toBe(3)
    expect([textFor(l, 'foot', 'visit', 'es')?.id, textFor(l, 'foot', 'visit', 'de')?.id, textFor(l, 'foot', 'client', 'de')?.id, textFor(l, 'legal', 'client', 'de')]).toEqual(['c', 'b', 'a', null])
  })
})

describe('a paper with its dress', () => {
  it('without one it is letter by letter what it was', () => {
    const plain = { studio: 'X', logo: null }
    expect(PAGE('t', header(plain, 'a', 'b'), plain)).toBe(PAGE('t', header(plain, 'a', 'b')))
    expect(dressOf({ name: 'X', accent: '#ff0000' }, 'client', facts, 'en')).toBeUndefined()
  })
  it('never prints a pair of braces, and brings no text that nobody wrote', () => {
    const b = brand({ texts: readTexts([{ kind: 'conditions', text: 'Pago de {importe}\nValen para {proyecto}' }, { kind: 'foot', text: '{empresa} · {ciudad}' }]) }), d = dressOf(b, 'client', facts, 'es')!
    const html = d.cover('Informe') + d.tail.replace(/<style>[\s\S]*?<\/style>/, '')
    expect(html).not.toMatch(/[{}]/); expect(html).toContain('Valen para Mercado &lt;Inventado&gt;'); expect(html).not.toContain('Aviso legal'); expect(html).not.toContain('Confidencialidad')
    expect(textsOf(b, 'client', facts, 'es').missing).toEqual(['importe', 'ciudad'])
  })
  it('a cover only in the papers that have one, and with who made it only when it may be said', () => {
    expect(dressOf(brand(), 'issues', facts, 'es')!.cover('x')).toBe('')
    expect(dressOf(brand(), 'client', facts, 'es')!.cover('x')).toContain('Marta')
    expect(dressOf(brand(), 'client', { ...facts, names: false }, 'es')!.cover('x')).not.toContain('Marta')
  })
  it('two or more compositions for each kind, all different, and none leaks what was typed', () => {
    const all = new Set<string>()
    for (const work of WORKS) { expect(coversOf(work).length).toBeGreaterThanOrEqual(2); for (const c of coversOf(work)) { const h = dressOf(brand({ look: { ...brand().look!, work, cover: c } }), 'client', { ...facts, project: '<img onerror=x>' }, 'es')!.cover('<b>'); expect(h).not.toMatch(/<img onerror|<b>/); expect(h).not.toMatch(/undefined|NaN|null/); all.add(h) } }
    expect(all.size).toBe(Object.keys(COVERS).length)
  })
  it('a long name is made smaller, never cut', () => { expect(fit('Rehabilitación', 100, 40, 14)).toBeLessThanOrEqual(14); expect(fit('Donaudampfschifffahrtsgesellschaftsgebäude '.repeat(3), 120, 40, 14)).toBeLessThan(8) })
  it('a Japanese day is not parted', () => { expect(dressOf(brand(), 'client', { ...facts, date: '2026年12月27日' }, 'ja')!.cover('x').replace(/\u2060/g, '+')).toContain('2026+年+12+月+27+日') })
  it('every word of ours in the ten languages', () => { for (const [k, r] of Object.entries(PAPER_ROWS)) { expect(r.length, k).toBe(9); expect(r.every((x) => x.trim()), k).toBe(true) } for (const d of DOCS) for (const l of LANGS.slice(1)) expect(docWord(d, l)).toBeTruthy() })
})

describe('of a project, of its client, of the company', () => {
  const theirs = { is: 'theirs', brand: { name: 'Otra', accent: '#00aa00' } }
  it('the project says first', () => {
    const o = readOwns({ projects: { p: { is: 'none' } }, clients: { [clientKey(' Acme  SA ')]: { ...theirs, name: 'Acme SA' }, wrong: { ...theirs, name: 'Acme' } } })
    expect(Object.keys(o.clients)).toEqual(['acme sa'])
    expect(brandFor(brand(), o, { id: 'p', client: 'Acme SA' })).toEqual({ brand: null, from: 'project' })
    const c = brandFor(brand(), o, { id: 'q', client: 'ACME sa' }); expect([c.from, c.brand?.name, c.brand?.look?.cover, c.brand?.logo]).toEqual(['client', 'Otra', 'board', undefined])
    expect(brandFor(brand(), o, { id: 'q', client: '' }).from).toBe('company')
  })
})

it('what was saved before opens the same', () => {
  const old = { name: 'Vieja', logo: 'data:image/png;base64,AAAA', accent: '#123456', footer: 'Calle 1', type: undefined, palette: undefined }
  expect(normalizeBrand(old)).toEqual({ name: 'Vieja', logo: old.logo, accent: '#123456', footer: 'Calle 1' })
})
it('the logo on each ground', () => {
  expect(logoOn({ inks: ['#ffffff'], clear: true }, '#ffffff')).toBe('ink'); expect(logoOn({ inks: ['#111111'], clear: true }, '#111113')).toBe('white')
  expect(logoOn({ inks: ['#13213a', '#f26b1d'], clear: true }, '#f26b1d')).toBe('plate'); expect(logoOn(undefined, '#ffffff')).toBe('as')
})
