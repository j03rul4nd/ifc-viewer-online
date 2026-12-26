// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest'

const open = async () => { vi.resetModules(); return import('./coming') }
beforeEach(() => localStorage.clear())

// First: the ones below leave a copy half way on purpose, and it goes on asking.
it('asks before closing only while it lasts', async () => {
  const m = await open(), leave = (): boolean => !dispatchEvent(new Event('beforeunload', { cancelable: true }))
  expect(leave()).toBe(false); const c = m.comes('c.zip'); expect(leave()).toBe(true); c.end(); expect(leave()).toBe(false)
})
it('says nothing when the copy came whole', async () => {
  const m = await open(), c = m.comes('a.zip')
  expect(await m.cutCopy()).toBeNull()
  c.at(0.5); c.end()
  expect(await m.cutCopy()).toBeNull()
  expect(await (await open()).cutCopy()).toBeNull()
})
it('is told on the next page when it was cut, until somebody answers', async () => {
  (await open()).comes('Copia del lunes.zip').at(0.4)
  const next = await open()
  expect(await next.cutCopy()).toBe('Copia del lunes.zip')
  next.forgetCut()
  expect(await next.cutCopy()).toBeNull()
})
it('is not a cut while another tab is still bringing it', async () => {
  const held = [{ name: 'ifc-workspace-restoring' }]
  vi.stubGlobal('navigator', { locks: { request: () => new Promise(() => undefined), query: async () => ({ held }) } })
  try { (await open()).comes('b.zip'); expect(await (await open()).cutCopy()).toBeNull(); held.length = 0; expect(await (await open()).cutCopy()).toBe('b.zip') } finally { vi.unstubAllGlobals() }
})
