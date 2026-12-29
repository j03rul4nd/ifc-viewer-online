// The current version of each discipline, read once, and where each one goes:
// what somebody said of its place, checked again when a new version arrives.
// Everything of the page takes the models from here, already in their place.

import { useEffect, useMemo, useState } from 'react'
import { positionsFor, type Position } from '../../../../lib/evidence/positions'
import type { Row } from '../../../../lib/evidence/rows'
import { saidOf, seatsOf, suspects, type Seat } from '../../../../lib/evidence/seats'
import { siteModelOf, type NoModel } from '../../../../lib/evidence/site-model'
import { siteModelKept, type SiteModel } from '../../../../lib/evidence/store'
import { localCdeStore } from '../../../../lib/workspace/cde/store'
import { officialStreams } from '../../../../lib/workspace/projects/lines'
import { latestIn, streamOf, type Delivery, type Project } from '../../../../lib/workspace/projects/model'
import { keptFile } from '../../../../lib/workspace/projects/store'

export type { Seat }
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
  /** Two do not agree, and it is being looked at which of them moved: until then nobody is told to be out of place. */
  doubt: boolean
  reading: { id: string; f: number } | null
}

export const readModel = (d: Delivery | undefined, o: Parameters<typeof siteModelOf>[2]): Promise<SiteModel | NoModel> => siteModelOf(d?.id ?? '', async () => { const k = await keptFile(d?.fileId); return k ? localCdeStore.getBlob(k.id) : null }, o)

export function useModels(project: Project, /** Null: they are still being read. */ rows: readonly Row[] | null): Models {
  const versions = useMemo(() => officialStreams(project).flatMap((s) => latestIn(project, s) ?? []), [project]), key = versions.map((d) => d.id).join()
  const [raw, set] = useState<ReadonlyMap<string, SiteModel | NoModel>>(new Map()), [reading, setReading] = useState<Models['reading']>(null)
  // What could not be read without network is read when it comes back.
  const [turn, setTurn] = useState(0), cut = versions.some((d) => raw.get(d.id) === 'no-network')
  useEffect(() => { if (!cut) return; const again = (): void => setTurn((n) => n + 1); addEventListener('online', again); return () => removeEventListener('online', again) }, [cut])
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
  }, [key, turn])
  const whole = !reading && versions.every((d) => raw.has(d.id))
  const positions = useMemo(() => positionsFor(rows ?? [], versions), [rows, versions]), olds = saidOf(versions, positions).join()
  // The version that a correction was said of, to know if the new one is written the same way.
  const [kept, setKept] = useState<ReadonlyMap<string, SiteModel | null>>(new Map())
  useEffect(() => { let here = true; const stop = new AbortController(); void Promise.all(olds.split(',').filter(Boolean).map(async (id) => {
    // Kept, or read again from its file: in a copy taken to another computer nothing was read yet.
    const m = await siteModelKept(id).catch(() => null), got = m?.fit ? m : await readModel(project.deliveries.find((x) => x.id === id), { signal: stop.signal }).catch(() => null)
    return [id, got && typeof got === 'object' ? got : m] as const
  })).then((l) => { if (here) setKept(new Map(l)) }); return () => { here = false; stop.abort() }
    // As above: the file of a version never changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [olds])
  const ready = whole && olds.split(',').filter(Boolean).every((id) => kept.has(id)), first = useMemo(() => seatsOf(versions, raw, positions, kept, ready), [versions, raw, positions, kept, ready])
  const before = useMemo(() => suspects(project, first), [project, first]), asked = [...before.values()].map((d) => d.id).join(), [olders, setOlders] = useState<ReadonlyMap<string, SiteModel | null>>(new Map())
  useEffect(() => {
    const stop = new AbortController()
    void (async () => { for (const id of asked.split(',').filter(Boolean)) { const m = await readModel(project.deliveries.find((x) => x.id === id), { signal: stop.signal }).catch(() => null); if (stop.signal.aborted) return; setOlders((s) => new Map(s).set(id, m && typeof m === 'object' ? m : null)) } })()
    return () => stop.abort()
    // As above: the file of a version never changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asked])
  const doubt = asked.split(',').filter(Boolean).some((id) => !olders.has(id))
  return useMemo(() => {
    const { seats, moves, got } = before.size && !doubt ? seatsOf(versions, raw, positions, new Map([...olders, ...kept]), ready, before) : first
    return { versions, raw, got, move: (s) => moves.get(s) ?? null, seats, whole, doubt, reading }
  }, [versions, raw, positions, kept, olders, before, doubt, first, ready, whole, reading])
}
