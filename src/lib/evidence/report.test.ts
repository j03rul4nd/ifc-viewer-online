import { describe, expect, it } from 'vitest'
import { outagesOf, type Connector, type Joined } from './connectors'
import { bothTexts, byPlace, isNight, nightOf, offOf, outOn, signedBy, writtenOf, newAfter, wroteAfter, type ShownPhoto } from './report'
import type { Row } from './rows'

const p = (id: string, level: string | null, place: string | null = null): ShownPhoto => ({ id, at: null, note: '', level, place, placed: false })
describe('the report of a visit', () => {
  it('goes down from the street, and what has no place is at the end', () => {
    const g = byPlace([p('x', null, 'lost'), p('a', 'platform'), p('b', 'hall', 'Mecánica 4'), p('c', 'street'), p('d', 'hall'), p('e', 'hall', 'Mecánica 4')], ['platform', 'hall', 'street'])
    expect(g.map((x) => [x.level, x.place, x.photos.map((y) => y.id).join('')])).toEqual([['street', null, 'c'], ['hall', 'Mecánica 4', 'be'], ['hall', null, 'd'], ['platform', null, 'a'], [null, null, 'x']])
  })
  it('a shift past midnight is a night', () => { expect(isNight('2026-12-15T23:41:07', '2026-12-16T02:10:00')).toBe(true); expect(isNight('2026-12-15T09:00:00', '2026-12-15T13:00:00')).toBe(false); expect(isNight(null, null)).toBe(false) })
  it('a night has two days, the same with a photo from before midnight and without it', () => {
    expect(nightOf('2026-12-16T00:12:00', '2026-12-16T01:47:00')).toEqual(['2026-12-15', '2026-12-16']); expect(nightOf('2026-12-15T23:41:00', '2026-12-16T01:47:00')).toEqual(['2026-12-15', '2026-12-16'])
    expect(nightOf('2026-12-23T01:31:05', '2026-12-23T01:34:51')).toEqual(['2026-12-22', '2026-12-23']); expect(nightOf('2026-12-31T22:00:00', '2026-12-31T22:30:00')).toEqual(['2026-12-31', '2027-01-01'])
    expect(nightOf('2026-12-15T09:00:00', '2026-12-15T13:00:00')).toBeNull(); expect(nightOf(null, null)).toBeNull()
  })
  const line = (id: string, set: object, at = id): object => ({ id, at, by: '', from: 'person', set }), row = (photo: string, ...said: object[]): Row => ({ v: 1, id: `vi:${photo}`, projectId: 'p', kind: 'visit', said }) as Row
  const of = (rows: Row[], ...ids: string[]) => { const w = writtenOf(rows, new Set(ids)); return [w.text, w.heads] }
  it('what was written goes with a photo of the visit, and the last one of a row of before counts', () => {
    const rows = [row('a', line('1', { photo: 'a', text: 'Seal' }), line('2', { photo: 'a', text: 'Sealed' }))]
    expect(of(rows, 'b', 'a')).toEqual(['Sealed', ['2']]); expect(of(rows, 'b')).toEqual(['', []])
    expect(of([row('a', line('1', { photo: 'a', text: 'Sealed' }), line('2', { photo: 'a', text: 'Sealed and dry', after: ['1'] }))], 'a')).toEqual(['Sealed and dry', ['2']])
  })
  it('two who write without seeing each other keep both, and the next one writes over both', () => {
    const rows = [row('a', line('0', { photo: 'a', text: 'Hecho esto.', after: [] }), line('1', { photo: 'a', text: 'Hecho esto. UNO', after: ['0'] }), line('2', { photo: 'a', text: 'Hecho esto. DOS', after: ['0'] }), line('3', { photo: 'a', text: 'Hecho esto. DOS y más', after: ['2'] }))]
    expect(of(rows, 'a')).toEqual(['Hecho esto.\nUNO\nDOS y más', ['1', '3']])
    expect(of([row('a', ...rows[0].said, line('4', { photo: 'a', text: 'Junto', after: ['1', '3'] }))], 'a')).toEqual(['Junto', ['4']])
    // Each one began with nothing.
    expect(of([row('a', line('1', { photo: 'a', text: 'A', after: [] }), line('2', { photo: 'a', text: 'B', after: [] }))], 'a')).toEqual(['A\n\nB', ['1', '2']])
  })
  it('a text changed in the middle is not cut into pieces', () => {
    expect(bothTexts(['Cadena 3 cambiada hoy. Falta limpiar.', 'Cadena 4 cambiada hoy. Falta limpiar.'])).toBe('Cadena 3 cambiada hoy. Falta limpiar.\n\nCadena 4 cambiada hoy. Falta limpiar.')
    expect([bothTexts([]), bothTexts(['Igual ']), bothTexts(['Igual', 'Igual']), bothTexts(['', 'Solo'])]).toEqual(['', 'Igual ', 'Igual', 'Solo'])
  })
  it('two visits that became one keep both texts, and apart again each one has its own', () => {
    const rows = [row('a', line('1', { photo: 'a', text: 'A' })), row('b', line('2', { photo: 'b', text: 'B' }))]; expect(of(rows, 'a', 'b')).toEqual(['A\n\nB', ['1', '2']])
    const over = [row('a', ...rows[0].said, line('3', { photo: 'a', text: 'A y B', after: ['1', '2'] })), rows[1]]; expect(of(over, 'a', 'b')).toEqual(['A y B', ['3']]); expect(of(over, 'b')).toEqual(['B', ['2']])
  })
  it('a photo off the report stays off, and it does not touch what was written', () => {
    const rows = [row('a', line('1', { photo: 'a', text: 'A', after: [] }), line('2', { photo: 'a', off: true })), row('b', line('3', { photo: 'b', off: true }), line('4', { photo: 'b', off: false }))]
    expect([...offOf(rows, new Set(['a', 'b']))]).toEqual(['a']); expect(of(rows, 'a', 'b')).toEqual(['A', ['1']])
  })
})

