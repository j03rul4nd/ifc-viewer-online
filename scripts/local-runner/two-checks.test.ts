// The program that checks what arrives runs for days: it must check one IDS after another.
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

it('the worker of the requirements takes a second check when the first is done, and not before', async () => {
  const src = readFileSync('src/workers/ids.worker.ts', 'utf8')
  expect(src).toMatch(/runCheck\(msg\)[\s\S]*\.finally\(\(\) => \{ checkStarted = false \}\)/)
  const said: { type: string; id?: string }[] = [], g = globalThis as unknown as { self: unknown; postMessage: (m: { type: string; id?: string }) => void; onmessage: (e: { data: unknown }) => void }
  g.self = globalThis; g.postMessage = (m) => void said.push(m)
  await import('../../src/workers/ids.worker')
  const doc = { specifications: [{ name: 'x', ifcVersions: ['IFC4'], applicability: [], requirements: [] }] }
  const ask = (id: string) => g.onmessage({ data: { type: 'check-ids', id, buffer: new ArrayBuffer(8), doc } })
  const ends = async (id: string) => { for (let i = 0; i < 400; i++) { const m = said.find((x) => x.id === id && (x.type === 'result' || x.type === 'error')); if (m) return m; await new Promise((r) => setTimeout(r, 25)) } throw new Error(`no answer to ${id}`) }
  const busy = (m: unknown) => JSON.stringify(m).includes('already running')
  ask('a'); ask('b')
  expect(busy(await ends('b'))).toBe(true)
  expect(busy(await ends('a'))).toBe(false)
  await new Promise((r) => setTimeout(r, 20))
  ask('c')
  expect(busy(await ends('c'))).toBe(false)
})
