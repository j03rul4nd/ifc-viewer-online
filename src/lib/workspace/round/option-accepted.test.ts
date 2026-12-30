// @vitest-environment node
// v2 gave the south wall another id, and an option was made from v1. What was
// accepted of that wall in v2 is accepted in the option too, whoever asks: the
// page that compares the two, or the minutes of the option, that only know v1.
import { beforeAll, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { clearDbs, installBrowser, storage } from './test-kit'
import type { Decision } from '../decide/types'
import type { Project } from '../projects/model'
import type { Round } from './types'

vi.mock('web-ifc', async (orig) => {
  const m = await orig<typeof import('web-ifc')>()
  class IfcAPI extends m.IfcAPI { SetWasmPath(): void { /* Node default */ } }
  return { ...m, IfcAPI }
})
type Mods = typeof import('./prepare') & typeof import('./store') & typeof import('./choose') & typeof import('../projects/store') & typeof import('../decide/open') & typeof import('../decide/print') & typeof import('../round-send/accepted')
let m: Mods
beforeAll(async () => {
  await installBrowser({ validator: () => import('../../../workers/validator.worker'), ids: () => import('../../../workers/ids.worker') })
  m = { ...await import('./prepare'), ...await import('./store'), ...await import('./choose'), ...await import('../projects/store'), ...await import('../decide/open'), ...await import('../decide/print'), ...await import('../round-send/accepted') }
  clearDbs(); storage.clear(); m.changeProjects(() => [])
}, 60_000)

it('counts the same against v2 and in its own minutes', async () => {
  const read = (w: 'a' | 'b'): string => readFileSync(join(process.cwd(), 'tests/fixtures/revision/F2', `${w}.ifc`), 'latin1').replace("(#115,#135)", '(#135)').replace(/#118=[^;]*;/, '') /* without material or type */, V1 = read('a'), wall = /IFCWALL[A-Z]*\('([^']{22})'[^;]*'Tunnel Wall South'/.exec(V1)![1], V2 = read('b').split(wall).join('0NewIdOfTheSouthWall00')
  const drop = async (t: string, name: string, stream = ''): Promise<void> => {
    const p: Project | undefined = m.loadProjects()[0]
    expect((await m.prepareRound({ opened: await m.openFile(new File([Buffer.from(t, 'latin1')], name)), to: p ? { projectId: p.id, stream } : { newProject: { name: 'Hall', check: { kind: 'profile', id: 'quality' } } }, by: 'm1', droppedAt: Date.now() })).ok).toBe(true)
  }
  await drop(V1, 'hall_v1.ifc'); await drop(V2, 'hall_v2.ifc'); await drop(V1.replace("'Tunnel Floor'", "'Floor of the new pump'"), 'hall_B.ifc', '~oB')
  const p = m.loadProjects()[0], [, v2, b] = p.deliveries, r2 = (await m.getRound(v2.id))!, own = (await m.getRound(b.id))!, against = (await m.compareWith(p.id, b.id, v2.id, { signal: new AbortController().signal }))!
  const items = r2.items.filter((i) => !i.old && m.isNow(i) && i.el?.g === '0NewIdOfTheSouthWall00'); expect(items.length).toBeGreaterThan(0)
  const log: Decision[] = [{ v: 1, id: 'd1', projectId: p.id, stream: v2.stream ?? '', deliveryId: v2.id, label: 'v2', at: '2026-12-27T00:00:00Z', by: 'Ines', what: 'accept', why: 'It is outside', prints: m.printsOf(items) }]
  const n = async (round: Round): Promise<number> => m.acceptedIn({ round, run: null, log, ctx: await m.contextFor(p, b, round, null) }).reduce((k, x) => k + x.n, 0)
  expect([await n(against), await n(own)]).toEqual([items.length, items.length])
}, 60_000)
