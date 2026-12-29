// What did not come in of the last copy. It does not live in the page it was
// restored from: the page without projects goes away with the first one that
// comes, and it took with it the window that said that half of it was missing.

import { useEffect, useSyncExternalStore } from 'react'
import type { Changed, HoursChanged } from './changed-parts'
import { NOTHING, type Aside } from '../../../../../lib/workspace/projects/unkept'
import type { FullResult } from '../../../../../lib/workspace/projects/full-backup'

export interface Part { of: Extract<FullResult, { projects: number }>; /** More files of the same copy. */ more: (l: readonly File[]) => Promise<void> }
let now: Part | null = null, came: Came = { changed: [], hours: [], ...NOTHING }, hosts = 0
const subs = new Set<() => void>(), tell = (): void => { for (const f of [...subs]) f() }, on = (f: () => void): (() => void) => { subs.add(f); return () => { subs.delete(f) } }
export function setPart(p: Part | null): void { now = p; tell() }
/** What was here and changed: said after what is missing. */
export interface Came extends Aside { changed: readonly Changed[]; /** What was booked, and says another number now. */ hours: readonly HoursChanged[] }
export function setCame(l: readonly Changed[], aside: Aside = NOTHING, hours: readonly HoursChanged[] = []): void { came = { changed: l, hours, ...aside }; tell() }
export const useCame = (): Came => useSyncExternalStore(on, () => came, () => came)
export const usePart = (): Part | null => useSyncExternalStore(on, () => now, () => null)
/** Whoever is always there draws it; without anybody, the page that restores does. */
export const useHosted = (): boolean => useSyncExternalStore(on, () => hosts > 0, () => false)
export function useHost(): void { useEffect(() => { hosts++; tell(); return () => { hosts--; tell() } }, []) }
