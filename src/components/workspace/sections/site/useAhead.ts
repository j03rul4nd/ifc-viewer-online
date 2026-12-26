// The plans of a project are made while there is network and nobody waits for
// them: in the basement they are already here, and the page of the photos opens
// at once. Each version once, for they are kept.

import { useEffect } from 'react'
import { readPapersAhead } from '../../../../lib/evidence/paper'
import { siteModelOf } from '../../../../lib/evidence/site-model'
import { localCdeStore } from '../../../../lib/workspace/cde/store'
import { officialStreams } from '../../../../lib/workspace/projects/lines'
import { latestIn, type Project } from '../../../../lib/workspace/projects/model'
import { keptFile } from '../../../../lib/workspace/projects/store'

/** Somebody only passing through is not made to wait. */
const REST_MS = 6000
/** With nothing of the site in the project, only what is read in a moment. A heavy one waits until it is asked for: something else may be reading it. */
const LIGHT = 12 * 1024 * 1024, HEAVY = 60 * 1024 * 1024

export function useAhead(project: Project, /** It has photos, plans or levels already. */ used: boolean, on = true): void {
  const key = officialStreams(project).flatMap((s) => latestIn(project, s)?.id ?? []).join()
  useEffect(() => {
    if (!on) return
    const stop = new AbortController(), t = setTimeout(() => void (async () => {
      for (const id of key.split(',').filter(Boolean)) {
        if (stop.signal.aborted || navigator.onLine === false) return
        await siteModelOf(id, async () => { const k = await keptFile(project.deliveries.find((d) => d.id === id)?.fileId), b = k ? await localCdeStore.getBlob(k.id) : null; return b && b.size <= (used ? HEAVY : LIGHT) ? b : null }, { signal: stop.signal }).catch(() => null)
      }
      // Down there a plan is opened too.
      if (used && !stop.signal.aborted) await readPapersAhead()
    })(), REST_MS)
    return () => { clearTimeout(t); stop.abort() }
    // The file of a version never changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, used, on])
}
