// The building first. A version that has just arrived is opened in 3D, and at the
// same time its clashes are looked for: together, on a slow computer, the
// person looked at an empty box until the search had ended. The search waits for
// the picture, and not for ever.

/** Between the end of the reading and the page of the version. */
const COMING_MS = 3000
/** A model that takes longer than this does not keep the search waiting. */
const MOST_MS = 20_000
const opening = new Set<object>(), subs = new Set<() => void>()
let expected = 0
const tell = (): void => subs.forEach((f) => f())

/** A 3D is being opened. Call what it gives when it shows the model, or goes away. */
export function opens(): () => void {
  const it = {}
  opening.add(it); expected = 0; tell()
  return () => { if (opening.delete(it)) tell() }
}
/** A version has arrived: its page is about to come. */
export const expectLook = (now = Date.now()): void => { expected = now + COMING_MS }

export async function firstLook(signal: AbortSignal): Promise<void> {
  const until = (ok: () => boolean, ms: number): Promise<void> => new Promise((done) => {
    const end = (): void => { clearTimeout(t); subs.delete(look); signal.removeEventListener('abort', end); done() }, look = (): void => { if (ok()) end() }
    const t = setTimeout(end, ms)
    subs.add(look); signal.addEventListener('abort', end); if (signal.aborted) end(); else look()
  })
  const left = expected - Date.now()
  if (!opening.size && left > 0) await until(() => opening.size > 0, left)
  if (opening.size && !signal.aborted) await until(() => !opening.size, MOST_MS)
}
