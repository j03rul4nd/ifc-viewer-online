// @vitest-environment node
// What is shown before opening it is what is inside.
import { existsSync, readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { readPack } from '../../../lib/workspace/example/corner/pack'
import { wordIn } from '../../../lib/workspace/example/corner/words'
import { ASKED, THINGS } from './things'

const pack = new Blob([readFileSync('src/lib/workspace/example/corner/corner.zip')]), TODAY = '2027-03-10'
const dayOf = (n: number): string => new Date(Date.parse(`${TODAY}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10)
it('the same things, of the same people, for the same days', async () => {
  const all: string[] = [], w = wordIn('es'), walk = (x: unknown): void => { if (Array.isArray(x)) return x.forEach(walk); if (!x || typeof x !== 'object') return; const o = x as Record<string, unknown>
    if (typeof o.title === 'string' && typeof o.due === 'string' && o.status !== 'closed' && o.state !== 'done') all.push([o.title, o.assignee ?? (o.assignees as string[])[0], o.due].join()); Object.values(o).forEach(walk) }
  const r = await readPack(pack, 'es', TODAY); for (const [n, get] of r.entries) if (/^(projects|workspace)\.json$/.test(n)) walk(JSON.parse(await (await get()).text()))
  expect([...new Set(all)].sort()).toEqual(THINGS.map((x) => [w(x.word), x.who, dayOf(x.in)].join()).sort())
})
it('the same faults as the truth, and every picture in light and dark', () => {
  const asked = JSON.parse(readFileSync('fixtures/example/expected.json', 'utf8')).versions.A2.asked as Record<string, string[]>
  expect(ASKED.filter(([, n]) => n).map(([, n]) => n)).toEqual([asked.fireDoors.length, asked.windows.length])
  for (const n of ['whole', 'clash', 'walls', 'column', 'door', 'duct']) for (const t of ['light', 'dark']) expect(existsSync(`src/components/covers/examples/corner/${n}-${t}.webp`), `${n} ${t}`).toBe(true)
})
