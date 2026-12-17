// ─── Saved views of a scene ───────────────────────────────────────────────────
// A view is what someone framed to make a point: where the camera stands, the
// cut, what is hidden and how the scan is coloured. Views in order are also
// the presentation and, in a shared link, the guided tour. Pure.

export type V3 = [number, number, number]
export type CutAxis = 'x' | 'y' | 'z'
export interface SceneCut { axis: CutAxis; offset: number; flipped?: boolean }
export type CloudColour = 'rgb' | 'elevation' | 'intensity' | 'classification' | 'flat'
export interface CloudLook { colour: CloudColour; size: number }

export interface SceneView {
  id: string
  name: string
  note?: string
  camera: { position: V3; target: V3 }
  cut?: SceneCut
  /** Ids of the scene's contents that are switched off in this view. */
  hidden?: string[]
  cloud?: CloudLook
  background?: string
  /** A picture shipped with the app (samples). The user's own live in the file store under `viewThumbKey`. */
  thumb?: string
}

export const MAX_VIEWS = 24
export const viewThumbKey = (id: string) => `view:${id}`
export const newViewId = () => `v_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

const num = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n)
const v3 = (v: unknown): v is V3 => Array.isArray(v) && v.length === 3 && v.every(num)
const COLOURS: readonly CloudColour[] = ['rgb', 'elevation', 'intensity', 'classification', 'flat']

export function cleanViews(v: unknown): SceneView[] {
  if (!Array.isArray(v)) return []
  return v.slice(0, MAX_VIEWS).flatMap((x): SceneView[] => {
    if (!x || typeof x.id !== 'string' || !x.camera || !v3(x.camera.position) || !v3(x.camera.target)) return []
    const cut = x.cut && ['x', 'y', 'z'].includes(x.cut.axis) && num(x.cut.offset) ? { axis: x.cut.axis as CutAxis, offset: x.cut.offset as number, ...(x.cut.flipped ? { flipped: true } : {}) } : undefined
    const cloud = x.cloud && COLOURS.includes(x.cloud.colour) && num(x.cloud.size) ? { colour: x.cloud.colour as CloudColour, size: x.cloud.size as number } : undefined
    return [{
      id: x.id, name: typeof x.name === 'string' ? x.name.slice(0, 80) : '', camera: { position: x.camera.position, target: x.camera.target },
      ...(typeof x.note === 'string' && x.note ? { note: x.note.slice(0, 600) } : {}), ...(cut ? { cut } : {}), ...(cloud ? { cloud } : {}),
      ...(Array.isArray(x.hidden) && x.hidden.length ? { hidden: x.hidden.filter((h: unknown) => typeof h === 'string') } : {}),
      ...(typeof x.background === 'string' ? { background: x.background } : {}), ...(typeof x.thumb === 'string' && x.thumb.startsWith('/') ? { thumb: x.thumb } : {}),
    }]
  })
}

export function moveView(views: SceneView[], id: string, to: number): SceneView[] {
  const i = views.findIndex((v) => v.id === id)
  if (i < 0) return views
  const out = [...views], [v] = out.splice(i, 1)
  out.splice(Math.max(0, Math.min(out.length, to)), 0, v)
  return out
}

/** The views as the guided tour a scene link can carry (lib/scene-doc/scene-story). */
export function viewsToStory(views: SceneView[]): { steps: Array<{ title: string; text: string; camera: SceneView['camera'] }> } | undefined {
  const steps = views.slice(0, 12).filter((v) => v.name.trim()).map((v) => ({ title: v.name, text: v.note?.trim() || v.name, camera: v.camera }))
  return steps.length ? { steps } : undefined
}

export interface Level { name: string; y: number }

/** Where to cut to see a storey from above: 1.2 m over its floor, under the next one. */
export function planCut(levels: Level[], i: number): number {
  const y = levels[i].y, next = levels.slice(i + 1).find((l) => l.y > y + 0.5)?.y
  return Math.min(y + 1.2, next !== undefined ? next - 0.2 : Infinity)
}

/** Storeys once each, lowest first. Federated models repeat them by name, often at a slightly different height. */
export function distinctLevels(levels: Level[]): Level[] {
  const out: Level[] = [], seen = new Set<string>()
  for (const l of [...levels].filter((x) => num(x.y)).sort((a, b) => a.y - b.y)) {
    const prev = out[out.length - 1]
    if (seen.has(l.name) || (prev && l.y - prev.y < 0.05)) continue
    seen.add(l.name)
    out.push(l)
  }
  return out
}

/** What the viewer is told for a named background. Its own "studio" follows the app theme; here dark means dark. */
export const backgroundSpec = (b: string): string => (b === 'studio' ? '#14161a' : b === 'paper' ? '#ffffff,#eceae4' : b) // theme-allow-color: sent to the 3D scene
