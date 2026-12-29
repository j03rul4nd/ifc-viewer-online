import { describe, expect, it } from 'vitest'
import { BLOCKS } from './arrange'
import { fieldsOf, putAway } from './fields'
import { KIT, kitFields, kitSteps, KITS, kitWord, takeKit, takenBy, type Picked } from './kits'
import { KIT_KEYS, kitText } from './kit-words'
import { lanesOf, stepsOf } from './steps'
import { joinCells, undoOf, type Cells, type Changes } from './store'

const LANGS = ['en', 'es', 'ca', 'fr', 'de', 'it', 'pt', 'ja', 'zh', 'th']
const put = (c: Cells, x: Changes, at = 1): Cells => joinCells(c, Object.fromEntries(Object.entries(x).map(([k, v]) => [k, [v, at]])))
const all = (kit: (typeof KITS)[number], lang = 'es'): Picked => ({ steps: true, order: true, fields: new Set(kitFields(kit, lang).map((f) => f.id)) })

describe('the six beginnings', () => {
  it.each(KITS)('%s: at most five fields and six steps, every place of ours covered, all in ten languages', (k) => {
    expect(KIT[k].fields.length).toBeLessThanOrEqual(5); expect(KIT[k].steps.length).toBeLessThanOrEqual(6); expect(new Set(KIT[k].steps.map((s) => s[1])).size).toBe(4); expect([...KIT[k].order].sort()).toEqual([...BLOCKS].sort())
    const keys = [...KIT[k].steps.map((s) => s[0]), ...KIT[k].fields.flatMap((f) => [f[1], ...(f[4]?.list ?? [])])]
    for (const x of keys) expect(KIT_KEYS, x).toContain(x)
    for (const l of LANGS) { for (const t of KIT[k].words) expect(kitWord(k, t, l), `${t} ${l}`).not.toBeNull(); const names = kitSteps(k, l).map((s) => s.name); expect(new Set(names).size).toBe(names.length); for (const n of [...names, ...kitFields(k, l).map((f) => f.name)]) expect(n.length).toBeLessThanOrEqual(40) }
  })
  it('every row has its ten', () => { for (const k of KIT_KEYS) for (const l of LANGS) expect(kitText(l, k), `${l} ${k}`).toBeTruthy(); for (const k of KIT_KEYS) expect(kitText('th', k), k).toMatch(/[\u0e00-\u0e7f]/) })
  it('over what somebody changed it writes nothing', () => {
    const c = put(put({}, takeKit({}, 'builder', all('builder'), 'es')), { 'field/kit-cost/name': 'Presupuesto', 'step/builder-1/name': 'Con el industrial' }, 2)
    expect(takeKit(c, 'builder', all('builder'), 'es')).toEqual({})
    const more = put(c, takeKit(c, 'facilities', all('facilities'), 'es'), 3)
    expect(stepsOf(more).steps.map((s) => s.name)).toContain('Con el industrial'); expect(fieldsOf(more).map((f) => f.name)).toContain('Presupuesto'); expect(fieldsOf(more).filter((f) => f.id === 'kit-cost')).toHaveLength(1)
  })
  it('a field that was put away does not come back by itself', () => { const c = put(put({}, takeKit({}, 'builder', all('builder'), 'es')), putAway(kitFields('builder', 'es')[4]!), 2); expect(takenBy(c, 'builder', 'es').fields.has('kit-cost')).toBe(true); expect(takeKit(c, 'builder', all('builder'), 'es')).toEqual({}) })
  it('undone, there is nothing of it', () => { const x = takeKit({}, 'architect', all('architect'), 'de'), c = put(put({}, x), undoOf({}, x), 2); expect(stepsOf(c).from).toBe('ours'); expect(fieldsOf(c)).toEqual([]); expect(lanesOf(stepsOf(c).steps)).toHaveLength(4) })
  it('two people who take the same one have it once', () => { const a = put({}, takeKit({}, 'builder', all('builder'), 'es'), 1), b = put({}, takeKit({}, 'builder', all('builder'), 'es'), 2), j = joinCells(a, b); expect(stepsOf(j).steps).toHaveLength(5); expect(fieldsOf(j)).toHaveLength(5); expect(joinCells(b, a)).toEqual(j) })
})
