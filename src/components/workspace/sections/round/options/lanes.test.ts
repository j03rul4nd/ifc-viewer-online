// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { Project } from '../../../../../lib/workspace/projects/model'
import { HOUSE, SAID } from '../../../../../lib/workspace/round/options-truth'
import { chainsOf, stopsOf } from '../history/timeline-stops'
import { roundT, type Rt } from '../strings'
import { laneOf, lanesOf, wasOption } from './lanes'
import { optionsFromPath, optionsPath } from './path'
import { optionT, type Ot } from './strings'
import { endText, fromText, nameText, stateText } from './words'

const o: Ot = (t, v) => optionT('en', t, v), r: Rt = (t, v) => roundT('en', t, v)
/** What the history of the house says, the newest first. B was put away by choosing C: it goes right under the version that did it. */
const TRUTH = ['option a2 2', 'version v3', 'aside ~oB', 'version v2', 'option c1 1', 'option a1 1', 'version v1']
describe('the options in the history', () => {
  it('each one in its place, the ones put away in one line, and none in the line that counts', () => {
    expect(chainsOf(HOUSE)).toEqual([''])
    const l = stopsOf(HOUSE, '', SAID)
    expect(l.filter((s) => s.kind !== 'decisions').map((s) => (s.kind === 'version' ? `version ${s.d.id}` : s.kind === 'option' ? `option ${s.d.id} ${s.nth}` : s.kind === 'aside' ? `aside ${s.streams.join()}` : ''))).toEqual(TRUTH)
    expect(l.flatMap((s) => (s.kind === 'decisions' ? [`${s.label} ${s.of ?? ''}`] : [])).sort()).toEqual(['A2 ~oA', 'v2 '])
  })
  it('says in words that they do not count, where they come from and how they ended', () => {
    const said = (s: string): string => { const l = laneOf(HOUSE, s); return [nameText(r, HOUSE, s), stateText(o, l), fromText(o, l)].join(' · ') }
    expect(said('~oA')).toBe('Option A «patio» · being studied · made from v1')
    expect(said('~oC')).toBe('Option C «two storeys» · chosen: it is v3 · made from v1')
    expect(endText(o, laneOf(HOUSE, '~oB'), HOUSE, o)).toMatch(/^Put away by Ana on .+: «dear»$/)
    // The reason of the one that was chosen, written in the two: of this one, what is known is which one was taken instead.
    const same = { ...HOUSE, lines: HOUSE.lines!.map((l) => (l.end ? { ...l, end: { ...l.end, why: 'light' } } : l)) }
    expect([endText(o, laneOf(same, '~oB'), same, o), endText(o, laneOf(same, '~oC'), same, o)]).toEqual([expect.stringMatching(/^Put away by Ana on .+: Option C was chosen\.$/), expect.stringMatching(/«light»$/)])
    expect(wasOption(HOUSE, HOUSE.deliveries.find((d) => d.id === 'v3')!)).toBe('~oC'); expect(wasOption(HOUSE, HOUSE.deliveries[0])).toBe('')
  })
  it('the version it was made from was deleted, or was never known: it is said, and never made up', () => {
    const gone = { ...HOUSE, deliveries: HOUSE.deliveries.filter((d) => d.id !== 'v1') }, never: Project = { ...HOUSE, lines: undefined }
    expect(fromText(o, laneOf(gone, '~oA'))).toBe('made from a version that is not here any more')
    expect([fromText(o, laneOf(never, '~oA')), stateText(o, laneOf(never, '~oA'))]).toEqual(['it is not known which version it was made from', 'being studied'])
    // Nobody looked at its elements: it is only said when it came.
    const came: Project = { ...HOUSE, lines: HOUSE.lines!.map(({ told: _, ...l }) => l) }
    expect([fromText(o, laneOf(came, '~oA')), fromText(o, laneOf({ ...gone, lines: came.lines }, '~oA'))]).toEqual(['it came when v1 was the current one', 'it is not known which version it was made from'])
    // The option that was chosen lost its versions: the version still knows what it was.
    expect(wasOption({ ...HOUSE, deliveries: HOUSE.deliveries.filter((d) => d.id !== 'c1') }, HOUSE.deliveries.find((d) => d.id === 'v3')!)).toBe('~oC')
    expect(lanesOf({ ...HOUSE, deliveries: HOUSE.deliveries.filter((d) => d.id !== 'c1') }, '').map((l) => l.tag)).toEqual(['A', 'B'])
  })
  it('its address goes and comes, whatever the discipline is called', () => {
    for (const s of ['', 'S', 'S~p2', 'Año/2 ·']) expect(optionsFromPath(`/workspace/${optionsPath('p1', s)}`)).toEqual({ projectId: 'p1', stream: s })
    for (const x of ['/workspace/projects/p1', '/workspace/projects/p1/options', '/workspace/projects/p1/options/%E0%A4%A']) expect(optionsFromPath(x)).toBeNull()
  })
})
