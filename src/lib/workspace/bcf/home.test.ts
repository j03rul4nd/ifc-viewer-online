// Which models open with an issue. Truth, by hand: a house with architecture (wall, door), plumbing (pipe) and structure (beam, and the same grid as architecture).
import { expect, it, vi } from 'vitest'
import type { Issue } from '../issues/model'
import type { Project } from '../projects/model'
import { homeOf, keepIds } from './home'

const IN: Record<string, string[]> = { a1: ['wall', 'door', 'old'], a2: ['wall', 'door', 'grid'], f1: ['pipe'], s1: ['beam', 'grid'] }
const of = (id: string, stream: string) => ({ id, stream, discipline: stream, label: id, at: `2026-12-0${id[1]}T10:00:00Z`, fileId: id, fileName: `${id}.ifc` })
const house = { id: 'p', name: 'Casa', deliveries: [of('a1', 'A'), of('f1', 'F'), of('a2', 'A'), of('s1', 'S')] } as unknown as Project
const issue = (els: string[], o: Partial<Issue> = {}): Issue => ({ guid: 'i', elements: els.map((g) => ({ g })), viewpoints: [], ...o }) as unknown as Issue
const read = async (id: string): Promise<Set<string> | null> => (IN[id] ? new Set(IN[id]) : null), home = async (i: Issue, p = house) => { const h = await homeOf(i, p, read); return h && { in: h.in.map((d) => d.id), none: h.none } }

it('opens the ones that have its elements, and not the last file that came', async () => {
  expect(await home(issue(['wall', 'pipe', 'door']))).toEqual({ in: ['a2', 'f1'], none: false })
  expect(await home(issue(['pipe']))).toEqual({ in: ['f1'], none: false })
  // Also the ones that only a view names.
  expect(await home(issue([], { viewpoints: [{ guid: 'v', componentGuids: ['beam'] }] }))).toEqual({ in: ['s1'], none: false })
})
it('says when they are in none of what is here, and does not when one could not be looked in', async () => {
  expect(await home(issue(['z']))).toEqual({ in: [], none: true }); expect(await home(issue(['old']))).toEqual({ in: [], none: true })
  expect(await home(issue(['z']), { ...house, deliveries: [...house.deliveries, of('x9', 'X')] } as Project)).toEqual({ in: [], none: false })
  expect(await home(issue([]))).toBeNull()
})
it('one that is in two disciplines opens one, the one it was made from', async () => {
  expect((await home(issue(['grid'], { origin: { deliveryId: 's1', stream: 'S', label: '', rule: 'r', checkKey: '' } as never })))!.in).toEqual(['s1'])
  expect((await home(issue(['grid', 'wall'])))!.in).toEqual(['a2'])
})
it('looks in each version once for all the issues', async () => { const f = vi.fn(read), ids = keepIds(f); for (let k = 0; k < 5; k++) await homeOf(issue(['wall']), house, ids); expect(f).toHaveBeenCalledTimes(3) })
