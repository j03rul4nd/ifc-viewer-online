// The example being made. Kept in the module, as ./session: its project exists
// before it is finished, and the screen that asked for it may be gone by then.

import { useSyncExternalStore } from 'react'
import { addExample, removeExample } from '../../../../lib/workspace/example/example'
import { wsLocale } from '../../i18n'
import { openWorkspace } from '../MyChecklist'
import { loadPlainRule } from './plain-rule'
import { session } from './session'
import type { Rt } from './strings'

export interface ExampleRun { state: 'idle' | 'working' | 'failed' | 'leaving'; pct: number }
let now: ExampleRun = { state: 'idle', pct: 0 }, stop: AbortController | null = null
const subs = new Set<() => void>()
const set = (n: ExampleRun): void => { now = n; subs.forEach((f) => f()) }
export const useExampleRun = (): ExampleRun => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, () => now, () => now)

const HEAVY = new Set(['opening', 'working', 'waiting', 'asking'])
/** A file of theirs is being taken in: two engines at once is how a tab dies. */
export const takingFiles = (): boolean => session.get().some((l) => HEAVY.has(l.state))

export async function startExample(r: Rt): Promise<void> {
  if (now.state === 'working' || takingFiles()) return
  const ctl = stop = new AbortController(), from = location.pathname
  set({ state: 'working', pct: 0 })
  const ruleTitle = await loadPlainRule(wsLocale()).catch(() => undefined)
  const made = await addExample({ name: r('Example: small house'), material: r('Walls without a material'), unnamed: r('Elements without a name'), ruleTitle }, { signal: ctl.signal, onStep: (pct) => { if (!ctl.signal.aborted) set({ state: 'working', pct: Math.max(now.pct, pct) }) } }).catch(() => null)
  set({ state: made || ctl.signal.aborted ? 'idle' : 'failed', pct: 0 })
  // Only if they are still waiting for it.
  if (made && location.pathname === from) openWorkspace(`projects/${made.projectId}`)
}
export const stopExample = (): void => stop?.abort()

/** False = it is still there. */
export async function leaveExample(): Promise<boolean> {
  set({ state: 'leaving', pct: 0 })
  const ok = await removeExample().catch(() => false)
  set({ state: 'idle', pct: 0 })
  return ok
}
