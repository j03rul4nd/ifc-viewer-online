// ─── Opening a version, or a scene of it ──────────────────────────────────────
// The models that are on screen already are not loaded again. The first one of
// the scene goes first: it is what the person asked for, and the others are drawn
// around it (docs/OPEN_MINE.md, "Opening").

import { modelRegistry } from '../model-registry'
import { submitIfcFiles, submitIfcUrls } from '../loading'
import { useSceneStore } from '../../stores/sceneStore'
import { useUIStore } from '../../stores/uiStore'
import type { Delivery, Project } from '../workspace/projects/model'
import { DEFAULT_HIDDEN_TYPES } from '../ifc-classes'
import { buildSceneDoc } from '../scene-doc/scene-doc'
import type { ShowModel, ShownDoc } from '../scene-doc/scene-show'
import { applyData, applyLook, applyMap, applySun, v3 } from './apply'
import { asFile, fileOf, type Got, type Why } from './bring'
import type { Scene } from './scenes'
import { handsNow, quietly, useMine, type Hands, type Own, type Told } from './state'

let turn = 0, stop: AbortController | null = null
/** What was being brought is left. What is on screen stays. */
export function leave(): void { turn++; stop?.abort(); useMine.getState().set({ step: null }) }

const set = (p: Parameters<ReturnType<typeof useMine.getState>['set']>[0]): void => useMine.getState().set(p)
const onScreen = (has: (own: Own) => boolean): string | undefined => { const { of } = useMine.getState(); return useSceneStore.getState().models.find((m) => of[m.id] && has(of[m.id]))?.id }
async function projects(): Promise<Project[]> { const { loadProjects } = await import('../workspace/projects/store'); return loadProjects() }

/** A model that was dropped, or came by another way, and is a version of a project: by its name and its size, as the comparison does. */
export function knownAs(modelId: string, list: readonly Project[]): Own | null {
  const had = useMine.getState().of[modelId]; if (had) return list.some((p) => p.id === had.projectId && p.deliveries.some((d) => d.id === had.deliveryId)) ? had : null
  const e = modelRegistry.get(modelId), size = e?.ifcBuffer.byteLength; if (!e || !size) return null
  const at = new URLSearchParams(location.search).get('together')
  for (const p of [...list].filter((x) => !x.archived).sort((a, b) => Number(b.id === at) - Number(a.id === at))) for (const d of [...p.deliveries].reverse()) if (d.fileName === e.fileName && d.size === size) return { projectId: p.id, stream: d.stream ?? '', deliveryId: d.id }
  return null
}

type Loaded = { ok: true; id: string } | { ok: false; why: Why }
async function load(file: File, own: Own | null, frame: boolean): Promise<Loaded> {
  const [h] = submitIfcFiles([file], { origin: 'upload', frame }), r = await h.settled
  if (r.status !== 'loaded') return { ok: false, why: r.status === 'cancelled' ? 'stopped' : 'failed' }
  if (own) set({ of: { ...useMine.getState().of, [r.resultId]: own } })
  return { ok: true, id: r.resultId }
}
async function bringVersion(p: Project, d: Delivery, frame: boolean, mine: () => boolean): Promise<Loaded> {
  const own: Own = { projectId: p.id, stream: d.stream ?? '', deliveryId: d.id }, list = [p]
  const there = onScreen((o) => o.deliveryId === d.id) ?? useSceneStore.getState().models.find((m) => knownAs(m.id, list)?.deliveryId === d.id)?.id
  if (there) { set({ of: { ...useMine.getState().of, [there]: own } }); return { ok: true, id: there } }
  set({ step: { name: d.fileName, pct: null, what: 'open' } })
  const got: Got = await fileOf(p, d, (pct) => { if (mine()) set({ step: { name: d.fileName, pct, what: 'bring' } }) }, stop?.signal)
  if (!mine()) return { ok: false, why: 'stopped' }
  if (!got.ok) return got
  set({ step: { name: d.fileName, pct: null, what: 'open' } })
  return load(got.file, own, frame)
}
/** One of the models that go beside it. Null: it is said why. */
async function beside(m: ShowModel, home: Project, all: readonly Project[], taken: ReadonlySet<string>, mine: () => boolean): Promise<Loaded> {
  if (m.stream !== undefined) {
    const p = m.project ? all.find((x) => x.id === m.project) : home; if (!p) return { ok: false, why: 'none' }
    const { latestIn } = await import('../workspace/projects/model'), d = (m.delivery && p.deliveries.find((x) => x.id === m.delivery)) || latestIn(p, m.stream)
    return d ? bringVersion(p, d, false, mine) : { ok: false, why: 'none' }
  }
  const same = useSceneStore.getState().models.find((x) => x.fileName === m.name && !taken.has(x.id) && !useMine.getState().of[x.id]); if (same) return { ok: true, id: same.id }
  set({ step: { name: m.name, pct: null, what: 'open' } })
  if (m.url) { const [h] = submitIfcUrls([{ url: m.url, fileName: m.name }], { origin: 'url' }), r = await h.settled; return r.status === 'loaded' ? { ok: true, id: r.resultId } : { ok: false, why: 'failed' } }
  if (!m.file) return { ok: false, why: 'none' }
  const { localCdeStore } = await import('../workspace/cde/store'), b = await localCdeStore.getBlob(m.file)
  return b ? load(asFile(b, { fileName: m.name, at: '1970-01-01T00:00:00Z' }), null, false) : { ok: false, why: 'none' }
}

