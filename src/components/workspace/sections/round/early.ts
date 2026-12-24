// A file dropped before La Ronda has finished loading. Nobody was listening
// yet, and on a slow computer it was lost without a word (or the browser opened
// it in another tab). It is held here, and ./Shell takes it when it comes.

import { filesFrom, hasFiles } from './drop'

const held: Array<{ files: Promise<File[]>; at: string }> = []

const over = (e: DragEvent): void => { if (hasFiles(e.dataTransfer) && !e.defaultPrevented) e.preventDefault() }
const drop = (e: DragEvent): void => {
  if (!hasFiles(e.dataTransfer) || e.defaultPrevented) return
  e.preventDefault(); held.push({ files: filesFrom(e.dataTransfer!), at: location.pathname })
}

/** Until the shell is there. Twice is once. */
export function holdDrops(): () => void {
  addEventListener('dragover', over); addEventListener('drop', drop)
  return letGo
}
const letGo = (): void => { removeEventListener('dragover', over); removeEventListener('drop', drop) }

/** The shell is listening now: what was dropped before it, each with the address where it was dropped. */
export function takeHeld(take: (files: File[], pathname: string) => void): void {
  letGo()
  for (const h of held.splice(0)) void h.files.then((f) => { if (f.length) take(f, h.at) })
}
