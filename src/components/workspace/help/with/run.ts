// Which guide is on, if any. It is not kept anywhere: to leave it is to forget it.

import { useSyncExternalStore } from 'react'

let on: string | null = null
const subs = new Set<() => void>()
export function doWith(id: string | null): void { on = id; subs.forEach((f) => f()) }
export const useDoing = (): string | null => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, () => on, () => null)
