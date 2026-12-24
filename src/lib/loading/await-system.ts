// A scan or a mesh dropped on the home page is queued while the 3D engine is
// still downloading and the viewer is not on screen. IFC jobs already wait for
// it (ifc-source); this is the same wait for the kinds that ask for a system.

import type { JobContext } from './load-manager'

const POLL_MS = 100

/** Long enough for the engine to download on a slow line; the job can be cancelled meanwhile. */
export const SYSTEM_TIMEOUT_MS = 60_000

/** The system once the viewer is up, or null when it did not come in `timeoutMs` (0 = look once). */
export async function awaitSystem<T>(ctx: Pick<JobContext, 'signal' | 'setWaiting' | 'throwIfCancelled'>, get: () => Promise<T | null>, timeoutMs = 0): Promise<T | null> {
  const deadline = Date.now() + timeoutMs
  let waiting = false
  try {
    for (;;) {
      ctx.throwIfCancelled()
      const system = await get()
      if (system || Date.now() >= deadline) return system
      if (!waiting) { waiting = true; ctx.setWaiting('viewer') }
      await new Promise<void>((done) => {
        const finish = (): void => { clearTimeout(id); ctx.signal.removeEventListener('abort', finish); done() }
        const id = setTimeout(finish, POLL_MS)
        ctx.signal.addEventListener('abort', finish, { once: true })
      })
    }
  } finally {
    if (waiting) ctx.setWaiting(null)
  }
}
