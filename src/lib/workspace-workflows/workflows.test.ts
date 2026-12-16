import { describe, it, expect } from 'vitest'
import { TEMPLATES } from './templates'
import { startRun, progress, toggleStep, settle, templateFromRun, stepHref } from './runner'
import { readSignals, type KeyedStore } from './signals'
import { addItem, toggleItem, removeItem, listProgress, myItems, goalProgress, setGoalCurrent, type Checklist } from './checklists'
import { loadRuns, saveRuns, loadLists, saveLists, loadOwnTemplates, saveOwnTemplates, loadGoals, KEYS } from './store'

function mem(init: Record<string, string> = {}): KeyedStore {
  const m = new Map(Object.entries(init))
  return {
    get length() { return m.size },
    key: (i) => [...m.keys()][i] ?? null,
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => { m.set(k, v) },
    removeItem: (k) => { m.delete(k) },
  }
}

const tender = TEMPLATES.find((t) => t.id === 'tender-register')!

describe('templates', () => {
  it('ships the typical jobs with unique step ids', () => {
    expect(TEMPLATES.map((t) => t.id)).toEqual(['receive-delivery', 'tender-register', 'issue-to-client', 'weekly-coordination', 'opencde-exchange'])
    for (const t of TEMPLATES) expect(new Set(t.steps.map((s) => s.id)).size).toBe(t.steps.length)
  })
})

describe('runner', () => {
  it('starts with nothing done and the first step next', () => {
    const r = startRun(tender, new Date('2026-12-10T10:00:00Z'), 'r1')
    const p = progress(r, new Set())
    expect(p).toMatchObject({ done: 0, total: 4, pct: 0, complete: false })
    expect(p.next?.id).toBe('import')
  })
  it('ticks steps by signal and by hand', () => {
    let r = startRun(tender, new Date(), 'r1')
    expect(progress(r, new Set(['register-saved'])).next?.id).toBe('review')
    r = toggleStep(r, 'status')
    const p = progress(r, new Set(['register-saved', 'register-reviewed', 'gate-policy-saved']))
    expect(p.complete).toBe(true)
    expect(settle(r, new Set(['register-saved', 'register-reviewed', 'gate-policy-saved']), new Date('2026-12-11T00:00:00Z')).finishedAt).toBe('2026-12-11T00:00:00.000Z')
    expect(toggleStep(toggleStep(r, 'x'), 'status').done).toEqual([])
  })
  it('reopens a finished run when a step is unticked', () => {
    const r = { ...startRun(tender, new Date(), 'r'), finishedAt: 'x' }
    expect(settle(r, new Set()).finishedAt).toBeUndefined()
  })
  it('saves a run as an own template and builds hrefs', () => {
    const t = templateFromRun(startRun(tender), '  My register  ', 'own-1')
    expect(t).toMatchObject({ id: 'own-1', title: 'My register', builtIn: false })
    expect(templateFromRun(startRun(tender), ' ').title).toBe(tender.title)
    expect(stepHref(tender.steps[0])).toBe('/delivery/')
    expect(stepHref(tender.steps[3])).toBe('/workspace/overview')
  })
})

describe('signals', () => {
  it('reads the register, gate policies and decisions', () => {
    expect([...readSignals(mem())]).toEqual([])
    expect([...readSignals(null)]).toEqual([])
    const s = readSignals(mem({
      'ifc-tender-register': JSON.stringify({ records: [{ origin: 'proposed' }, { origin: 'manual' }] }),
      'ifc-gate-policy:pkg': '{}',
      'ifc-delivery-decision:pkg:abc': 'accepted',
    }))
    expect([...s].sort()).toEqual(['delivery-decided', 'gate-policy-saved', 'register-saved'])
    expect(readSignals(mem({ 'ifc-tender-register': JSON.stringify({ records: [{ origin: 'manual' }] }) })).has('register-reviewed')).toBe(true)
    expect(readSignals(mem({ 'ifc-tender-register': '{bad' })).size).toBe(0)
  })
})

describe('checklists and goals', () => {
  const base: Checklist = { id: 'l', title: 'Week', scope: 'team', items: [] }
  it('adds, toggles and removes items', () => {
    let l = addItem(base, { text: '  ' })
    expect(l.items).toHaveLength(0)
    l = addItem(l, { text: 'Chase MEP', assignee: 'Me', due: '2026-12-01' }, 'a')
    l = addItem(l, { text: 'Book room' }, 'b')
    l = toggleItem(l, 'b')
    expect(listProgress(l)).toEqual({ done: 1, total: 2, pct: 50 })
    expect(removeItem(l, 'a').items.map((i) => i.id)).toEqual(['b'])
  })
  it('lists my open items, overdue first', () => {
    const lists: Checklist[] = [
      { id: 'p', title: 'Mine', scope: 'personal', items: [{ id: '1', text: 'a', done: false, due: '2026-12-20' }, { id: '2', text: 'b', done: true }] },
      { id: 't', title: 'Team', scope: 'team', items: [{ id: '3', text: 'c', done: false, assignee: 'Me', due: '2026-12-01' }, { id: '4', text: 'd', done: false, assignee: 'Pau' }] },
    ]
    const mine = myItems(lists, 'Me', '2026-12-10')
    expect(mine.map((i) => i.id)).toEqual(['3', '1'])
    expect(mine[0].overdue).toBe(true)
  })
  it('computes goal progress, clamped', () => {
    expect(goalProgress({ id: 'g', title: 't', scope: 'team', target: 10, current: 4 })).toEqual({ pct: 40, reached: false })
    expect(goalProgress({ id: 'g', title: 't', scope: 'team', target: 10, current: 14 })).toEqual({ pct: 100, reached: true })
    expect(goalProgress({ id: 'g', title: 't', scope: 'team', target: 0, current: 1 }).pct).toBe(0)
    expect(setGoalCurrent({ id: 'g', title: 't', scope: 'team', target: 10, current: 4 }, -3).current).toBe(0)
  })
})

describe('store', () => {
  it('round-trips and drops broken entries', () => {
    const s = mem()
    expect(loadLists(s)).toBeNull()
    const run = startRun(tender, new Date(), 'r1')
    saveRuns([run], s)
    expect(loadRuns(s)).toEqual([run])
    saveLists([{ id: 'l', title: 'x', scope: 'personal', items: [] }], s)
    expect(loadLists(s)).toHaveLength(1)
    saveOwnTemplates([{ ...tender, id: 'own', builtIn: true }], s)
    expect(loadOwnTemplates(s)[0].builtIn).toBe(false)
    s.setItem(KEYS.goals, JSON.stringify([{ id: 'g' }, { id: 'g2', title: 't', target: 1, current: 0 }]))
    expect(loadGoals(s)).toHaveLength(1)
    s.setItem(KEYS.runs, 'nope')
    expect(loadRuns(s)).toEqual([])
  })
})
