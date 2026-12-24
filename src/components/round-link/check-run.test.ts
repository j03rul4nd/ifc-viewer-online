// @vitest-environment node
// What the page says of a file is what the project says of the same file: the
// real engines, the way in of the project on one side and the link on the other.
// REAL_IFC=/a.ifc,/b.ifc adds files of this computer, that never enter the repository.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { houseIfc } from '../../lib/workspace/example/house'
import { failing, verdict, type ProjectCheck } from '../../lib/workspace/projects/model'
import { rulesLink } from '../../lib/workspace/round-send/rules-link'
import { openRules, openRulesText, type RulesSheet } from '../../lib/workspace/round-send/rules-open'
import { clearDbs, engines, installBrowser, storage } from '../../lib/workspace/round/test-kit'

type Mods = typeof import('../../lib/workspace/round/prepare') & typeof import('../../lib/workspace/projects/store') & typeof import('./check-run')
let m: Mods, turn = 0, validator: unknown
/** The worker of the requirements checks once and is thrown away: here it is a module, so a new one each time. */
async function fresh(): Promise<void> {
  const ids = `../../workers/ids.worker.ts?${++turn}`, g = globalThis as { onmessage?: unknown }
  await installBrowser({ validator: async () => { if (validator) g.onmessage = validator; else { await import('../../workers/validator.worker'); validator = g.onmessage } }, ids: () => import(/* @vite-ignore */ ids) })
}
beforeAll(async () => {
  // The default of Node.
  ;(await import('web-ifc')).IfcAPI.prototype.SetWasmPath = () => undefined
  await fresh()
  const jsdom = 'jsdom', { JSDOM } = (await import(/* @vite-ignore */ jsdom)) as { JSDOM: new () => { window: { DOMParser: unknown } } }
  vi.stubGlobal('DOMParser', new JSDOM().window.DOMParser)
  m = { ...await import('../../lib/workspace/round/prepare'), ...await import('../../lib/workspace/projects/store'), ...await import('./check-run') } as Mods
}, 60_000)
beforeEach(() => { clearDbs(); storage.clear(); m.changeProjects(() => []); storage.clear(); engines.edit = null })

const ROOT = process.env.R ?? process.cwd(), at = (f: string): string => join(ROOT, f), text = (f: string): string => readFileSync(at(f), 'utf8')
const file = (b: string | Buffer, name = 'casa.ifc'): File => new File([typeof b === 'string' ? Buffer.from(b, 'latin1') : new Uint8Array(b)], name)
const spec = (name: string, cls: string, attribute = 'Name', o: { version?: string; min?: number; pattern?: string } = {}): string => `<specification name="${name}" ifcVersion="${o.version ?? 'IFC2X3 IFC4 IFC4X3_ADD2'}"><applicability minOccurs="${o.min ?? 0}" maxOccurs="unbounded"><entity><name><simpleValue>${cls}</simpleValue></name></entity></applicability><requirements><attribute cardinality="required"><name><simpleValue>${attribute}</simpleValue></name>${o.pattern ? `<value><xs:restriction base="xs:string"><xs:pattern value="${o.pattern}"/></xs:restriction></value>` : ''}</attribute></requirements></specification>`
const ids = (...specs: string[]): string => `<?xml version="1.0"?><ids xmlns="http://standards.buildingsmart.org/IDS" xmlns:xs="http://www.w3.org/2001/XMLSchema"><info><title>EIR</title></info><specifications>${specs.join('')}</specifications></ids>`
const BASE = text('public/samples/ids/subcontractor-delivery-baseline.ids')

async function sheetOf(check: ProjectCheck, minScore: number | null): Promise<RulesSheet> {
  const l = await rulesLink({ name: 'Casa', check, minScore, discipline: '' }, { name: 'Q', day: '2026-12-24' })
  const o = 'packed' in l ? await openRules(l.packed) : 'file' in l ? openRulesText(l.file.text) : null
  if (!o?.ok) throw new Error('it does not open')
  return o.rules
}
const page = async (f: File, check: ProjectCheck, min: number | null = null) => { if (check.kind === 'ids') await fresh(); return m.runCheck(f, await sheetOf(check, min), { lang: 'es' }) }
async function project(f: File, check: ProjectCheck, minScore: number | null) {
  if (check.kind === 'ids') await fresh()
  const r = await m.prepareRound({ opened: await m.openFile(f), to: { newProject: { name: 'Casa', check, minScore } }, by: 'me', droppedAt: Date.now() })
  if (!r.ok) throw new Error(r.why)
  return { p: m.loadProjects().find((p) => p.id === r.projectId)!, d: r.delivery }
}

const FILES: Array<[string, () => File]> = [
  ['the house', () => file(houseIfc(1))], ['the house, second version', () => file(houseIfc(2))],
  ...['field-a', 'hole'].map((n): [string, () => File] => [n, () => file(readFileSync(at(`tests/fixtures/round-truth/${n}.ifc`)))]),
  ...(process.env.REAL_IFC ?? '').split(',').filter(Boolean).map((p): [string, () => File] => [basename(p), () => file(readFileSync(p), basename(p))]),
]
const CHECKS: Array<[string, ProjectCheck, number | null]> = [
  ['quality', { kind: 'profile', id: 'quality' }, null], ['quality, all of it', { kind: 'profile', id: 'quality' }, 100], ['basic', { kind: 'profile', id: 'basic' }, 1], ['one that is gone', { kind: 'profile', id: 'gone' }, 50],
  ['the IDS', { kind: 'ids', name: 'EIR', xml: BASE }, null], ['the IDS and a minimum', { kind: 'ids', name: 'EIR', xml: BASE }, 90],
]

