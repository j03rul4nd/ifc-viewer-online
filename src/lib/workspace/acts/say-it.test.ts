import { describe, expect, it } from 'vitest'
import { deskIn, shelfOf } from './desk.kit'
import { read } from './read'
import { begin, type Begun } from './say-it'
import { NOW, PEOPLE, PROJECTS, THINGS } from './sentences-fixture'

const w = deskIn(shelfOf(THINGS, 'Julia'), { me: 'Julia', today: '2026-12-27', people: PEOPLE, projects: PROJECTS }).world(), key = (n: number, issue: boolean): string => w.entries.find((e) => e.n === n && ('issue' in e.of) === issue)!.key
const FRIDAY: Record<string, string> = { en: 'Friday', es: 'viernes', ca: 'divendres', fr: 'vendredi', de: 'Freitag', it: 'venerdì', pt: 'sexta', ja: '金曜', zh: '星期五', th: 'วันศุกร์' }
const WANT: Array<[Begun, string, string]> = [['finish', '', 'finish'], ['give', 'Rosa', 'give'], ['give', 'Ana Ruiz', 'give'], ['day', '*', 'set_day'], ['comment', 'P02 is 12', 'comment'], ['label', 'EI60', 'label'], ['urgent', '', 'change'], ['delete', '', 'delete']]
describe('what the menu of a result writes is what the box reads, in the ten languages', () => {
  for (const lang of Object.keys(FRIDAY)) it.each(WANT)(`${lang} %s %s`, (what, rest, act) => {
    for (const [n, issue] of [[14, false], [14, true]] as const) {
      const { text } = begin(what, { n, issue }, lang, rest === '*' ? FRIDAY[lang] : rest), r = read(text, { world: w, lang, today: '2026-12-27', now: NOW }), got = r && 'act' in r ? { act: r.act, things: 'things' in r ? r.things.map((e) => e.key) : [] } : r
      expect(got, text).toEqual({ act, things: [key(n, issue)] })
      if (r?.is === 'do' && rest === '*') expect(r.input.day, text).toBe('2027-01-01')
      if (r?.is === 'do' && what === 'give') expect(r.input.who, text).toEqual([rest])
      if (r?.is === 'do' && what === 'comment') expect(r.input.text, text).toBe(rest)
      if (r?.is === 'do' && what === 'label') expect(r.input.labels, text).toEqual([rest])
    }
  })
  it.each(Object.keys(FRIDAY))('%s opens again', (lang) => { const { text } = begin('reopen', { n: 16, issue: false }, lang); expect(read(text, { world: w, lang, today: '2026-12-27', now: NOW }), text).toMatchObject({ is: 'do', act: 'reopen' }) })
})
