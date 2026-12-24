// @vitest-environment node
// A decision through a chain of versions, with the real engines: the ids are made
// again, a version cannot be compared, a round is lost. What it must never do:
// ask again for what was accepted and is the same, or take for accepted what
// nobody can say is the same.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { clearDbs, engines, installBrowser, storage } from '../round/test-kit'
import type { Round, RoundItem } from '../round/types'
import type { Decision } from './types'

vi.mock('web-ifc', async (orig) => {
  const m = await orig<typeof import('web-ifc')>()
  class IfcAPI extends m.IfcAPI { SetWasmPath(): void { /* Node default */ } }
  return { ...m, IfcAPI }
})

type Mods = typeof import('./log') & typeof import('./open') & typeof import('./review') & typeof import('./print') & typeof import('../round/prepare') & typeof import('../round/store') & typeof import('../projects/store')
let m: Mods
beforeAll(async () => {
  await installBrowser({ validator: () => import('../../../workers/validator.worker'), ids: () => import('../../../workers/ids.worker') })
  m = { ...await import('./log'), ...await import('./open'), ...await import('./review'), ...await import('./print'), ...await import('../round/prepare'), ...await import('../round/store'), ...await import('../projects/store') }
}, 60_000)
beforeEach(() => { clearDbs(); storage.clear(); m.changeProjects(() => []); storage.clear(); engines.fail = {} })

