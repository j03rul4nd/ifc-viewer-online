// @vitest-environment node
// A new version rings for whoever has something in the project, and somebody who
// is taken out of the company knows it: nothing of it goes on being "up to date",
// and what they write from then on stays, and says that it stays.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CheckedFile } from '../projects/model'
import { computer, during, on, pass, seed, server, type Computer } from '../share/two.test-kit'

vi.mock('../../cloud/paid-client', () => ({ paidApi: (globalThis as never as { twoComputers: { paidApi: object } }).twoComputers.paidApi, paidApiBase: () => '', devSession: () => null }))
vi.mock('./socket', () => (globalThis as never as { twoComputers: { socket: object } }).twoComputers.socket)

interface Told { to: string; kind: string; key: string; title: string; from: string }
const told: Told[] = [], kit = (globalThis as never as { twoComputers: { paidApi: Record<string, unknown> } }).twoComputers.paidApi
const people = [{ id: 'u_inma', name: 'Inma' }, { id: 'u_guille', name: 'Guille' }, { id: 'u_lola', name: 'Lola' }]
let who = ''
const as = <T,>(c: Computer, f: (m: Computer['m']) => T): T => { who = c.name; return on(c, f) }
const asked = (c: Computer): Promise<boolean> => during(as(c, (m) => m.together.readTogether()))
kit.together = async () => (server.out.has(who) ? { ok: false, error: { code: 'not_a_member', message: '' } } : { ok: true, value: { company: 'org', company_name: 'Obras', me: `u_${who.toLowerCase()}`, now: new Date().toISOString(), people, waits: [], settings: { projects: {}, quiet_until: null, hidden: false } } })
kit.tell = async (l: Told[]) => { told.push(...l); return { ok: true, value: { told: l.length } } }
kit.noticesDone = async () => ({ ok: true, value: {} })
const file = (n: string): CheckedFile => ({ fileName: `Arq-${n}.ifc`, size: 1, sha256: n.repeat(64), score: 100, total: 0, errors: 0, warnings: 0, byRule: {}, checkKey: 'profile:basic' })

describe('in the company and out of it', () => {
  let inma: Computer, guille: Computer, P = ''
  beforeEach(async () => {
    told.length = 0; server.out.clear(); server.projects.clear(); seed(4); inma = await computer('Inma')
    await asked(inma)
    await during(as(inma, async (m) => { m.live.startSharing(); m.projects.changeProjects((l) => m.project.createProject(l, { name: 'Edificio', check: { kind: 'profile', id: 'basic' } })[0]); P = m.projects.loadProjects()[0].id
      m.work.saveWork(m.model.createWork([], { title: 'Poner el cristal', author: 'Inma', assignees: ['Guille'], projectId: P })[0]); await m.live.shareNow(P, false) }))
    guille = await computer('Guille'); await asked(guille)
    await during(as(guille, async (m) => { m.live.startSharing(); await m.live.bringNow(P) })); await pass(30_000)
  }, 60_000)

  it('a version rings once for whoever has something there, and for nobody else; not by the one who receives it', async () => {
    as(inma, (m) => m.tell.startTelling()); await pass(6000)
    for (const n of ['a', 'b']) await during(as(inma, async (m) => { const [l, d] = m.project.addDelivery(m.projects.loadProjects(), P, file(n), null); await m.projects.putIssues(d!.id, []); m.projects.changeProjects(() => l); m.brought.versionBrought(P, d!) }))
    await pass(20_000); expect(on(guille, (m) => m.projects.loadProjects()[0].deliveries.length)).toBe(2)
    who = 'Guille'; on(guille, (m) => m.tell.startTelling()); await pass(20_000)
    const l = told.filter((x) => x.kind === 'version'); expect(l.map((x) => x.to)).toEqual(['u_guille', 'u_guille']); expect(new Set(l.map((x) => x.key)).size).toBe(2); expect(l[0].title).toMatch(/v1$/)
  }, 60_000)

  it('taken out: nothing is up to date any more, what is written is said to stay, and back in it goes', async () => {
    expect(on(guille, (m) => m.live.sharingNow().how[P]?.now)).toBe('fine')
    server.out.add('Guille'); on(guille, (m) => m.live.againNow()); await pass(5000); await asked(guille)
    expect(on(guille, (m) => m.live.sharingNow())).toMatchObject({ company: '', list: null, mine: {}, how: {} }); expect(on(guille, (m) => m.together.togetherNow().on)).toBe(false)
    expect(on(guille, (m) => m.out.outNow())).toMatchObject({ projects: [P] }); expect(on(guille, (m) => m.out.leftBehind(P))).toBe(true); expect(on(guille, (m) => m.out.leftBehind('another'))).toBe(false)
    const rev = server.projects.get(P)!.rev, now = new Date().toISOString()
    on(guille, (m) => m.work.saveWork(m.model.comment(m.work.loadWork()!, m.work.loadWork()![0].n, 'Written when I was out', 'Guille', now))); await pass(90_000)
    expect(server.projects.get(P)!.rev).toBe(rev); expect(on(guille, (m) => m.out.outNow())).not.toBeNull()
    expect(on(guille, (m) => m.projects.loadProjects().length)).toBe(1)
    server.out.delete('Guille'); await asked(guille); on(guille, (m) => m.live.againNow()); await pass(5000); await pass(90_000); await pass(30_000)
    expect(on(guille, (m) => m.out.outNow())).toBeNull(); expect(JSON.stringify(on(inma, (m) => m.work.loadWork()))).toContain('Written when I was out')
  }, 60_000)

  it('the server goes away for a minute and comes back: both are equal in less than five seconds, with no hand on it', async () => {
    const title = (c: Computer): string => on(c, (m) => m.work.loadWork()![0].title), change = (c: Computer, t: string): void => on(c, (m) => { m.work.saveWork(m.model.patchWork(m.work.loadWork()!, m.work.loadWork()![0].n, { title: t })) })
    const slow: number[] = []
    for (let n = 0; n < 8; n++) {
      server.down = true; inma.room = guille.room = false; for (const c of [inma, guille]) on(c, () => c.heard.forEach((f) => f({ t: 'open', open: false }, true)))
      await pass(20_000 + n * 700); change(n % 2 ? inma : guille, `Said in the dark ${n}`); await pass(40_000)
      server.down = false; let ms = 0; while (title(inma) !== title(guille) && ms < 60_000) { await pass(100); ms += 100 } slow.push(ms)
      expect(title(inma)).toBe(`Said in the dark ${n}`); await pass(5000)
    }
    inma.room = guille.room = true; expect(Math.max(...slow), slow.join()).toBeLessThan(5000)
  }, 60_000)
})
