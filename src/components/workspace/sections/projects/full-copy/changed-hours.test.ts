import { beforeEach, expect, it, vi } from 'vitest'
import { clearDbs, installBrowser } from '../../../../../lib/workspace/round/test-kit'
import { book, bookingsOf, type Put } from '../../../../../lib/workspace/hours/book'
import { dropRows, placesOf, rowsIn, rowsOut } from '../../../../../lib/evidence/rows'
import { createProject } from '../../../../../lib/workspace/projects/model'
import { changeProjects, loadProjects } from '../../../../../lib/workspace/projects/store'
import { before, compare, putHours } from './changed-parts'

let p = ''
const put = async (day: number, hours: number, o: Partial<Put> = {}): Promise<void> => { const r = await book('Ana', 'Ana', [{ day: `2026-06-0${day}`, project: p, thing: '', hours, ...o }], { projects: [p], today: '2026-06-12' }); if (!r.ok) throw new Error(r.why); await new Promise((f) => setTimeout(f, 3)) }
beforeEach(async () => {
  vi.stubEnv('VITE_FEATURE_SITE', '1')
  await installBrowser({ validator: async () => undefined, ids: async () => undefined }); clearDbs(); localStorage.clear(); localStorage.setItem('ifc:workspace-person', 'Marta')
  changeProjects(() => createProject([], { name: 'Hall', client: '', discipline: '', check: { kind: 'profile', id: 'quality' } } as never)[0]); p = loadProjects()[0].id
})
it('the hours that a copy changes are named one by one, and can be put back', async () => {
  await put(1, 4); await put(2, 2, { thing: 't', title: 'Doors' }); const mine = (await rowsOut(p))!
  // On the other computer, later: one says more, one is taken off, and there is one more.
  await put(1, 6); await put(2, 0, { thing: 't' }); await put(3, 1.5); const copy = (await rowsOut(p))!
  await dropRows(p); await rowsIn(p, mine); const was = await before(); await rowsIn(p, copy); const got = compare(was, await before())
  expect(got.hours.map((x) => [x.was.day.slice(8), x.was.title, x.was.hours, x.now])).toEqual([['01', '', 4, 6], ['02', 'Doors', 2, 0]]); expect(got.booked).toBe(1.5)
  expect(await putHours(got.hours[0])).toBe(true); const l = bookingsOf((await placesOf(p)).rows); expect(l.find((b) => b.day === '2026-06-01')).toMatchObject({ who: 'Ana', by: 'Marta', hours: 4 })
  const same = await before(); expect(compare(same, same)).toMatchObject({ hours: [], booked: 0 })
})
