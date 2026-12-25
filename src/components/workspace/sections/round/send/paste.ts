// What came back, from any screen of the workspace: pasteAnswer() to paste a
// message, answerIssue() to say what comes next of one issue. The dialog is
// mounted once, around all of them (AnswerHost in ../Shell), so nobody leaves
// the screen where they were.

import { useSyncExternalStore } from 'react'

export type Open = 'paste' | { /** The issue somebody said something about. */ guid: string } | null
let open: Open = null
const waiting = new Set<() => void>()
const set = (v: Open): void => { open = v; for (const f of waiting) f() }

export const pasteAnswer = (): void => set('paste')
export const answerIssue = (guid: string): void => set({ guid })
export const closeAnswer = (): void => set(null)
export const useAnswerOpen = (): Open => useSyncExternalStore((f) => { waiting.add(f); return () => { waiting.delete(f) } }, () => open, () => null)
