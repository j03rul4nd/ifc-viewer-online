// The records of a project, read once and put as the memory asks for them. Of the
// models only what was kept is read: looking at a day never opens an IFC.

import { useEffect, useMemo, useState } from 'react'
import { floorUnder } from '../../../../lib/evidence/facts'
import { usedTexts } from '../../../../lib/evidence/level-refs'
import { levelsOf, type LevelFile } from '../../../../lib/evidence/levels'
import { usePlaces } from '../../../../lib/evidence/rows'
import { siteModelKept, useEvidence, useMap } from '../../../../lib/evidence/store'
import { localDate } from '../../../../lib/site/local-date'
import { useLog } from '../../../../lib/workspace/decide/log'
import { useGateLog } from '../../../../lib/workspace/projects/gate'
import { issuesBlocked, useIssues } from '../../../../lib/workspace/issues/store'
import type { Memory } from '../../../../lib/workspace/memory/data'
import { newest } from '../../../../lib/workspace/projects/lines'
import { streamOf, type Project } from '../../../../lib/workspace/projects/model'

export interface Read { m: Memory; /** Records that this version of the app does not understand. */ strange: number }

/** The storeys of the models of today, as the page of the photos left them. */
function useStoreys(project: Project): LevelFile[] | null {
  const models = useMemo(() => newest(project), [project]), key = models.map((d) => d.id).join(), [got, set] = useState<{ key: string; files: LevelFile[] } | null>(null)
  useEffect(() => {
    let live = true
    void Promise.all(models.map(async (d) => { const m = await siteModelKept(d.id).catch(() => null); return m ? [{ stream: streamOf(d), storeys: m.storeys }] : [] })).then((l) => { if (live) set({ key, files: l.flat() }) })
    return () => { live = false }
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  return got?.key === key ? got.files : null
}

export function useMemory(project: Project): Read | 'loading' {
  const evidence = useEvidence(project.id), map = useMap(project.id), places = usePlaces(project.id), issues = useIssues(), log = useLog(project.id), removed = useGateLog(), files = useStoreys(project)
  return useMemo(() => {
    const blocked = issuesBlocked()
    if (evidence === 'loading' || map === 'loading' || places === 'loading' || log === 'loading' || !files || (!issues && !blocked)) return 'loading'
    const used = usedTexts([...evidence.proofs, ...evidence.papers], map), levels = levelsOf(project.id, places.rows, files, used.all, used.live), names = new Map(levels.floors.map((f) => [f.key, f.name]))
    // Only when every model says its storeys is it known that there is only one.
    const only = files.length > 0 && files.length === newest(project).length && levels.floors.length === 1 ? levels.floors[0] : null
    const floorOf: Memory['floorOf'] = (text, level) => {
      if (!text) return only && { key: only.key, name: only.name }
      const k = levels.resolve({ text, level }); if (k === 'two') return { key: text, name: text }
      return { key: k, name: names.get(k) ?? text }
    }
    return {
      m: { project, today: localDate(), log: log.ok ? log.lines : null, removed, issues: blocked ? null : issues, proofs: evidence.ok ? evidence.proofs : null, papers: evidence.ok ? evidence.papers : null, map, rows: places.ok ? places.rows : null, floorOf, under: (z) => { const f = floorUnder(z, levels.floors); return f && { key: f.key, name: f.name } } },
      strange: evidence.unread + places.unread + log.unread,
    }
  }, [project, evidence, map, places, issues, log, removed, files])
}
