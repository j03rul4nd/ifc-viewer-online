// What was half written in the window with everything. One is open at a time; if
// another begins, the one of before waits behind it and is not written over.

import { draft, keepDraft } from '../../../../lib/workspace/keep/draft'
import type { Kind } from '../../../../lib/workspace/work/work-all'
import type { JobValue } from './Job'

const NOW = 'new', BEHIND = 'new-behind'
export interface Half { kind: Kind; line: string; who: string[]; due: string; text: string; projectId: string; job: JobValue | null; /** The models that an issue is of. */ its?: { at: string; models: string[] }; /** What it takes: said, and it is in the line too. */ takes?: number; /** Its first day, when it has two. */ start?: string; /** What was taken off: it is not read again. */ off?: string[]; /** It comes from the line, now: it is not something of before. */ now?: true }

export const half = (): Half | null => draft<Half>(NOW)
export const writeHalf = (h: Half | null): void => keepDraft(NOW, h)
/** From the line to the window: what was there goes behind. */
export function openHalf(h: Half): void { const was = half(); if (was && (was.line !== h.line || was.text)) keepDraft(BEHIND, was); writeHalf(h) }
/** Written down, or left on purpose: the one behind is the one that waits now. */
export function endHalf(): void { writeHalf(draft<Half>(BEHIND)); keepDraft(BEHIND, null) }
