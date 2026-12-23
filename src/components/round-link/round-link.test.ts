// @vitest-environment jsdom
// The page a link opens. What can break without anybody noticing: that it brings
// the app along, that a name of an element runs as HTML, that the answer lies.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SITE_THEMES } from '../../theme/site-tokens'
import type { LinkSheet } from '../../lib/workspace/round-send/types'
import { mailto } from '../../lib/workspace/round-send/mail'
import { answerText, type Answers } from './answer'
import { className } from './classes'
import { isPageOpen, packedFrom, showList, start } from './page'
import { DICT, LANGS, readerLang, sayIn } from './strings'

const ROOT = process.env.R ?? process.cwd(), read = (f: string): string => readFileSync(join(ROOT, f), 'utf8')
const el = (n: number): [string, string, string, string] => [`Muro ${n}`, 'IFCWALLSTANDARDCASE', 'Planta 1', `g${n}`]
const sheet = (o: Partial<LinkSheet> = {}): LinkSheet => ({ v: 1, project: 'Casa Ivo', version: 'P02', date: '2026-12-20', from: 'Joel', who: 'Marta', items: [
  { n: 1, title: 'Sin nombre', priority: 'high', due: '2026-12-10', text: 'Ponlos', els: [1, 2, 3, 4, 5, 6].map(el), more: 9 },
  { n: 4, title: 'Sin planta', priority: 'normal', els: [] },
], ...o })
const nobody = { read: (): Answers => ({}), write: (): void => { /* not kept */ } }
const by = (root: HTMLElement, text: string): HTMLButtonElement => [...root.querySelectorAll('button')].find((b) => b.textContent === text)!

