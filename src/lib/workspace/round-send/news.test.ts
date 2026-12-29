import { expect, it } from 'vitest'
import type { Round } from '../round/types'
import { newsOf, newsText } from './news'
import { sendT } from './strings'

const c = (kind: string, n: string, o: object = {}): object => ({ kind, kinds: [kind], el: { g: n, n, c: 'IFCWALL' }, ...o })
const round = (changes: object[], model: object = {}): Round => ({ model: { failure: null, changes, byKind: (changes as Array<{ kind: string }>).reduce((m, x) => ({ ...m, [x.kind]: (m[x.kind as never] ?? 0) + 1 }), {} as Record<string, number>), ...model } }) as unknown as Round
const say = (r: Round, lang = 'es'): string => newsText(newsOf(r), (t, v) => sendT(lang, t, v), lang)

it('what is gone goes first, each one by its name while they are few', () => {
  expect(say(round([c('moved', 'Muro 2', { delta: { moveDistance: 0.2 } }), c('removed', 'Muro 3')]))).toBe('1 elemento quitado (Muro 3) · 1 elemento movido (Muro 2, 0,2 m)')
  expect(say(round([1, 2, 3, 4].map((n) => c('removed', `Muro ${n}`))))).toBe('4 elementos quitados')
  expect(say(round([c('removed', '')]))).toBe('1 elemento quitado')
})
it('what only has other data is not told, and nothing when they could not be compared', () => {
  expect(say(round([c('properties_changed', 'Muro 1')]))).toBe('')
  expect(newsOf(round([c('removed', 'Muro 1')], { failure: 'other-model' }))).toEqual([]); expect(newsOf(round([c('removed', 'Muro 1')], { scale: 1000 }))).toEqual([])
})
