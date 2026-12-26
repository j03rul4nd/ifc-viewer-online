// What travels in the link of the rules: all that is asked for, and nothing else.
// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { Blob } from 'node:buffer'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { DEFAULT_RULES, VALIDATION_PROFILES, type RulesConfig } from '../../../types'
import { rulesOf } from '../projects/check'
import type { Project, ProjectCheck } from '../projects/model'
import { deflate, MAX_PACKED } from './link'
import { unpack } from './link-open'
import { rulesLink } from './rules-link'
import { openRules, openRulesText, readRules, RULES_KIND, rulesOn } from './rules-open'

// The one of jsdom cannot be read as a stream.
vi.stubGlobal('Blob', Blob)
const IDS = readFileSync(join(process.env.R ?? process.cwd(), 'public/samples/ids/subcontractor-delivery-baseline.ids'), 'utf8')
const project = (check: ProjectCheck, o: Partial<Project> = {}): Project => ({ id: 'p1', name: 'Structure BCN', client: 'SECRET client', discipline: 'EST', check, minScore: null, created: '2026-12-01', updated: '2026-12-01', deliveries: [], ...o })
const make = (p: Project) => rulesLink(p, { name: 'Revisión', day: '2026-12-24' })
const packed = async (p: Project): Promise<string> => { const l = await make(p); if (!('packed' in l)) throw new Error('no link'); return l.packed }
/** What a rule does is decided by the ones that are on, and by what they take. */
const live = (r: RulesConfig): object => Object.fromEntries(Object.entries(r).filter(([, v]) => v !== false && v !== undefined && !(typeof v === 'object' && !Object.keys(v as object).length)))

describe('the link of the rules', () => {
  it('carries the rules of every profile of ours, one by one', async () => {
    for (const { id, rules } of VALIDATION_PROFILES) {
      const o = await openRules(await packed(project({ kind: 'profile', id }, { minScore: 80 })))
      if (!o.ok) throw new Error(o.why)
      expect(live(o.rules.rules)).toEqual(live(rules))
      expect(o.rules).toMatchObject({ project: 'Structure BCN', discipline: 'EST', name: 'Revisión', date: '2026-12-24', min: 80, profile: id })
    }
  })
  it('of a profile that is not there any more, the ones the project runs', async () => {
    const o = await openRules(await packed(project({ kind: 'profile', id: 'gone' })))
    expect(o.ok && live(o.rules.rules)).toEqual(live(DEFAULT_RULES)); expect(rulesOf({ kind: 'profile', id: 'gone' })).toBe(DEFAULT_RULES)
    expect(o.ok && o.rules.min).toBeUndefined()
  })
  it('an IDS goes whole, and says how many things it asks for', async () => {
    const l = await make(project({ kind: 'ids', name: 'EIR.ids', xml: IDS }))
    expect(l).toMatchObject({ n: IDS.match(/<specification /g)!.length, theirs: true, name: 'Revisión' })
    const o = await openRules((l as { packed: string }).packed)
    expect(o.ok && o.rules.ids).toBe(IDS)
  })
  it('one that does not fit goes in a file, and says the same', async () => {
    let xml = IDS
    for (let k = 0; xml.length < 200_000; k++) xml = xml.replace('</specifications>', `<specification name="${crypto.randomUUID()} ${k}" ifcVersion="IFC4"><applicability minOccurs="0" maxOccurs="unbounded"><entity><name><simpleValue>IFCWALL</simpleValue></name></entity></applicability><requirements><attribute cardinality="required"><name><simpleValue>Name</simpleValue></name></attribute></requirements></specification></specifications>`)
    const l = await make(project({ kind: 'ids', name: 'EIR.ids', xml }, { name: 'A/B: "x"' }))
    if (!('file' in l)) throw new Error('it fitted')
    expect(l.file.name).toBe('A-B- -x-.ifcrules.json')
    const o = openRulesText(`\ufeff${l.file.text}`)
    expect(o.ok && [o.rules.ids === xml, o.rules.project]).toEqual([true, 'A/B: "x"'])
    // And nothing under the limit goes in a file.
    expect((await packed(project({ kind: 'ids', name: 'x', xml: IDS }))).length).toBeLessThanOrEqual(MAX_PACKED)
  })
  it('an IDS that cannot be read is not handed out', async () => { for (const xml of ['<nope', '<ids/>']) expect(await make(project({ kind: 'ids', name: 'x', xml }))).toEqual({ nothing: 'unreadable' }) })
  it('has no people, files, results or decisions in it', async () => {
    const p = project({ kind: 'profile', id: 'quality' }, { onDelivery: { open: 'all', assignee: 'SECRET Marta', days: 3, sync: true }, deliveries: [{ fileName: 'SECRET.ifc', note: 'SECRET' } as never] })
    const v = await unpack(await packed(p))
    expect(JSON.stringify(v)).not.toMatch(/SECRET/)
    expect(Object.keys(v as object).sort()).toEqual(['date', 'discipline', 'kind', 'name', 'on', 'profile', 'project', 'v', ...('more' in (v as object) ? ['more'] : [])].sort())
  })
})

