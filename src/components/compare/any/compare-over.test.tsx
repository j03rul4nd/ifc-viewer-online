// One screen for every comparison: what the page of the project had is in it too,
// and its address opens it. The 3D is a stand-in that says what it was asked.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { strFromU8, unzipSync } from 'fflate'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { ModelSnapshot, SnapElement } from '../../../lib/compare/types'
import type { Version } from '../../../lib/compare/any/version'
import type { Delivery, Project } from '../../../lib/workspace/projects/model'
import type { Round, RoundItem } from '../../../lib/workspace/round/types'

const { asked, PROJECT, ROUNDS } = vi.hoisted(() => ({ asked: [] as Array<{ scene: { plain?: boolean }; side: string; at: { now: string[]; before: string[]; group: string } | null }>, PROJECT: {} as Record<string, unknown>, ROUNDS: new Map<string, unknown>() }))
vi.mock('../../../lib/compare/any/stage', async (real) => ({ ...await real<object>(), CompareStage: class {
  async mount(): Promise<void> { /* no 3D */ } async load(k: string): Promise<string> { return k } picture(): null { return null } viewer(): null { return null } modelOf(k: string): string { return k }
  async show(scene: { plain?: boolean }, side: string, at: never): Promise<void> { asked.push({ scene, side, at }) } async go(): Promise<boolean> { return true } canSee(): boolean { return true } dispose(): void { /* nothing */ }
} }))
vi.mock('../../../lib/workspace/together-url', async (real) => ({ ...await real<object>(), hasProjects: () => true }))
vi.mock('../../../lib/workspace/projects/store', async (real) => ({ ...await real<object>(), useProjects: () => [PROJECT], loadProjects: () => [PROJECT] }))
vi.mock('../../../lib/workspace/round/store', async (real) => ({ ...await real<object>(), useRound: (id: string | null) => (id && ROUNDS.get(id)) || null, getRound: async (id: string) => ROUNDS.get(id) ?? null, getSnapshot: async () => null }))
vi.mock('../../../lib/compare/any/version', async (real) => ({ ...await real<object>(), ofDelivery: (p: Project, d: Delivery) => version(p.deliveries.indexOf(d)) }))

const id = (n: number | string): string => String(n).padStart(22, '0'), LABELS = ['v1', 'v2', 'v3']
const el = (n: number, x = n, name = `W ${n}`): SnapElement => ({ expressId: n, globalId: id(n), ifcClass: 'IFCWALL', name, storey: 'P1', attributes: {}, psets: {}, geo: { h: `${n}${x}`, c: [x, 0, 0], s: [4, 0.2, 3], v: 2.4, m: [x * 5, 0, 0] } } as unknown as SnapElement)
const same = Array.from({ length: 12 }, (_, i) => el(i + 1))
const MODELS: SnapElement[][] = [[...same, el(20), el(21, 21, 'Tabique:1'), el(22, 22, 'Tabique:2'), el(23, 23, 'Tabique:3')], [...same, el(20, 20.2)], [...same, el(20, 20.4)]]
const snap = (i: number): ModelSnapshot => ({ id: `s${i}`, fileName: `${LABELS[i]}.ifc`, schema: 'IFC4', projectGid: 'g', capturedAt: 0, sourceBytes: 1, geometry: true, unreadable: 0, elements: MODELS[i], unit: 1 }) as unknown as ModelSnapshot
function version(i: number): Version {
  const text = `ISO-10303-21;\nHEADER;\nENDSEC;\nDATA;\n${MODELS[i].map((e) => `#${e.expressId}=IFCWALL('${e.globalId}',#2,'${e.name}',$,$,#5,#6,$);`).join('\n')}\nENDSEC;\nEND-ISO-10303-21;`
  return { key: `sha:${i}`, name: LABELS[i], fileName: `${LABELS[i]}.ifc`, size: 10, project: 'Casa', discipline: 'Architecture', at: `2026-0${i + 1}-01T10:00:00Z`, of: { projectId: 'p', deliveryId: `d${i}`, stream: '', n: i }, bytes: async () => new TextEncoder().encode(text), fragments: async () => new Uint8Array(4), snapshot: async () => snap(i) }
}
Object.assign(PROJECT, { id: 'p', name: 'Casa', check: { kind: 'profile', id: 'quality' }, deliveries: LABELS.map((label, i) => ({ id: `d${i}`, label, at: `2026-0${i + 1}-01T10:00:00Z`, fileName: `${label}.ifc`, sha256: String(i), size: 10 })) })

let box: HTMLDivElement, root: Root
const settle = (ms = 30): Promise<void> => act(async () => { await new Promise((r) => { setTimeout(r, ms) }) })
const until = async (f: () => unknown): Promise<void> => { for (const end = Date.now() + 40_000; !f() && Date.now() < end;) await settle(); expect(f()).toBeTruthy() }
const q = <T extends HTMLElement = HTMLElement>(x: string): T | null => document.querySelector<T>(x), press = (x: HTMLElement | null): void => act(() => x!.click()), last = () => asked[asked.length - 1]
const { closeCompare, useCompareAny } = await import('../../../lib/compare/any/open'), { CompareHost } = await import('./CompareHost'), { default: ComparePage } = await import('../../workspace/sections/round/history/ComparePage')
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  asked.length = 0; ROUNDS.clear(); sessionStorage.setItem('ifc:round', '1')
  box = document.createElement('div'); box.id = 'workspace-main'; document.body.append(box); root = createRoot(box)
})
afterEach(() => { act(() => root.unmount()); act(() => closeCompare()); box.remove() })
const open = (from: number, to: number): void => { history.pushState(null, '', `/workspace/round/p/compare?from=d${from}&to=d${to}`); act(() => root.render(<><ComparePage project={PROJECT as unknown as Project} /><CompareHost /></>)) }

