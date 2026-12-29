// What a search needs from the rest of the app. Apart, so ./session can be tested without it.

import { runRoundClash } from '../../../../../lib/workspace/round-clash/run'
import type { Seen } from '../../../../../lib/workspace/round-clash/follow'
import { settleClashes } from '../../../../../lib/workspace/round-clash/settle'
import { dropClashRuns, loadClashRun } from '../../../../../lib/workspace/round-clash/store'
import { loadProjects } from '../../../../../lib/workspace/projects/store'
import { session } from '../session'
import { firstLook } from '../viewer/first-look'
import type { ClashEngine } from './session'

const HEAVY = new Set(['opening', 'working', 'waiting'])
export const engine: ClashEngine = {
  run: async (i) => {
    let seen: Seen | undefined
    const run = await runRoundClash({ ...i, onSeen: (s) => { seen = s } })
    // What it found is good on screen also when the issues could not be written: then they still ask for a search.
    return seen && !i.signal.aborted ? settleClashes(run, seen).catch(() => run) : run
  },
  load: loadClashRun,
  drop: dropClashRuns,
  quiet: (signal) => new Promise<void>((resolve) => {
    const busy = (): boolean => session.get().some((l) => HEAVY.has(l.state))
    if (!busy() || signal.aborted) { resolve(); return }
    const end = (): void => { if (busy() && !signal.aborted) return; off(); signal.removeEventListener('abort', end); resolve() }
    const off = session.subscribe(end)
    signal.addEventListener('abort', end)
  }).then(() => firstLook(signal)),
  exists: (projectId, deliveryId) => loadProjects().some((p) => p.id === projectId && p.deliveries.some((d) => d.id === deliveryId)),
}
