import { beforeEach, describe, expect, it } from 'vitest'
import { bare, COMPANY, inCompany, isIt, numOf, sharedNow, tagOf } from './number'

const mine = { n: 7, projectId: 'p_own' }, ours = { n: 7, projectId: 'p_shared' }
beforeEach(() => { localStorage.clear(); sharedNow([]) })
describe('a number is of one browser', () => {
  it('it is said only of what nobody else has', () => {
    sharedNow(['p_shared'])
    expect(tagOf(mine)).toBe('#7 '); expect(tagOf(ours)).toBe(''); expect(tagOf({ n: 7 }, ' · ')).toBe('#7 · ')
  })
  it('a sentence is whole without it, in every way that it is written', () => {
    sharedNow(['p_shared']); const say = (t: string, x: typeof mine): string => bare(t.replace('{{n}}', String(numOf(x))))
    for (const [t, one, none] of [['Issue #{{n}} created.', 'Issue #7 created.', 'Issue created.'], ['Problème n° {{n}} : titre', 'Problème n° 7 : titre', 'Problème : titre'], ['Incidencia {{n}}: puerta', 'Incidencia 7: puerta', 'Incidencia: puerta'], ['#{{n}} auswählen', '#7 auswählen', 'auswählen']]) { expect(say(t, mine)).toBe(one); expect(say(t, ours)).toBe(none) }
  })
  it('it is known before the server answers, by what is remembered', () => {
    expect(inCompany('p_shared')).toBe(false); localStorage.setItem(COMPANY, JSON.stringify({ who: 'x', shared: { company: 'c', projects: [{ id: 'p_shared' }] } })); expect(inCompany('p_shared')).toBe(true)
    localStorage.setItem(COMPANY, '{broken'); expect(inCompany('p_shared')).toBe(false)
  })
  it('an address opens by its name, and one of before by its number', () => {
    const i = { n: 12, guid: '3f2a9c10-aa' }; expect(isIt(i, '3f2a9c10-aa')).toBe(true); expect(isIt(i, '12')).toBe(true); expect(isIt(i, '3')).toBe(false); expect(isIt(i, null)).toBe(false)
  })
})
