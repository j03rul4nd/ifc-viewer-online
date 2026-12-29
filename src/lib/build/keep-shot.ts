// The map, when it comes, shows the whole neighbourhood. Under a job that somebody
// is looking at, it has to come below without taking it away from their eyes.

interface Vec { x: number; y: number; z: number }
interface Eyes { getCameraViewpoint(): { position: Vec; target: Vec } | null; setCameraLookAt(position: Vec, target: Vec, animate?: boolean): void }

/** The map takes off with its first buildings, unless the view is not exactly where it was: a centimetre and a half says that it is held. */
const HELD = 0.015

export interface Kept { /** Nobody has moved yet. */ free(): boolean; /** As soon as the map is there, before its first buildings. */ hold(): void; /** At the end. False when somebody has moved in the meantime: then the view is theirs. */ back(): boolean }
/** Remembers how one is looking, and keeps it so while the map comes. */
export function keepShot(eyes: Eyes | null, on: Pick<Window, 'addEventListener' | 'removeEventListener'> = window): Kept {
  const was = eyes?.getCameraViewpoint() ?? null, does = ['pointerdown', 'wheel', 'keydown'] as const; let moved = false
  // Answering a question of the viewer (may the map be asked for?) is not moving the view.
  const touch = (e: Event): void => { const t = e.target; if (!(t instanceof Element) || !t.closest('button, input, a, [role="dialog"], [role="alertdialog"]')) moved = true }
  for (const d of does) on.addEventListener(d, touch, { capture: true, passive: true })
  // At once: half way back, the next question would take that for the way one was looking.
  const hold = (): boolean => { if (moved || !was || !eyes) return false; eyes.setCameraLookAt({ ...was.position, x: was.position.x + HELD }, was.target, false); return true }
  return { free: () => !moved && !!was, hold: () => { hold() }, back: () => { for (const d of does) on.removeEventListener(d, touch, { capture: true }); return hold() } }
}
