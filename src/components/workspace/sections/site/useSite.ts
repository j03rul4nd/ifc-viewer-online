// The current version of each discipline, read once: floors, plan of each one
// and where the project is in the world.

import { useEffect, useMemo, useState } from 'react'
import { frameOf, type Frame } from '../../../../lib/evidence/frame'
import type { Box } from '../../../../lib/evidence/facts'
import { boundsOf, floorsOf, joinPlans, type Floor, type Plan } from '../../../../lib/evidence/plan'
import { onePlaceEach, placeOf, type Place } from '../../../../lib/evidence/rooms'
import { siteModelOf, type NoModel } from '../../../../lib/evidence/site-model'
import type { SiteModel } from '../../../../lib/evidence/store'
import { localCdeStore } from '../../../../lib/workspace/cde/store'
import { officialStreams } from '../../../../lib/workspace/projects/lines'
import { latestIn, type Delivery, type Project } from '../../../../lib/workspace/projects/model'
import { keptFile } from '../../../../lib/workspace/projects/store'

export interface Site {
  versions: Delivery[]
  floors: Floor[]
  planOf(floor: Floor): Plan
  /** The rooms that the models have on a floor. */
  roomsOn(floor: Floor): Place[]
  frame: Frame | null
  /** What all the plans take together, in the metres of the project. */
  box: Box | null
  /** The versions that are not on the plan, and why. */
  without: Array<{ d: Delivery; why: NoModel }>
  /** The one being read, and how much of it. */
  reading: { d: Delivery; f: number } | null
}

export function useSite(project: Project): Site {
  const versions = useMemo(() => officialStreams(project).flatMap((s) => latestIn(project, s) ?? []), [project]), key = versions.map((d) => d.id).join()
  const [got, set] = useState<ReadonlyMap<string, SiteModel | NoModel>>(new Map()), [reading, setReading] = useState<{ id: string; f: number } | null>(null)
  useEffect(() => {
    const stop = new AbortController()
    void (async () => {
      for (const id of key.split(',').filter(Boolean)) {
        const d = project.deliveries.find((x) => x.id === id)
        setReading({ id, f: 0 })
        const m = await siteModelOf(id, async () => { const k = await keptFile(d?.fileId); return k ? localCdeStore.getBlob(k.id) : null }, { signal: stop.signal, tell: (f) => { if (!stop.signal.aborted) setReading({ id, f }) } }).catch((): NoModel => 'unreadable')
        if (stop.signal.aborted) return
        set((s) => new Map(s).set(id, m))
      }
      setReading(null)
    })()
    return () => stop.abort()
    // The file of a version never changes: another list of versions is what asks for more.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return useMemo(() => {
    const read = versions.flatMap((d) => { const m = got.get(d.id); return m && typeof m === 'object' ? [{ d, m }] : [] }), floors = floorsOf(read.map((x) => x.m.storeys)), made = new Map<string, Plan>(), rooms = new Map<string, Place[]>()
    // The one with map coordinates before the one with only the place of its site.
    const frames = read.flatMap(({ m }) => { const f = frameOf(m.geo); return f ? [f] : [] }), at = reading && versions.find((d) => d.id === reading.id)
    const box = read.flatMap(({ m }) => m.plans).reduce((a: Box | null, p) => { const b = p && boundsOf(p); return !b ? a : !a ? b : { x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) } }, null)
    return {
      versions, floors, box, frame: frames.find((f) => f.margin !== null) ?? frames[0] ?? null,
      planOf: (floor) => {
        let p = made.get(floor.key)
        if (!p) { p = joinPlans(floor, read.flatMap(({ d, m }, k) => { const s = floor.of[k], i = s ? m.storeys.findIndex((x) => x.key === s.key) : -1; return i >= 0 && m.plans[i] ? [{ d: d.id, plan: m.plans[i] }] : [] })); made.set(floor.key, p) }
        return p
      },
      roomsOn: (floor) => {
        let l = rooms.get(floor.key)
        if (!l) { l = onePlaceEach(read.flatMap(({ m }, k) => m.rooms.filter((r) => r.storey === floor.of[k]?.key).map(placeOf))); rooms.set(floor.key, l) }
        return l
      },
      without: versions.flatMap((d) => { const m = got.get(d.id); return typeof m === 'string' ? [{ d, why: m }] : [] }), reading: at ? { d: at, f: reading.f } : null,
    }
  }, [versions, got, reading])
}
