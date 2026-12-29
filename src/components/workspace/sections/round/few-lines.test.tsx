// The page of a version says two things by itself, and the rest is one press
// away; but what contradicts somebody is never folded. And what is measured
// against another version than the rest of the page says against which one.
import { act, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import type { ReviewInput } from '../../../../lib/workspace/decide/review'
import type { Issue } from '../../../../lib/workspace/issues/model'
import { newIssue } from '../../../../lib/workspace/issues/model'
import type { Affected } from '../../../../lib/workspace/round-affected/types'
import type { ClashRun } from '../../../../lib/workspace/round-clash/types'
import { WALL } from '../../../../lib/workspace/issues/aside-truth'
import type { Project } from '../../../../lib/workspace/projects/model'
import AffectedLine from './clash/AffectedLine'
import KeepDialog from './options/KeepDialog'
import Entry from './review/Entry'

let input: ReviewInput
vi.mock('./clash/session', async (real) => ({ ...(await real<object>()), useClashRun: () => ({ job: undefined, placed: false }) }))
vi.mock('./review/useReview', () => ({ useReview: () => ({ is: 'ready', review: { items: [], held: [], checked: { sure: true }, input } }) }))
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let stop = (): void => {}
afterEach(() => { stop(); localStorage.clear() })
const show = (x: ReactNode): HTMLElement => { const box = document.body.appendChild(document.createElement('div')), root = createRoot(box); stop = () => { act(() => root.unmount()); box.remove() }; act(() => root.render(x)); return box }

const deliveries = [1, 2].map((v) => ({ id: `A${v}`, stream: 'A', label: `v${v}`, at: `2026-12-0${v}T08:00:00Z`, fileName: 'x.ifc', checkKey: 'k' })), p = { id: 'p', name: 'P', deliveries } as unknown as Project
const issue = (o: Partial<Issue> = {}): Issue => ({ ...newIssue({ title: 'A door', projectId: 'p' }, 1, 'me', '2026-12-01T09:00:00Z')!, origin: { deliveryId: 'A1', label: 'v1', rule: 'R', checkKey: 'k' }, ...o })
const of = (i: Issue): ReviewInput => ({ project: p, delivery: p.deliveries[1], round: { id: 'A2', stream: 'A', fromId: 'A1', items: [], proposals: [], model: {} }, clashes: null, trend: null, issues: [i], decisions: [], today: '2026-12-10' }) as unknown as ReviewInput
const entry = (more?: ReactNode): HTMLElement => show(<Entry project={p} deliveryId="A2" old={false} onLeft={() => undefined} more={more} />)

it('with two lines already said, what still holds and who has to look go under one “More”', () => {
  input = of(issue()); const fold = entry(<b>Ask for a look</b>).querySelector<HTMLDetailsElement>('[data-testid="round-more"]')!
  expect(fold.open).toBe(false); expect(fold.querySelector('summary')!.textContent).toBe('More'); expect(fold.querySelector('[data-testid="round-since"]')).not.toBeNull(); expect(fold.textContent).toContain('Ask for a look')
  stop(); expect(entry().querySelector('[data-testid="round-more"]')).toBeNull(); expect(document.querySelector('[data-testid="round-since"]')).not.toBeNull()
})
it('somebody said it was done, and it is still there: it is open without asking', () => {
  input = of(issue({ said: [{ id: 's', at: '2026-12-01T10:00:00Z', by: 'Marta', what: 'done', label: 'v1', deliveryId: 'A1' }] as Issue['said'] }))
  const fold = entry(<b>Ask</b>).querySelector<HTMLDetailsElement>('[data-testid="round-more"]')!; expect(fold.open).toBe(true); expect(fold.textContent).toContain('was said to be done, and it is still there')
})
it('what an option does to the others says against which version, only when the page is against another', () => {
  const e = { d: 0, g: 'w', c: 'IFCWALL', n: 'Wall' }, a = { d: 0, from: { deliveryId: 'a2', label: 'v2', fileName: '' }, items: [{ x: { d: 1, g: 'p', c: 'IFCPIPESEGMENT', n: 'Pipe' }, e, had: 'hole', has: 'cross', at: [0, 0, 0], moved: 0.2 }], total: 1, counts: [], changed: 1 } as unknown as Affected
  const run = { id: 'c1', projectId: 'p', sides: [{ stream: 'A~oC', deliveryId: 'c1', label: 'C1', fileName: '' }, { stream: 'P', deliveryId: 'p1', label: 'v1', fileName: '' }], clashes: [], causes: [], notChecked: [], seats: null } as unknown as ClashRun
  const line = (than: string | null): string => { const t = show(<AffectedLine run={run} a={a} than={than} onSee={() => undefined} />).textContent!; stop(); return t }
  expect(line('a1')).toContain('Here, compared with v2.'); expect(line('a2')).not.toContain('compared with'); stop = () => undefined
})
it('keeping the current one makes no version: its reason goes in the report, and not in minutes', () => {
  show(<KeepDialog project={WALL} stream="A" streams={['A~oB']} then={() => ({})} onClose={() => undefined} />); expect(document.body.textContent).toContain('it goes in the report of the project'); expect(document.body.textContent).not.toContain('it goes in the minutes')
})
