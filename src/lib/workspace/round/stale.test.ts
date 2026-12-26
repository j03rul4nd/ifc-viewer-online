// @vitest-environment node
// The version before goes away: what the next one said is of a comparison that
// is not there any more. It is made again, and until then nothing leaves with it.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { clearDbs, installBrowser, rowsOf, storage } from './test-kit'
import type { Delivery, Project } from '../projects/model'
import type { Round } from './types'
import { trFor } from '../round-send/strings'

vi.mock('web-ifc', async (orig) => {
  const m = await orig<typeof import('web-ifc')>()
  class IfcAPI extends m.IfcAPI { SetWasmPath(): void { /* Node default */ } }
  return { ...m, IfcAPI }
})
type Mods = typeof import('./prepare') & typeof import('./stale') & typeof import('./store') & typeof import('../projects/store') & typeof import('../projects/model') & typeof import('../round-send/minutes') & typeof import('../round-send/parts') & typeof import('../round-send/link') & typeof import('../cde/store')
let m: Mods
beforeAll(async () => {
  await installBrowser({ validator: () => import('../../../workers/validator.worker'), ids: () => import('../../../workers/ids.worker') })
  m = { ...await import('./prepare'), ...await import('./stale'), ...await import('./store'), ...await import('../projects/model'), ...await import('../projects/store'), ...await import('../round-send/minutes'), ...await import('../round-send/parts'), ...await import('../round-send/link'), ...await import('../cde/store') }
}, 60_000)
beforeEach(() => { clearDbs(); storage.clear(); m.changeProjects(() => []); storage.clear() })

const HALL = readFileSync(join(process.cwd(), 'tests/fixtures/revision/F2/a.ifc'), 'latin1')
/** Of its four walls and slabs, the ones after `from` and up to `to` have no name. */
const unnamed = (from: number, to: number): string => { let n = 0; return HALL.replace(/(=IFC(?:WALL|SLAB)\('[^']{22}',[^,]*,)'(?:[^']|'')*'/g, (all, head: string) => { n++; return n > from && n <= to ? `${head}$` : all }) }
const now = (): Project => m.loadProjects()[0]
/** v1 has problems in 1 and 2; v2 in 2 and 3; v3 in 3 and 4. */
async function three(): Promise<Delivery[]> {
  let to: Parameters<Mods['prepareRound']>[0]['to'] = { newProject: { name: 'Hall', check: { kind: 'profile', id: 'quality' } } }
  for (const [n, t] of [unnamed(0, 2), unnamed(1, 3), unnamed(2, 4)].entries()) {
    const r = await m.prepareRound({ opened: await m.openFile(new File([Buffer.from(t, 'latin1')], `hall_v${n + 1}.ifc`)), to, by: 'me', droppedAt: Date.now() })
    if (!r.ok) throw new Error(r.why)
    to = { projectId: r.projectId, stream: '' }
  }
  return now().deliveries
}
/** What the screens do: the version goes, and the next one is made again. */
async function gone(d: Delivery, make = true): Promise<void> {
  const before = now(), next = m.following(before, d.id)[0]
  m.changeProjects((l) => m.removeDelivery(l, before.id, d.id).map((p) => m.withCounts([before], p))); await m.dropRounds([d.id])
  if (make && next) await m.makeRound(before.id, next.id)
}
const minutes = (d: Delivery, round: Round): string => m.minutesText(m.minutesData({ project: now(), delivery: d, from: now().deliveries.find((x) => x.id === round.fromId) ?? null, round, issues: [], clashes: null }), trFor('en'), 'en')
const counts = (d: Delivery) => [d.newIssues, d.fixedIssues, d.recount]

describe('a round of another comparison', () => {
  it('is told apart, and nothing can be made from it', async () => {
    const [v1, v2] = await three()
    const r = (await m.getRound(v2.id))!
    expect([m.isStale(now(), r), r.counts.same > 0]).toEqual([false, true])
    await gone(v1, false)
    expect(m.isStale(now(), r)).toBe(true)
    const o = { project: now(), delivery: v2, round: r, nobody: '', by: 'me', tr: (x: string) => x }
    expect(() => minutes(v2, r)).toThrow('compared again')
    expect(() => m.sheetOf({ who: 'Ana', issues: [], fresh: 0, back: 0, waiting: 0 }, o)).toThrow('compared again')
    await expect(m.partsBcf([], o)).rejects.toThrow('compared again')
  })
  it('the first one goes: the next is a first version, with all its problems', async () => {
    const [v1, v2] = await three()
    await gone(v1)
    const r = (await m.getRound(v2.id))!, d = now().deliveries[0]
    expect(r).toMatchObject({ fromId: null, model: { failure: 'first' }, counts: { same: 0, fixed: 0, new: d.total } })
    expect(counts(d)).toEqual([d.total, 0, undefined])
    expect(d.total).toBeGreaterThan(0)
    expect(minutes(d, r)).toMatch(new RegExp(`: ${d.total}$`, 'm'))
    expect(minutes(d, r)).not.toContain('No problems')
  })
  it('the one in the middle goes: the last is compared with the first, and its columns too', async () => {
    const [v1, v2, v3] = await three(), was = counts(v3)
    await gone(v2, false)
    expect(counts(now().deliveries[1])).toEqual([0, 0, true])
    await m.makeRound(now().id, v3.id)
    const r = (await m.getRound(v3.id))!
    expect([r.fromId, r.model.failure]).toEqual([v1.id, null])
    expect([was, counts(now().deliveries[1])]).toEqual([[1, 1, undefined], [2, 2, undefined]])
  })
  it('one saved long ago, without any mark, is put right when it is made again', async () => {
    const [, v2, v3] = await three(), id = now().id
    m.changeProjects((l) => m.removeDelivery(l, id, v2.id))
    expect(m.isStale(now(), (await m.getRound(v3.id))!)).toBe(true)
    await m.makeRound(id, v3.id)
    expect(counts(now().deliveries[1])).toEqual([2, 2, undefined])
  })
  it('without the file of the version it has before now, nothing is said to be new, fixed or the same', async () => {
    const [v1, v2, v3] = await three()
    await m.localCdeStore.deleteBlobs([v1.fileId!]); rowsOf('ifc-workspace-rounds', 'snapshots').delete(v1.id)
    await gone(v2)
    const r = (await m.getRound(v3.id))!, d = now().deliveries[1]
    expect([m.isStale(now(), r), r.model.failure, counts(d)]).toEqual([false, 'no-file', [0, 0, true]])
    expect(minutes(d, r)).not.toMatch(/Nothing changed|No problems/)
  })
  it('the version before goes while it is being compared: it is compared with the one that is left', async () => {
    const [, v2, v3] = await three(), id = now().id
    let once = true
    const r = await m.makeRound(id, v3.id, { onStep: (s) => { if (s === 'compare' && once) { once = false; m.changeProjects((l) => m.removeDelivery(l, id, v2.id)) } } })
    expect(r && m.isStale(now(), r)).toBe(false)
  })
  it('minutes of a first version whose list was not kept still say how many there are', async () => {
    const [v1] = await three(), r = (await m.getRound(v1.id))!
    expect(minutes(v1, { ...r, items: [], counts: { new: 0, same: 0, fixed: 0, gone: 0, unknown: 0 } })).toContain(`Total: ${v1.total}\n`)
  })
})
