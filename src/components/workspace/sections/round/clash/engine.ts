// What a search needs from the rest of the app. Apart, so ./session can be tested without it.

import { runRoundClash } from '../../../../../lib/workspace/round-clash/run'
import { dropClashRuns, loadClashRun } from '../../../../../lib/workspace/round-clash/store'
import { loadProjects } from '../../../../../lib/workspace/projects/store'
import { session } from '../session'
import type { ClashEngine } from './session'

const HEAVY = new Set(['opening', 'working', 'waiting'])
export const engine: ClashEngine = {
  run: runRoundClash,
  load: loadClashRun,
  drop: dropClashRuns,
  quiet: (signal) => new Promise((resolve) => {
    const busy = (): boolean => session.get().some((l) => HEAVY.has(l.state))
    if (!busy() || signal.aborted) { resolve(); return }
    const end = (): void => { if (busy() && !signal.aborted) return; off(); signal.removeEventListener('abort', end); resolve() }
    const off = session.subscribe(end)
    signal.addEventListener('abort', end)
  }),
  exists: (projectId, deliveryId) => loadProjects().some((p) => p.id === projectId && p.deliveries.some((d) => d.id === deliveryId)),
}
