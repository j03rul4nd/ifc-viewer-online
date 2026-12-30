// @vitest-environment jsdom
// A paper with graphs never keeps quiet about one that is missing: the others are
// there, and in its place it says why.
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import type { Block } from '../../../lib/workspace/round-send/minutes'

const one = (title: string) => ({ q: { by: 'version', form: 'line', split: undefined }, a: { all: { key: 'all' }, series: [], steps: [1] }, say: { title, how: '', step: () => 'v1', series: () => '' } })
vi.mock('./facts', () => ({ useFigures: (l: Array<{ name: string }>) => ({ ready: true, all: { projects: [{ id: 'p1' }] }, f: {}, name: () => '', of: (q: { name: string }) => one(q.name) ?? l }) }))
vi.mock('../../../lib/workspace/figures/place', () => ({ asked: (p: { ask: string }) => [{ name: p.ask }] }))
vi.mock('../../../lib/workspace/figures/keep', () => ({ projectsIn: (p: { of: string }) => [p.of] }))
vi.mock('./beside-asks', () => ({ askNames: () => [] }))
vi.mock('./AskBar', () => ({ byText: () => 'Version' }))
vi.mock('./FigureTable', () => ({ cellOf: (c: { say: { title: string } }) => { if (c.say.title === 'broken') throw new Error('no') ; return '3' } }))
vi.mock('./Figure', () => ({ Drawing: ({ say }: { say: { title: string } }) => createElement('i', { 'data-testid': 'fig' }, say.title) }))
vi.mock('./picture', () => ({ pictureOf: async () => new Blob(['x'], { type: 'image/png' }) }))
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

it('one that breaks and one whose project is not here are said by name, and the good ones stay', async () => {
  const { default: ForPaper } = await import('./ForPaper'), got: Block[][] = [], at = (name: string, ask: string, of = 'p1') => ({ name, place: { ask, beside: [], of } as never })
  const box = document.body.appendChild(document.createElement('div')), root = createRoot(box), list = [at('First', 'good'), at('Second', 'broken'), at('Third', 'good', 'p9'), at('Fourth', 'good')]
  await act(async () => { root.render(createElement(ForPaper, { head: true, list, onBlocks: (l) => got.push(l) })) })
  for (let n = 0; n < 100 && !got.length; n++) await act(async () => { await new Promise((r) => setTimeout(r, 20)) })
  const l = got[got.length - 1], said = l.flatMap((b) => (b.is === 'small-head' || b.is === 'line' ? [b.text] : []))
  expect([l.filter((b) => b.is === 'photos').length, l.filter((b) => b.is === 'table').length]).toEqual([2, 2])
  expect(said).toEqual(['Second', 'This graph could not be drawn. Open the report again to try once more.', 'Third', 'This graph is not here: the project it is about is not in this browser.'])
  act(() => root.unmount())
})
