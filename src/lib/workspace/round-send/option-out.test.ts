// Whatever leaves the product about an option says how it is: who reads it has
// only that paper, and nothing of an option that does not count is of the project.
import { describe, expect, it } from 'vitest'
import { teller } from '../../../components/workspace/sections/round/send/out'
import { newIssue, type Issue } from '../issues/model'
import type { Between } from '../memory/between'
import { previous, type Project } from '../projects/model'
import { HOUSE } from '../round/options-truth'
import type { Round } from '../round/types'
import type { Known } from './known'
import { sheetOf } from './link'
import { messageParts, messageText } from './message'
import { minutesData, minutesText, textOf } from './minutes'
import { refOf, versionText } from './name'
import { projectBlocks, projectMinutes } from './project-minutes'
import { ofChain } from './send'
import { sendT } from './strings'
import type { Parcel } from './types'
import { weekSaid } from './week'

const tr = (t: string, v?: Record<string, unknown>): string => sendT('es', t, v), dl = (id: string) => HOUSE.deliveries.find((d) => d.id === id)!
const made = (title: string, of: string): Issue => newIssue({ title, projectId: 'p', assignee: 'Ana', origin: { deliveryId: of, label: dl(of).label, rule: 'R', checkKey: 'k', stream: dl(of).stream ?? '' } } as never, 1, 'me', '2026-12-09T09:00:00Z')!
const A = made('doce muros', 'a2'), B = { ...made('la escalera', 'b1'), n: 2 }, V = { ...made('de la casa', 'v3'), n: 3 }
const round = { id: 'a2', fromId: null, items: [], proposals: [], counts: { new: 0, same: 0, fixed: 0, gone: 0, unknown: 0 }, model: { failure: 'first', byKind: {}, changes: [], elements: { before: 0, after: 0 }, notCompared: {} } } as unknown as Round
const paper = (id: string): string => minutesText(minutesData({ project: HOUSE, delivery: dl(id), from: previous(HOUSE, id) ?? null, round: { ...round, id, fromId: previous(HOUSE, id)?.id ?? null, checkKey: dl(id).checkKey }, issues: [], clashes: null }), tr, 'es')

describe('what leaves about an option', () => {
  it('its name goes with how it is, and the one of a version is as always', () => {
    const say = (id: string): string => versionText(tr, refOf(HOUSE, dl(id)))
    expect([say('a2'), say('b1'), say('c1')].map((x) => x.replace(/^.*\(/, '('))).toEqual(['(en estudio: no cuenta)', '(apartada: no cuenta)', '(elegida: es la v3)']); expect(say('v3')).not.toContain('(')
    // Only the last one was chosen: the ones before led to it.
    const two = { ...HOUSE, deliveries: [...HOUSE.deliveries.map((d) => (d.id === 'v3' ? { ...d, from: 'c2' } : d)), { ...dl('c1'), id: 'c2', label: 'C2' }] } as Project; expect(versionText(tr, refOf(two, dl('c1')))).toContain('(después vino la C2)')
  })
  it('the paper of the client begins by saying it, with the version that does count', () => {
    expect(paper('a2')).toContain('Esto es una opción en estudio: nadie ha decidido que se vaya a construir. La versión actual es la v3.'); expect(paper('b1')).toContain('Esta opción se apartó: no es lo que se va a construir.'); expect(paper('c1')).toContain('Esta opción se eligió: es la v3.'); expect(paper('v3')).not.toContain('opción en estudio')
  })
  it('the message to a person and its list too, and which issue is of the option when they are of several', () => {
    const say = (issues: Issue[]): string => messageText(messageParts({ who: 'Ana', issues, fresh: 0, back: 0 } as unknown as Parcel, { project: HOUSE, delivery: dl('v3') }), tr, 'es')
    expect(say([A])).toContain('A2 (en estudio: no cuenta)'); expect(say([A, V])).toMatch(/doce muros \(Opción A «patio» \(en estudio: no cuenta\)/); expect(say([V])).not.toContain('no cuenta')
    expect(sheetOf({ who: 'Ana', issues: [A] } as unknown as Parcel, { project: HOUSE, delivery: dl('a2'), by: 'me', tr }).of![1]).toContain('en estudio: no cuenta')
  })
  it('and a file for another program', () => {
    const known = { models: new Map(), asks: new Map() } as unknown as Known, say = (i: Issue): string => teller(HOUSE, known, tr, 'es')(i).description
    expect(say(A)).toContain('(en estudio: no cuenta).'); expect(say(B)).toContain('(apartada: no cuenta).'); expect(say(V)).not.toContain('no cuenta'); expect(A.description).toBe('')
  })
  it('in the report of the project its issues are apart, and what is open adds up to what the table says', () => {
    const m = projectMinutes({ project: HOUSE, issues: [A, B, V], now: new Map(), run: null, today: '2026-12-20' }), t = textOf(projectBlocks(m, tr, 'es', { people: false }), 'es')
    expect(m.models.map((x) => x.open)).toEqual([1]); expect(t).toMatch(/Abiertas: 1\b/i); expect(t).toMatch(/De opciones que no cuentan: 2/i); expect(t).toContain('apartada: no cuenta')
    const none = textOf(projectBlocks(projectMinutes({ project: HOUSE, issues: [A], now: new Map(), run: null, today: '2026-12-20' }), tr, 'es', { people: false }), 'es'); expect(none).not.toMatch(/Abiertas: 1/i); expect(none).toContain('No queda nada abierto')
  })
  it('and in the one of some days', () => {
    const b = { from: '2026-12-08', to: '2026-12-12', late: [], versions: [], issues: { opened: [V], closed: [], reopened: [], openNow: [V], aside: [A] }, gaps: [], unread: [] } as unknown as Between
    const t = weekSaid({ project: HOUSE, b, rounds: new Map(), built: [], shots: [] }, tr, 'es').map((x) => x.text).join('\n'); expect(t).toContain('de la casa'); expect(t).toContain('1 incidencia'); expect(t.slice(0, t.indexOf('De opciones'))).not.toContain('doce muros'); expect(t).toContain('De opciones que no cuentan: 1'); expect(t).toMatch(/doce muros \(.*en estudio: no cuenta/)
  })
  it('a clash of an option is not in the paper of the version that counts, and one of that version is in the one of its option', () => {
    const c = (n: number, s: string): Issue => ({ ...V, n, origin: undefined, clash: { cause: 'c', pairs: [`${s}|a~S|s`] } }) as Issue, l = [c(1, 'A~oB'), c(2, 'A')], p = { id: 'p', deliveries: [] } as unknown as Project
    expect(['A', 'A~oB', 'S'].map((s) => ofChain(l, p, s).map((i) => i.n))).toEqual([[2], [1, 2], [1, 2]])
  })
})
