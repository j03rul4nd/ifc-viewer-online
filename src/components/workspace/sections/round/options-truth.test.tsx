// The rest of the workspace does not notice an option (docs/OPTIONS.md, step 7).
// Each place is asked twice, about a house with options and about the same one
// as if nobody had ever studied an option, and has to answer the same.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { lookedWith, setAt, standing, freeze } from '../../../../lib/evidence/sets'
import { nameOf as coverName } from '../../../../lib/covers/recipes'
import { lastFiles } from '../../../../lib/requirements/suggest/project-clues'
import type { StepContext } from '../../../../lib/workspace/context/next-steps'
import { nextSteps } from '../../../../lib/workspace/context/next-steps'
import type { Memory } from '../../../../lib/workspace/memory/data'
import { onDay } from '../../../../lib/workspace/memory/day'
import { daysOf, happened } from '../../../../lib/workspace/memory/happened'
import { recentActivity } from '../../../../lib/workspace/projects/activity'
import { asSample } from '../../../../lib/workspace/projects/as-sample'
import { publish, publishedIn, type GateEvent } from '../../../../lib/workspace/projects/gate'
import { newest, withOtherRules } from '../../../../lib/workspace/projects/lines'
import { activity, latest, type Project } from '../../../../lib/workspace/projects/model'
import { goneIn } from '../../../../lib/workspace/round-built/gone'
import { linesFor } from '../../../../lib/workspace/round-built/check'
import type { BuiltLine } from '../../../../lib/workspace/round-built/said'
import { doneIn } from '../../../../lib/workspace/round-send/done'
import { lastTime, projectMinutes } from '../../../../lib/workspace/round-send/project-minutes'
import { day, HOUSE, OPTIONS, PLAIN, SAID } from '../../../../lib/workspace/round/options-truth'
import { getSnapshot } from '../../../../lib/workspace/round/store'
import { handoverOf, noExtras, type Extras, type Handover } from '../../../../lib/workspace/work/extra'
import { entriesOf } from '../../../../lib/workspace/work/work-all'
import type { Tx } from '../../i18n'
import { buildItems } from '../../search/items'
import { piecesOf } from '../../search/pieces'
import { SECTIONS } from '../../registry'
import { scenarioData } from '../../sample-data'
import ClientPageView from '../ClientPageView'
import { fromTemplate } from '../ClientPages'
import ScoreHistory from '../projects/ScoreHistory'
import { chainsOf, stopsOf } from './history/timeline-stops'
import { checkedOf, looksOf, untoldOf, waiting, type TodayInput } from './today'
import { readClashes, readVersion } from './reads'

vi.mock('../../../../lib/workspace/round/store', async (orig) => ({ ...(await orig<object>()), getSnapshot: vi.fn(async (id: string) => ({ elements: [{ globalId: `g-${id}`, name: `Wall of ${id}`, ifcClass: 'IfcWall' }] })) }))
afterEach(() => localStorage.clear())

const tx = ((t: string) => t) as Tx
/** What it says, without the project it speaks of; and that a version came from an option is not another version. */
const plain = (v: unknown): string => JSON.stringify(v, (k, x: unknown) => { if ((k === 'project' && typeof x === 'object') || k === 'projects') return undefined; if (k === 'deliveries' || k === 'from') return undefined; return x instanceof Map ? [...x] : x }) ?? 'nothing'
/** The same answer of the two houses, and nothing of an option in it. */
const same = <T,>(ask: (p: Project) => T): T => {
  const [with_, without] = [ask(HOUSE), ask(PLAIN)]
  expect(plain(with_)).toBe(plain(without))
  for (const id of ['a1', 'b1', 'a2']) expect(plain(with_)).not.toMatch(new RegExp(`\\b${id}\\b`))
  return with_
}
/** Everybody was asked to look at everything, options too. */
const hands = (by: string): Map<string, Handover> => new Map(HOUSE.deliveries.map((d) => [d.id, handoverOf({ v: 1, id: `h:${d.id}`, projectId: 'p', kind: 'handover', said: [{ id: '1', at: `${day(10)}T10:00:00.000Z`, by, from: 'person', set: { by, what: 'Look', why: '', type: 'progress', who: ['Olga'], due: day(12), fixes: [], state: 'ready' } }] } as never)!]))

