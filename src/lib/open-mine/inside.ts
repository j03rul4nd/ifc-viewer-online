// ─── What a model on screen has, for the rules ────────────────────────────────
// Storeys and classes come from the viewer. Layers, systems, classifications and
// properties are read from the file by a worker, the first time that they are asked.

import type { GroupsIn, GroupsOut } from '../../workers/ifc-groups.worker'
import { modelRegistry } from '../model-registry'
import type { SeeRule } from '../scene-doc/scene-show'
import type { ViewerAPI } from '../viewer'
import { useSceneStore } from '../../stores/sceneStore'
import type { GroupList } from './groups'
import { keepReach, reachKept } from './reach-kept'
import { isDeep, ruleKey, type Inside } from './see'

interface Reader { match(rules: SeeRule[]): Promise<number[][] | null>; list(): Promise<GroupList | null>; close(): void }
const readers = new Map<string, Reader>(), storeys = new Map<string, Promise<Inside['storeys']>>(), reached = new Map<string, number[]>(), types = new Map<string, Promise<Map<number, string>>>()

type Ask = { type: 'match'; rules: SeeRule[] } | { type: 'list' }
function readerOf(modelId: string): Reader | null {
  const had = readers.get(modelId); if (had) return had
  const bytes = modelRegistry.getBuffer(modelId); if (!bytes) return null
  const w = new Worker(new URL('../../workers/ifc-groups.worker.ts', import.meta.url), { type: 'module', name: 'ifc-groups' }), waiting = new Map<number, (m: GroupsOut | null) => void>(); let n = 0, dead = false
  const fail = (): void => { dead = true; for (const f of waiting.values()) f(null); waiting.clear(); w.terminate(); readers.delete(modelId) }
  w.onmessage = (e: MessageEvent<GroupsOut>) => { const m = e.data; if (m.type === 'failed') { fail(); return } waiting.get(m.n)?.(m); waiting.delete(m.n) }
  w.onerror = (e) => { e.preventDefault(); fail() }
  const ask = (m: Ask): Promise<GroupsOut | null> => (dead ? Promise.resolve(null) : new Promise((res) => { waiting.set(++n, res); w.postMessage({ ...m, n } satisfies GroupsIn) }))
  const r: Reader = {
    match: async (rules) => { const m = await ask({ type: 'match', rules }); return m?.type === 'match' ? m.ids : null },
    list: async () => { const m = await ask({ type: 'list' }); return m?.type === 'list' ? m.list : null },
    close: fail,
  }
  w.postMessage({ type: 'open', blob: new Blob([bytes]) } satisfies GroupsIn)
  readers.set(modelId, r)
  return r
}
/** Null: the file is not behind this model, or it could not be read. */
export const groupsOf = (modelId: string): Promise<GroupList | null> => readerOf(modelId)?.list() ?? Promise.resolve(null)
/** The worker and what it has are let go: the next time they are read again. */
export function letGo(modelId?: string): void {
  for (const [id, r] of [...readers]) if (!modelId || id === modelId) r.close()
  for (const m of [storeys, types]) for (const id of [...m.keys()]) if ((!modelId || id === modelId) && !modelRegistry.get(id)) m.delete(id)
  for (const k of [...reached.keys()]) if (!modelRegistry.get(k.slice(0, k.indexOf('\n')))) reached.delete(k)
}

/** Element → its class, of what has a shape: the file has more classes, and nobody sees a property set. */
function typesOf(api: ViewerAPI, modelId: string): Promise<Map<number, string>> {
  let t = types.get(modelId)
  if (!t) {
    t = (async () => {
      const cats = useSceneStore.getState().models.find((m) => m.id === modelId)?.categories ?? [], f = api.getFragmentsModel(modelId) as { getItemsIdsWithGeometry?(): Promise<number[]> } | null
      const drawn = await f?.getItemsIdsWithGeometry?.().then((l) => new Set(l), () => null)
      return new Map(cats.flatMap((c) => c.elementIds.flatMap((i) => (!drawn || drawn.has(i) ? [[i, c.id] as const] : []))))
    })()
    types.set(modelId, t)
  }
  return t
}

/** With all that these rules need of it. `quick`: what would need the file to be read is left for later. */
export async function insideOf(api: ViewerAPI, modelId: string, rules: readonly SeeRule[], quick = false): Promise<Inside> {
  let s = storeys.get(modelId)
  if (!s) { s = api.getStoreys(modelId).then((l) => l.map((x) => ({ name: x.name, ids: x.elementIds }))); storeys.set(modelId, s) }
  const key = (r: SeeRule): string => `${modelId}\n${ruleKey({ ...r, m: '' })}`, file = modelRegistry.get(modelId)?.opfsCacheKey ?? '', bare = (r: SeeRule): string => ruleKey({ ...r, m: '' })
  let deep = rules.filter((r) => isDeep(r) && !reached.has(key(r)))
  if (deep.length && file) { const had = await reachKept(file, deep.map(bare)); deep = deep.filter((r, i) => { const l = had[i]; if (l) reached.set(key(r), l); return !l }) }
  if (deep.length && !quick) {
    const ids = await readerOf(modelId)?.match([...deep]); ids?.forEach((l, i) => reached.set(key(deep[i]), l))
    if (ids && file) void keepReach(file, ids.map((l, i) => [bare(deep[i]), l] as const))
  }
  const guids = [...new Set(rules.flatMap((r) => r.ids ?? []))], at = guids.length ? await api.getIdsByGuids(guids, modelId) : []
  return { types: await typesOf(api, modelId), storeys: await s, reach: (r) => reached.get(key(r)), byGuid: new Map(guids.flatMap((g, i) => (at[i] === null || at[i] === undefined ? [] : [[g, at[i]!] as const]))) }
}
