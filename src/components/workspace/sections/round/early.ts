// A file dropped before La Ronda has finished loading. Nobody was listening
// yet, and on a slow computer it was lost without a word (or the browser opened
// it in another tab). It is held here, and ./Shell takes it when it comes.

import { isRoundOn } from '../../../../lib/workspace/round/flag'
import { grab, hasFiles, type Grabbed } from './grab'

const held: Array<{ got: Grabbed; at: string }> = []
let taken = false
/** Whoever left the workspace before it came drops for another page. */
const here = (): boolean => /\/workspace(\/|$)/.test(location.pathname)

const over = (e: DragEvent): void => { if (here() && hasFiles(e.dataTransfer) && !e.defaultPrevented) e.preventDefault() }
const drop = (e: DragEvent): void => {
  if (!here() || !hasFiles(e.dataTransfer) || e.defaultPrevented) return
  e.preventDefault(); held.push({ got: grab(e.dataTransfer!), at: location.pathname })
}

/** Until the shell is there. Twice is once. */
export function holdDrops(): () => void {
  addEventListener('dragover', over); addEventListener('drop', drop)
  return letGo
}
/** From the first moment of the page (App.tsx), before the rest of the workspace has arrived. */
export function holdFirst(): void { if (isRoundOn() && !taken) holdDrops() }
const letGo = (): void => { removeEventListener('dragover', over); removeEventListener('drop', drop) }

/** The shell is listening now: what was dropped before it, each with the address where it was dropped. */
export function takeHeld(take: (files: File[], pathname: string) => void, read: (got: Grabbed) => Promise<File[]>, /** Whoever takes it as it came, and says so. */ whole?: (got: Grabbed, pathname: string) => boolean): void {
  taken = true; letGo()
  for (const h of held.splice(0)) if (!whole?.(h.got, h.at)) void read(h.got).then((f) => { if (f.length) take(f, h.at) })
}