describe('the words', () => {
  it('are in the ten languages, with the same holes', () => {
    for (const [en, row] of Object.entries(DICT)) {
      expect(row, en).toHaveLength(LANGS.length - 1)
      const holes = (t: string): string[] => (t.match(/\{\{\w+\}\}/g) ?? []).sort()
      for (const t of row) { expect(t.trim(), en).toBeTruthy(); if (!/^1 /.test(en)) expect(holes(t), `${en} → ${t}`).toEqual(holes(en)) }
    }
  })
  it('are all used and none is missing', () => {
    const code = ['page', 'answer'].map((f) => read(`src/components/round-link/${f}.ts`)).join('\n')
    const said = new Set([...code.matchAll(/say\('((?:[^'\\]|\\.)*)'/g)].map((m) => m[1])); for (const c of ['Done', 'Not mine', 'We need to talk']) said.add(c)
    expect([...said].filter((x) => !DICT[x])).toEqual([])
    expect(Object.keys(DICT).filter((x) => !said.has(x))).toEqual([])
  })
  it('call a class as the rest of the app', () => {
    for (const l of LANGS) for (const [k, w] of Object.entries(JSON.parse(read(`src/locales/${l}/compare.json`)).rc.cls as Record<string, string>)) expect(className(`IFC${k.replace(/_/g, '').toUpperCase()}`, l), `${l} ${k}`).toBe(w)
    expect(className('IfcWallStandardCase', 'es')).toBe(className('IFCWALL', 'es'))
    expect(className('IFCTENDONANCHOR', 'es')).toBe('Tendonanchor')
  })
  it('go in the language of the reader', () => {
    expect(readerLang('?lang=fr', 'es', ['de'])).toBe('fr')
    expect(readerLang('', 'es', ['de'])).toBe('es')
    expect(readerLang('', null, ['sv-SE', 'pt-BR', 'en'])).toBe('pt')
    expect(readerLang('?lang=xx', 'zz', ['sv'])).toBe('en')
  })
})

describe('the answer', () => {
  const s = sheet()
  it('has a line for each and says which have none', () => {
    expect(answerText(s, { 1: { choice: 'Done', note: ' ya\nsubido ' } }, sayIn('es'))).toBe('Respuesta de Marta · Casa Ivo · P02\n\n#1 Sin nombre: Hecho. ya subido\nSin responder: #4')
  })
  it('counts one with only a comment', () => { expect(answerText(s, { 1: { note: 'mañana' }, 4: { choice: 'Not mine', note: '' } }, sayIn('es'))).toBe('Respuesta de Marta · Casa Ivo · P02\n\n#1 Sin nombre: mañana\n#4 Sin planta: No es mío') })
  it('goes whole in a mail link', () => { expect(new URLSearchParams(mailto('a & b', 'x=1&y\nz').slice(8)).get('body')).toBe('x=1&y\r\nz') })
})

describe('the page', () => {
  let root: HTMLElement
  beforeEach(() => { document.body.innerHTML = '<div id="root"></div>'; root = document.getElementById('root')!; HTMLElement.prototype.scrollIntoView = vi.fn(); sessionStorage.clear(); localStorage.clear() })

  it('shows the list and what was left out', () => {
    showList(root, sheet({ more: 3 }), 'es', '2026-12-23', nobody)
    expect(root.querySelector('h1')!.textContent).toBe('Casa Ivo')
    expect(root.textContent).toContain('De Joel para Marta')
    expect(root.textContent).toContain('5 incidencias abiertas')
    expect(root.textContent).toContain('Prioridad alta · Era para el 10 de diciembre de 2026')
    expect(root.textContent).toContain('Es la lista de ese día. No se actualiza sola.')
    expect(root.textContent).toContain('3 incidencias más no cabían en el enlace.')
    expect(root.querySelectorAll('.els li')).toHaveLength(4)
    by(root, 'Ver 2 más').click()
    expect(root.querySelectorAll('.els li')).toHaveLength(6)
    expect(document.activeElement!.textContent).toContain('Muro 5')
    expect([...root.querySelectorAll<HTMLElement>('p')].find((p) => p.textContent!.startsWith('9 elementos más'))!.hidden).toBe(false)
  })
  it('gives the identifier of one without a name', () => {
    showList(root, sheet({ items: [{ n: 1, title: 'x', priority: 'normal', els: [['', 'IFCWALL', 'Planta 1', '1Ab'], ['Muro A', 'IFCWALL', '', '2Cd']] }] }), 'es', '2026-12-23', nobody)
    expect([...root.querySelectorAll('.els li')].map((l) => [...l.childNodes].map((x) => x.textContent))).toEqual([['Muro', 'Planta 1', '1Ab'], ['Muro A', 'Muro']])
  })
  it('writes what comes in the link as text', () => {
    const evil = '<img src=x onerror=alert(1)><script>alert(1)</script>'
    showList(root, sheet({ project: evil, from: evil, who: evil, version: evil, items: [{ n: 1, title: evil, priority: evil, text: evil, els: [[evil, evil, evil, evil]] }] }), 'en', '2026-12-23', nobody)
    expect(root.querySelector('img, script')).toBeNull()
    expect(root.querySelector('h1')!.textContent).toBe(evil)
  })
  it('answers, copies it and remembers it', async () => {
    const wrote = vi.fn().mockResolvedValue(undefined); Object.defineProperty(navigator, 'clipboard', { value: { writeText: wrote }, configurable: true })
    let kept: Answers = {}; const keep = { read: () => kept, write: (a: Answers) => { kept = structuredClone(a) } }
    showList(root, sheet(), 'es', '2026-12-23', keep)
    expect(root.querySelector('fieldset')!.hidden).toBe(true)
    by(root, 'Responder').click()
    expect(document.activeElement).toBe(root.querySelector('input'))
    expect(by(root, 'Copiar respuesta').disabled).toBe(true)
    root.querySelectorAll('input')[3].click()
    expect(root.querySelector('.count')!.textContent).toBe('Respondidas: 1 de 2')
    by(root, 'Copiar respuesta').click(); await vi.waitFor(() => expect(root.querySelector('[role=status]')!.textContent).toBe('Copiada. Pégala en un mensaje para Joel.'))
    expect(wrote.mock.calls[0][0]).toContain('#4 Sin planta: Hecho\nSin responder: #1')
    showList(root, sheet(), 'es', '2026-12-23', keep)
    expect(root.querySelector('fieldset')!.hidden).toBe(false)
    expect(root.querySelectorAll('input')[3].checked).toBe(true)
  })
  it('gives the text when it cannot copy', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error()) }, configurable: true })
    showList(root, sheet(), 'es', '2026-12-23', { ...nobody, read: () => ({ 1: { choice: 'Done', note: '' } }) })
    by(root, 'Copiar respuesta').click()
    await vi.waitFor(() => expect(root.querySelector<HTMLTextAreaElement>('.manual')!.hidden).toBe(false))
    expect(root.querySelector<HTMLTextAreaElement>('.manual')!.value).toContain('#1 Sin nombre: Hecho')
  })
  it('tells a damaged link from an old browser', async () => {
    history.replaceState(null, '', '/round/?round=1&lang=es#l=H4sIAAAAAAAAA62Y3X'); vi.stubGlobal('CompressionStream', class {}); vi.stubGlobal('DecompressionStream', undefined)
    await start(root); expect(root.textContent).toContain('demasiado antiguo')
    vi.unstubAllGlobals(); vi.stubGlobal('CompressionStream', globalThis.CompressionStream ?? class {}); vi.stubGlobal('DecompressionStream', globalThis.DecompressionStream ?? class { constructor() { throw new Error() } })
    await start(root); expect(root.textContent).toContain('Este enlace no está completo')
    history.replaceState(null, '', '/round/?lang=es'); await start(root); expect(root.textContent).toContain('no está disponible')
    vi.unstubAllGlobals()
  })
  it('opens with the switch of the build or of the link', () => {
    expect([isPageOpen('', undefined), isPageOpen('?round=1', undefined), isPageOpen('', 'true'), isPageOpen('', '1'), isPageOpen('?round=0', 'false')]).toEqual([false, true, true, true, false])
    expect([packedFrom('#l=ab-_9'), packedFrom('#ab'), packedFrom('#l=a b'), packedFrom('')]).toEqual(['ab-_9', 'ab', '', ''])
    expect(['#l=ab.', '#l=ab%20', '#l=ab&utm_source=x', '#l=ab)', '#l=ab,'].map(packedFrom)).toEqual(['ab', 'ab', 'ab', 'ab', 'ab'])
  })
})

describe('the document', () => {
  const html = read('round/index.html')
  it('asks nobody and is not found', () => {
    expect(html).toContain('content="noindex, nofollow"')
    expect(html).toContain('<meta name="referrer" content="no-referrer" />')
    expect([...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1])).toEqual(['/favicon.svg', '/fonts.css', '/src/round-link-main.ts'])
  })
  it('has the colours of the site', () => {
    const vars = { bg: 'canvas', panel: 'panel', line: 'line', control: 'text-3', text: 'text', dim: 'text-2', accent: 'accent', 'on-accent': 'on-accent', 'accent-text': 'accent-text', danger: 'danger' } as const
    const lines = html.split('\n').filter((l) => l.includes('{ color-scheme: '))
    ;(['dark', 'light'] as const).forEach((t, i) => { for (const [v, k] of Object.entries(vars)) expect(lines[i], `${t} ${v}`).toContain(`--${v}: ${(SITE_THEMES[t] as Record<string, string>)[k]};`) })
  })
})
