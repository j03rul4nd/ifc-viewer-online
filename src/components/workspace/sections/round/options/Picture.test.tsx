// What stands out in the picture of an option: the same colours as the comparison,
// each one with its word and its number, and never a piece that is not in it.
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import type { CoverOf } from '../../../../../lib/covers/recipes'
import type { About } from '../../../../../lib/covers/store'
import type { Delivery, Project } from '../../../../../lib/workspace/projects/model'
import type { Round, RoundChange } from '../../../../../lib/workspace/round/types'
import { markedOf, piecesOf } from './facts'
import Picture from './Picture'

const { asked, about } = vi.hoisted(() => ({ asked: [] as CoverOf[], about: { now: {} as object } }))
vi.mock('../../../../covers/Cover', () => ({ default: ({ of, below }: { of: CoverOf; below?: (a: About) => ReactNode }) => { asked.push(of); return <>{below?.(about.now as About)}</> } }))
const change = (kind: RoundChange['kind'], g: string, more: object = {}): RoundChange => ({ kind, kinds: [kind], el: { g, n: '', c: 'IFCWALL', s: '' }, ...more }) as unknown as RoundChange
const round = (changes: RoundChange[], model: object = {}): Round => ({ model: { failure: null, changes, byKind: changes.reduce<Record<string, number>>((n, c) => ({ ...n, [c.kind]: (n[c.kind] ?? 0) + 1 }), {}), originShift: null, notCompared: {}, ...model } }) as unknown as Round
const now = { id: 'v2', label: 'v2' } as Delivery, b = { id: 'b1', label: 'B1' } as Delivery, project = { id: 'p' } as Project
let box: HTMLElement, root: Root
const show = async (r: Round, open = vi.fn()): Promise<typeof open> => { await act(async () => root.render(<Picture project={project} d={b} all={[now, b]} marks={markedOf([[b, r]])} got={{ is: 'done', round: r }} pieces={piecesOf(r)} name="Option B" onOpen={open} />)); return open }
beforeEach(() => { Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true }); asked.length = 0; about.now = {}; box = document.body.appendChild(document.createElement('div')); root = createRoot(box) })
afterEach(async () => { await act(async () => root.unmount()); box.remove() })

it('each one by what is seen of it: gone is looked for in the current version, and only data is not painted', () => {
  const m = markedOf([[b, round([change('added', 'a'), change('removed', 'new', { el: { g: 'new', was: 'old' } }), change('type_changed', 't', { kinds: ['type_changed', 'moved'] }), change('type_changed', 'only-type'), change('properties_changed', 'x'), change('reshaped', '')], { originShift: [0, 0.2, 0] })]])!
  expect(m.of).toEqual([{ d: 'b1', of: { added: ['a'], moved: ['t'], reshaped: [], removed: ['old'] }, shift: [0, 0.2, 0] }])
})
it('nothing to paint for one that is equal, was not compared, or is turned; and another difference is another picture', () => {
  expect(markedOf([[b, round([])], [b, null], [b, round([change('added', 'a')], { failure: 'no-file' })], [b, round([change('added', 'a')], { turn: 90 })], [b, round([change('properties_changed', 'a')])]])).toBeUndefined()
  expect(markedOf([[b, round([change('added', 'a')])]])!.sign).not.toBe(markedOf([[b, round([change('added', 'c')])]])!.sign)
})
it('says each colour with its word and its number, what looks the same, and what is not in it', async () => {
  about.now = { marks: { added: 1, removed: 2 } }
  const open = await show(round([change('added', 'a'), change('removed', 'r'), change('removed', 's'), change('moved', 'no-shape'), change('properties_changed', 'x')]))
  const legend = box.querySelector('[data-testid=legend]')!; expect(legend.textContent).toContain('Against v2:'); expect(legend.textContent).toMatch(/added 1.*removed 2.*moved 1/); expect(legend.textContent).not.toContain('kind.reshaped')
  expect(box.textContent).toContain('1 only changes its data: it looks the same. 1 cannot be seen in the picture.'); expect(asked[0]).toMatchObject({ kind: 'side', marks: { of: [{ d: 'b1' }] } })
  const go = box.querySelector('button')!; expect(go.getAttribute('aria-label')).toBe('See in 3D what is different in Option B'); await act(async () => go.click()); expect(open).toHaveBeenCalledOnce()
})
it('another building altogether goes with its own colours, and it says so', async () => {
  about.now = { mostly: true }; await show(round([change('added', 'a')])); expect(box.querySelector('[data-testid=legend]')).toBeNull(); expect(box.textContent).toContain('fills most of the picture')
})
it('equal to the current one: the plain picture, with nothing under it and nothing to press', async () => {
  await show(round([])); expect(asked[0]).not.toHaveProperty('marks'); expect(box.textContent).toBe(''); expect(box.querySelector('button')).toBeNull()
})
