// @vitest-environment node
// Nothing that is given fails to ring: the first one of a project that has just
// been shared, the one with a day, the one that got its project later. A hundred
// goes, with the net and the hands at any moment.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { computer, during, on, pass, retire, seed, type Computer } from '../share/two.test-kit'

vi.mock('../../cloud/paid-client', () => ({ paidApi: (globalThis as never as { twoComputers: { paidApi: object } }).twoComputers.paidApi, paidApiBase: () => '', devSession: () => null }))
vi.mock('./socket', () => (globalThis as never as { twoComputers: { socket: object } }).twoComputers.socket)

interface Rung { to: string; kind: string; key: string; title: string }
const rung = new Map<string, Rung>(), kit = (globalThis as never as { twoComputers: { paidApi: Record<string, unknown> } }).twoComputers.paidApi
const people = [{ id: 'u_inma', name: 'Inma' }, { id: 'u_guille', name: 'Guille' }], nap = (ms: number): Promise<void> => new Promise((r) => { setTimeout(r, ms) })
kit.together = async () => { await nap(40); return { ok: true, value: { company: 'org', me: 'u_inma', now: new Date().toISOString(), people, waits: [], settings: { projects: {}, quiet_until: null, hidden: false } } } }
let fails = false
kit.tell = async (l: Rung[]) => { await nap(30); if (fails) return { ok: false, error: { code: 'network', message: '' } }; for (const x of l) rung.set(`${x.to}|${x.key}`, x); return { ok: true, value: { told: l.length } } }
kit.noticesDone = async () => ({ ok: true, value: {} })
const titles = (kind = 'given'): string[] => [...rung.values()].filter((x) => x.kind === kind && x.to === 'u_guille').map((x) => x.title).sort()
const say = (c: Computer, f: (m: Computer['m']) => void): void => { on(c, f) }

const start = async (c: Computer): Promise<string> => {
  let P = ''
  await during(on(c, async (m) => { m.live.startSharing(); m.together.startTogether(); m.tell.startTelling(); m.projects.changeProjects((l) => m.project.createProject(l, { name: 'Edificio', check: { kind: 'profile', id: 'basic' } })[0]); P = m.projects.loadProjects()[0].id }))
  return P
}
const task = (c: Computer, title: string, P: string | undefined, more: object = {}): void => say(c, (m) => { m.work.saveWork(m.model.createWork(m.work.loadWork() ?? [], { title, author: 'm1', assignees: ['Guille'], ...(P ? { projectId: P } : {}), ...more })[0]) })

describe('what is given rings', () => {
  beforeEach(() => { rung.clear(); fails = false })
  it('a hundred goes: four things around the moment of sharing, at any time', async () => {
    const lost: string[] = []
    for (let n = 1; n <= 100; n++) {
      seed(n); rung.clear(); let r = n * 7919; const any = (most: number): number => { r = (r * 48271) % 2147483647; return r % most }
      const c = await computer('Inma'), P = await start(c)
      if (n % 5 === 0) task(c, 'one', P, { due: '2027-01-08' })
      await pass(any(400)); const shared = on(c, (m) => m.live.shareNow(P, false)); await pass(any(900))
      if (n % 5) task(c, 'one', P, { due: '2027-01-08' })
      for (const t of ['two', 'three', 'four']) { await pass(any(700)); task(c, t, n % 3 ? P : undefined) }
      // Written without a project, and put in it later.
      if (n % 3 === 0) { await pass(any(2500)); say(c, (m) => m.work.saveWork((m.work.loadWork() ?? []).reduce((l, w) => m.model.patchWork(l, w.n, { projectId: P }), m.work.loadWork() ?? []))) }
      await during(shared); await pass(12_000)
      if (titles().join() !== 'four,one,three,two') lost.push(`${n}: ${titles().join()}`)
      retire(c)
    }
    expect(lost).toEqual([])
  }, 110_000)
})
