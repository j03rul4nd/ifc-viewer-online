import { beforeEach, afterEach, expect, it, vi } from 'vitest'
import { expectLook, firstLook, opens } from './first-look'

beforeEach(() => { vi.useFakeTimers() }); afterEach(() => { vi.useRealTimers() })
const wait = (): { over: () => boolean; stop: () => void } => { const c = new AbortController(); let over = false; void firstLook(c.signal).then(() => { over = true }); return { over: () => over, stop: () => c.abort() } }

it('a search that a person asks for does not wait', async () => { const w = wait(); await vi.advanceTimersByTimeAsync(0); expect(w.over()).toBe(true) })
it('waits for the 3D that is about to come, until it shows the model', async () => {
  expectLook(); const w = wait(); await vi.advanceTimersByTimeAsync(1500); expect(w.over()).toBe(false)
  const shown = opens(); await vi.advanceTimersByTimeAsync(6000); expect(w.over()).toBe(false)
  shown(); shown(); await vi.advanceTimersByTimeAsync(0); expect(w.over()).toBe(true)
})
it('and not for ever: no page came, it takes too long, or the person stopped it', async () => {
  expectLook(); const a = wait(); await vi.advanceTimersByTimeAsync(3100); expect(a.over()).toBe(true)
  const gone = opens(), b = wait(); await vi.advanceTimersByTimeAsync(19_000); expect(b.over()).toBe(false); await vi.advanceTimersByTimeAsync(1100); expect(b.over()).toBe(true)
  const c = wait(); c.stop(); await vi.advanceTimersByTimeAsync(0); expect(c.over()).toBe(true); gone()
})