export interface Asked { project: Project; delivery: Delivery; /** Null: the model alone. */ scene: Scene | null; /** Of a version that is nowhere, given by hand. */ file?: File }
/** Null when it is open. Otherwise, why its model is not. */
export async function openMine({ project, delivery, scene, file }: Asked): Promise<Why | null> {
  const n = ++turn, mine = (): boolean => n === turn, hands = handsNow()
  stop?.abort(); stop = new AbortController()
  set({ told: [], step: { name: delivery.fileName, pct: null, what: 'open' } })
  useUIStore.setState({ validationPanelOpen: false })
  const show = scene?.doc.show, exact = !!show?.camera
  const end = (why: Why | null): Why | null => { if (mine()) set({ step: null }); return why }
  // With nothing on screen, the camera is there before the model: what is drawn first is what is going to be seen.
  const cam = show?.camera, api0 = hands?.api(); if (cam && api0 && !useSceneStore.getState().models.length) api0.setCameraLookAt(v3(cam.position), v3(cam.target), false)
  return quietly(async () => {
    const own: Own = { projectId: project.id, stream: delivery.stream ?? '', deliveryId: delivery.id }
    const main = file ? await load(file, own, !exact) : await bringVersion(project, delivery, !exact, mine)
    if (!mine()) return end('stopped')
    if (!main.ok) return end(main.why)
    if (!scene || !show || !hands) {
      useSceneStore.getState().setActiveModel(main.id); hands?.api()?.setActiveModel(main.id)
      if (hands && useMine.getState().now) await alone(hands, main.id, delivery.fileName, () => !mine()); else reveal(main.id)
      set({ now: null }); void cover(delivery.sha256); return end(null)
    }
    set({ now: scene })
    const seats = new Map([[show.models[0].m, main.id]]), rest = show.models.slice(1), told: Told[] = []
    // What was asked for is seen now, as it goes, while the ones beside it come.
    const first = applyLook(hands, scene.doc, new Map(seats), false).catch(() => [])
    const all = rest.length ? await projects() : []
    for (const m of rest) {
      const r = await beside(m, project, all, new Set(seats.values()), mine)
      if (!mine()) return end('stopped')
      if (r.ok) seats.set(m.m, r.id); else if (r.why !== 'stopped') told.push({ k: 'model', name: m.name, why: r.why })
    }
    await first
    told.push(...await applyLook(hands, scene.doc, seats))
    if (!mine()) return end('stopped')
    const more = (l: readonly Told[]): void => { if (mine() && l.length) set({ told: [...useMine.getState().told, ...l] }) }, api = hands.api()
    set({ told, step: null })
    // Each of these takes what the network takes, and the model is already there to be used.
    void applyData(scene.doc, () => !mine(), scene.id).then(more, () => more([{ k: 'data' }]))
    if (api) void applyMap(api, scene.doc, seats, () => !mine()).then(more, () => more([{ k: 'map', declined: false }])).then(() => { if (mine()) return applySun(scene.doc.view.solar) })
    return null
  })
}
/** The picture of a version is of when somebody has seen it: the first time, it is taken. */
async function cover(sha: string): Promise<void> {
  const { pictureOf, keepPicture } = await import('../compare/any/pictures'), key = `sha:${sha}`; if (await pictureOf(key)) return
  await new Promise((r) => setTimeout(r, 1500))
  const api = handsNow()?.api(), { models } = useSceneStore.getState(); if (!api || models.filter((m) => m.visible).length !== 1) return
  const { pictureOfNow } = await import('./capture'), p = await pictureOfNow(api); if (p) await keepPicture(key, p)
}
/** After a scene: nothing of it stays on, and what it brought is only not seen. */
async function alone(hands: Hands, id: string, name: string, gone: () => boolean): Promise<void> {
  const seats = new Map([['a', id]]), doc: ShownDoc = { ...buildSceneDoc({ meta: { title: name }, models: [], layers: [], twin: { sources: [], bindings: [] }, view: {} }), show: { models: [{ m: 'a', name, visible: true, opacity: 1 }], see: DEFAULT_HIDDEN_TYPES.map((c) => ({ m: '*', class: c })) } }
  await applyLook(hands, doc, seats)
  const api = hands.api(); api?.frameActiveModel()
  void applyData(doc, gone); if (api) void applyMap(api, doc, seats, gone).then(() => { if (!gone()) api.frameActiveModel() }, () => undefined)
}
/** A model alone that was on screen and hidden by a scene is seen again. */
function reveal(id: string): void {
  const s = useSceneStore.getState(); if (s.models.find((m) => m.id === id)?.visible) return
  s.setModelVisible(id, true); handsNow()?.api()?.setModelVisible(id, true)
}
/** What is on screen is not that scene any more. */
export const forgetScene = (): void => set({ now: null, told: [] })