it('the current version is the one that was chosen, not the last file that came', () => { expect([latest(HOUSE)!.id, newest(HOUSE).map((d) => d.id)]).toEqual(['v3', ['v3']]); same((p) => withOtherRules({ ...p, check: { kind: 'profile', id: 'data' } } as Project).map((d) => d.id)) })

describe('an option is not in', () => {
  it('what Today says there is to review', () => {
    const input = (p: Project): TodayInput => ({ projects: [p], versions: newest(p).map((d) => readVersion(p, d, null)), issues: [], steps: [], checks: [], gone: new Set(), day: day(20), backup: { due: false } as never, looks: looksOf({ me: 'Olga', projects: [p], handover: hands('Ana'), sets: [] }), tells: untoldOf({ me: 'Ana', projects: [p], handover: hands('Ana'), told: () => '' }) })
    const l = same((p) => waiting(input(p)).filter((w) => w.about !== 'options')); expect(l.length).toBeGreaterThan(0)
    // The one thing that is said of an option: that somebody has to decide.
    expect(waiting(input(HOUSE)).filter((w) => w.about === 'options')).toMatchObject([{ why: 'choose', stream: '', versions: [{ id: 'a2' }] }]); expect(waiting({ ...input(HOUSE), gone: new Set(['a2']) }).some((w) => w.about === 'options')).toBe(false)
    same((p) => checkedOf(input(p), new Map([['p', readClashes(p, [])]])))
    same((p) => nextSteps({ me: 'Ana', today: day(20), cde: null, scenes: [], work: [], pageProjects: [], projects: [{ id: 'p', name: 'House', scores: asSample(p).versions.map((v) => v.score), certified: false }] } as unknown as StepContext))
  })
  it('the scores and their trends', () => {
    expect(same((p) => activity([p], '2026-01-01'))).toMatchObject({ checked: 3, fixed: 3 })
    expect(same((p) => asSample(p)).versions.map((v) => v.score)).toEqual([70, 80, 88])
    const html = same((p) => renderToStaticMarkup(createElement(ScoreHistory, { project: p, onOpen: () => {} }))); expect(html).toContain('v2')
    // What was decided about them is said, and no version of one is.
    same((p) => recentActivity({ projects: [p], log: [], issues: [], work: [] }, 50).filter((a) => !a.option)); expect(recentActivity({ projects: [HOUSE], log: [], issues: [], work: [] }, 50).filter((a) => a.option)).toHaveLength(2)
  })
  it('the board of work', () => {
    const l = same((p) => entriesOf({ issues: [], work: [], projects: [p], extras: { ...noExtras(), handover: hands('Ana') } as Extras, me: 'Olga' })); expect(l.map((e) => e.key).sort()).toEqual(['d-v1', 'd-v2', 'd-v3'])
  })
  it('the page of a client, and what is sent to one', () => {
    const page = fromTemplate(tx, 'handover', [], 'p', 'House')
    same((p) => renderToStaticMarkup(createElement(ClientPageView, { page, data: { projects: [asSample(p)], certificates: [], own: true } as never })))
    same((p) => ({ ...projectMinutes({ project: p, issues: [], now: new Map(), run: null, today: day(20) }), options: undefined }))
    expect(same(lastTime)).toBe(day(5))
    // The option had its own decision, on its own day.
    expect(same((p) => doneIn({ project: p, issues: [], decisions: SAID, compared: new Set(HOUSE.deliveries.map((d) => d.id)), since: '', day: day(20) }))).toMatchObject({ versions: 3, accepted: 1 })
  })
  it('what is built: a mark is of the line it was made in, and a chosen option goes on with the one of before', () => {
    const line = (d: string, s: string): BuiltLine => ({ state: 'done', ids: [`g-${d}`], d, s, day: day(5), row: d, at: day(5), by: 'Ana' }) as BuiltLine, lines = [line('v2', ''), line('a2', '~oA')]
    expect(same((p) => linesFor(p, latest(p)!, lines, goneIn([]))).map((l) => l.d)).toEqual(['v2'])
  })
  it('the models a photo is looked at with, and the sets of models', () => {
    // On the 9th only an option came in.
    for (const n of [3, 5, 9]) expect(same((p) => lookedWith(p, day(n))).map((x) => x.d.id)).toEqual([n === 3 ? 'v1' : n === 5 ? 'v2' : 'v3'])
    expect(same((p) => lookedWith(p, null)).map((x) => x.d.id)).toEqual(['v3']); same((p) => standing(p, freeze(PLAIN, day(5), 'x', new Map())))
  })
  it('the day: it shows the current version of that day', () => {
    const m = (project: Project): Memory => ({ project, today: day(20), log: SAID, issues: [], proofs: [], papers: [], map: null, rows: [], floorOf: () => null, dayOf: (iso) => iso.slice(0, 10) })
    for (const n of [2, 3, 4, 5, 6, 9]) { const s = same((p) => onDay(m(p), day(n))); expect(s.models.map((x) => x.d?.id)).toEqual([n < 5 ? 'v1' : n < 6 ? 'v2' : 'v3']) }
    expect(same((p) => daysOf(happened(m(p)))).map((x) => x.day)).toEqual([day(6), day(5), day(1)])
    expect(setAt(HOUSE, day(9)).map((x) => x.stream)).toEqual([''])
  })
  it('the search of pieces and of files', async () => {
    const [a, b] = [await piecesOf([HOUSE], null), await piecesOf([PLAIN], null)]; expect(a.map((x) => x.el.g)).toEqual(['g-v3']); expect(plain(a)).toBe(plain(b)); expect(vi.mocked(getSnapshot).mock.calls.every(([id]) => !OPTIONS.includes(id))).toBe(true)
    const items = same((p) => buildItems({ ...scenarioData('active'), projects: [], jobs: [], certificates: [], activity: [] } as never, tx, { visible: SECTIONS as never, projects: [p] })); expect(items.filter((x) => x.kind === 'file').map((x) => x.label).sort()).toEqual(['c1.ifc', 'v1.ifc', 'v2.ifc'])
  })
  it('what is suggested from the files of the project', () => { expect(same(lastFiles).map((d) => d.id)).toEqual(['v3']) })
  it('the published version, and it cannot be published until it is chosen', async () => {
    const event = (deliveryId: string, n: number): GateEvent => ({ at: `${day(n)}T10:00:00.000Z`, type: 'published', by: 'Ana', projectId: 'p', deliveryId, label: '' }) as unknown as GateEvent
    expect(same((p) => publishedIn([event('v2', 6)], p, ''))!.d.id).toBe('v2'); expect(publishedIn([event('a2', 9), event('v2', 6)], HOUSE, '')!.d.id).toBe('v2')
    for (const id of ['a2', 'b1', 'c1']) expect(await publish(HOUSE, HOUSE.deliveries.find((d) => d.id === id)!, 'Ana', 'It is good')).toBe('blocked')
    expect(await publish(HOUSE, latest(HOUSE)!, 'Ana', 'It is good')).toBe('ok')
  })
  it('the pictures of the project', () => { expect(same((project) => coverName({ kind: 'project', project }))).toBe('project:p:v3f-c1'); same((project) => coverName({ kind: 'clash', project })) })
})

it('only the history shows them: beside the line of their discipline, and never as a version of it', () => { expect(chainsOf(HOUSE)).toEqual(['']); expect(stopsOf(HOUSE, '', SAID).flatMap((s) => (s.kind === 'version' ? [s.d.id] : [])).sort()).toEqual(['v1', 'v2', 'v3']); expect(stopsOf(PLAIN, '', SAID).every((s) => s.kind === 'version' || s.kind === 'decisions')).toBe(true) })
