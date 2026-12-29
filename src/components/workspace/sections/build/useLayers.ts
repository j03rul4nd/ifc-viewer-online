// The two layers that weigh: the scan of the day and the map. They are only asked
// for when they are ticked, one scan at a time, and they say how they go.

import { useCallback, useEffect, useRef, useState } from 'react'
import type { ScanLay } from '../../../../lib/build/scan-place'
import { paperOf } from '../../../../lib/evidence/paper'
import { layPairs } from '../../../../lib/evidence/place'
import { fileOf, mapOf, siteModelKept } from '../../../../lib/evidence/store'
import type { Proof } from '../../../../lib/evidence/types'
import { MAP_CONSENT_DECLINED } from '../../../../lib/event-bus'
import type { BuildViewerHandle } from './BuildViewer'
import { useB } from './strings'

type Ask = BuildViewerHandle['ask']
/** Of a scan that somebody laid on a floor: from its metres to the ones of the project. */
async function layOf(projectId: string, p: Proof): Promise<ScanLay | null> {
  const o = (await mapOf(projectId))?.over?.find((x) => x.proof === p.id && !x.loose), l = o && layPairs(o.pairs)?.placement; if (!o || !l) return null
  const [paper, m] = [await paperOf(p.id, p.name, o.page), await siteModelKept(o.d)], s = typeof paper === 'string' ? null : paper.scan, floor = m?.storeys.find((x) => x.key === o.storey); if (!s || !floor) return null
  const size = l.scale / s.wide, c = Math.cos(l.rotation) * size, n = Math.sin(l.rotation) * size
  return { turnRad: l.rotation, size, x: l.x - (s.x0 * c - s.y1 * n), y: l.y - (s.x0 * n + s.y1 * c), z: floor.z - (s.floors[o.page - 1] ?? 0), unit: s.unit, up: s.up }
}
type Scan = '' | 'opening' | 'there' | 'unlaid' | 'gone' | 'failed'
/** `want`: the last one that is not after the day, or none. */
export function useScan3d(projectId: string, ask: Ask, ready: boolean, want: Proof | null): string {
  const { t } = useB(), [say, setSay] = useState<Scan>(''), busy = useRef(false), wanted = useRef<Proof | null>(want), there = useRef<{ proof: string; cloud: string } | null>(null), alive = useRef(true); wanted.current = want
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  const go = useCallback(async (): Promise<void> => {
    if (busy.current) return
    busy.current = true
    for (let last: string | null = null; alive.current;) {
      const p = wanted.current, id = p?.id ?? null; if (id === (there.current?.proof ?? null) || (id && id === last)) break
      last = id
      if (there.current) { if (there.current.cloud) await ask('remove-pointcloud', { cloudId: there.current.cloud }); there.current = null }
      if (!p) { setSay(''); continue }
      setSay('opening')
      const bytes = await (await fileOf(p.id, 'original'))?.arrayBuffer().catch(() => null); if (!bytes) { setSay('gone'); continue }
      if (wanted.current?.id !== p.id) { last = null; continue }
      const lay = await layOf(projectId, p).catch(() => null)
      const r = await ask('add-pointcloud', { name: p.name, bytes, frame: false }, [bytes]), cloud = (r.data as { cloudId?: string } | undefined)?.cloudId ?? (r as { cloudId?: string }).cloudId; if (!alive.current) return
      if (!r.ok || !cloud) { setSay('failed'); continue }
      there.current = { proof: p.id, cloud }
      let put = false
      if (lay) {
        let o = await ask('build', { scan: { cloudId: cloud, lay } }); if (o.data === 'wrong-up') { await ask('pointcloud-upaxis', { cloudId: cloud, upAxis: lay.up }); o = await ask('build', { scan: { cloudId: cloud, lay } }) }
        put = !!o.data && typeof o.data === 'object' && (await ask('pointcloud-placement', { cloudId: cloud, placement: o.data as Record<string, unknown> })).ok
      } else put = (await ask('build', { scan: { cloudId: cloud } })).data === true
      // In a place that nobody has said it would look as if it were built there.
      if (!put) { await ask('remove-pointcloud', { cloudId: cloud }); there.current = { proof: p.id, cloud: '' }; setSay('unlaid'); break }
      setSay('there')
    }
    busy.current = false
  }, [ask, projectId])
  useEffect(() => { if (ready) void go() }, [ready, want?.id, go])
  return say === 'opening' ? t('Opening the scan…') : say === 'unlaid' ? t('Nobody has laid this scan on a floor yet.') : say === 'gone' ? t('Its file is not in this browser.') : say === 'failed' ? t('This scan could not be opened.') : ''
}
type Ground = '' | 'opening' | 'around' | 'failed' | 'moved' | 'aside'
/** The model says nothing of where it is, or says it in a way that is not known: another one may. */
const noPlace = (e?: string): boolean => /not georeferenced|not recognised/i.test(e ?? '')
/** The map under the models. It takes its place from one that says where it is and stands there: of one that somebody moved, the map would be off by as much. The viewer asks for permission and says of whom the map is. It answers when all it was asked for is standing: so first the ground alone, and then the buildings around, that may take minutes. */
export function useGround(ask: Ask, standing: number, unmoved: () => readonly string[], on: boolean, off: () => void): string {
  const { t } = useB(), [say, setSay] = useState<Ground>(''), ready = standing > 0, was = useRef(false), tried = useRef(new Set<string>()), list = useRef(unmoved), turn = useRef(0), offNow = useRef(off); offNow.current = off; list.current = unmoved
  useEffect(() => {
    // One that arrives later may be the one that knows.
    const more = on && was.current && (say === 'failed' || say === 'moved') && list.current().some((m) => !tried.current.has(m))
    if (!ready || (on === was.current && !more)) return
    if (!more) tried.current.clear()
    was.current = on; const mine = ++turn.current, late = (): boolean => mine !== turn.current
    if (!on) { setSay(''); void ask('set-site', { site: { enabled: false } }); return }
    setSay('opening')
    void (async () => {
      let r: { ok: boolean; error?: string; data?: unknown } = { ok: false }
      for (const model of [...list.current()]) {
        if (tried.current.has(model)) continue
        tried.current.add(model); r = await ask('set-site', { site: { enabled: true, stay: true, vehicles: false, buildings: false, model } }); if (late()) return
        if (r.ok || !noPlace(r.error)) { for (const m of list.current()) tried.current.add(m); break }
      }
      if (!r.ok) { if (r.error === MAP_CONSENT_DECLINED) { setSay(''); offNow.current() } else setSay(tried.current.size ? 'failed' : 'moved'); return }
      setSay('around')
      r = await ask('set-site', { site: { enabled: true, stay: true, vehicles: false, buildings: true } }); if (!late()) setSay((r.data as { setAside?: number } | undefined)?.setAside ? 'aside' : '')
    })()
  }, [ask, ready, on, standing, say])
  return say === 'opening' ? t('Bringing the map…') : say === 'around' ? t('The map is there. The buildings around are still coming.') : say === 'aside' ? t('What the map has standing on the job is not drawn.') : say === 'failed' ? t('The map could not be put: the model may not say where it is, or there is no connection.') : say === 'moved' ? t('These models have been moved from the place their files say, so a map under them would not match.') : ''
}
/** Where the photos of a day were taken, to put their pins: only on floors whose height is known already. */
export function useFloors(ds: string): ReadonlyMap<string, number> {
  const [got, set] = useState<ReadonlyMap<string, number>>(new Map())
  useEffect(() => { let on = true; if (ds) void Promise.all(ds.split(',').map(async (d) => ({ d, m: await siteModelKept(d) }))).then((l) => { if (on) set(new Map(l.flatMap(({ d, m }) => (m?.storeys ?? []).map((s) => [`${d}|${s.key}`, s.z] as const)))) }); return () => { on = false } }, [ds])
  return got
}
/** Whether a map can go under them: not when all of them have been read and none says where it is. */
export function useSomewhere(ds: string): boolean {
  const [no, set] = useState(false)
  useEffect(() => { let on = true; if (ds) void Promise.all(ds.split(',').map(siteModelKept)).then((l) => { if (on) set(l.length > 0 && l.every((m) => m?.geo?.status === 'none' || m?.geo?.status === 'invalid')) }); return () => { on = false } }, [ds])
  return !no
}
