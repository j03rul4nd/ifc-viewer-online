// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { newIssue, type Issue } from '../../../../lib/workspace/issues/model'
import { setMemory } from '../../../../lib/workspace/suggest/memory'

// A sunday: three days later is a wednesday, whatever day the test runs.
vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 27, 10) })
const made = (n: number, days: number, who: string): Issue => { const at = new Date(Date.now() - days * 864e5), due = new Date(at.getTime() + 3 * 864e5).toISOString().slice(0, 10); return { ...newIssue({ title: `Crack in wall ${n}`, assignee: who, due, projectId: 'p' }, n, 'Marta')!, created: at.toISOString() } }
let list: Issue[] = []
vi.mock('../../../../lib/workspace/issues/store', async (o) => ({ ...(await o<object>()), useIssues: () => list }))
vi.mock('../round/on', () => ({ useRoundOn: () => true, isRoundOn: () => true }))
const { default: UsualLine } = await import('./UsualLine')
let root: Root, box: HTMLElement
beforeEach(() => { localStorage.clear(); list = [made(1, 1, 'Ana Gil'), made(2, 2, 'Ana Gil'), made(3, 3, 'Ana Gil')]; box = document.body.appendChild(document.createElement('div')); root = createRoot(box) })
afterEach(() => { act(() => root.unmount()); box.remove() })

it('offers who and for when, with how many times, and puts nothing in by itself', () => {
  const onWho = vi.fn(), onDay = vi.fn()
  act(() => root.render(<UsualLine like={{ projectId: 'p', title: 'Crack in wall 9' }} onWho={onWho} onDay={onDay} />))
  const b = [...box.querySelectorAll('button')]; expect(b).toHaveLength(2); expect(b[0].textContent).toBe('Ana Gil3 of 3'); expect(b[1].textContent).toMatch(/3 days later: 3 of 3$/); expect(onWho).not.toHaveBeenCalled()
  act(() => { b[0].click(); b[1].click() }); expect(onWho).toHaveBeenCalledWith('Ana Gil'); expect(onDay.mock.calls[0][0]).toMatch(/^\d{4}-\d\d-\d\d$/)
})
it('says nothing about what is already said, with two cases, of the issue itself, or when it is off', () => {
  const see = (x: JSX.Element): string => { act(() => root.render(x)); return box.textContent! }
  const like = { projectId: 'p' }, f = (): void => {}
  expect(see(<UsualLine like={like} who="Iván" day="2027-01-01" onWho={f} onDay={f} />)).toBe('')
  expect(see(<UsualLine like={like} not={list[0].guid} onWho={f} onDay={f} />)).toBe('')
  act(() => setMemory({ off: true })); expect(see(<UsualLine like={like} onWho={f} onDay={f} />)).toBe('')
})
