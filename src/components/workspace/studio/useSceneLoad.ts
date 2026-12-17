// Puts a scene's contents in the viewer, in the plan's order, and keeps up when
// one is added or removed while the studio is open.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CdeFile, CdeState } from '../../../lib/workspace/cde/model'
import type { CdeStore } from '../../../lib/workspace/cde/store'
import { planScene, type FileScene, type SceneStep } from '../../../lib/workspace/cde/file-scenes'
import { vectorToGeoJsonText } from '../../../lib/workspace/cde/geo-files'
import type { Tx } from '../i18n'
import type { Reply, Send } from './useViewer'

export type LoadState = 'wait' | 'run' | 'ok' | 'fail'
export interface Content { id: string; step: SceneStep; state: LoadState; error?: string; viewerId?: string }

const idOf = (s: SceneStep) => (s.op === 'site' ? 'site' : s.fileId)

export function useSceneLoad({ scene, cde, store, ready, send, tx, onFirst, onDone }: {
  scene: FileScene; cde: CdeState | null; store: CdeStore; ready: boolean; send: Send; tx: Tx
  /** The first thing is in: frame it, so there is something to look at while the rest comes. */
  onFirst: () => void
  onDone: () => void
}) {
  const plan = useMemo(() => planScene(scene, cde ?? { v: 1, nodes: {}, versions: {} } as unknown as CdeState), [scene.fileIds, scene.links, scene.map, scene.terrain, cde]) // eslint-disable-line react-hooks/exhaustive-deps
  const [status, setStatus] = useState<Record<string, Omit<Content, 'id' | 'step'>>>({})
  const started = useRef(new Set<string>())
  const viewer = useRef(new Map<string, string>())
  const queue = useRef<Promise<void>>(Promise.resolve())
  const alive = useRef(true)
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])

  const load = useCallback(async (st: SceneStep): Promise<Reply> => {
    const bytes = async (id: string) => {
      const b = await store.getBlob(id)
      if (!b) throw new Error(tx('This file has no contents on this device.'))
      return b
    }
    switch (st.op) {
      case 'model':
        if (st.url) return send('load', { url: st.url, name: st.name })
        { const buf = await (await bytes(st.fileId)).arrayBuffer(); return send('load-bytes', { name: st.name, bytes: buf }, [buf]) }
      case 'cloud': {
        if (st.url) {
          const res = await fetch(st.url)
          if (!res.ok) throw new Error(`${st.name}: ${res.status}`)
          const buf = await res.arrayBuffer()
          return send('add-pointcloud', { name: st.name, bytes: buf }, [buf])
        }
        const buf = await (await bytes(st.fileId)).arrayBuffer()
        return send('add-pointcloud', { name: st.name, bytes: buf }, [buf])
      }
      case 'site': return send('set-site', { site: { enabled: true, terrain: st.terrain, buildings: true } })
      case 'vector': {
        const f = cde?.nodes[st.fileId] as CdeFile | undefined
        const text = f ? vectorToGeoJsonText(f.name, await (await bytes(st.fileId)).text()) : null
        return text ? send('add-layer', { layer: { geojson: text, name: st.name } }) : { ok: false, error: tx('The file could not be read as a map layer.') }
      }
      case 'wfs': return send('add-layer', { layer: { wfs: st.url, name: st.name, ...(st.typeName ? { typeName: st.typeName } : {}) } })
      case 'geojson-url': return send('add-layer', { layer: { url: st.url, name: st.name } })
    }
  }, [store, cde, send, tx])

  useEffect(() => {
    if (!ready) return
    const now = new Set(plan.steps.map(idOf))
    for (const id of [...started.current]) {
      if (now.has(id)) continue
      started.current.delete(id)
      const vid = viewer.current.get(id)
      viewer.current.delete(id)
      if (id === 'site') void send('set-site', { site: { enabled: false } })
      else if (vid?.startsWith('pc-')) void send('remove-pointcloud', { cloudId: vid })
      else if (vid) void send('remove-model', { modelId: vid })
    }
    const fresh = plan.steps.filter((s) => !started.current.has(idOf(s)))
    if (!fresh.length) return
    const first = started.current.size === 0
    for (const s of fresh) started.current.add(idOf(s))
    queue.current = queue.current.then(async () => {
      let shown = false
      for (const st of fresh) {
        const id = idOf(st)
        if (!alive.current) return
        if (!started.current.has(id)) continue // removed while it waited
        setStatus((p) => ({ ...p, [id]: { state: 'run' } }))
        let r: Reply
        try { r = await load(st) } catch (e) { r = { ok: false, error: e instanceof Error ? e.message : String(e) } }
        if (!alive.current) return
        const vid = r.modelId ?? (r.data as { cloudId?: string } | undefined)?.cloudId
        if (vid) viewer.current.set(id, vid)
        const error = r.ok ? undefined : r.error === 'map-consent-declined' ? tx('Map tiles were declined, so there is no map.') : r.error === 'timeout' ? tx('It took too long to open.') : r.error
        setStatus((p) => ({ ...p, [id]: { state: r.ok ? 'ok' : 'fail', error, viewerId: vid } }))
        if (r.ok && first && !shown) { shown = true; onFirst() }
      }
      if (first) onDone()
    })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, plan])

  const contents: Content[] = plan.steps.map((step) => { const id = idOf(step); return { id, step, ...(status[id] ?? { state: 'wait' as const }) } })
  return { contents, plan, viewerId: (id: string) => viewer.current.get(id) }
}
