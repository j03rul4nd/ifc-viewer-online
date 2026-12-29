import { describe, expect, it } from 'vitest'
import type { Round, RoundChange } from '../round/types'
import { chosenOf, clientBlocks, clientText, seenOf, solvedOf, untold, type ClientPage, type PartChanges } from './client-page'
import { howItGoes, noticed, type Facts } from './one-page'
import { trFor } from './strings'

const FACTS: Facts = { today: '2026-12-27', goal: '', open: 0, seriousLate: 0, asked: 0, undecided: 0, unread: false }
const el = (g: string, c: string, storey = 'First floor', n = ''): RoundChange['el'] => ({ g, n, c, storey })
const change = (kind: RoundChange['kind'], e: RoundChange['el'], far?: number): RoundChange => ({ kind, kinds: [kind], el: e, match: { method: 'guid', confidence: 1 }, summary: { key: '', params: {} }, ...(far ? { delta: { moveDistance: far } } : {}) } as unknown as RoundChange)
const round = (...changes: RoundChange[]): Pick<Round, 'model'> => ({ model: { failure: null, byKind: {}, changes } } as unknown as Pick<Round, 'model'>)
const part = (id: string, name: string, ...c: RoundChange[]): PartChanges => ({ id, name, from: '2026-12-01T10:00:00Z', to: '2026-12-20T10:00:00Z', noticed: noticed(round(...c)) })
const word = (c: string, n: number): string => ({ IFCDOOR: n === 1 ? 'door' : 'doors', IFCWALL: n === 1 ? 'wall' : 'walls' })[c] ?? ''
const page = (o: Partial<ClientPage> = {}, parts: PartChanges[] = []): ClientPage => { const seen = seenOf(parts); return { project: 'Olga’s House', client: 'Olga', today: '2026-12-27', how: howItGoes(FACTS), own: '', parts, seen, chosen: chosenOf(seen, null), pictures: {}, asks: [], cost: null, ...o } }
const says = (o: Partial<ClientPage> = {}, parts: PartChanges[] = [], lang = 'en'): string => clientText(page(o, parts), trFor(lang), lang, word)

