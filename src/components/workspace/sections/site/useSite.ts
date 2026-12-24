// The current version of each discipline, read once: floors, plan of each one
// and where the project is in the world.

import { useEffect, useMemo, useState } from 'react'
import { frameOf, type Frame } from '../../../../lib/evidence/frame'
import type { Box } from '../../../../lib/evidence/facts'
import { levelsOf, type LevelFloor, type LevelKey, type Levels } from '../../../../lib/evidence/levels'
import { boundsOf, joinPlans, type Plan } from '../../../../lib/evidence/plan'
import type { usedTexts } from '../../../../lib/evidence/level-refs'
import { valueOf, type Row } from '../../../../lib/evidence/rows'
import { onePlaceEach, placeOf, type Place } from '../../../../lib/evidence/rooms'
import { siteModelOf, type NoModel } from '../../../../lib/evidence/site-model'
import type { SiteModel } from '../../../../lib/evidence/store'
import { localCdeStore } from '../../../../lib/workspace/cde/store'
import { officialStreams } from '../../../../lib/workspace/projects/lines'
import { inStream, latestIn, streamOf, type Delivery, type Project } from '../../../../lib/workspace/projects/model'
import { keptFile } from '../../../../lib/workspace/projects/store'

export interface Site {
  versions: Delivery[]
  floors: LevelFloor[]
  levels: Levels
  /** Every version was looked at: what is worked out of the levels can be kept. */
  whole: boolean
  planOf(floor: LevelFloor): Plan
  /** The version whose plan is shown on a floor that the ones of today do not have. */
  lastOf(floor: LevelFloor): Delivery | null
  /** The rooms that the models have on a floor. */
  roomsOn(floor: LevelFloor): Place[]
  frame: Frame | null
  /** What all the plans take together, in the metres of the project. */
  box: Box | null
  /** The versions that are not on the plan, and why. */
  without: Array<{ d: Delivery; why: NoModel }>
  /** The ones that were read and have no floors: a bridge, a road. */
  flat: Delivery[]
  /** The one being read, and how much of it. */
  reading: { d: Delivery; f: number } | null
}

const read1 = (d: Delivery | undefined, o: Parameters<typeof siteModelOf>[2]): Promise<SiteModel | NoModel> => siteModelOf(d?.id ?? '', async () => { const k = await keptFile(d?.fileId); return k ? localCdeStore.getBlob(k.id) : null }, o)
const NO_LEVELS: Levels = { floors: [], asked: [], tell: [], resolve: ({ text }) => text }

