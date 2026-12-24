// The current version of each discipline, read once, and where each one goes:
// what somebody said of its place, checked again when a new version arrives.
// Everything of the page takes the models from here, already in their place.

import { useEffect, useMemo, useState } from 'react'
import { fitAll, type FitFile, type FitOne } from '../../../../lib/evidence/fit'
import { placedModel, positionsOf, standingOf, type Position, type Standing } from '../../../../lib/evidence/positions'
import type { Row } from '../../../../lib/evidence/rows'
import { siteModelOf, type NoModel } from '../../../../lib/evidence/site-model'
import { siteModelKept, type SiteModel } from '../../../../lib/evidence/store'
import { localCdeStore } from '../../../../lib/workspace/cde/store'
import { officialStreams } from '../../../../lib/workspace/projects/lines'
import { latestIn, streamOf, type Delivery, type Project } from '../../../../lib/workspace/projects/model'
import { keptFile } from '../../../../lib/workspace/projects/store'

export interface Seat {
  d: Delivery
  /** Null: it was not read, or it was kept before this was looked at and its file is gone. */
  fit: FitOne | null
  /** The one it was looked at with. */
  with: Delivery | null
  position: Position | null
  standing: Standing
  lost: NonNullable<SiteModel['fit']>['lost']
}
export interface Models {
  versions: Delivery[]
  /** As they are written. */
  raw: ReadonlyMap<string, SiteModel | NoModel>
  /** Where they go. */
  got: ReadonlyMap<string, SiteModel | NoModel>
  /** What is done to a discipline to put it there; also for its older versions. */
  move(stream: string): Position | null
  seats: Seat[]
  whole: boolean
  reading: { id: string; f: number } | null
}

export const readModel = (d: Delivery | undefined, o: Parameters<typeof siteModelOf>[2]): Promise<SiteModel | NoModel> => siteModelOf(d?.id ?? '', async () => { const k = await keptFile(d?.fileId); return k ? localCdeStore.getBlob(k.id) : null }, o)
const fileOf = (m: SiteModel | NoModel | null | undefined): FitFile | null => (m && typeof m === 'object' && m.fit ? { ...m.fit, heights: m.storeys.map((s) => s.z) } : null)

export function useModels(project: Project, /** Null: they are still being read. */ rows: readonly Row[] | null): Models {
  const versions = useMemo(() => officialStreams(project).flatMap((s) => latestIn(project, s) ?? []), [project]), key = versions.map((d) => d.id).join()
  const [raw, set] = useState<ReadonlyMap<string, SiteModel | NoModel>>(new Map()), [reading, setReading] = useState<Models['reading']>(null)
  useEffect(() => {
    const stop = new AbortController()
    void (async () => {
      for (const id of key.split(',').filter(Boolean)) {
        setReading({ id, f: 0 })
        const m = await readModel(project.deliveries.find((x) => x.id === id), { signal: stop.signal, tell: (f) => { if (!stop.signal.aborted) setReading({ id, f }) } }).catch((): NoModel => 'unreadable')
        if (stop.signal.aborted) return
        set((s) => new Map(s).set(id, m))
      }
      setReading(null)
    })()
    return () => stop.abort()
    // The file of a version never changes: another list of versions is what asks for more.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  const whole = !reading && versions.every((d) => raw.has(d.id))
  const positions = useMemo(() => positionsOf(rows ?? []), [rows]), olds = versions.flatMap((d) => { const p = positions.get(streamOf(d)); return p && p.from !== d.id ? [p.from] : [] }).join()
  // The version that a correction was said of, to know if the new one is written the same way.
  const [kept, setKept] = useState<ReadonlyMap<string, SiteModel | null>>(new Map())
  useEffect(() => { let here = true; void Promise.all(olds.split(',').filter(Boolean).map(async (id) => [id, await siteModelKept(id).catch(() => null)] as const)).then((l) => { if (here) setKept(new Map(l)) }); return () => { here = false } }, [olds])
  return useMemo(() => {
    const files = versions.map((d) => fileOf(raw.get(d.id))), ready = olds.split(',').filter(Boolean).every((id) => kept.has(id)), standing = versions.map((d, i): Standing => {
      const p = positions.get(streamOf(d)); if (!p) return 'none'
      if (p.from !== d.id && (!whole || !ready)) return 'none'
      return standingOf(p, { id: d.id, facts: files[i] }, fileOf(kept.get(p.from)), files.filter((f, k): f is FitFile => !!f && k !== i && !positions.has(streamOf(versions[k]))))
    })
    const moves = new Map(versions.flatMap((d, i) => { const p = positions.get(streamOf(d)); return p && standing[i] === 'used' ? [[streamOf(d), p] as const] : [] })), got = new Map([...raw].map(([id, m]) => { const d = versions.find((x) => x.id === id), p = d && moves.get(streamOf(d)); return [id, p && typeof m === 'object' ? placedModel(m, p) : m] as const }))
    const put = versions.map((d) => { const f = fileOf(got.get(d.id)), p = moves.get(streamOf(d)); return f && p && (p.dx || p.dy || p.dz || p.turnDeg) ? { ...f, moved: true } : f }), has = put.flatMap((f, i) => (f ? [i] : [])), all = whole && has.length > 1 ? fitAll(has.map((i) => put[i]!)) : null
    const seats = versions.map((d, i): Seat => { const k = has.indexOf(i), fit = all && k >= 0 ? all.each[k] : null; return { d, fit, with: fit && fit.with >= 0 ? versions[has[fit.with]] : null, position: positions.get(streamOf(d)) ?? null, standing: standing[i], lost: files[i]?.lost ?? [] } })
    return { versions, raw, got, move: (s) => moves.get(s) ?? null, seats, whole, reading }
  }, [versions, raw, positions, kept, olds, whole, reading])
}