describe('what was out of service', () => {
  let n = 0
  const line = (set: Partial<Connector>, undone?: string) => ({ at: `2026-12-25T12:00:${String(n++).padStart(2, '0')}Z`, set, ...(undone ? { undone } : {}) })
  const broke = line({ out: { since: '2026-12-16', why: 'cadena rota' } }), c = (...said: ReturnType<typeof line>[]): Joined[] => [{ id: 'm4', code: 'Mecánica 4', outages: outagesOf(said) } as Joined]
  const on = (l: Joined[], from: string, to: string): unknown[] => outOn(l, from, to).map((x) => [x.o.since, x.o.until])
  it('the night it was broken says so for ever, also when it works again', () => {
    const l = c(line({ code: 'Mecánica 4' }), broke, line({ out: null, back: '2026-12-24' }))
    expect(on(l, '2026-12-15', '2026-12-16')).toEqual([['2026-12-16', '2026-12-24']])
    expect([on(l, '2026-12-24', '2026-12-24').length, on(l, '2026-12-25', '2026-12-26'), on(l, '2026-12-10', '2026-12-11')]).toEqual([1, [], []])
  })
  it('two times are two, and one said again is that one corrected', () => {
    expect(outagesOf([broke, line({ out: { since: '2026-12-14', why: 'correa' } }), line({ out: null, back: '2026-12-20' }), line({ out: null, back: '2026-12-21' }), line({ out: { since: '2026-12-23', why: '' } })]))
      .toEqual([{ since: '2026-12-14', why: 'correa', until: '2026-12-21' }, { since: '2026-12-23', why: '', until: null }])
  })
  it('what was taken back never happened; without a day it is the day when it was said; and never before it broke', () => {
    expect(outagesOf([broke, line({ out: null, back: '2026-12-20' }, 'x')])).toEqual([{ since: '2026-12-16', why: 'cadena rota', until: null }])
    expect(outagesOf([broke, line({ out: null })])[0].until).toBe('2026-12-25')
    expect(outagesOf([broke, line({ out: null, back: '2026-12-01' })])[0].until).toBe('2026-12-16')
  })
  it('what broke after that night and is still broken goes, for the page to say when', () => { expect(on(c(line({ out: { since: '2026-12-18', why: '' } })), '2026-12-15', '2026-12-16')).toEqual([['2026-12-18', null]]) })
})
it('on the plan without a name, and not known where, are two different things', () => {
  expect(byPlace([p('a', 'hall'), { ...p('b', 'hall'), placed: true }, p('c', 'hall')], ['hall']).map((g) => [g.placed, g.photos.map((x) => x.id)])).toEqual([[false, ['a', 'c']], [true, ['b']]])
})