/** `rows` and `used` null: they are still being read, and no floor is said until then. */
export function useSite(project: Project, rows: readonly Row[] | null, used: ReturnType<typeof usedTexts> | null): Site {
  const versions = useMemo(() => officialStreams(project).flatMap((s) => latestIn(project, s) ?? []), [project]), key = versions.map((d) => d.id).join()
  const [got, set] = useState<ReadonlyMap<string, SiteModel | NoModel>>(new Map()), [reading, setReading] = useState<{ id: string; f: number } | null>(null)
  useEffect(() => {
    const stop = new AbortController()
    void (async () => {
      for (const id of key.split(',').filter(Boolean)) {
        const d = project.deliveries.find((x) => x.id === id)
        setReading({ id, f: 0 })
        const m = await read1(d, { signal: stop.signal, tell: (f) => { if (!stop.signal.aborted) setReading({ id, f }) } }).catch((): NoModel => 'unreadable')
        if (stop.signal.aborted) return
        set((s) => new Map(s).set(id, m))
      }
      setReading(null)
    })()
    return () => stop.abort()
    // The file of a version never changes: another list of versions is what asks for more.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  const levels = useMemo(() => (rows && used ? levelsOf(project.id, rows, versions.flatMap((d) => { const m = got.get(d.id); return m && typeof m === 'object' ? [{ stream: streamOf(d), storeys: m.storeys }] : [] }), used.all, used.live) : NO_LEVELS), [project.id, rows, used, versions, got])
  // A floor that the versions of today do not have: its plan is the last one that had it.
  const [before, setBefore] = useState<ReadonlyMap<string, { d: Delivery; plan: Plan; rooms: SiteModel['rooms'] }>>(new Map()), lost = levels.floors.filter((f) => f.gone).map((f) => f.key).join(), whole = !reading && versions.every((d) => got.has(d.id))
  useEffect(() => {
    if (!lost || !whole || !rows) return
    const stop = new AbortController()
    void (async () => {
      const left = new Map(levels.floors.filter((f) => f.gone).map((f) => [f.key, rows.filter((r) => f.ids.includes(r.id)).flatMap((r) => (valueOf(r) as { keys?: LevelKey[] } | null)?.keys ?? [])])), found = new Map<string, { d: Delivery; plan: Plan; rooms: SiteModel['rooms'] }>()
      for (const s of new Set([...left.values()].flat().flatMap((k) => (k.stream === null ? officialStreams(project) : [k.stream])))) for (const d of inStream(project, s).slice(0, -1).reverse()) {
        if (!left.size || stop.signal.aborted) break
        const m = await read1(d, { signal: stop.signal }).catch((): NoModel => 'unreadable'); if (typeof m !== 'object') continue
        for (const [key, keys] of left) { const i = m.storeys.findIndex((x) => keys.some((k) => k.key === x.key && (k.stream === null || k.stream === s))), plan = m.plans[i]; if (plan) { found.set(key, { d, plan, rooms: m.rooms.filter((r) => r.storey === m.storeys[i].key) }); left.delete(key) } }
      }
      if (!stop.signal.aborted) setBefore(found)
    })()
    return () => stop.abort()
  }, [lost, whole]) // eslint-disable-line react-hooks/exhaustive-deps
  return useMemo(() => {
    const read = versions.flatMap((d) => { const m = got.get(d.id); return m && typeof m === 'object' ? [{ d, m }] : [] }), { floors } = levels, made = new Map<string, Plan>(), rooms = new Map<string, Place[]>()
    // The one with map coordinates before the one with only the place of its site.
    const frames = read.flatMap(({ m }) => { const f = frameOf(m.geo); return f ? [f] : [] }), at = reading && versions.find((d) => d.id === reading.id)
    const box = read.flatMap(({ m }) => m.plans).reduce((a: Box | null, p) => { const b = p && boundsOf(p); return !b ? a : !a ? b : { x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) } }, null)
    return {
      versions, floors, levels, whole, box, lastOf: (floor) => before.get(floor.key)?.d ?? null, flat: read.flatMap(({ d, m }) => (m.storeys.length ? [] : [d])), frame: frames.find((f) => f.margin !== null) ?? frames[0] ?? null,
      planOf: (floor) => {
        let p = made.get(floor.key)
        const was = before.get(floor.key)
        if (!p) { p = floor.gone && was ? joinPlans(floor, [{ d: was.d.id, plan: was.plan }]) : joinPlans(floor, read.flatMap(({ d, m }, k) => { const s = floor.of[k], i = s ? m.storeys.findIndex((x) => x.key === s.key) : -1; return i >= 0 && m.plans[i] ? [{ d: d.id, plan: m.plans[i] }] : [] })); made.set(floor.key, p) }
        return p
      },
      roomsOn: (floor) => {
        let l = rooms.get(floor.key)
        if (!l) { l = onePlaceEach(floor.gone ? (before.get(floor.key)?.rooms ?? []).map(placeOf) : read.flatMap(({ m }, k) => m.rooms.filter((r) => r.storey === floor.of[k]?.key).map(placeOf))); rooms.set(floor.key, l) }
        return l
      },
      without: versions.flatMap((d) => { const m = got.get(d.id); return typeof m === 'string' ? [{ d, why: m }] : [] }), reading: at ? { d: at, f: reading.f } : null,
    }
  }, [versions, got, reading, levels, whole, before])
}
