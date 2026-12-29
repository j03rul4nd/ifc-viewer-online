// @vitest-environment node
// Two computers decide about one thing, and the copy of one goes into the other,
// with the real engines and stores: what counts, what the issues say and what
// the history says are the same thing, and the other decision can be made to stand.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { clearDbs, installBrowser, storage } from '../../../../../lib/workspace/round/test-kit'
import { lineOf } from '../../../../../lib/workspace/projects/lines'
import { latest, type Delivery, type Project } from '../../../../../lib/workspace/projects/model'
import { takenOf } from '../../../../../lib/workspace/projects/decided'
import { planToStand } from '../../../../../lib/workspace/round/stand'

vi.mock('web-ifc', async (orig) => {
  const m = await orig<typeof import('web-ifc')>()
  class IfcAPI extends m.IfcAPI { SetWasmPath(): void { /* Node default */ } }
  return { ...m, IfcAPI }
})
vi.mock('../clash/alone', () => ({ searchArrived: () => undefined }))

const lib = '../../../../../lib/workspace'
let m: typeof import('../../../../../lib/workspace/round/prepare') & typeof import('../../../../../lib/workspace/round/choose') & typeof import('../../../../../lib/workspace/projects/store') & typeof import('../../../../../lib/workspace/issues/store') & typeof import('../../../../../lib/workspace/projects/backup') & typeof import('./stand') & { getRound: typeof import('../../../../../lib/workspace/round/store')['getRound'] }
beforeAll(async () => {
  await installBrowser({ validator: () => import('../../../../../workers/validator.worker'), ids: () => import('../../../../../workers/ids.worker') })
  m = { ...await import(`${lib}/round/prepare.ts`), ...await import(`${lib}/round/choose.ts`), ...await import(`${lib}/projects/store.ts`), ...await import(`${lib}/issues/store.ts`), ...await import(`${lib}/projects/backup.ts`), ...await import('./stand'), getRound: (await import(`${lib}/round/store.ts`)).getRound }
}, 60_000)
beforeEach(() => { clearDbs(); storage.clear(); m.changeProjects(() => []); storage.clear() })

const text = (id: string, which: 'a' | 'b'): string => readFileSync(join(process.cwd(), 'tests/fixtures/revision', id, `${which}.ifc`), 'latin1')
const WALL = '3CRjRC0nPVKgXvAR3Evmu0', noName = (t: string): string => t.replace(new RegExp(`('${WALL}'\\s*,[^,]*,\\s*)'(?:[^']|'')*'`), '$1$')
const drop = async (t: string, name: string, stream = ''): Promise<Delivery> => {
  const p = m.loadProjects()[0], opened = await m.openFile(new File([Buffer.from(t, 'latin1')], name))
  const r = await m.prepareRound({ opened, to: p ? { projectId: p.id, stream } : { newProject: { name: 'Hall', check: { kind: 'profile', id: 'quality' } } }, by: 'm1', droppedAt: Date.now() })
  if (!r.ok) throw new Error(r.why)
  return r.delivery
}
const project = (): Project => m.loadProjects()[0], out = async (): Promise<string> => JSON.stringify(await m.makeBackup())
const into = async (s: string): Promise<Extract<Awaited<ReturnType<typeof m.restoreBackup>>, { ok: true }>> => { const r = await m.restoreBackup(s); if (!r.ok) throw new Error(r.why); return r }
const later = (): Promise<void> => new Promise((r) => setTimeout(r, 5))
/** Another computer, with only what the copy brings: no file of a model. */
const computer = async (s: string): Promise<void> => { clearDbs(); storage.clear(); m.changeProjects(() => []); await into(s) }
const chosen = async (stream: string, by: string, why: string): Promise<Delivery> => { await later(); const r = await m.chooseOption(project().id, stream, { by, why }); if (!r.ok) throw new Error(r.why); return r.delivery }

/** v1 with options A and B, the same in both. Ana chooses B in one, and then Berta chooses A in the other. */
const two = async (): Promise<{ ana: string; berta: string; v2: Delivery }> => {
  await drop(noName(text('F2', 'a')), 'hall_v1.ifc'); await drop(noName(text('F3', 'b')), 'hall_opcionA.ifc', '~oA'); await drop(text('F2', 'b'), 'hall_opcionB.ifc', '~oB')
  const start = await out(), v2 = await chosen('~oB', 'Ana', 'cheaper'), ana = await out()
  await computer(start); await chosen('~oA', 'Berta', 'easier to build')
  return { ana, berta: await out(), v2 }
}
const story = () => takenOf(project(), '').map((x) => [x.by, x.option, x.why, x.undone ? (x.over ? 'replaced' : 'undone') : 'stands'])