describe('the page for the client', () => {
  it('says how it goes and why, and never "well" when something was not read', () => {
    expect(says()).toContain('It goes well.\nNothing important is late, and the last plans are checked.')
    const t = says({ how: howItGoes({ ...FACTS, unread: true, undecided: 2 }) }); expect(t).toContain('It is not known yet how it goes.'); expect(t).toContain('We are still looking at 2 things'); expect(t).not.toContain('goes well')
    expect(says({ how: howItGoes({ ...FACTS, seriousLate: 1, undecided: 4 }) })).toMatch(/There is a problem\.\n1 important thing is late\.\n/)
  })
  it('what was solved goes only when somebody ticks it, and only what is finished, of this project and of these days', () => {
    expect(says()).not.toMatch(/found and solved/i); expect(says({ solved: ['The duct crosses the column'] })).toMatch(/found and solved\n+- The duct crosses the column/i)
    const one = (guid: string, status: string, at: string, projectId = 'p') => ({ guid, title: guid, status, projectId, events: [{ what: 'status', at, by: 'Ana' }] }) as never
    expect(solvedOf([one('a', 'closed', '2026-12-20T10:00:00Z'), one('b', 'closed', '2026-12-26T10:00:00Z'), one('open', 'open', '2026-12-26T10:00:00Z'), one('by the review', 'resolved', '2026-12-25T10:00:00Z'), one('old', 'closed', '2026-11-26T10:00:00Z'), one('other', 'closed', '2026-12-26T10:00:00Z', 'q')], 'p', Date.parse('2026-12-27T10:00:00Z')).map((x) => x.key)).toEqual(['b', 'by the review', 'a'])
  })
  it('what somebody wrote instead is what goes, alone', () => { const t = says({ own: 'We finish in March.' }); expect(t).toContain('We finish in March.'); expect(t).not.toContain('goes well') })
  it('three changes at the most, by what is noticed, and how many more there are is told to who sends it, not to the client', () => {
    const parts = [part('a', 'Architecture', change('added', el('d1', 'IfcDoor')), change('added', el('d2', 'IfcDoor')), change('removed', el('w', 'IfcWallStandardCase', 'Ground floor')), change('moved', el('s', 'IfcStair', ''), 1.24)), part('m', 'Services', change('added', el('r', 'IfcSpace', 'First floor', 'Bathroom')), change('added', el('p', 'IfcPipeSegment')))]
    const t = says({}, parts); expect(t).toContain('- Bathroom · First floor. It has been added to the plans.'); expect(t).toContain('- 2 doors · First floor. They have been added to the plans.'); expect(t).toMatch(/It has moved 1\.2 m\./); expect(t).not.toContain('Wall')
    expect(t).not.toMatch(/more change|at a glance/); expect(untold(page({}, parts), trFor('en'), 'en')).toEqual(['There is 1 more change in sight.', 'There is 1 change that is not seen at a glance.']); expect(t.match(/Compared with the plans of December 1, 2026\./g)).toHaveLength(1)
  })
  it('what was chosen before is of its versions: with others it starts again, and nothing chosen is nothing', () => {
    const seen = seenOf([part('a', '', change('added', el('d', 'IfcDoor')), change('added', el('w', 'IfcWall')))]); expect(chosenOf(seen, [seen[1].key]).map((x) => x.cls)).toEqual(['IFCWALL']); expect(chosenOf(seen, ['old|key'])).toHaveLength(2); expect(chosenOf(seen, [])).toEqual([])
    // None chosen: the page does not speak of the plans, and who sends it knows it. "More" would ask "more than what?".
    const doors = [part('a', '', change('added', el('d', 'IfcDoor')))]; expect(says({ chosen: [] }, doors)).not.toMatch(/plans\n|in sight|notice/); expect(untold({ parts: doors, seen: seenOf(doors), chosen: [] }, trFor('en'), 'en')).toEqual(['There is 1 change in sight.'])
    const pipe = [part('a', '', change('added', el('p', 'IfcPipeSegment')))]; expect(says({}, pipe)).toContain('Nothing that you would notice.'); expect(untold(page({}, pipe), trFor('en'), 'en')).toEqual(['There is 1 change that is not seen at a glance.'])
  })
  it('a first version, one that could not be compared and one that is the same are three different things', () => {
    const none = (o: Partial<PartChanges>): PartChanges => ({ id: 'x', name: '', from: '', to: '2026-12-20', noticed: null, ...o })
    const tell = (l: PartChanges[]): string => untold(page({}, l), trFor('en'), 'en').join(' ')
    expect(says({}, [none({ first: true })])).toContain('These are the first plans, so nothing has changed yet.'); expect(tell([none({ first: true })])).toContain('It is the first version'); expect(tell([none({ name: 'Structure' })])).toContain('Structure: it could not be compared'); expect(says({}, [part('a', '')])).toContain('Nothing that you would notice.')
    // One is the same and of the other nobody knows: the client is told nothing false, and who sends it is told why.
    for (const x of [none({ name: 'Structure' }), none({ name: 'Structure', first: true })]) { const l = [part('a', 'Architecture'), x]; expect(says({}, l)).not.toMatch(/notice|first plans|compared/); expect(tell(l)).toContain('Structure: it') }
    expect(says({}, [{ ...part('a', ''), from: '2026-12-20T08:00:00Z' }])).not.toMatch(/ompared with the plans/)
    // Each with its own day, when they are not of the same one, and only of the ones that are shown.
    const two = [part('a', 'Architecture', change('added', el('d', 'IfcDoor'))), { ...part('b', 'Structure', change('added', el('c', 'IfcColumn'))), from: '2026-11-10T08:00:00Z' }]; expect(says({}, two)).toContain('Architecture: compared with the plans of December 1, 2026. Structure: compared with the plans of November 10, 2026.')
    expect(says({ chosen: seenOf(two).filter((x) => x.part === 'b') }, two)).toMatch(/Compared with the plans of November 10, 2026\./)
    expect(says({}, [none({})])).not.toContain('Nothing that you would notice')
  })
  it('what is needed goes with its day, and the cost only when it was asked for, as an estimate', () => {
    const t = says({ asks: [{ text: 'Choose the façade', due: '2027-01-15' }, { text: 'Is the lift needed?', due: '' }] }); expect(t).toContain('- Choose the façade. Before January 15, 2027.'); expect(t).toContain('- Is the lift needed?'); expect(t).not.toMatch(/cost/i)
    expect(says({ cost: { amount: 'about 1,200 €', part: true } })).toMatch(/about 1,200 €\nIt is an estimate, and only of a part/); expect(says({ cost: { amount: null, part: true } })).toContain('It could not be worked out.')
  })
  it('what comes next, the end day and the photos go only when the person puts them, and "nothing is late" only when nothing is', () => {
    expect(says()).not.toMatch(/comes next|finish|photos/i)
    const t = says({ next: [{ text: 'The windows go in', due: '2027-01-15' }, { text: 'Painting', due: '' }], goal: '2027-03-01' }); expect(t).toContain('- January 15, 2027: The windows go in\n- Painting\n- We expect to finish on March 1, 2027.')
    expect(clientBlocks({ ...page(), photos: [{ src: 'data:image/jpeg;base64,AA==', at: '2026-12-20T10:31:05' }] }, trFor('en'), 'en', word).find((b) => b.is === 'photos')).toMatchObject({ items: [{ text: 'December 20, 2026' }] })
    expect(says({ how: howItGoes({ ...FACTS, late: 0 }) })).toContain('Nothing is late, and'); expect(says({ how: howItGoes({ ...FACTS, late: 2 }) })).toContain('Nothing important is late, and')
  })
  it('its picture goes with what it shows, and one of several says so', () => {
    const parts = [part('a', '', change('added', el('d1', 'IfcDoor')), change('added', el('d2', 'IfcDoor')), change('added', el('w', 'IfcWall')))], p = page({}, parts), b = clientBlocks({ ...p, pictures: { [p.chosen[0].key]: 'data:image/webp;base64,AA==' } }, trFor('es'), 'es', word)
    expect(b.find((x) => x.is === 'photos')).toMatchObject({ items: [{ pictures: [{ under: 'Una de ellas.' }] }] }); expect(b.find((x) => x.is === 'list')).toBeTruthy()
  })
})
