// ─── The scenes of a project ──────────────────────────────────────────────────
// Each one is a row of the project (../evidence/rows): it travels, joins and goes
// in the copies with the rest of it (docs/OPEN_MINE.md, "Where it lives").
// What is saved is never written over: a scene is the last view that somebody
// saved of it, and what two people saved at once is there twice.

import { tellRows, untellRows, type Kinds, type Line, type Row, type Telling } from '../evidence/rows'
import { keyless, readShownDoc, type ShownDoc } from '../scene-doc/scene-show'

export interface SceneView { id: string; /** The one it was made from. */ on: string | null; doc: unknown; /** A small picture, as a data address. */ picture?: string }
export interface SceneSaid {
  name: string
  /** The discipline it is of ('' is the project's own). */
  stream: string
  view: SceneView
  order: number
  /** When it was marked to open always like this; '' when it was taken off. */
  always: string
  /** The views that are deleted. One that was saved meanwhile stays. */
  off: string[]
}
export interface Scene {
  /** Of the row, and of the view when it is a second one of the same row. */
  key: string
  id: string
  projectId: string
  stream: string
  name: string
  doc: ShownDoc
  picture?: string
  view: string
  by: string
  at: string
  order: number
  always: string
  /** Saved at the same time as another one: it is shown with who made it. */
  twin: boolean
}

const PICTURE = /^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/
type Said = Line<Kinds['scene']>
const last = (l: readonly Said[], k: keyof SceneSaid): unknown => { let v: unknown; for (const s of l) if (s.set[k] !== undefined) v = s.set[k]; return v }
const isView = (v: unknown): v is SceneView => { const x = v as SceneView; return !!x && typeof x === 'object' && typeof x.id === 'string' && !!x.doc && typeof x.doc === 'object' }

/** The scenes of one row. More than one only when somebody saved without having seen what the other one saved. */
function ofRow(r: Row<'scene'>): Scene[] {
  const all = r.said.filter((s) => isView(s.set.view)), said = r.said.filter((s) => !s.undone).sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : a.id < b.id ? -1 : 1))
  const from = new Map(all.map((s) => [s.set.view!.id, s.set.view!.on])), off = new Set(said.flatMap((s) => (Array.isArray(s.set.off) ? s.set.off : []))), under = new Set<string>()
  const views = said.filter((s) => isView(s.set.view))
  // What was undone still says what came from what.
  for (const s of views) for (let at = s.set.view!.on, n = 0; at && !under.has(at) && n < 5000; at = from.get(at) ?? null, n++) under.add(at)
  const live = views.filter((s) => !under.has(s.set.view!.id) && !off.has(s.set.view!.id)), name = last(said, 'name'), stream = last(said, 'stream'), order = last(said, 'order'), always = last(said, 'always')
  if (typeof name !== 'string') return []
  return live.reverse().flatMap((s, i) => {
    const v = s.set.view!, doc = readShownDoc(v.doc)
    return doc ? [{
      key: i ? `${r.id}~${v.id}` : r.id, id: r.id, projectId: r.projectId, stream: typeof stream === 'string' ? stream : '', name, doc, ...(v.picture && PICTURE.test(v.picture) ? { picture: v.picture } : {}),
      view: v.id, by: s.by, at: s.at, order: typeof order === 'number' ? order : 0, always: !i && typeof always === 'string' ? always : '', twin: i > 0,
    }] : []
  })
}
/** The scenes of a project, in their order. */
export function scenesIn(rows: readonly Row[]): Scene[] {
  return rows.flatMap((r) => ((r.kind as string) === 'scene' ? ofRow(r as unknown as Row<'scene'>) : [])).sort((a, b) => a.order - b.order || (a.id === b.id ? Number(a.twin) - Number(b.twin) : a.id < b.id ? -1 : 1))
}
export const scenesOf = (list: readonly Scene[], stream: string): Scene[] => list.filter((s) => s.stream === stream)
/** The one that a discipline always opens with: the last one that was marked. */
export const alwaysOf = (list: readonly Scene[], stream: string): Scene | null => scenesOf(list, stream).filter((s) => s.always).sort((a, b) => b.always.localeCompare(a.always))[0] ?? null

// ── Saying ────────────────────────────────────────────────────────────────────

const uid = (): string => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`)
export const cleanName = (s: string): string => s.replace(/\s+/g, ' ').trim().slice(0, 80)
export interface Draft { doc: ShownDoc; picture?: string }
const viewOf = (d: Draft, on: string | null): SceneView => ({ id: uid(), on, doc: keyless(d.doc).value, ...(d.picture && PICTURE.test(d.picture) ? { picture: d.picture } : {}) })
const tell = (projectId: string, by: string, id: string, set: Partial<SceneSaid>): Promise<string | null> => tellRows(projectId, by, 'person', [{ id, kind: 'scene', set } as Telling])

/** Null: it could not be kept. */
export async function saveScene(projectId: string, by: string, s: Draft & { name: string; stream: string; order: number }): Promise<string | null> {
  const id = `scene:${uid()}`, name = cleanName(s.name)
  if (!name) return null
  return (await tell(projectId, by, id, { name, stream: s.stream, order: s.order, view: viewOf(s, null) })) ? id : null
}
/** Each one gives what undoes it, or null when nothing was written. */
export const updateScene = (s: Scene, by: string, d: Draft): Promise<string | null> => tell(s.projectId, by, s.id, { view: viewOf(d, s.view) })
export const markAlways = (s: Scene, by: string, on: boolean): Promise<string | null> => tell(s.projectId, by, s.id, { always: on ? new Date().toISOString() : '' })
export const deleteScene = (s: Scene, by: string): Promise<string | null> => tell(s.projectId, by, s.id, { off: [s.view] })
/** The second one of two takes its name with it, and is a scene of its own. */
export async function renameScene(s: Scene, by: string, to: string): Promise<string | null> {
  const name = cleanName(to); if (!name) return null
  if (!s.twin) return tell(s.projectId, by, s.id, { name })
  return tellRows(s.projectId, by, 'person', [{ id: `scene:${uid()}`, kind: 'scene', set: { name, stream: s.stream, order: s.order, view: viewOf(s, null) } }, { id: s.id, kind: 'scene', set: { off: [s.view] } }] as Telling[])
}
export const undoScene = untellRows
/** Puts them in this order. */
export function orderScenes(list: readonly Scene[], by: string): Promise<string | null> {
  const rows = [...new Map(list.map((s) => [s.id, s])).values()]
  return rows.length ? tellRows(rows[0].projectId, by, 'person', rows.flatMap((s, i) => (s.order === i + 1 ? [] : [{ id: s.id, kind: 'scene', set: { order: i + 1 } } as Telling]))) : Promise.resolve('')
}
/** The models beside it say from now on which project they are of; the one it is of is the one of the other project. */
export function docFor(doc: ShownDoc, from: string, stream: string): ShownDoc {
  const [own, ...rest] = doc.show.models, { project: _p, delivery: _d, file: _f, url: _u, ...first } = own
  return { ...doc, show: { ...doc.show, models: [{ ...first, stream }, ...rest.map((m) => (m.stream !== undefined && !m.project ? { ...m, project: from } : m))] } }
}
export const copyScene = (s: Scene, by: string, to: { projectId: string; stream: string; order: number }): Promise<string | null> =>
  saveScene(to.projectId, by, { name: s.name, stream: to.stream, order: to.order, doc: docFor(s.doc, s.projectId, to.stream), picture: s.picture })
