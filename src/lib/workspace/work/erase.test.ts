import { beforeEach, describe, expect, it } from 'vitest'
import { clearDbs, installBrowser } from '../round/test-kit'
import { newIssue } from '../issues/model'
import { allIssues, changeIssues } from '../issues/store'
import { loadLog } from '../projects/gate'
import { bringBack, readGone } from './bin'
import { erase } from './erase'
import { noExtras } from './extra'
import { createWork, type WorkItem } from './model'
import { entriesOf, type Entry } from './work-all'
import type { Hands } from './write'

let work: WorkItem[] = []
const hands: Hands = { me: 'Ana', commit: (f) => { work = f(work); return true }, work: () => work }
const add = (title: string, k: number): void => { [work] = createWork(work, { title, author: 'm1', projectId: 'p' }, `2026-12-01T10:00:00.00${k}Z`) }
const read = async (): Promise<Entry[]> => entriesOf({ work, issues: await allIssues(), projects: [], extras: noExtras(), me: 'Ana' })
beforeEach(async () => { await installBrowser({ validator: async () => undefined, ids: async () => undefined }); clearDbs(); localStorage.clear(); work = []; await changeIssues(() => ({ issues: [] })) })

describe('out of the list', () => {
  it('a task and an issue at once: who did it is written, and both come back whole with one tap', async () => {
    add('Doors', 1); add('Stairs', 2); await changeIssues((_, next) => ({ issues: [newIssue({ title: 'Crack', projectId: 'p' }, next(), 'Ana')!] }))
    const was = [...work], issues = await allIssues(), l = await read(), undo = await erase(l.filter((e) => e.title !== 'Stairs'), hands)
    expect((await read()).map((e) => e.title)).toEqual(['Stairs']); expect(loadLog().map((e) => [e.type, e.by]).sort()).toEqual([['issue_deleted', 'Ana'], ['task_deleted', 'Ana']])
    expect(await undo!()).toBe(true); expect([...work].sort((a, b) => a.n - b.n)).toEqual([...was].sort((a, b) => a.n - b.n)); expect(await allIssues()).toEqual(issues); expect(loadLog()).toEqual([])
  })
  it('a number that is of another one by now is not given twice, and undone twice it is there once', async () => {
    add('Doors', 1); add('Stairs', 2); const [e] = (await read()).filter((x) => x.title === 'Stairs'), undo = await erase([e], hands); add('Roof', 3); await undo!(); await undo!()
    expect(work.map((i) => i.title).sort()).toEqual(['Doors', 'Roof', 'Stairs']); expect(new Set(work.map((i) => i.n)).size).toBe(3)
  })
  it('without the notice they wait thirty days, whole, and come back', async () => {
    add('Doors', 1); await changeIssues((_, next) => ({ issues: [newIssue({ title: 'Crack', projectId: 'p' }, next(), 'Ana')!] }))
    const was = work[0], issue = (await allIssues())[0]; await erase(await read(), hands); expect(await read()).toEqual([])
    const l = (await readGone())!; expect(l.map((g) => [g.title, g.by]).sort()).toEqual([['Crack', 'Ana'], ['Doors', 'Ana']])
    // Its project is not here: it comes back without one, and not where nobody would see it.
    for (const g of l) expect(await bringBack(g, hands.commit)).toBe(true)
    const { projectId: _a, ...task } = was, { projectId: _b, ...crack } = issue; expect(work).toEqual([task]); expect(await allIssues()).toEqual([crack]); expect(await readGone()).toEqual([]); expect(loadLog()).toEqual([])
  })
  it('after thirty days they are gone, and what came back with Undo does not wait', async () => {
    add('Doors', 1); add('Stairs', 2); await erase((await read()).filter((e) => e.title === 'Doors'), hands); const undo = await erase((await read()), hands); await undo!()
    expect((await readGone())!.map((g) => g.title)).toEqual(['Doors']); // A clock that was a month ahead for a visit, and is right again: it is still there.
    const later = (days: number): Promise<unknown[]> => readGone(new Date(Date.now() + days * 864e5)).then((l) => l!)
    expect(await later(31)).toEqual([]); expect(await later(0)).toHaveLength(1); expect(await later(31)).toEqual([]); expect(await later(31.5)).toEqual([]); expect(await later(0)).toHaveLength(1)
    // A day later it still is over its days: then it goes for good.
    expect(await later(31)).toEqual([]); expect(await later(32.5)).toEqual([]); expect(await later(0)).toEqual([])
  })
})
