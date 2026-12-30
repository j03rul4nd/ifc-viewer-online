// The answer to a large file that failed. Every failure gets its own, however
// many there were before in this visit. Files that fail while one is on screen
// wait their turn: replacing it would cut an upload short.
import { useCallback, useState, type ReactNode } from 'react'
import LargeFileDoor from './LargeFileDoor'

export interface LargeFileFailure {
  sizeMb: number
  /** The IFC, when the server can be offered for it; null = the email door. */
  file: File | null
}

export function useLargeFileDoors(): { offer: (failure: LargeFileFailure) => void; isOpen: boolean; door: ReactNode } {
  const [waiting, setWaiting] = useState<Array<LargeFileFailure & { key: number }>>([])
  // A retry of the file already on screen or waiting is the same answer.
  const offer = useCallback((f: LargeFileFailure) => setWaiting((list) =>
    (f.file && list.some((x) => x.file === f.file) ? list : [...list, { ...f, key: (list[list.length - 1]?.key ?? 0) + 1 }])), [])
  const next = useCallback(() => setWaiting((list) => list.slice(1)), [])
  const now = waiting[0]
  return {
    offer,
    isOpen: !!now,
    door: now ? <LargeFileDoor key={now.key} sizeMb={now.sizeMb} file={now.file} onClose={next} /> : null,
  }
}
