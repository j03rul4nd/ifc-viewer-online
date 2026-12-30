// @vitest-environment node
// A made-up house, with what must be said of it written by hand before: v2 of the
// architecture counts, two options stand beside it, and somebody has already
// solved an issue that only exists in one of them. Whoever counts, counts the same.
import { describe, expect, it } from 'vitest'
import { asOfOptions, ISSUES, SOLVED, WALL } from './aside-truth'
import { asideOf, countedIn, isOpen } from './model'
import { endLine, putLine } from '../projects/lines'
import type { Project } from '../projects/model'
import { between } from '../memory/between'
import { onDay } from '../memory/day'
import type { Memory } from '../memory/data'
import { doneIn } from '../round-send/done'
import { optionOf } from '../round-send/about'
import { modelNow } from '../round-send/name'
import { projectBlocks, projectMinutes } from '../round-send/project-minutes'
import { textOf } from '../round-send/minutes'
import { sendT } from '../round-send/strings'
import { weekSaid } from '../round-send/week'
import { noExtras } from '../work/extra'
import { peopleNow, projectsNow } from '../work/pace'
import { byWhen, entriesOf } from '../work/work-all'

const tr = (t: string, v?: Record<string, unknown>): string => sendT('es', t, v), ns = (l: ReadonlyArray<{ n: number | null }>): string => l.map((i) => i.n).join(' ')
const entries = (p: Project = WALL) => entriesOf({ issues: ISSUES, work: [], projects: [p], extras: noExtras(), me: '' }).filter((e) => e.kind === 'problem')
const memory = (p: Project): Memory => ({ project: p, today: '2026-12-27', log: null, removed: [], issues: ISSUES, proofs: null, papers: null, map: null, rows: null, floorOf: () => null, under: () => null }) as unknown as Memory

describe('an issue of an option that does not count', () => {
  it('THE TRUTH: 1, 2 and 3 are of the house; 4 is of option B, solved; 5 is of option C, late', () => {
    const { ours, aside } = countedIn(ISSUES, [WALL]); expect([ns(ours), ns(aside)]).toEqual(['1 2 3', '4 5']); expect(ns(ours.filter(isOpen))).toBe('1 2 3')
    expect(ISSUES.map((i) => { const r = optionOf(WALL, i); return r ? modelNow(tr, r) : '' })).toEqual(['', '', '', 'Arquitectura · Opción B «tuberías» (en estudio: no cuenta)', 'Arquitectura · Opción C (en estudio: no cuenta)'])
  })
  it('put away, or with none of its files here, or with its details lost, it goes on not counting; chosen, it counts, also when later the version it became is deleted', () => {
    const [b] = ISSUES.filter((i) => i.n === 4), away = endLine([WALL], WALL.id, 'A~oB', { what: 'kept', at: '2026-12-20T10:00:00.000Z', by: 'Inés' })[0]
    const bare: Project = { ...WALL, deliveries: WALL.deliveries.filter((d) => d.stream !== 'A~oB') }, { lines: _, ...lost } = WALL
    for (const p of [away, bare, lost as Project]) expect(asideOf(b, p)).toBe('A~oB')
    expect(modelNow(tr, optionOf(bare, b)!)).toBe('Arquitectura · Opción B «tuberías» (en estudio: no cuenta)')
    const now = asOfOptions.chosen, later: Project = { ...now, deliveries: [...now.deliveries.filter((d) => d.id !== 'a3'), { ...now.deliveries.find((d) => d.id === 'a3')!, id: 'a4', label: 'v4', at: '2026-12-22T10:00:00.000Z' }] }
    expect([asideOf(b, now), asideOf(b, later)]).toEqual([null, null])
    // An issue of the version it was made from is of the house, whoever drew the option.
    expect(asideOf(ISSUES[0], putLine([WALL], WALL.id, { id: 'A~oD', at: '2026-12-20T10:00:00.000Z', from: 'a1' })[0])).toBeNull()
  })
  it('the report of the project: plumbing has 1, and not 2; nothing is closed; the two of the options are apart with their name', () => {
    const m = projectMinutes({ project: WALL, issues: ISSUES, now: new Map(), run: null, today: '2026-12-27' }), t = textOf(projectBlocks(m, tr, 'es', { people: true }), 'es')
    expect(Object.fromEntries(m.models.map((x) => [x.ref.t, x.open]))).toEqual({ A: 3, P: 1, S: 2 })
    expect(t).toMatch(/Abiertas: 3/i); expect(t).toMatch(/De opciones que no cuentan: 2/i)
    const [numbers, apart] = t.split(/De opciones que no cuentan/i); expect(numbers).not.toMatch(/Cerradas/i); expect(numbers).not.toContain(SOLVED); expect(apart).toMatch(/Cerradas: 1/i); expect(apart).toContain(SOLVED); expect(apart).toContain('Opción B'); expect(apart).toContain('Opción C')
  })
  it('what was done in the project: nobody has solved anything yet', () => {
    const d = doneIn({ project: WALL, issues: ISSUES, decisions: [], compared: new Set(), since: '', day: '2026-12-27' }); expect([d.open, d.closed, d.late, d.made]).toEqual([3, 0, 0, 3])
  })
  it('Work: who has it sees it, in a group of its own, and in no number of the project or of the person', () => {
    const l = entries(); expect(byWhen(l, '2026-12-27').map((g) => [g.when, ns(g.list)])).toEqual([['later', '1'], ['never', '2 3'], ['aside', '5 4']])
    const [p] = projectsNow(l, [WALL], noExtras(), '2026-12-27'); expect([p.open.length, p.late.length, p.ended.length]).toEqual([3, 0, 0])
    const pau = peopleNow(l, noExtras(), '2026-12-27').find((x) => x.who === 'Pau')!; expect([ns(pau.open), pau.late.length, pau.ended.length, ns(pau.aside)]).toEqual(['1', 0, 0, '5'])
  })
  it('a day, and the report of some days: as it was decided by then', () => {
    const s = onDay(memory(WALL), '2026-12-27'); expect([ns(s.issues!.open), ns(s.issues!.closed), ns(s.issues!.aside)]).toEqual(['1 2 3', '', '4 5'])
    // Chosen on the 21st: on the 20th it was still being studied.
    const p = asOfOptions.chosen, before = onDay(memory(p), '2026-12-20'), after = onDay(memory(p), '2026-12-22'); expect([ns(before.issues!.closed), ns(before.issues!.aside), ns(after.issues!.closed), ns(after.issues!.aside)]).toEqual(['', '4 5', '4', '5'])
    const b = between(memory(WALL), '2026-12-01', '2026-12-27'); expect([ns(b.issues!.openNow), ns(b.issues!.closed), ns(b.issues!.aside)]).toEqual(['1 2 3', '', '5'])
    const t = weekSaid({ project: WALL, b, rounds: new Map(), built: [], shots: [] }, tr, 'es').map((x) => x.text).join('\n'); expect(t).toContain('De opciones que no cuentan: 1'); expect(t).toContain('Opción C'); expect(t).not.toContain(SOLVED)
  })
})
