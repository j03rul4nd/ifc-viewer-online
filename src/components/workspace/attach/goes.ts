// What is said before a file goes: how long it can come back, or that it cannot.

import { MOST_KEPT } from '../../../lib/evidence/bin'
import type { Proof } from '../../../lib/evidence/types'
import { BIN_DAYS } from '../../../lib/workspace/work/bin'
import type { Ft } from './strings'

/** What it takes in this browser: of one whose original is not here, its picture, that is small. */
export const bytesHere = (p: Pick<Proof, 'bytes' | 'kept'>): number => (p.kept.original ? p.bytes : 0)
export const goesText = (f: Ft, bytes: number): string => (bytes > MOST_KEPT ? f('It is too big to keep a copy: you can undo it until you leave this page, and after that it does not come back.') : f('For {{n}} days it can be brought back from “Deleted files”, in this browser.', { n: BIN_DAYS }))
