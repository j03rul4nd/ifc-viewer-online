// What the hand is on: the mouse, a finger or the keys. With the keys nothing
// moves, because who works with them is ahead of any movement.

let last: 'keys' | 'pointer' = 'pointer', fine = true
const hear = (box: HTMLElement | null, what: typeof last): void => { last = what; if (box) box.dataset.hand = what }

/** Goes on the root of the workspace. */
export function watchHand(box: HTMLElement): () => void {
  const down = (e: PointerEvent): void => { fine = e.pointerType !== 'touch'; hear(box, 'pointer') }
  const key = (e: KeyboardEvent): void => { if (!['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) hear(box, 'keys') }
  addEventListener('pointerdown', down, true); addEventListener('keydown', key, true)
  return () => { removeEventListener('pointerdown', down, true); removeEventListener('keydown', key, true) }
}
export const byKeys = (): boolean => last === 'keys'
/** The last thing that touched the page was a mouse or a trackpad, and not a finger. */
export const byMouse = (): boolean => fine
export const calm = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
/** Whether something may move now. */
export const moves = (): boolean => !byKeys() && !calm() && typeof document !== 'undefined' && document.visibilityState === 'visible'