describe('opening one that came from anywhere', () => {
  const good = { kind: RULES_KIND, v: 1, project: 'P', name: 'N', date: '2026-12-24', on: ['EMPTY_NAME'] }
  const why = (o: object): string => { const r = readRules({ ...good, ...o }); return r.ok ? 'ok' : r.why }
  it('says that it is newer instead of checking with something else', () => {
    expect(why({})).toBe('ok')
    expect(why({ v: 2, on: 'whatever' })).toBe('newer')
    // The same version with something this page does not know, or cannot read.
    for (const more of [{ somethingElse: 1 }, { lodLevel: 999 }, { constructor: 'x' }, { thresholds: { proxyOverusePct: 'x' } }, { severityOverrides: { RULE_EMPTY_NAME: 'fatal' } }, [], 'x']) expect(why({ more })).toBe('newer')
  })
  it('takes nothing half read', () => {
    for (const o of [{ kind: 'x' }, { v: 0 }, { v: '1' }, { project: 3 }, { date: '2026-13-45' }, { date: '' }, { on: [] }, { on: ['x y'] }, { on: ['A', 1] }, { min: 400 }, { min: '80' }, { ids: 7 }, { ids: ' ' }]) expect(why(o), JSON.stringify(o)).toBe('damaged')
    for (const x of [null, 1, 'x', [], undefined]) expect(readRules(x)).toEqual({ ok: false, why: 'damaged' })
  })
  it('a cut or changed link is damaged, wherever it is cut', async () => {
    const p = await packed(project({ kind: 'profile', id: 'quality' }))
    for (const x of [p.slice(0, -1), p.slice(0, -8), p.slice(0, 60), p.slice(5), `${p.slice(0, 100)}${p[100] === 'A' ? 'B' : 'A'}${p.slice(101)}`, '', '%%%', 'x'.repeat(40_000)]) expect(await openRules(x)).toEqual({ ok: false, why: 'damaged' })
    // The list of a person is not the rules of a project.
    expect(await openRules(await deflate(JSON.stringify({ v: 1, project: 'P', items: [] })))).toEqual({ ok: false, why: 'damaged' })
    expect(openRulesText('{"a":')).toEqual({ ok: false, why: 'damaged' })
  })
  it('its texts are cut to length and cannot turn the line around', () => {
    const r = readRules({ ...good, project: `a\u202e${'b'.repeat(500)}` })
    expect(r.ok && [r.rules.project.length, r.rules.project.includes('\u202e')]).toEqual([120, false])
  })
  it('counts only the rules that are on', () => { expect(rulesOn(DEFAULT_RULES)).toBe(Object.values(DEFAULT_RULES).filter((v) => v === true).length) })
})