describe('two computers decide about one thing', () => {
  it.each(['Ana first', 'Berta first'])('the last one stands, whichever copy goes into the other: %s', async (order) => {
    const { ana, berta, v2 } = await two()
    if (order === 'Ana first') { await computer(ana); const { fromRule, newIssue } = await import('../../../../../lib/workspace/issues/model'); await m.changeIssues((l, next) => ({ issues: [...l, newIssue({ title: 'The door of B', ...fromRule(project(), project().deliveries.find((d) => d.id === v2.id)!, 'RULE_EMPTY_NAME', []) }, next(), 'Ana', new Date().toISOString())!] })) }
    const r = await into(order === 'Ana first' ? berta : ana), p = project()
    expect(p.deliveries.map((d) => d.label)).toEqual(['v1', 'A1', 'B1', 'v2'])
    expect(latest(p)?.from).toBe(p.deliveries.find((d) => d.stream === '~oA')!.id)
    expect(lineOf(p, '~oA')!.end).toMatchObject({ what: 'chosen', by: 'Berta', as: latest(p)!.id }); expect(lineOf(p, '~oB')!.end).toMatchObject({ what: 'kept', by: 'Berta' })
    expect(story()).toEqual([['Ana', '~oB', 'cheaper', 'replaced'], ['Berta', '~oA', 'easier to build', 'stands']])
    expect(r.aside?.apart).toMatchObject([{ stream: '', stands: { by: 'Berta' }, other: { by: 'Ana', option: '~oB' } }])
    // Nothing is left of the version that went, and what somebody wrote with it is of its option: it is the same file.
    expect([await m.getFindings(v2.id), await m.getRound(v2.id)]).toEqual([null, null])
    if (order === 'Ana first') { expect(r.gone).toHaveLength(1); expect((await m.allIssues()).find((i) => i.title === 'The door of B')?.origin).toMatchObject({ deliveryId: p.deliveries.find((d) => d.stream === '~oB')!.id }) }
    // Once more changes nothing, and there is nothing new to say.
    const was = JSON.stringify(p), again = await into(order === 'Ana first' ? berta : ana); expect(JSON.stringify(project())).toBe(was); expect(again.aside?.apart).toBeUndefined()
  }, 60_000)

  it('the other one is made to stand: it is one more decision, with its reason, and it wins in the copy of the other too', async () => {
    const { ana, berta } = await two(); await into(ana); await later()
    const other = takenOf(project(), '')[0], plan = planToStand(project(), '', other); expect(plan).toMatchObject({ option: '~oB', aside: ['~oA'], out: { label: 'v2' } })
    expect(await m.standAgain(project().id, '', other, 'Clara', 'B')).toEqual({ ok: true, label: 'v2' })
    const p = project(), b = p.deliveries.find((d) => d.stream === '~oB')!
    expect(latest(p)?.from).toBe(b.id); expect(lineOf(p, '~oB')!.end).toMatchObject({ what: 'chosen', by: 'Clara', why: 'cheaper', of: { by: 'Ana', at: other.at } }); expect(lineOf(p, '~oA')!.end).toMatchObject({ what: 'kept', by: 'Clara' })
    expect(story()).toEqual([['Ana', '~oB', 'cheaper', 'replaced'], ['Berta', '~oA', 'easier to build', 'undone'], ['Clara', '~oB', 'cheaper', 'stands']])
    // It was the last thing that was decided: with the copy of Berta, or in it, it stands.
    await into(berta); expect(story()[2]).toEqual(['Clara', '~oB', 'cheaper', 'stands']); const clara = await out(); await computer(berta); await into(clara); expect(latest(project())?.from).toBe(b.id); expect(story()).toHaveLength(3)
  }, 60_000)

  it('without the file, and with other rules in the project, it is said before anything is touched', async () => {
    const { ana } = await two(); await into(ana); m.changeProjects((l) => l.map((p) => ({ ...p, check: { kind: 'profile', id: 'data' } }) as Project)); const was = JSON.stringify(project())
    expect(await m.standAgain(project().id, '', takenOf(project(), '')[0], 'Clara', '')).toEqual({ ok: false, no: 'no-file', half: false }); expect(JSON.stringify(project())).toBe(was)
  }, 60_000)
})
