// @vitest-environment node
import { readFileSync } from 'node:fs'
import { beforeAll, expect, test } from 'vitest'
import { clearDbs, installBrowser, storage } from '../workspace/round/test-kit'

type Mods = Pick<typeof import('./store'), 'dropProofs' | 'evidenceOf' | 'fileOf'> & Pick<typeof import('./route'), 'routesOf'> & Pick<typeof import('./rows'), 'placesOf'> & typeof import('./walk-example') & Pick<typeof import('../workspace/projects/store'), 'loadProjects'>
let m: Mods
beforeAll(async () => {
  await installBrowser({ validator: async () => undefined, ids: async () => undefined })
  m = { ...await import('./store'), ...await import('./route'), ...await import('./rows'), ...await import('./walk-example'), ...await import('../workspace/projects/store') }
  clearDbs(); storage.clear()
})

const file = async (): Promise<Response> => new Response(new Blob([readFileSync('public/examples/walk-360.zip')]))

test('without a network it says so and nothing is left', async () => {
  expect(await m.bringWalkExample('Ejemplo', async () => { throw new Error('offline') })).toBe('no-net')
  expect(await m.bringWalkExample('Ejemplo', async () => new Response('', { status: 404 }))).toBe('no-net')
  expect(m.loadProjects()).toEqual([])
})

test('it comes whole: two nights with their pictures, each in its place, and the address opens both', async () => {
  expect(await m.bringWalkExample('Beispiel', file)).toBeNull()
  expect(m.loadProjects().map((p) => [p.id, p.name])).toEqual([[m.WALK_EXAMPLE.project, 'Beispiel']])
  const { proofs, papers } = await m.evidenceOf(m.WALK_EXAMPLE.project)
  expect([proofs.length, papers.length]).toEqual([14, 1])
  for (const p of proofs) expect((await m.fileOf(p.id, 'work'))?.size, p.id).toBeGreaterThan(50_000)
  const routes = m.routesOf((await m.placesOf(m.WALK_EXAMPLE.project)).rows)
  expect(routes.map((r) => [r.day, r.shots.length, r.pins.length]).sort()).toEqual([['2026-12-16', 7, 7], ['2026-12-23', 7, 7]])
  const one = routes.find((r) => r.id === m.WALK_EXAMPLE.at.walk), other = routes.find((r) => r.id === m.WALK_EXAMPLE.at.with)
  expect(one?.shots.some((s) => s.proof === m.WALK_EXAMPLE.at.at)).toBe(true)
  expect(other?.day).toBe('2026-12-16')
})

test('pressed twice there is one, as the person left it', async () => {
  const { proofs } = await m.evidenceOf(m.WALK_EXAMPLE.project)
  await m.dropProofs(m.WALK_EXAMPLE.project, [proofs[0].id])
  expect(await m.bringWalkExample('Otro', file)).toBeNull()
  expect(m.loadProjects().map((p) => p.name)).toEqual(['Beispiel'])
  expect((await m.evidenceOf(m.WALK_EXAMPLE.project)).proofs).toHaveLength(13)
})