it('the address of two versions opens the comparison of always, the older first, and leaving it goes to the project', async () => {
  open(2, 0); await until(() => q('[data-testid="compare-over-title"], #compare-over-title')?.textContent === '4 changes')
  expect(q('[data-testid="compare-over"] header p')!.textContent).toBe('v1 → v3'); expect(q('[data-testid="compare-download"]')).toBeTruthy()
  press(q('[data-testid="compare-back"]')); await settle()
  expect([useCompareAny.getState().shown, location.pathname]).toEqual([null, '/workspace/projects/p'])
})
it('what is chosen in it that leads to another page is not brought back to the project', async () => {
  open(0, 1); await until(() => q('[data-testid="compare-back"]'))
  act(() => { history.pushState(null, '', '/workspace/issues/4'); dispatchEvent(new PopStateEvent('popstate')) }); await settle()
  expect([useCompareAny.getState().shown, location.pathname]).toEqual([null, '/workspace/issues/4'])
})
it('those that read the same are one row, all of them in the 3D, and each one can be seen alone', async () => {
  open(0, 1); await until(() => q('[data-testid="compare-alike"]')); await until(() => asked.length)
  expect(q('[data-testid="compare-alike"]')!.textContent).toBe('×3'); press(q('[data-testid="compare-alike"]')!.closest('button')); await settle()
  expect(last().at).toMatchObject({ before: [21, 22, 23].map(id), now: [], group: 'removed' }); expect(last().side).toBe('before')
  const under = [...document.querySelectorAll<HTMLElement>('[data-kind="removed"] li button')]; expect(under).toHaveLength(4)
  press(under[2]); await settle(); expect(last().at!.before).toEqual([id(22)]); expect(document.querySelectorAll('[data-kind="removed"] li')).toHaveLength(4)
  await until(() => q('[data-testid="story-open"]'))
})
it('the issues are taken away in the BCF that is chosen, and each one names its piece', async () => {
  const saved: Blob[] = [], was = URL.createObjectURL; URL.createObjectURL = (b) => { saved.push(b as Blob); return 'blob:x' }; URL.revokeObjectURL ??= () => undefined
  try {
    open(0, 1); await until(() => q('[data-kind]')); press(q('[data-testid="compare-download"]')); await until(() => q('[data-testid="compare-bcf-version"]'))
    expect(q<HTMLInputElement>('input[value="2.1"]')!.checked).toBe(true); press(q('[data-testid="compare-save-bcf"]')); await until(() => saved.length)
    const files = unzipSync(new Uint8Array(await saved[0].arrayBuffer())), read = Object.entries(files).map(([k, v]) => [k, strFromU8(v)]), titles = read.filter(([k]) => k.endsWith('markup.bcf')).map(([, x]) => /<Title>([^<]*)/.exec(x)![1]).sort()
    expect(read.find(([k]) => k === 'bcf.version')![1]).toContain('VersionId="2.1"')
    expect(titles.map((t) => t.split(' · ')[0])).toEqual(['Tabique:1', 'Tabique:2', 'Tabique:3', 'W 20']); expect(titles.every((t) => t.split(' · ')[1])).toBe(true)
  } finally { URL.createObjectURL = was }
})
it('the problems of the version are there, in their own colour and without the changes', async () => {
  const item: RoundItem = { id: 'i', state: 'new', rule: 'RULE_EMPTY_NAME', severity: 'error', el: { g: id(3), n: 'W 3', c: 'IFCWALL' }, m: 'x' } as unknown as RoundItem
  ROUNDS.set('d1', { v: 1, id: 'd1', projectId: 'p', fromId: 'd0', stream: '', at: '', items: [item], counts: { new: 1, same: 0, fixed: 0, gone: 0, unknown: 0 }, proposals: [], quantities: null, timings: { total: 0 }, model: { failure: null, changes: [], byKind: {}, elements: { before: 1, after: 1 }, overlap: 1, guidRegenerated: false, originShift: null, notCompared: { noIdentity: 0, unreadable: 0, noGeometry: 0, meshOnly: 0 } } } as unknown as Round)
  open(0, 1); await until(() => q('[data-testid="compare-view-problems"]')); press(q('[data-testid="compare-view-problems"]')); await until(() => q('[data-testid="compare-problems"] [data-row]'))
  press(q('[data-testid="compare-problems"] [data-row]')); await settle()
  expect(last().at).toEqual({ now: [id(3)], before: [id(3)], group: 'fails' }); expect(last().scene.plain).toBe(true)
  press(q('[data-testid="compare-view-changes"]')); await settle(); expect(last()).toMatchObject({ at: null, scene: { plain: false } })
})
