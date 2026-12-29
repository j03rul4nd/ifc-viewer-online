// @vitest-environment jsdom
// The page a link opens. What can break without anybody noticing: that it brings
// the app along, that a name of an element runs as HTML, that the answer lies.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SITE_THEMES } from '../../theme/site-tokens'
import type { LinkSheet } from '../../lib/workspace/round-send/types'
import { readCodes } from '../../lib/workspace/round-send/answer-code'
import { mailto } from '../../lib/workspace/round-send/mail'
import { answerText, codeOf, type Answers } from './answer'
import { noun } from '../workspace/sections/round/review/say'
import { CLASS_WORDS } from '../workspace/sections/round/review/strings'
import { CLASS_ROWS } from '../workspace/sections/round/viewer/clash-strings'
import { showList as list, type Around } from './list'
import { TRADE } from './named'
import { isCheck, isPageOpen, keeper, packedFrom, start } from './page'
import { CHECK_DICT, checkSaidIn } from './check-strings'
import { DICT, saidIn } from './strings'
import { className, LANGS, readerLang, sayWith, wordsIn, type Say, type Words } from './words'

const ROOT = process.env.R ?? process.cwd(), read = (f: string): string => readFileSync(join(ROOT, f), 'utf8')
const el = (n: number): [string, string, string, string] => [`Muro ${n}`, 'IFCWALLSTANDARDCASE', 'Planta 1', `g${n}`]
const sheet = (o: Partial<LinkSheet> = {}): LinkSheet => ({ v: 1, project: 'Casa Ivo', version: 'P02', date: '2026-12-20', from: 'Joel', who: 'Marta', items: [
  { n: 1, title: 'Sin nombre', priority: 'high', due: '2026-12-10', text: 'Ponlos', els: [1, 2, 3, 4, 5, 6].map(el), more: 9 },
  { n: 4, title: 'Sin planta', priority: 'normal', els: [] },
], ...o })
// Every class the review has a word for, and the ones it gathers under another.
const CLASSES = [...new Set([...Object.keys(CLASS_ROWS), ...Object.keys(CLASS_WORDS), ...'STAIRFLIGHT RAMPFLIGHT REINFORCINGMESH TENDON FASTENER FLOWTERMINAL UNITARYEQUIPMENT AIRTERMINALBOX TANK PUMP FAN BOILER CHILLER ELECTRICAPPLIANCE ENERGYCONVERSIONDEVICE DISTRIBUTIONCONTROLELEMENT ELECTRICDISTRIBUTIONBOARD SENSOR ALARM LAMP SITE FURNISHINGELEMENT SYSTEMFURNITUREELEMENT'.split(' ')])].sort()
const called = (l: string, c: string): string => { const w = noun(l, [`IFC${c}`], 1); return w === noun(l, ['IFCBUILDINGELEMENTPROXY'], 1) ? '' : w.charAt(0).toLocaleUpperCase(l) + w.slice(1) }
const wordsOf = (l: string): Words => ({ said: saidIn(l), classes: Object.fromEntries(CLASSES.flatMap((c) => { const w = called(l, c); return w ? [[c.toLowerCase(), w]] : [] })) })
const WORDS = Object.fromEntries(LANGS.map((l) => [l, wordsOf(l)])), sayIn = (l: string): Say => sayWith(WORDS[l])
const showList = (root: HTMLElement, s: LinkSheet, lang: string, today: string, keep: Around['keep'], o: Partial<Around> = {}): void => list(root, s, lang, today, { words: WORDS[lang], keep, ...o })
const nobody = { read: (): Answers => ({}), write: (): void => { /* not kept */ } }
const by = (root: HTMLElement, text: string): HTMLButtonElement => [...root.querySelectorAll('button')].find((b) => b.textContent === text)!

