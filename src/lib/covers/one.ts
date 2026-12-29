// ─── The picture of one thing, please ─────────────────────────────────────────
// The door for any other screen or function: give it a thing, and it gives back
// its picture and what is seen in it, or why there is none. It waits for its
// turn like all of them, before what is only on the screen. In a component,
// `<Cover of={…} />` does the same and shows it. The sentence that goes with
// either answer is in components/covers/say.ts.

import { watch, type CoverOf, type Why } from './covers'
import type { Picture } from './store'
import type { Theme } from './studio'

export type { CoverOf, Why } from './covers'
export type Answer = { /** `image` is 960 × 600; `row`, if there is one, is made to be 72 × 45 on the page. `about` is what is seen in it. */ picture: Picture } | { none: Why }

export function pictureOf(of: CoverOf, o: { theme?: Theme; signal?: AbortSignal } = {}): Promise<Answer> {
  return new Promise((resolve, reject) => {
    const stopped = (): DOMException => new DOMException('aborted', 'AbortError')
    if (o.signal?.aborted) { reject(stopped()); return }
    let done = false, leave = (): void => undefined
    const end = (f: () => void): void => { if (done) return; done = true; o.signal?.removeEventListener('abort', stop); f(); queueMicrotask(() => leave()) }, stop = (): void => end(() => reject(stopped()))
    o.signal?.addEventListener('abort', stop, { once: true })
    const w = watch(of, o.theme ?? 'light', (s) => { if (s.is === 'here') end(() => resolve({ picture: s.picture })); else if (s.is === 'none') end(() => resolve({ none: s.why })) }, true)
    leave = w.stop; if (!done) w.ask()
  })
}
