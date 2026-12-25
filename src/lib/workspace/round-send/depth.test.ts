// The text of an issue keeps the depth of the day it was made. Whoever gets the
// list has to read the one of now, or in which version it was measured.
import { describe, expect, it } from 'vitest'
import type { Issue } from '../issues/model'
import type { Project } from '../projects/model'
import { depthText } from './left'
import type { Known } from './known'
import { sendT } from './strings'

const d = (id: string, label: string, stream: string, at: string) => ({ id, label, stream, at, fileName: `${id}.ifc` })
const project = { id: 'p', name: 'P', deliveries: [d('m1', 'v1', '', '2026-01-01'), d('s1', 'v1', 'S', '2026-01-01'), d('m2', 'v2', '', '2026-02-01')] } as unknown as Project
const issue = (o: Partial<Issue> = {}): Issue => ({ guid: 'g', n: 7, title: 'El conducto cruza el muro', description: 'Se meten uno en otro 16 cm.', elements: [], clash: { cause: 'c', pairs: ['|A~S|B'], versions: { '': 'm1', S: 's1' } }, ...o } as unknown as Issue)
const known = (m?: number): Known => ({ models: new Map(), asks: new Map(), depths: new Map(m ? [['g', { m, label: 'v2' }]] : []) })
const say = (i: Issue, k?: Known, lang = 'es'): string => depthText(i, project, k, (t, v) => sendT(lang, t, v), lang)

describe('the depth of a clash in a list', () => {
  it('it got better: the one of now is said', () => { expect(say(issue(), known(0.05))).toBe('En la v2: 5 cm.') })
  it('the same: nothing is added', () => { expect(say(issue(), known(0.16))).toBe('') })
  it('nobody knows the one of now: when it was measured', () => {
    expect(say(issue(), known())).toBe('Medido en la v1.')
    expect(say(issue())).toBe('Medido en la v1.')
  })
  it('made with the versions of now, or it already says which, or it has no measure: nothing', () => {
    expect(say(issue({ clash: { cause: 'c', pairs: [], versions: { '': 'm2', S: 's1' } } }))).toBe('')
    expect(say(issue({ description: 'Se meten uno en otro 16 cm (v1).' }))).toBe('')
    expect(say(issue({ description: 'Mover el conducto 2 plantas.' }))).toBe('')
    expect(say(issue({ clash: undefined }), known(0.05))).toBe('')
  })
})
