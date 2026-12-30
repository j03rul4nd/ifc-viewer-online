// What was sent and could not be: the field moves once, four pixels, so the eye
// goes there. What to do is said under it, as always: this is not instead of the
// words. While somebody writes in it, nothing moves.

import { moves } from './hand'

/** Goes on the root of the workspace: any field that is said to be wrong. */
export function watchWrong(box: HTMLElement): () => void {
  if (typeof MutationObserver === 'undefined') return () => {}
  const o = new MutationObserver((l) => {
    if (!moves()) return
    for (const m of l) {
      const x = m.target as HTMLElement
      if (x.getAttribute('aria-invalid') !== 'true' || m.oldValue === 'true' || typeof x.animate !== 'function') continue
      x.animate([{ transform: 'none' }, { transform: 'translateX(4px)', offset: 0.35, easing: 'ease-in-out' }, { transform: 'none' }], { duration: 200, easing: 'ease-out' })
    }
  })
  o.observe(box, { subtree: true, attributes: true, attributeFilter: ['aria-invalid'], attributeOldValue: true })
  return () => o.disconnect()
}