describe('the page and the project say the same', () => {
  for (const [name, make] of FILES) for (const [what, check, min] of CHECKS) it(`${name}, with ${what}`, async () => {
    const { p, d } = await project(make(), check, min), c = await page(make(), check, min), fails = failing(d), word = verdict(p, d)
    expect({ score: c.score, total: c.total, ids: c.ids }).toEqual({ score: d.score, total: d.total, ids: d.ids ? { failed: d.ids.failed, idle: d.ids.total - d.ids.failed - d.ids.passed, total: d.ids.total } : undefined })
    expect(c.sheet.items).toHaveLength(fails.length)
    expect([...c.times].map((n) => Math.max(1, n)).sort()).toEqual(fails.map(([, n]) => n).sort())
    // Never yes where the project does not say it.
    expect(['meets', 'unsure'].includes(c.says)).toBe(word === 'meets'); expect(c.says === 'below').toBe(word === 'below')
    expect(c.sheet.items.some((i) => i.fixed || i.gone)).toBe(false)
    if (c.says === 'below') expect(c.main + c.more).toBeGreaterThan(0)
  }, 240_000)
})

describe('it only says yes when all of it was looked at', () => {
  const good = (): File => file(houseIfc(1)), QUALITY: ProjectCheck = { kind: 'profile', id: 'quality' }, asks = (...s: string[]): ProjectCheck => ({ kind: 'ids', name: 'EIR', xml: ids(...s) })
  it('a requirement that is met passes, and what comes up besides does not stop it', async () => {
    const c = await page(good(), asks(spec('Walls have an identifier', 'IFCWALL', 'GlobalId')))
    expect([c.says, c.main, c.ids]).toEqual(['meets', 0, { failed: 0, idle: 0, total: 1 }]); expect(c.sheet.items.length).toBeGreaterThan(0)
  })
  it('a requirement with a pattern that cannot be followed is not a yes', async () => {
    const odd = await page(good(), asks(spec('Odd', 'IFCSUBWAYTRAIN', 'Name', { pattern: '[A-Z-[AEIOU]]+' })))
    expect([odd.says, odd.blind.asks]).toEqual(['unsure', ['Odd']])
  })
  it('elements that must be there and are not: it says that, and not a number', async () => {
    const c = await page(good(), asks(spec('There is a lift', 'IFCTRANSPORTELEMENT', 'Name', { min: 1 })))
    expect([c.says, c.times[0], c.main, c.sheet.items[0].title, c.sheet.items[0].els]).toEqual(['below', 0, 1, 'There is a lift', []])
  })
  it('an IDS nobody can read: the rest is checked and the answer is not yes', async () => {
    const r = await sheetOf(QUALITY, 1), c = await m.runCheck(good(), { ...r, name: 'EIR', ids: '<ids><broken' }, { lang: 'es' })
    expect([c.says, c.blind.ids]).toEqual(['unsure', 'EIR'])
  })
  it('a rule that did not run is not a yes', async () => {
    engines.edit = (x) => { const p = x as { type: string; ruleId?: string }; return p.type === 'partial' && p.ruleId === 'RULE_EMPTY_NAME' ? { ...p, issues: [], status: 'failed', error: 'boom' } : x }
    const c = await page(good(), QUALITY, 1)
    expect(c.says).toBe('unsure'); expect(c.blind.rules).toHaveLength(1); expect(c.blind.rules[0]).not.toMatch(/^RULE_/)
  })
  it('a rule of the link that this page does not have is not a yes', async () => {
    const r = await sheetOf(QUALITY, 1), c = await m.runCheck(good(), { ...r, rules: { ...r.rules, RULE_OF_TOMORROW: true } as never }, { lang: 'es' })
    expect(c.says).toBe('unsure'); expect(c.blind.rules).toHaveLength(1)
  })
  it('without a minimum it is neither yes nor no while something comes up', async () => { expect((await page(file(readFileSync(at('tests/fixtures/round-truth/field-a.ifc'))), QUALITY)).says).toBe('found') })
})

describe('a file that is not one', () => {
  const why = async (f: File): Promise<string> => { try { await page(f, { kind: 'profile', id: 'quality' }); return 'no' } catch (e) { return e instanceof m.CheckError ? e.why : String(e) } }
  it('says which of the things it is', async () => {
    const whole = Buffer.from(houseIfc(1), 'latin1')
    expect(await why(file('PK\u0003\u0004'))).toBe('not-ifc')
    expect(await why(file(''))).toBe('not-ifc')
    expect(await why(file(whole.subarray(0, whole.length - 400)))).toBe('cut')
    expect(await why(Object.assign(file(whole), { arrayBuffer: () => Promise.reject(new DOMException('gone', 'NotReadableError')) }))).toBe('unread')
    expect(await why(Object.assign(file(whole), { arrayBuffer: () => Promise.reject(new RangeError('Array buffer allocation failed')) }))).toBe('too-big')
  })
  it('stopped, it says nothing', async () => {
    const stop = new AbortController(), r = m.runCheck(file(houseIfc(1)), await sheetOf({ kind: 'profile', id: 'quality' }, 1), { lang: 'es', signal: stop.signal, onStep: (s) => { if (s === 'rules') stop.abort() } })
    await expect(r).rejects.toMatchObject({ name: 'AbortError' })
  })
})
