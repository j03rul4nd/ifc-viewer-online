// What people ask, in ten languages, against what the search and the page Help
// answer. The list (lib/workspace/help/questions-fixture) was written before the
// search was touched; with the search that there was, 53 of its first 190 were right.

import { readFileSync } from 'node:fs'
import i18next from 'i18next'
import { beforeAll, describe, expect, it } from 'vitest'
import { ASKED, type Asked } from '../../../lib/workspace/help/questions-fixture'
import { buildItems, searchItems } from '../search/items'
import { questionOf } from '../search/building'
import { SECTIONS } from '../registry'
import { scenarioData } from '../sample-data'
import { ANSWERS } from '../sections/Support'
import { wsT } from '../i18n'
import { entriesFor, findHelp, findText, helpAnswers, noAnswer } from './find'
import { helpWords } from './text'

const LANGS = [...new Set(ASKED.map((a) => a.lang))]
beforeAll(async () => { await i18next.init({ lng: 'en', interpolation: { escapeValue: false }, resources: Object.fromEntries(LANGS.map((l) => [l, { workspace: JSON.parse(readFileSync(`src/locales/${l}/workspace.json`, 'utf8')) }])) }) })

/** What comes out, written as in the list. */
function said(a: Asked): string {
  const b = questionOf(a.q, a.lang, [])
  if (b) return `@${b.kinds[0]}${b.floor ? `:${b.floor.n}` : ''}`
  const list = entriesFor(SECTIONS, true).filter((e) => !e.id.startsWith('tool-')), say = helpWords(a.lang), found = findHelp(list, say, a.q)
  return found[0]?.id ?? (findText(ANSWERS, (x) => wsT(x.q), a.q, a.lang).length ? 'other' : '-')
}
const right = (a: Asked, got: string): boolean => (a.kind ? got === `@${a.kind.slice(3)}${a.floor ? `:${a.floor}` : ''}` : a.answers.length ? a.answers.includes(got) : got === '-')

describe('what people ask', () => {
  it.each(LANGS)('in %s, each question has its answer, or none', async (lang) => {
    await i18next.changeLanguage(lang)
    const its = ASKED.filter((a) => a.lang === lang); expect(its.length).toBeGreaterThanOrEqual(lang === 'es' ? 40 : 12)
    expect(its.map((a) => ({ a, got: said(a) })).filter((x) => !right(x.a, x.got)).map((x) => `${x.a.q} → ${x.got}, and it is ${x.a.kind ?? (x.a.answers.join('/') || '-')}`)).toEqual([])
  })
  it('what has no answer finds nothing by its name either', async () => {
    const none = ASKED.filter((a) => !a.kind && !a.answers.length), out: string[] = []
    for (const lang of LANGS) {
      await i18next.changeLanguage(lang)
      const items = buildItems(scenarioData('active'), (t, v) => wsT(t, v), { visible: SECTIONS.map((s) => ({ id: s.id })), round: true })
      for (const a of none.filter((x) => x.lang === lang)) out.push(...searchItems(items, a.q).flatMap((g) => g.items.map((i) => `${a.q} → ${i.label}`)))
    }
    expect(out).toEqual([])
  })
  it('then it is said, with a way out: a person, what does not work, or the two things that it can be', () => {
    expect(noAnswer('receta de paella', 'es')).toEqual({ said: 'Aquí no hay respuesta para «receta de paella».', ways: [{ label: 'Pregúntanos y te responde una persona', ask: 'question' }] })
    expect(noAnswer('cuanto cuesta esto', 'es')).toEqual({ said: '«cuanto cuesta esto» puede ser una de dos cosas:', ways: [{ label: 'Lo que cuesta esta aplicación', path: 'billing' }, { label: 'Lo que cuestan los cambios del modelo', path: 'support?about=price' }] })
    for (const [l, q] of [['es', 'no me deja subir el archivo'], ['en', 'it won’t let me upload'], ['ca', 'no em deixa pujar el fitxer'], ['fr', 'je n’arrive pas à ouvrir le fichier'], ['de', 'das Modell öffnet sich nicht'], ['it', 'non riesco a caricare il file'], ['pt', 'não consigo abrir o arquivo'], ['ja', 'ファイルを開けない'], ['zh', '文件打不开'], ['th', 'เปิดไฟล์ไม่ได้']]) expect(noAnswer(q, l).ways, q).toMatchObject([{ ask: 'contact' }])
    for (const [l, q] of [['en', 'how much does it cost'], ['ca', 'quant costa'], ['fr', 'combien ça coûte'], ['de', 'Was kostet das'], ['it', 'quanto costa'], ['pt', 'quanto custa'], ['ja', 'いくらですか'], ['zh', '多少钱'], ['th', 'ราคาเท่าไร']]) expect(noAnswer(q, l).ways, q).toHaveLength(2)
  })
  it('the language opens Settings at once, and the rest its entry in Help', async () => {
    await i18next.changeLanguage('es'); const get = helpAnswers(SECTIONS, 'es')
    expect(get('cambiar el idioma')[0].target).toEqual({ type: 'path', path: 'settings' }); expect(get('me he equivocado')[0].target).toEqual({ type: 'path', path: 'support?about=undo' })
  })
})
