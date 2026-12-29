// @vitest-environment node
// One batch after another, and stopping: what happens to the queue.

import { expect, it, vi } from 'vitest'
import type { Taking } from './take'
import type { Proof } from './types'

const calls: string[] = []
const T = (x: Partial<Taking>): Taking => ({ total: 1, coming: [], ids: [], read: 0, pictures: 0, had: 0, healed: 0, fresh: [], unsaved: 0, not: [], blind: [], later: [], left: 0, noRoom: [], lost: [], noOriginal: 0, noPlace: 0, done: false, ...x })
let go: Array<() => void> = []
vi.mock('./take', () => ({
  takePhotos: async (_: string, files: File[], __: string, tell: (t: Taking) => void, stop: AbortSignal) => {
    calls.push(files[0].name); tell(T({})); await new Promise<void>((r) => { go.push(r); stop.addEventListener('abort', () => r()) })
    tell(T({ fresh: [files[0].name], blind: files[0].name === 'a' ? [{ name: 'a', why: 'damaged' }] : [], coming: [{ id: files[0].name, name: '', state: 'ready', part: 1 }], left: stop.aborted ? 1 : 0, done: true }))
  },
  mendPhotos: async (_: string, l: Proof[], tell: (t: Taking) => void) => { calls.push(`mend ${l.map((p) => p.id)}`); tell(T({ mending: true, done: true, healed: l.length })) },
}))
const { startMending, startTaking, stopTaking } = await import('./taking')
const f = (n: string): File[] => [new File(['x'], n)], tick = () => new Promise((r) => setTimeout(r, 5))
const blind = (id: string): Proof => ({ id, kind: 'photo', kept: { original: true, work: false } }) as Proof

it('a second batch waits its turn', async () => {
  const a = startTaking('p', f('a'), ''), b = startTaking('p', f('b'), ''); await tick()
  expect(calls).toEqual(['a']); go.shift()!(); await a; await tick(); expect(calls).toEqual(['a', 'b']); go.shift()!(); await b
})
it('stopping ends the one that goes and the ones that wait, and the next one starts again', async () => {
  calls.length = 0; go = []
  const a = startTaking('q', f('a'), ''), b = startTaking('q', f('b'), ''); await tick(); stopTaking('q'); await Promise.all([a, b]); expect(calls).toEqual(['a'])
  const c = startTaking('q', f('c'), ''); await tick(); expect(calls).toEqual(['a', 'c']); go.pop()!(); await c
})
it('the ones that were never seen are tried once, or when somebody asks', async () => {
  calls.length = 0
  // `a` has just been tried when it was brought.
  await startMending('r', [blind('a'), blind('z'), { ...blind('w'), kept: { original: true, work: true } } as Proof]); await startMending('r', [blind('z')])
  expect(calls).toEqual(['mend z']); await startMending('r', [blind('z')], true); expect(calls).toEqual(['mend z', 'mend z'])
})