describe('who signs the report', () => {
  const line = (id: string, by: string, set: object, o = {}): object => ({ id, at: id, by, from: 'person', set, ...o }), row = (photo: string, ...said: object[]): Row => ({ v: 1, id: `vi:${photo}`, projectId: 'p', kind: 'visit', said }) as Row
  const of = (...said: object[]): string => signedBy([row('a', line('0', '', { photo: 'a' }), ...said)], new Set(['a']))
  it('who writes after the signature is said: the name on it says nothing of those words', () => {
    const after = (...said: object[]): string[] => wroteAfter([row('a', line('0', '', { photo: 'a' }), ...said)], new Set(['a']))
    expect(after(line('1', 'Salma', { text: 'x' }), line('2', 'Salma', { sign: 'Salma' }), line('3', 'Rashid', { text: 'x y' }), line('4', 'Salma', { text: 'x y z' }))).toEqual(['Rashid'])
    expect(after(line('1', 'Rashid', { text: 'x' }), line('2', 'Salma', { sign: 'Salma' }))).toEqual([]); expect(after(line('1', 'Rashid', { text: 'x' }))).toEqual([])
  })
  it('and which sentences are the new ones', () => {
    const after = (...said: object[]): string[] => newAfter([row('a', line('0', '', { photo: 'a' }), ...said)], new Set(['a']))
    expect(after(line('1', 'Salma', { text: 'Sealed. Cable left.' }), line('2', 'Salma', { sign: 'Salma' }), line('3', 'Rubén', { text: 'Sealed. Cable left.\nThe pump is broken. Call Ana', after: ['1'] }))).toEqual(['The pump is broken.', 'Call Ana'])
    expect(after(line('1', 'Salma', { text: 'Sealed.' }), line('2', 'Salma', { sign: 'Salma' }))).toEqual([]); expect(after(line('1', 'Salma', { text: 'Sealed.' }))).toEqual([])
    expect(after(line('1', 'Salma', { text: 'Sealed. Cable left.' }), line('2', 'Salma', { sign: 'Salma' }), line('3', 'Rubén', { text: 'Sealed.', after: ['1'] }))).toEqual([])
  })
  it('the ones who wrote it, and nobody else: not who takes a photo off, not who opens it', () => {
    expect(of(line('1', 'Salma R.', { text: 'Sealed' }))).toBe('Salma R.'); expect(of()).toBe('')
    expect(of(line('1', 'Salma R.', { text: 'Sealed' }), line('2', 'Omar T.', { off: true }))).toBe('Salma R.')
    expect(of(line('1', 'Salma R.', { text: 'Sealed' }), line('2', 'Omar T.', { text: 'Sealed and dry', after: ['1'] }))).toBe('Salma R., Omar T.')
    expect(signedBy([row('b', line('1', 'Salma R.', { photo: 'b', text: 'x' }))], new Set(['a']))).toBe('')
  })
  it('the name that somebody gave goes first, and it can be taken back', () => {
    expect(of(line('1', 'Salma R.', { text: 'Sealed' }), line('2', 'Salma R.', { sign: ' Salma Ríos ' }), line('3', 'Omar T.', { text: 'Dry' }))).toBe('Salma Ríos')
    expect(of(line('1', 'Salma R.', { text: 'Sealed' }), line('2', 'Omar T.', { sign: 'Omar T.' }, { undone: 'x' }))).toBe('Salma R.')
  })
})