describe('the words', () => {
  it('are in the ten languages, with the same holes', () => {
    for (const [en, row] of [...Object.entries(DICT), ...Object.entries(CHECK_DICT)]) {
      expect(row, en).toHaveLength(LANGS.length - 1)
      const holes = (t: string): string[] => (t.match(/\{\{\w+\}\}/g) ?? []).sort()
      for (const t of row) { expect(t.trim(), en).toBeTruthy(); if (!/^1 /.test(en)) expect(holes(t), `${en} → ${t}`).toEqual(holes(en)) }
    }
  })
  it('are all used and none is missing', () => {
    const code = ['page', 'list', 'answer', 'named'].map((f) => read(`src/components/round-link/${f}.ts`)).join('\n')
    const said = new Set([...code.matchAll(/say\('((?:[^'\\]|\\.)*)'/g)].map((m) => m[1])); for (const c of ['Done', 'Not mine', 'We need to talk', ...Object.values(TRADE)]) said.add(c)
    expect([...said].filter((x) => !DICT[x])).toEqual([])
    expect(Object.keys(DICT).filter((x) => !said.has(x))).toEqual([])
  })
  it('of the check before sending are all used, none is missing and none is said twice', () => {
    const code = read('src/components/round-link/check.ts'), said = new Set([...code.matchAll(/'((?:[^'\\]|\\.)*)'/g)].map((m) => m[1]))
    expect(Object.keys(CHECK_DICT).filter((x) => !said.has(x))).toEqual([])
    const shown = [...code.matchAll(/\bsay\('([^']+)'/g), ...code.matchAll(/\bmany\('([^']+)'/g), ...code.matchAll(/\bmany\('[^']+', '([^']+)'/g)].map((m) => m[1]).concat([...code.split('type Message')[0].matchAll(/'([A-Z][^']+ [^']+)'/g)].map((m) => m[1]))
    expect(shown.length).toBeGreaterThan(40); expect(shown.filter((x) => !CHECK_DICT[x])).toEqual([])
    expect([...code.matchAll(/(?:\blist|sayWith\(words\))\('([^']+)'/g)].map((m) => m[1]).filter((x) => !DICT[x])).toEqual([])
    expect(Object.keys(CHECK_DICT).filter((x) => DICT[x])).toEqual([])
  })
  it('each language is a file, with the texts of the sheet and the classes as the review calls them', async () => {
    for (const l of LANGS) await expect(`${JSON.stringify(WORDS[l], null, 1)}\n`).toMatchFileSnapshot(join(ROOT, `src/components/round-link/words/${l}.json`))
    for (const l of LANGS) await expect(`${JSON.stringify(checkSaidIn(l), null, 1)}\n`).toMatchFileSnapshot(join(ROOT, `src/components/round-link/check-words/${l}.json`))
    const es = await wordsIn('es')
    expect([className('IfcWallStandardCase', es), className('IFCCOVERING', es), className('IFCBUILDING', es), className('IFCTENDONANCHOR', es)]).toEqual(['Muro', 'Revestimiento', 'Edificio', ''])
    expect(await wordsIn('../page')).toEqual({ said: {}, classes: {} })
  })
  it('go in the language of the reader', () => {
    expect(readerLang('?lang=fr', 'es', ['de'])).toBe('fr')
    expect(readerLang('', 'es', ['de'])).toBe('es')
    expect(readerLang('', null, ['sv-SE', 'pt-BR', 'en'])).toBe('pt')
    expect(readerLang('?lang=xx', 'zz', ['sv'])).toBe('en')
  })
})

describe('the answer', () => {
  it('carries its code, with the version of the model of each issue', () => {
    const v = (d: string): Pick<LinkSheet, 'ref' | 'models'> => ({ ref: ['ppppppp', d], models: [{ t: 'A', v: 'P02', file: 'a', d: 'dddddd1' }, { t: 'S', v: 'v7', file: 'b', d: 'dddddd2' }] }), item = (n: number, o: object) => ({ n, title: `T${n}`, priority: 'normal', els: [], g: `aaaa${n}`, ...o })
    const t = answerText(sheet({ ...v('dddddd1'), items: [item(1, { in: [1] }), item(2, { in: [0] }), item(3, {}), item(4, {})] }), { 1: { choice: 'Done', note: '', at: 60_000 }, 2: { choice: 'Not mine', note: ' <b>no</b> ', at: 180_000 }, 3: { note: 'mañana', at: 5 } }, sayIn('es'))
    expect(t.split('\n').slice(-4, -1)).toEqual(['Sin responder: #4', '', 'La línea siguiente es para IFC Viewer Online. Déjala como está.'])
    expect(readCodes(t)).toEqual({ ok: true, damaged: 0, codes: [{ project: 'ppppppp', who: 'Marta', at: 180_000, versions: [{ d: 'dddddd2', label: 'v7' }, { d: 'dddddd1', label: 'P02' }], items: [{ n: 1, g: 'aaaa1', what: 'done', v: 0 }, { n: 2, g: 'aaaa2', what: 'not-mine', v: 1, note: '<b>no</b>' }, { n: 3, g: 'aaaa3', what: 'question', v: 1, note: 'mañana' }] }] })
  })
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
    expect(root.querySelectorAll('.where li')).toHaveLength(4)
    expect(root.textContent).toContain('9 elementos más')
    by(root, 'Ver 2 más').click()
    expect(root.querySelectorAll('.where li')).toHaveLength(6)
    expect(document.activeElement!.textContent).toContain('Muro 5')
    expect(root.textContent).toContain('nada de lo que ves o escribes aquí se envía a IFC Viewer Online')
  })
  it('names the version with its model, and of several each with its own', () => {
    const top = (): string => root.querySelector('header p')!.textContent!, m = (t: string, v: string, p?: string) => ({ t, v, file: 'x.ifc', d: 'dddddd1', ...(p ? { p } : {}) })
    showList(root, sheet({ of: ['A', 'FAC'], version: 'v2' }), 'es', '2026-12-23', nobody); expect(top()).toBe('Arquitectura · FAC · v2 · De Joel para Marta · 20 de diciembre de 2026')
    // The issues of a person can be of other models than the one it was sent from.
    showList(root, sheet({ of: ['A', 'FAC'], version: 'v2', models: [m('A', 'v2', 'INT'), m('S', 'v1')] }), 'es', '2026-12-23', nobody); expect(top()).toContain('Arquitectura · INT · v2, Estructura · v1 · De')
    showList(root, sheet({ of: ['A', 'FAC'], version: 'v2', models: [m('S', 'v1'), m('A', 'v2', 'FAC')] }), 'es', '2026-12-23', nobody); expect(top()).toMatch(/^Arquitectura · FAC · v2 · De Joel/)
    showList(root, sheet(), 'es', '2026-12-23', nobody); expect(top()).toMatch(/^P02 · De Joel/)
  })
  it('never hides only one, and with one issue there is no number', () => {
    const many = (n: number, num = 0): void => showList(root, sheet({ models: [{ t: 'A', v: 'v2', file: 'a.ifc', d: 'dddddd1' }], items: [{ n: 7, title: 'Sin nombre', priority: 'normal', els: Array.from({ length: n }, (_, k) => [num ? 'Muro' : `Muro ${k}`, 'IFCWALL', 'P1', `g${k}`]), ...(num ? { in: [0], nums: Array.from({ length: n }, (_, k) => 100 + k) } : {}) }] }), 'es', '2026-12-23', nobody)
    many(5); expect(root.querySelectorAll('.where li')).toHaveLength(5); expect(root.textContent).not.toMatch(/Ver \d+ más|#7/)
    many(6); expect(root.querySelectorAll('.where li')).toHaveLength(4); expect(root.textContent).toContain('Ver 2 más')
    many(7, 1); expect(root.querySelector('.id')!.textContent).toBe('100, 101, 102, 103, 104, 105, 106')
    many(8, 1); expect(root.querySelector('.id')!.textContent).toBe('100, 101, 102, 103, 104, 105 +2')
    showList(root, sheet(), 'es', '2026-12-23', nobody); expect([...root.querySelectorAll('.items h2')].map((h) => h.textContent)).toEqual(['#1 Sin nombre', '#4 Sin planta'])
  })
  it('two in the same place: what it is and how it is fixed, with no need of a connection', () => {
    showList(root, sheet({ items: [{ n: 1, title: 'Un elemento está dibujado dos veces', priority: 'normal', els: [el(1), el(2)], twice: true }] }), 'es', '2026-12-23', nobody)
    expect(root.querySelector('.text')!.textContent).toBe('Misma clase, mismo tamaño y mismo sitio: uno está encima del otro.')
    expect(root.querySelector('details')!.textContent).toMatch(/^Cómo se arregla.*Borra el que sobra/)
  })
  it('passed on, it says who had it and what they said', () => {
    const it = sheet(); it.items[0] = { ...it.items[0], passed: { by: 'Marta', what: 'not-mine', note: 'Las zapatas son de <b>estructuras</b>' } }
    showList(root, it, 'es', '2026-12-23', nobody)
    expect([root.querySelector('.reply h3')!.textContent, root.querySelector('.reply p')!.textContent]).toEqual(['La tenía antes Marta, y dijo', 'No es mío. Las zapatas son de <b>estructuras</b>'])
  })
  it('a building without a name and without a full name: each issue says which of the two it is about', () => {
    const of = (rule: string, cls: string): string | undefined => { showList(root, sheet({ items: [{ n: 1, title: 'x', priority: 'normal', rule, els: [['', cls, '', 'g']] }] }), 'es', '2026-12-23', nobody); return root.querySelector('.text')?.textContent ?? undefined }
    expect([of('RULE_EMPTY_NAME', 'IFCBUILDING'), of('RULE_EMPTY_LONGNAME', 'IfcBuilding'), of('RULE_EMPTY_NAME', 'IFCWALL')]).toEqual([expect.stringContaining('Falta el nombre (Name)'), expect.stringContaining('Falta el nombre completo (LongName)'), undefined])
  })
  it('its elements are gone: it does not say that it is fixed', () => {
    const s = sheet(); s.items[0] = { ...s.items[0], els: [], gone: 'v4' }; showList(root, s, 'es', '2026-12-23', nobody)
    expect(root.querySelector('.said')!.textContent).toMatch(/^Sus elementos ya no están en la v4\. Eso no quiere decir que esté arreglada\./); expect(root.textContent).not.toContain('ya no aparece')
  })
  it('gives the identifier of one without a name', () => {
    showList(root, sheet({ items: [{ n: 1, title: 'x', priority: 'normal', els: [['', 'IFCWALL', 'Planta 1', '1Ab'], ['Muro A', 'IFCWALL', '', '2Cd']] }] }), 'es', '2026-12-23', nobody)
    expect([...root.querySelectorAll('.where > *')].map((x) => x.textContent)).toEqual(['Planta 1', 'Muro1Ab', 'Sin planta en el archivo', 'Muro AMuro'])
  })
  const both = (o: Partial<LinkSheet['items'][number]> = {}): LinkSheet => sheet({ ref: ['ppppppp', 'dddddd1'], models: [{ t: 'A', v: 'P02', file: 'casa_ARQ.ifc', d: 'dddddd1', app: 'revit' }, { t: 'S', v: 'v7', file: 'casa_EST.ifc', d: 'dddddd2', app: 'tekla' }], items: [{ n: 1, title: 'Elements without a name', priority: 'normal', g: 'aaaaa', rule: 'RULE_EMPTY_NAME', std: true, need: ['Pset_WallCommon.FireRating'], els: [1, 2, 3].map((k) => ['Muro', 'IFCWALL', 'Planta 1', `g${k}`]), facts: ['', '', 'sA203 Dormitorio'], in: [0], nums: [151, 152, 153, 170], ...o }] })
  it('eight walls with one name are one line, with what tells them apart and their numbers', async () => {
    const wrote = vi.fn().mockResolvedValue(undefined); Object.defineProperty(navigator, 'clipboard', { value: { writeText: wrote }, configurable: true })
    showList(root, both(), 'es', '2026-12-23', nobody, { title: () => 'Elementos sin nombre' })
    expect([...root.querySelectorAll('.where li')].map((l) => [...l.childNodes].map((x) => x.textContent))).toEqual([['Muro ×\u00a02', 'Muro', '151, 152'], ['Muro', 'Muro · En el espacio A203 Dormitorio', '153']])
    expect(root.querySelector('h2')!.textContent).toBe('Elementos sin nombre')
    expect(root.textContent).toContain('Lo que se pide: Pset_WallCommon.FireRating')
    by(root, 'Copiar los números para Revit').click()
    await vi.waitFor(() => expect(root.textContent).toContain('en el modelo del que sale casa_ARQ.ifc'))
    // Also the ones of the elements that did not fit.
    expect(wrote.mock.calls[0][0]).toBe('151;152;153;170')
  })
  it('never mixes the numbers of two models, nor offers what is not there', () => {
    showList(root, both({ in: [0, 1, 0] }), 'es', '2026-12-23', nobody)
    expect([...root.querySelectorAll('.revit button')].map((b) => b.textContent)).toEqual(['Copiar los números para Revit: Arquitectura · P02', 'Copiar los números para Revit: Estructura · v7'])
    showList(root, both({ nums: undefined }), 'es', '2026-12-23', nobody)
    expect(root.querySelector('.revit')).toBeNull()
  })
  it('says how it is fixed in the program it was made with, and only in that one', async () => {
    const guide = async () => () => ({ summary: 'Pon nombre a cada elemento.', tools: { revit: 'Abre la tabla.', tekla: 'Abre el informe.' } }), open = async (o: Partial<LinkSheet['items'][number]>, g = guide): Promise<string> => { showList(root, both(o), 'es', '2026-12-23', nobody, { guide: g }); const d = root.querySelector('details')!; d.open = true; d.dispatchEvent(new Event('toggle')); await new Promise((r) => setTimeout(r)); return d.textContent! }
    expect(await open({})).toBe('Cómo se arreglaPon nombre a cada elemento.Revit: Abre la tabla.Ver la guía completa')
    expect(root.querySelector('details a')!.getAttribute('href')).toBe('/es/fix/empty-name/')
    // Of two models at once nobody knows in which one it is opened.
    expect(await open({ in: [0, 1, 0] })).toBe('Cómo se arreglaPon nombre a cada elemento.Ver la guía completa')
    expect(await open({}, () => Promise.reject(new Error('offline')))).toContain('No se ha podido cargar')
    showList(root, both({ rule: undefined }), 'es', '2026-12-23', nobody, { guide })
    expect(root.querySelector('details')).toBeNull()
  })
  it('a reply is the first thing of its issue, and then what they had said', () => {
    const it = both({ reply: { by: 'Joel', text: 'El de la <b>izquierda</b>' }, told: { what: 'question', v: 'v2', note: '¿Cuál borro?' }, left: [2, 8, 'v2'], news: 'back', text: 'Ponlos' })
    showList(root, it, 'es', '2026-12-23', nobody)
    const head = root.querySelector('.head')!, all = head.textContent!
    expect(root.querySelector('.reply')!.previousElementSibling!.tagName).toBe('H2')
    expect([root.querySelector('.reply h3')!.textContent, root.querySelector('.reply p')!.textContent, root.querySelector('.reply b')]).toEqual(['Joel te responde', 'El de la <b>izquierda</b>', null])
    expect(all).toContain('En la v2 dijiste: Necesito hablarlo. “¿Cuál borro?”'); expect(all).toContain('Ha vuelto a fallar · Quedan 2 de 8 en la v2')
    expect(all.indexOf('izquierda')).toBeLessThan(all.indexOf('dijiste')); expect(all.indexOf('dijiste')).toBeLessThan(all.indexOf('Ponlos'))
    showList(root, sheet(), 'es', '2026-12-23', nobody); expect(root.querySelector('.reply')).toBeNull(); expect(root.textContent).not.toMatch(/dijiste|Quedan/)
  })
  it('a number for Revit is written once, and what lost its name says which one it had', () => {
    showList(root, both({ els: ['151', '151', '153', '153'].map((_, k) => ['', 'IFCWALL', 'Planta 1', `g${k}`]) as never, nums: [151, 151, 153, 153], facts: ['bMuro A', 'bMuro A', 'bMuro A', 'bMuro A'] }), 'es', '2026-12-23', nobody)
    const t = root.querySelector('.where')!.textContent!
    expect(t).toContain('Antes se llamaba Muro A'); expect(t.match(/151/g)).toHaveLength(1); expect(t.match(/153/g)).toHaveLength(1)
  })
  it('says what they said, and what the new version says', () => {
    showList(root, both({ said: { v: 'P01', still: true } }), 'es', '2026-12-23', nobody); expect(root.querySelector('.said')!.textContent).toBe('Dijiste que estaba hecha en la P01. En la P02 sigue ahí.')
    showList(root, both({ said: { v: 'P02', still: false } }), 'es', '2026-12-23', nobody); expect(root.querySelector('.said')!.textContent).toBe('Dijiste que estaba hecha en la P02. La próxima versión lo confirmará.')
  })
  it('writes what comes in the link as text', () => {
    const evil = '<img src=x onerror=alert(1)><script>alert(1)</script>'
    showList(root, sheet({ project: evil, from: evil, who: evil, version: evil, items: [{ n: 1, title: evil, priority: evil, text: evil, els: [[evil, evil, evil, evil]] }] }), 'en', '2026-12-23', nobody)
    expect(root.querySelector('img, script')).toBeNull()
    expect(root.querySelector('h1')!.textContent).toBe(evil)
  })
  it('answers, copies it and remembers it', async () => {
    const wrote = vi.fn().mockResolvedValue(undefined); Object.defineProperty(navigator, 'clipboard', { value: { writeText: wrote }, configurable: true })
    let kept: Answers = {}; const keep = { read: () => kept, write: (n: number, a: Answers[number]) => { kept = { ...kept, [n]: a } } }
    showList(root, sheet(), 'es', '2026-12-23', keep)
    expect(root.querySelector<HTMLElement>('.bar')!.hidden).toBe(true)
    root.querySelectorAll<HTMLInputElement>('fieldset input')[3].click()
    expect(root.querySelector('.count')!.textContent).toBe('Respondidas: 1 de 2')
    by(root, 'Copiar respuesta').click(); await vi.waitFor(() => expect(root.querySelector('.bar [role=status]')!.textContent).toBe('Copiada. Pégala en un mensaje para Joel.'))
    // A link of before cannot say which issue is which: the text goes, and no code.
    expect(wrote.mock.calls[0][0]).toMatch(/#4 Sin planta: Hecho\nSin responder: #1$/)
    showList(root, sheet(), 'es', '2026-12-23', keep)
    expect([root.querySelector<HTMLElement>('.bar')!.hidden, root.querySelectorAll<HTMLInputElement>('fieldset input')[3].checked]).toEqual([false, true])
  })
  it('what is no longer found is said, and who closes it', () => {
    const s = sheet(); s.items[0] = { ...s.items[0], els: [], fixed: 'v4' }
    showList(root, s, 'es', '2026-12-23', nobody); expect(root.querySelector('.said')!.textContent).toMatch(/^En la v4 ya no aparece\. Sigue abierta hasta que .+/)
  })
  it('the comment comes with the answer', () => {
    let kept: Answers = {}
    showList(root, sheet(), 'es', '2026-12-23', { read: () => ({}), write: (n, a) => { kept = { ...kept, [n]: a } } })
    const note = root.querySelector<HTMLTextAreaElement>('fieldset textarea')!
    expect(note.hidden).toBe(true)
    root.querySelectorAll<HTMLInputElement>('fieldset input')[2].click()
    expect(note.hidden).toBe(false); note.value = 'mañana'; note.dispatchEvent(new Event('input'))
    expect(kept[1]).toMatchObject({ choice: 'We need to talk', note: 'mañana', at: expect.any(Number) as number })
  })
  it('keeps the answer of each link for days, and forgets the old ones', () => {
    const a = keeper('one'), b = keeper('two'), now = Date.now()
    a.write(1, { choice: 'Done', note: 'x', at: now }); b.write(1, { choice: 'Not mine', note: '', at: now - 100 * 86_400_000 })
    expect(keeper('one').read()).toEqual({ 1: { choice: 'Done', note: 'x', at: now } })
    expect(Object.keys(localStorage).length).toBe(1)
    localStorage.setItem(Object.keys(localStorage)[0], '{"1":{"choice":"<b>","note":5},"x":{}}')
    expect(keeper('one').read()).toEqual({ 1: { note: '' } })
  })
  it('two tabs with the same link: neither takes away the answers of the other', () => {
    const one = document.createElement('div'), two = document.createElement('div'); document.body.append(one, two)
    const from = (e: string, v: string | null): void => { dispatchEvent(new StorageEvent('storage', { key: Object.keys(localStorage)[0], oldValue: e, newValue: v })) }
    const note = (r: HTMLElement, k: number): HTMLTextAreaElement => r.querySelectorAll<HTMLTextAreaElement>('fieldset textarea')[k], write = (t: HTMLTextAreaElement, v: string): void => { t.value = v; t.dispatchEvent(new Event('input')) }
    for (const r of [one, two]) showList(r, sheet(), 'es', '2026-12-23', keeper('tabs'))
    write(note(one, 0), 'Lo subo hoy'); write(note(two, 1), '¿De qué planta?')
    expect(keeper('tabs').read()).toMatchObject({ 1: { note: 'Lo subo hoy' }, 4: { note: '¿De qué planta?' } })
    from('', ''); expect([note(two, 0).value, note(two, 0).hidden, note(one, 1).value]).toEqual(['Lo subo hoy', false, '¿De qué planta?'])
    // Emptied is an answer too: the other tab does not bring it back.
    write(note(two, 0), ''); write(note(one, 1), 'De la 2'); expect(keeper('tabs').read()).toMatchObject({ 1: { note: '' }, 4: { note: 'De la 2' } })
    // Nothing is put over a comment that is being written, until it is left.
    from('', ''); note(two, 1).focus(); write(note(one, 1), 'De la 3'); from('', ''); expect(note(two, 1).value).toBe('De la 2')
    note(two, 1).blur(); expect(note(two, 1).value).toBe('De la 3')
  })
  it('the examples of a list are not taken for all of it', () => {
    const it = (o: object): LinkSheet => both({ sum: [['Pset.Fase', 222], ['Pset.Nota', 2]], els: [['Muro A', 'IFCWALL', 'P1', 'g1'], ['Muro B', 'IFCWALL', 'P1', 'g2']], nums: [151, 152], facts: undefined, in: [0], more: undefined, ...o }), last = (): string => root.querySelector('.revit button')!.textContent!
    showList(root, it({}), 'es', '2026-12-23', nobody)
    expect(root.textContent).toContain('«Pset.Fase» está vacío en 222 elementos.'); expect(root.textContent).toContain('son solo ejemplos. Hay más.')
    expect(last()).toBe('Copiar los números para Revit: 2 de al menos 222 elementos')
    showList(root, it({ sum: [['Pset.Fase', 222]] }), 'es', '2026-12-23', nobody); expect(last()).toContain('2 de 222 elementos')
    showList(root, it({ sum: [['Pset.Fase', 0]] }), 'es', '2026-12-23', nobody); expect(root.textContent).toContain('No se sabe en cuántos'); expect(last()).toContain('solo de los ejemplos')
    showList(root, it({ sum: [['Pset.Fase', 1], ['Pset.Nota', 1]] }), 'es', '2026-12-23', nobody); expect(root.textContent).not.toContain('ejemplos'); expect(last()).toBe('Copiar los números para Revit')
    // An ordinary list says it too, when some have no number.
    showList(root, it({ sum: undefined, nums: [151, 0] }), 'es', '2026-12-23', nobody); expect(last()).toBe('Copiar los números para Revit: 1 de 2 elementos')
    showList(root, it({ sum: undefined, part: [5, 9], whole: 45 }), 'es', '2026-12-23', nobody); expect(root.textContent).toContain('encontró 9 y solo se guardaron 5'); expect(root.textContent).toContain('Afecta a 45 elementos')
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
    expect(['#k', '#k=ab', '#k.', '#l=ab', '#kab', ''].map(isCheck)).toEqual([true, true, true, false, false, false]); expect(packedFrom('#k=ab.')).toBe('ab')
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

describe('several clashes in one issue', () => {
  const els = [['Muro XPS', 'IFCWALL', '0-Gym', ''], ['Solado', 'IFCSLAB', '0-Gym', ''], ['Placa', 'IFCSLAB', '1-RdC', '']] as LinkSheet['items'][number]['els'], one = { n: 5, title: 'Se cruzan', priority: 'high', g: 'aaaaa', els, nums: [11, 22, 33], in: [0, 1, 1], cross: [[0, 1], [0, 2]] as Array<[number, number]> }
  const model = (d: string): NonNullable<LinkSheet['models']>[number] => ({ t: 'A', v: 'v2', file: `${d}.ifc`, d }), s = sheet({ ref: ['ppppppp', 'ddddddd'], models: [model('fffffff'), model('ddddddd')], items: [one] })
  it('each line has the two', () => {
    document.body.innerHTML = '<div id="r"></div>'; const root = document.getElementById('r')!
    showList(root, s, 'es', '2026-12-23', nobody)
    expect([...root.querySelectorAll('.cross')].map((x) => [...x.querySelectorAll('.name')].map((y) => y.textContent))).toEqual([['Muro XPS', 'Solado'], ['Muro XPS', 'Placa']])
    expect(root.querySelector('.cross')!.textContent).toContain('0-Gym · 11')
  })
  it('answers the version the list is about, and not the other model of the clash', () => {
    expect(readCodes(codeOf(s, { 5: { choice: 'Done', note: '', at: 60_000 } })!)).toMatchObject({ ok: true, codes: [{ versions: [{ d: 'ddddddd' }] }] })
  })
})

describe('the photos and files that a link cannot carry', () => {
  it('are said in the thing that has them, with who to ask', () => {
    const root = document.createElement('div'), s = sheet(); s.items[0] = { ...s.items[0], files: [1, 2] }
    showList(root, s, 'es', '2026-12-23', nobody); const at = [...root.querySelectorAll('.item')]
    expect(at[0].textContent).toContain('1 foto no está en esta lista. 2 archivos no están en esta lista. Si no te ha llegado, pídeselo a Joel.'); expect(at.slice(1).map((x) => x.textContent).join()).not.toContain('en esta lista')
  })
})
