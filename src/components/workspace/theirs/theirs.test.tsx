// What a company changed, where it is seen: the copy, the search, the table, Today and the menu.
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { makeBackup, onlyProject, restoreBackup } from '../../../lib/workspace/projects/backup'
import { createProject } from '../../../lib/workspace/projects/model'
import { changeProjects } from '../../../lib/workspace/projects/store'
import { favourites, toggleFavourite } from '../../../lib/workspace/quick-access'
import { asItWas, sayOrder } from '../../../lib/workspace/theirs/arrange'
import { putAway, sayField, type Field } from '../../../lib/workspace/theirs/fields'
import { KITS, takeKit } from '../../../lib/workspace/theirs/kits'
import { useTheirWords, wordKey } from '../../../lib/workspace/theirs/my-words'
import { own } from '../../../lib/workspace/theirs/words'
import { saySteps } from '../../../lib/workspace/theirs/steps'
import { cell, change, loadCells, MINE_KEY, THEIRS_KEY } from '../../../lib/workspace/theirs/store'
import { WORDS } from '../../../lib/workspace/theirs/truth'
import type { Entry } from '../../../lib/workspace/work/work-all'

vi.mock('../../../lib/workspace/round/flag', () => ({ isRoundOn: () => true, useRoundOn: () => true }))
vi.mock('../sections/round/on', () => ({ useRoundOn: () => true }))
import { workAsked } from '../search/work-asked'
import { allT, type At } from '../sections/all-work/strings'
import { tableOf } from '../sections/all-work/Files'
import { useToday } from '../sections/ours/Folded'
import { stepText } from './use'

const a: At = (text, vars) => allT('es', text, vars)
const entry = (over: Partial<Entry> = {}): Entry => ({ key: 't-1', kind: 'task', n: 1, title: 'Rehacer', who: ['Ana'], by: 'me', col: 'doing', due: '', start: '', hours: 0, after: [], projectId: 'p1', project: 'Mercado', labels: [], high: false, rank: 0, created: '2026-01-01T10:00:00Z', updated: '2026-01-01T10:00:00Z', ended: '', talk: 0, of: { item: { body: '' } }, ...over }) as unknown as Entry
const where: Field = { id: 'f1', name: 'Dónde', kind: 'text', on: ['task'] }, cost: Field = { id: 'f2', name: 'Coste', kind: 'number', unit: '€', on: ['task'] }
const STEPS = [{ id: 's0', name: 'Por hacer', of: 'todo' as const }, { id: 's1', name: 'Avisado', of: 'doing' as const }, { id: 's2', name: 'En obra', of: 'doing' as const }]

beforeEach(async () => { localStorage.clear(); change({ x: null }); await useTheirWords(true) })

describe('the copy', () => {
  it('carries what the company and what the person said, and brings it to a clean browser', async () => {
    change(saySteps({}, STEPS)); change(sayField(loadCells(), where)); change(sayOrder([{ id: 'week', fold: true, away: false }]), MINE_KEY)
    const text = JSON.stringify(await makeBackup()), before = [loadCells(THEIRS_KEY), loadCells(MINE_KEY)]
    localStorage.clear(); expect(loadCells(THEIRS_KEY)).toEqual({})
    expect((await restoreBackup(text)).ok).toBe(true); expect([loadCells(THEIRS_KEY), loadCells(MINE_KEY)]).toEqual(before)
  })
  it('joins with what is here: the last one of each thing stays, and nothing is lost', async () => {
    change(sayField({}, where), THEIRS_KEY, undefined, 10); const text = JSON.stringify(await makeBackup())
    change({ 'field/f1/name': 'Lugar' }, THEIRS_KEY, undefined, 20); change(sayField(loadCells(), cost), THEIRS_KEY, undefined, 20)
    await restoreBackup(text); expect(cell(loadCells(), 'field/f1/name')).toBe('Lugar'); expect(cell(loadCells(), 'field/f2/name')).toBe('Coste')
  })
  it('the copy of one project does not take the ways of the company to another one', async () => {
    changeProjects((l) => createProject(l, { name: 'Mercado', client: '', discipline: '', check: { kind: 'health' } } as unknown as Parameters<typeof createProject>[1])[0]); change(sayField({}, where))
    const b = await makeBackup(); expect(b.theirs).toBeTruthy(); expect(onlyProject(b, b.projects[0]!.id).theirs).toBeUndefined()
  })
})

