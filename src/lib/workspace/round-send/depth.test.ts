// The text of an issue keeps the depth of the day it was made. Whoever gets the
// list has to read the one of now, or in which version it was measured.
import { describe, expect, it } from 'vitest'
import type { Issue } from '../issues/model'
import type { Project } from '../projects/model'
import { clashText, depthText } from './left'
import { messageParts, messageText } from './message'
import type { Parcel } from './types'
import type { Known } from './known'
import { sendT } from './strings'

const d = (id: string, label: string, stream: string, at: string) => ({ id, label, stream, at, fileName: `${id}.ifc` })
const project = { id: 'p', name: 'P', deliveries: [d('m1', 'v1', '', '2026-01-01'), d('s1', 'v1', 'S', '2026-01-01'), d('m2', 'v2', '', '2026-02-01')] } as unknown as Project
const issue = (o: Partial<Issue> = {}): Issue => ({ guid: 'g', n: 7, title: 'El conducto cruza el muro', description: 'Se meten uno en otro 16 cm.', elements: [], clash: { cause: 'c', pairs: ['|A~S|B'], versions: { '': 'm1', S: 's1' } }, ...o } as unknown as Issue)
const known = (m?: number): Known => ({ models: new Map(), asks: new Map(), depths: new Map(m ? [['g', { m, label: 'v2' }]] : []) })
const say = (i: Issue, k?: Known, lang = 'es'): string => depthText(i, project, k, (t, v) => sendT(lang, t, v), lang)

describe('the depth of a clash in a list', () => {
  it('it got better: the one of now is said', () => { expect(say(issue(), known(0.05))).toBe('En la v2 se meten 5 cm uno en otro.') })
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

describe('a clash of two models that nobody knows to be together', () => {
  const tr = (t: string, v?: Record<string, unknown>): string => sendT('es', t, v), k = (how?: 'unsure' | 'out'): Known => ({ ...known(), loose: new Map(how ? [['g', how]] : []) })
  const mail = (issues: Issue[], x?: Known): string => messageText(messageParts({ who: 'Marta', issues, fresh: 0, back: 0 } as unknown as Parcel, { project, delivery: project.deliveries[2], known: x, today: '2026-12-25' }), tr, 'es')
  it('goes with it wherever it goes', () => {
    expect(clashText(issue(), project, k('unsure'), tr, 'es')).toContain('Todavía no se sabe si los dos modelos encajan: este choque puede no ser real.')
    expect(clashText(issue(), project, k('out'), tr, 'es')).toContain('fuera de su sitio'); expect(clashText(issue(), project, k(), tr, 'es')).toBe('Medido en la v1.')
  })
  it('in the message once, with its numbers when there are more', () => {
    const base = { assignee: 'Marta', comments: [], history: [], priority: 'major', due: null, status: 'open' } as unknown as Partial<Issue>
    expect(mail([issue(base)], k('unsure'))).toContain('Todavía no se sabe si los dos modelos encajan'); expect(mail([issue(base)], k())).not.toContain('encajan')
    expect(mail([issue(base), issue({ ...base, guid: 'h', n: 8 })], k('out'))).toContain('#7: uno de los modelos está fuera de su sitio, así que pueden no ser reales.')
  })
})
