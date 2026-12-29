// @vitest-environment node
// The question in the review: it is the first one, and it is asked again only
// when it is another thing.
import { beforeAll, beforeEach, expect, it, vi } from 'vitest'
vi.mock('../../evidence/flag', async (o) => ({ ...await o<object>(), isSiteOn: () => true }))
import { decide } from '../decide/log'
import { openReview } from '../decide/open'
import { lookOver } from '../decide/review'
import { idOf, ifcOf, type El, type Model } from '../decide/truth/ifc'
import { install } from '../decide/truth/kit'
import type { ReviewItem } from '../decide/types'
import { newIssue, patchIssue } from '../issues/model'
import { changeIssues } from '../issues/store'
import { createProject, type Project } from '../projects/model'
import { changeProjects, loadProjects } from '../projects/store'
import { openFile, prepareRound } from '../round/prepare'
import { clearDbs, shutDbs, storage } from '../round/test-kit'
import { BUILT_CHANGED } from './changed'
import { sayBuilt } from './said'

beforeAll(install, 60_000)
let id = ''
beforeEach(async () => { clearDbs(); storage.clear(); await changeIssues(() => ({ issues: [] })); changeProjects(() => []); changeProjects((l) => { const [n, p] = createProject(l, { name: 'Casa', check: { kind: 'profile', id: 'quality' } }); id = p!.id; return n }) })
const project = (): Project => loadProjects().find((p) => p.id === id)!, version = (label: string) => project().deliveries.find((d) => d.label === label)!
const HOUSE: El[] = ([['A', 0], ['B', 3], ['C', 7.1], ['D', 12.3], ['E', 18.7], ['F', 21]] as const).map(([key, x]) => ({ key, c: 'Wall', name: `Muro ${key}`, at: [x, 0, 0], size: [0.2, 5, 3], level: 0 }))
const g = (k: string): string => idOf({ d: 'A' } as Model, HOUSE.find((e) => e.key === k)!)
async function bring(v: number, at: Record<string, number | null>): Promise<void> {
  const els = HOUSE.flatMap((e) => (at[e.key] === null ? [] : [{ ...e, at: [at[e.key] ?? e.at[0], 0, 0] as El['at'] }]))
  const r = await prepareRound({ opened: await openFile(new File([Buffer.from(ifcOf({ d: 'A', version: v, file: 'ARQ.ifc', els, schema: 'IFC4', revit: false, unit: 'm', place: { x: 0, y: 0, deg: 0 } }), 'latin1')], `ARQ-${v}.ifc`)), to: { projectId: id, stream: 'A' }, by: 'Ana', droppedAt: Date.now() })
  if (!r.ok) throw new Error(r.why)
}
async function look(label: string): Promise<{ built?: ReviewItem; all: ReviewItem[]; first?: ReviewItem; c: ReturnType<typeof lookOver>['checked'] }> {
  const o = await openReview(id, version(label).id); if (!o.ok) throw new Error(o.why)
  const { items, checked } = lookOver(o.input); const all = items.filter((i) => i.about === 'built'); return { built: all[0], all, first: items[0], c: checked }
}
const line = (i: ReviewItem, label: string) => ({ projectId: id, stream: 'A', deliveryId: version(label).id, label, by: 'Marta', prints: i.prints, group: { kind: 'rule' as const, rule: BUILT_CHANGED } })

it('it is the first thing that is asked, and each way of changing is one question', async () => {
  await bring(1, {}); await sayBuilt(id, 'Marta', { state: 'done', ids: HOUSE.map((e) => g(e.key)), d: version('v1').id, s: 'A', day: '2026-12-10' }); await bring(2, { B: 3.2, C: null })
  const { built, all, first, c } = await look('v2')
  expect(first).toBe(built); expect(built).toMatchObject({ group: 'built', size: 1, propose: 'assign' }); expect(all.map((i) => [i.id, i.els.map((e) => e.g)])).toEqual([['built:gone', [g('C')]], ['built:moved', [g('B')]]]); expect(c.built).toMatchObject({ changed: 2, settled: 0, same: 4, blind: 0 })
  expect((await look('v1')).built).toBeUndefined()
}, 60_000)

it('accepted for how it was: in the next version it is quiet, and it comes back if it moves again', async () => {
  await bring(1, {}); await sayBuilt(id, 'Marta', { state: 'done', ids: HOUSE.map((e) => g(e.key)), d: version('v1').id, s: 'A', day: '2026-12-10' }); await bring(2, { B: 3.2, C: null })
  const [gone, moved] = (await look('v2')).all; await decide([{ ...line(gone, 'v2'), what: 'accept', why: 'El modelo ya dice lo que se construyó' }])
  expect((await look('v2')).all.map((i) => i.done?.what)).toEqual(['accept', undefined])
  await decide([{ ...line(moved, 'v2'), what: 'accept', why: 'El modelo ya dice lo que se construyó' }])
  expect((await look('v2')).all.map((i) => i.done?.what)).toEqual(['accept', 'accept'])
  await bring(3, { B: 3.2, C: null, F: 21.5 })
  const three = await look('v3'); expect(three.built!.els.map((e) => e.g)).toEqual([g('F')]); expect(three.c.built).toMatchObject({ changed: 3, settled: 2 })
  await bring(4, { B: 3.6, C: null })
  const four = (await look('v4')).built!; expect(four.els.map((e) => e.g)).toEqual([g('B')]); expect(four.was?.diff).toMatchObject({ what: 'value' })
}, 60_000)

it('given to somebody it waits, and closed by who knows the site it is answered; the model never closes it', async () => {
  await bring(1, {}); await sayBuilt(id, 'Marta', { state: 'done', ids: [g('B')], d: version('v1').id, s: 'A', day: '2026-12-10' }); await bring(2, { B: 3.2 })
  const at = new Date().toISOString(), made = newIssue({ projectId: id, title: 'Muro movido', assignee: 'Iván', elements: [{ g: g('B') }] }, 1, 'Marta', at)!
  await changeIssues((l) => ({ issues: [...l, made] })); await decide([{ ...line((await look('v2')).built!, 'v2'), what: 'assign', issue: made.guid }])
  await bring(3, { B: 3.2, A: 0.4 }); expect((await look('v3')).built).toBeUndefined()
  const o = await openReview(id, version('v3').id); expect(o.ok && o.input.round.proposals.filter((q) => q.guid === made.guid && q.suggest === 'resolve')).toEqual([])
  await changeIssues((l) => ({ issues: l.map((i) => patchIssue(i, { status: 'closed' }, 'Iván', new Date().toISOString())) })); expect((await look('v3')).built).toBeUndefined()
}, 60_000)

it('what is built cannot be read: it is not "all in order"', async () => {
  await bring(1, {}); await sayBuilt(id, 'Marta', { state: 'done', ids: [g('B')], d: version('v1').id, s: 'A', day: '2026-12-10' }); await bring(2, { B: 3.2 })
  shutDbs.add('ifc-workspace-places'); const { built, c } = await look('v2'); expect(built).toBeUndefined(); expect(c.built?.unread).toBe(true); expect(c.sure).toBe(false)
}, 60_000)