describe('the search and the table', () => {
  it('finds a thing by their word and by ours', async () => {
    const [one, more, g] = WORDS.task!.es, word = { one, more, g }
    change({ [wordKey('task', 'es')]: word }); await useTheirWords(true)
    for (const q of [`${word.one} 4`, 'tarea 4']) expect(workAsked(q, 'es', [])).toEqual({ n: 4 })
  })
  it('the table has their step and their fields, with numbers that add up and nothing that a sheet would run', () => {
    change(saySteps({}, STEPS)); const e = entry({ step: 's2', own: { f1: '=1+1', f2: 1250.5 } } as Partial<Entry>)
    expect(stepText(a, e)).toBe('En obra')
    const [head, row] = tableOf([e, entry({ key: 't-2', n: 2 })], a, (x) => x, 'es', undefined, undefined, { fields: [where, cost], step: (x) => stepText(a, x) }).replace('\uFEFF', '').split('\r\n')
    expect(head).toMatch(/Dónde;Coste \(€\)$/); expect(row).toMatch(/;En obra;/); expect(row).toMatch(/;"?'=1\+1"?;"?1250,5"?$/)
  })
  it('a field put away goes from the table and comes back with what it had', () => {
    change(sayField({}, where)); const all = loadCells(); change(putAway(where)); expect(cell(loadCells(), 'field/f1/off')).toBe(true)
    change(putAway(where, false)); expect(cell(loadCells(), 'field/f1/off')).toBeUndefined(); expect(cell(loadCells(), 'field/f1/name')).toBe(cell(all, 'field/f1/name'))
  })
})

describe('Today and the menu', () => {
  it('Today is as somebody left it, and as always in one press', () => {
    const box = document.createElement('div'), root = createRoot(box)
    function See() { return <>{useToday(false).map((p) => `${p.id}${p.fold ? '-' : ''}${p.away ? 'x' : ''}`).join(' ')}</> }
    act(() => root.render(<See />)); const always = box.textContent
    act(() => { change(sayOrder([{ id: 'projects', fold: false, away: false }, { id: 'week', fold: true, away: false }, { id: 'site', fold: false, away: true }]), MINE_KEY) })
    const now = box.textContent!.split(' '); expect(now).toContain('week-'); expect(now).toContain('sitex'); expect(now.indexOf('projects')).toBeLessThan(now.indexOf('week-'))
    act(() => { change(asItWas(), MINE_KEY) }); expect(box.textContent).toBe(always); act(() => root.unmount())
  })
  it('a view stays in the menu with its filter and its name', () => {
    const v = { kind: 'view' as const, id: 'work?view=list&own=f1%3Ax&mine=0', label: 'Lo del puesto 14' }
    toggleFavourite(v); expect(favourites()[0]).toMatchObject(v); toggleFavourite(v); expect(favourites()).toEqual([])
  })
  it('a beginning never says over what somebody had changed', () => {
    for (const k of KITS) {
      localStorage.clear(); change(saySteps({}, STEPS)); change(sayField(loadCells(), where)); const had = loadCells()
      change(takeKit(had, k, { steps: false, fields: new Set(), order: false }, 'es'))
      for (const id of Object.keys(had)) expect(loadCells()[id]?.[0], `${k} ${id}`).toEqual(had[id]![0])
    }
  })
})

describe('what agrees the words has not arrived', () => {
  it('the words taken away while it came do not come back', async () => {
    change({ [wordKey('task', 'es')]: { one: 'encargo', more: 'encargos', g: 'm' } })
    const first = useTheirWords(true)
    change({ [wordKey('task', 'es')]: null })
    await Promise.all([first, useTheirWords(true)])
    expect(own('es', 'New task', 'Nueva tarea')).toBe('Nueva tarea')
  })
})
