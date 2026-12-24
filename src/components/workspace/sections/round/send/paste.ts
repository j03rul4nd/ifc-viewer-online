// "Paste an answer", from any screen of the workspace: call pasteAnswer(). The
// dialog is mounted once, around all of them (AnswerHost in ../Shell).

import { useSyncExternalStore } from 'react'

let open = false
const waiting = new Set<() => void>()
const set = (v: boolean): void => { open = v; for (const f of waiting) f() }

export const pasteAnswer = (): void => set(true)
export const closeAnswer = (): void => set(false)
export const useAnswerOpen = (): boolean => useSyncExternalStore((f) => { waiting.add(f); return () => { waiting.delete(f) } }, () => open, () => false)
