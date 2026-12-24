// Who is proposed, and with the true reason. The worst first, for a person.
import { describe, expect, it } from 'vitest'
import { newIssue, patchIssue, type Issue } from '../issues/model'
import type { Project } from '../projects/model'
import type { ClashRun } from '../round-clash/types'
import type { ClashPrint } from './types'
import { whoFor } from './who'
import { depthsOf, worstFirst } from './worst'

const P = { id: 'p', name: 'P', deliveries: [] } as unknown as Project
const F = 'A~pFAC', I = 'A~pINT', S = 'S'
let n = 0
const at = (k: number): string => `2026-12-10T08:00:${String(k).padStart(2, '0')}.000Z`
/** Somebody has a clash of a finish of `a` with a class of `b`. */
const has = (who: string, a: string, b: string, cls = 'IfcCovering', cause = 'c'): Issue => { const k = ++n; return newIssue({ title: 't', projectId: 'p', assignee: who, elements: [{ g: `x${k}`, c: 'IfcCovering' }, { g: `y${k}`, c: cls }], clash: { cause, pairs: [`${a}|x${k}~${b}|y${k}`] } }, k, 'Clara', at(k))! }
const rule = (who: string, stream: string, r = 'R'): Issue => { const k = ++n; return newIssue({ title: 't', projectId: 'p', assignee: who, origin: { deliveryId: 'd', label: 'v1', rule: r, checkKey: 'k', stream } }, k, 'Clara', at(k))! }
const print = (a: string, b: string, cls = 'IFCCOVERING'): ClashPrint => ({ k: 'clash', a: { s: a, g: '1', n: '', c: 'IFCCOVERING' }, b: { s: b, g: '2', n: '', c: cls }, kind: 'hard' })
const ask = (issues: Issue[], a: string, b: string, cls?: string) => whoFor({ issues, project: P, stream: F, what: { prints: [print(a, b, cls)] } })

describe('who could take it', () => {
  it('the façade against the interior is not for who has the structure', () => {
    const l = [has('Diego', F, S), has('Diego', F, S, 'IfcColumn'), has('Diego', F, S, 'IfcBeam'), has('Diego', F, S, 'IfcSlab')]
    expect(ask(l, F, I)).toBeNull()
    expect(ask([...l, has('Marta', F, I, 'IfcDoor')], F, I)).toEqual({ who: 'Marta', why: 'pair', of: [F, I] })
  })
  it('a clash just like the one given a moment before goes to the same person, and not to who had it with another discipline', () => {
    const l = [has('Marta', I, S, 'IfcMechanicalFastener'), has('Marta', I, S, 'IfcMechanicalFastener'), has('Marta', F, S, 'IfcMechanicalFastener'), has('Diego', F, S, 'IfcMechanicalFastener')]
    expect(ask(l, F, S, 'IFCMECHANICALFASTENER')).toEqual({ who: 'Diego', why: 'same' })
    // Given to somebody else since: that is the last time.
    expect(ask([...l.slice(0, 2), patchIssue(l[2], { assignee: 'Nora' }, 'Clara', at(59)), l[3]], F, S, 'IFCMECHANICALFASTENER')?.who).toBe('Nora')
  })
  it('two with as many is nobody, and nobody else is put in their place', () => {
    const l = [has('Marta', F, I, 'IfcDoor'), has('Pau', F, I, 'IfcWall'), rule('Nora', F), rule('Nora', F), rule('Nora', F)]
    expect(ask(l, F, I)).toBeNull()
    expect(ask(l, F, 'L')).toEqual({ who: 'Nora', why: 'discipline' })
  })
  it('one who said it is not theirs is not proposed for another like it', () => {
    const x = has('Marta', F, I)
    expect(ask([{ ...x, said: [{ id: 's', at: '', by: 'marta', what: 'not-mine', label: 'v1', deliveryId: 'd' }] }], F, I)).toBeNull()
  })
  it('two copies of one thing are not a crossing', () => {
    expect(ask([has('Marta', F, I, 'IfcCovering', 'duplicates|1'), has('Pau', F, I, 'IfcDoor'), has('Pau', F, I, 'IfcWall')], F, I)).toEqual({ who: 'Pau', why: 'pair', of: [F, I] })
  })
  it('a rule of another discipline says nothing of this one', () => {
    const w = (l: Issue[]) => whoFor({ issues: l, project: P, stream: F, what: { rule: 'R' } })
    expect(w([rule('Diego', S)])).toBeNull()
    expect(w([rule('Marta', F, 'Q'), rule('Diego', S)])).toEqual({ who: 'Marta', why: 'discipline' })
  })
})

it('the worst first: the deepest clash, then the data; late before all, and without a search as they were made', () => {
  n = 0
  const shallow = has('M', F, S), deep = has('M', F, S), data = rule('M', F), late = { ...has('M', F, S), due: '2026-12-01' }, l = [data, late, shallow, deep]
  const run = { sides: [{ stream: F }, { stream: S }], clashes: [[1, 0.025], [2, 0.19], [4, 0.01]].map(([k, depth]) => ({ a: { d: 0, g: `x${k}` }, b: { d: 1, g: `y${k}` }, depth, at: [0, 0, 0] })), causes: [] } as unknown as ClashRun
  const order = (run: ClashRun | null): number[] => [...l].sort(worstFirst('2026-12-24', depthsOf(l, run))).map((i) => i.n)
  expect(order(run)).toEqual([4, 2, 1, 3])
  expect(order(null)).toEqual([4, 1, 2, 3])
})