const RULE = 'RULE_EMPTY_NAME', WALL = '3CRjRC0nPVKgXvAR3Evmu0'
const base = readFileSync(join(process.cwd(), 'tests/fixtures/revision/F2/a.ifc'), 'latin1')
const noName = (t: string): string => t.replace(new RegExp(`('${WALL}'\\s*,[^,]*,\\s*)'(?:[^']|'')*'`), '$1$')
/** Every id made again, the same way for the same `tag`. */
const newIds = (t: string, tag: string): string => { let n = 0; return t.replace(/(=\s*IFC(?!PROJECT\()\w+\s*\(\s*')[0-9A-Za-z_$]{22}(')/g, (_, a: string, c: string) => `${a}1Zz${tag}${String(n++).padStart(18, '0')}${c}`) }
let pad = 0
/** Another file with the same model in it. */
const again = (t: string): string => t + '\n'.repeat(++pad)
const V1 = noName(base)

interface Version { projectId: string; id: string; round: Round }
async function drop(t: string, projectId?: string): Promise<Version> {
  const opened = await m.openFile(new File([Buffer.from(again(t), 'latin1')], `hall_v${pad}.ifc`))
  const r = await m.prepareRound({ opened, to: projectId ? { projectId, stream: '' } : { newProject: { name: 'Hall', check: { kind: 'profile' as const, id: 'quality' } } }, by: 'me', droppedAt: Date.now() })
  if (!r.ok) throw new Error(r.why)
  return { projectId: r.round.projectId, id: r.delivery.id, round: r.round }
}
const nameless = (r: Round): RoundItem[] => r.items.filter((i) => i.rule === RULE && i.state !== 'fixed' && i.state !== 'gone' && !i.old)
const accept = async (v: Version): Promise<Decision> => (await m.decide([{ projectId: v.projectId, stream: '', deliveryId: v.id, label: 'v', by: 'Ana', what: 'accept', why: 'The client wants it so', prints: m.printsOf(nameless(v.round)) }]))![0]
/** What the wall is in a version, as the screen would ask it. */
async function wall(v: Version): Promise<{ state: string; why?: string; listed: boolean }> {
  const o = await m.openReview(v.projectId, v.id, '2026-12-24')
  if (!o.ok) throw new Error(o.why)
  const l = nameless(o.input.round)
  expect(l).toHaveLength(1)
  const s = m.standing(m.printsOf(l)[0], o.input.decisions, o.input.ctx!)
  return { state: s.state, ...(s.why ? { why: s.why } : {}), listed: m.reviewOf(o.input).some((x) => x.id === `rule:${RULE}`) }
}
const OK = { state: 'accepted', listed: false }

describe('four versions, and the ids made again once', () => {
  it('accepted in the first, it is accepted in every one after', async () => {
    const v1 = await drop(V1), id = v1.projectId
    await accept(v1)
    const v2 = await drop(newIds(V1, 'a'), id), v3 = await drop(newIds(V1, 'a'), id), v4 = await drop(newIds(V1, 'a'), id)
    expect(nameless(v2.round)[0].el!.g).not.toBe(WALL)
    for (const v of [v2, v3, v4]) { expect(v.round.renamed?.[WALL]).toBe(nameless(v.round)[0].el!.g); expect(await wall(v)).toEqual(OK) }
  })
  it('made again in every version', async () => {
    const v1 = await drop(V1), id = v1.projectId
    await accept(v1)
    let last = v1
    for (const tag of ['a', 'b', 'c']) last = await drop(newIds(V1, tag), id)
    expect(await wall(last)).toEqual(OK)
  })
  it('one that nobody decided about is asked about: it is not the chain that says "accepted"', async () => {
    const v1 = await drop(V1), v2 = await drop(newIds(V1, 'a'), v1.projectId)
    expect(await wall(v2)).toMatchObject({ state: 'open', listed: true })
  })
  it('solved in one version and back the same in the next: still accepted', async () => {
    const v1 = await drop(V1), id = v1.projectId
    await accept(v1)
    const v2 = await drop(newIds(base, 'a'), id), v3 = await drop(newIds(V1, 'a'), id)
    expect(nameless(v2.round)).toEqual([])
    expect(await wall(v3)).toEqual(OK)
  })
})

describe('when the way is broken it is not accepted, and it says why', () => {
  it('a version in the middle that could not be read', async () => {
    const v1 = await drop(V1), id = v1.projectId
    await accept(v1)
    engines.fail = { snapshot: 'broken' }
    await drop(newIds(V1, 'a'), id)
    engines.fail = {}
    const v3 = await drop(newIds(V1, 'b'), id), w = await wall(v3)
    expect([w, v3.round.model.failure]).toEqual([{ state: 'open', why: 'no-snapshot', listed: true }, null])
  })
  it('the round in the middle was lost, and the ids changed in it', async () => {
    const v1 = await drop(V1), id = v1.projectId
    await accept(v1)
    const v2 = await drop(newIds(V1, 'a'), id)
    expect(await wall(v2)).toEqual(OK)
    await m.forgetRound(v2.id)
    const v3 = await drop(newIds(V1, 'a'), id), w = await wall(v3)
    expect([w.state, w.listed, !!w.why, v3.round.lost]).toEqual(['open', true, true, { [WALL]: expect.any(String) }])
  })
  it('the same id in the file is the same element, whatever is missing in the middle', async () => {
    const v1 = await drop(V1), id = v1.projectId
    await accept(v1)
    const v2 = await drop(V1, id)
    await m.forgetRound(v2.id)
    expect(await wall(await drop(V1, id))).toEqual(OK)
  })
})

it('decided in the version before when this one was already there: one step is enough', async () => {
  const v1 = await drop(V1), v2 = await drop(newIds(V1, 'a'), v1.projectId)
  await accept(v1)
  expect(await wall(v2)).toEqual(OK)
})

it('the version it was decided in is deleted: what was decided stays', async () => {
  const v1 = await drop(V1), id = v1.projectId, d = await accept(v1), v2 = await drop(newIds(V1, 'a'), id), v3 = await drop(newIds(V1, 'a'), id)
  m.changeProjects((l) => l.map((p) => ({ ...p, deliveries: p.deliveries.filter((x) => x.id !== v1.id) })))
  await m.dropRounds([v1.id])
  expect(await m.decisionsOf(id)).toEqual([d])
  for (const v of [v2, v3]) expect((await wall(v)).state).toBe('accepted')
})

it('following 5,000 elements in a model of 20,000 does not make the round slow', async () => {
  const { buildRound } = await import('../round/compute'), { snapshotOf } = await import('../round/test-kit'), { createProject } = await import('../projects/model')
  const snap = await snapshotOf(Uint8Array.from(Buffer.from(base, 'latin1'))), wall1 = snap.elements.find((e) => e.globalId === WALL)!
  const id = (tag: string, k: number): string => `${tag}${String(k).padStart(21, '0')}`
  const of = (tag: string) => ({ ...snap, elements: Array.from({ length: 20_000 }, (_, k) => ({ ...wall1, expressId: k + 1, globalId: id(tag, k), name: `W${k}`, geo: wall1.geo && { ...wall1.geo, c: [k * 3, 0, 0] as [number, number, number], m: [k * 3, 0, 0] as [number, number, number] } })) })
  const side = (d: string, tag: string) => ({ delivery: { id: d, label: d, at: '2026-12-01T00:00:00Z', fileName: `${d}.ifc`, checkKey: 'k', byRule: {}, total: 0 } as never, findings: [], snapshot: of(tag) as never })
  const from = side('d1', 'A'), to = side('d2', 'B'), project = { ...createProject([], { name: 'H', check: { kind: 'profile', id: 'basic' } })[1]!, deliveries: [from.delivery, to.delivery] }
  const time = (follow: string[]): [number, Round] => { let best = Infinity, r!: Round; for (let i = 0; i < 3; i++) { const t = performance.now(); r = buildRound({ project, from, to, issues: [], timings: { total: 0 }, follow }); best = Math.min(best, performance.now() - t) } return [best, r] }
  const [none] = time([]), [with5, r] = time(Array.from({ length: 5000 }, (_, k) => id('A', k * 4)))
  expect(Object.keys(r.renamed ?? {})).toHaveLength(5000)
  expect(r.renamed![id('A', 4)]).toBe(id('B', 4))
  console.info(`round of 20,000: ${none.toFixed(0)} ms, following 5,000: ${with5.toFixed(0)} ms`)
  expect(with5 - none).toBeLessThan(200)
}, 60_000)
