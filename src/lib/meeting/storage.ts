// ─── Saved presentations, in this browser ────────────────────────────────────
// Local only: titles, notes and decisions never leave the device. Sanitised on
// every read, so an old or hand-edited entry cannot break the player.

import type { BcfClippingPlane, BcfViewpoint, Tour, TourStep, Vec3Like } from '../../types'
import { MAX_ITEM_OWNER, MAX_ITEM_TEXT, type MeetingItem } from './meeting'

const KEY = 'ifc-presentations:v1'
export const MAX_SAVED = 40

export interface SavedPresentation {
  id: string
  tour: Tour
  templateId: string | null
  items: MeetingItem[]
  /** File names of the models it was made over; ids are new on every load. */
  models: string[]
  /** Model id at save time → file name, to tie highlights back (relinkModels). */
  modelFiles: Record<string, string>
  updatedAt: string
}

type Obj = Record<string, unknown>
const obj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v)
const str = (v: unknown, max: number): string | undefined => (typeof v === 'string' && v ? v.slice(0, max) : undefined)
const vec = (v: unknown): v is Vec3Like & Obj => obj(v) && [v.x, v.y, v.z].every((n) => typeof n === 'number' && Number.isFinite(n))
const planes = (v: unknown): BcfClippingPlane[] | undefined =>
  Array.isArray(v) ? v.filter((p): p is BcfClippingPlane & Obj => obj(p) && vec(p.location) && vec(p.direction)) : undefined

function readStep(v: unknown): TourStep | null {
  if (!obj(v) || !obj(v.camera) || !vec(v.camera.position) || !vec(v.camera.target)) return null
  const cuts = planes(v.clippingPlanes)
  return {
    ...(v as unknown as TourStep),
    id: str(v.id, 64) ?? crypto.randomUUID(),
    caption: str(v.caption, 300),
    body: str(v.body, 4000),
    notes: str(v.notes, 4000),
    highlightedExpressIds: Array.isArray(v.highlightedExpressIds)
      ? v.highlightedExpressIds.filter((n): n is number => Number.isInteger(n)) : undefined,
    clippingPlanes: cuts,
  }
}

function readItem(v: unknown): MeetingItem | null {
  if (!obj(v)) return null
  const text = str(v.text, MAX_ITEM_TEXT)
  if (!text) return null
  const vp = obj(v.viewpoint) && vec(v.viewpoint.cameraPosition) && vec(v.viewpoint.cameraDirection)
    ? { ...(v.viewpoint as unknown as BcfViewpoint), clippingPlanes: planes(v.viewpoint.clippingPlanes) } : undefined
  return {
    id: str(v.id, 64) ?? crypto.randomUUID(),
    kind: v.kind === 'decision' ? 'decision' : 'action',
    text,
    owner: str(v.owner, MAX_ITEM_OWNER),
    due: typeof v.due === 'string' && /^\d{4}-\d\d-\d\d$/.test(v.due) ? v.due : undefined,
    done: v.done === true,
    createdAt: str(v.createdAt, 40) ?? new Date(0).toISOString(),
    doneAt: str(v.doneAt, 40),
    stepId: str(v.stepId, 64),
    stepTitle: str(v.stepTitle, 300),
    topicGuid: str(v.topicGuid, 64),
    viewpoint: vp,
  }
}

function readEntry(v: unknown): SavedPresentation | null {
  if (!obj(v) || !obj(v.tour) || !Array.isArray(v.tour.steps)) return null
  const id = str(v.id, 64)
  const steps = v.tour.steps.map(readStep).filter((s): s is TourStep => !!s)
  if (!id || steps.length === 0) return null
  return {
    id,
    tour: { id, title: str(v.tour.title, 200) ?? '', steps, createdFrom: v.tour.createdFrom === 'auto' ? 'auto' : 'manual' },
    templateId: str(v.templateId, 32) ?? null,
    items: Array.isArray(v.items) ? v.items.map(readItem).filter((i): i is MeetingItem => !!i) : [],
    models: Array.isArray(v.models) ? v.models.filter((m): m is string => typeof m === 'string') : [],
    modelFiles: obj(v.modelFiles)
      ? Object.fromEntries(Object.entries(v.modelFiles).filter((e): e is [string, string] => typeof e[1] === 'string')) : {},
    updatedAt: str(v.updatedAt, 40) ?? '',
  }
}

export function loadPresentations(): SavedPresentation[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(list) ? list.map(readEntry).filter((e): e is SavedPresentation => !!e) : []
  } catch {
    return []
  }
}

/** False when the browser refused (private mode, quota): the caller tells the user. */
function write(list: SavedPresentation[]): boolean {
  try { localStorage.setItem(KEY, JSON.stringify(list)); return true } catch { return false }
}

/** Newest first. Snapshots are dropped: a few of them would fill the quota. */
export function savePresentation(p: SavedPresentation): boolean {
  const items = p.items.map((i) => {
    if (!i.viewpoint?.snapshotBase64) return i
    const { snapshotBase64: _, ...viewpoint } = i.viewpoint
    return { ...i, viewpoint }
  })
  return write([{ ...p, items }, ...loadPresentations().filter((e) => e.id !== p.id)].slice(0, MAX_SAVED))
}

export function deletePresentation(id: string): void {
  write(loadPresentations().filter((e) => e.id !== id))
}

/** Those made over a model that is open now come first. */
export function sortForModels(list: readonly SavedPresentation[], fileNames: readonly string[]): SavedPresentation[] {
  const open = new Set(fileNames)
  const hit = (p: SavedPresentation): number => (p.models.some((m) => open.has(m)) ? 0 : 1)
  return [...list].sort((a, b) => hit(a) - hit(b) || b.updatedAt.localeCompare(a.updatedAt))
}

/**
 * Model ids are new on every load, so a stop's highlight is tied back to its
 * model by file name.
 */
export function relinkModels(tour: Tour, fileOf: Record<string, string>, loaded: readonly { id: string; fileName: string }[]): Tour {
  const idByName = new Map(loaded.map((m) => [m.fileName, m.id]))
  return {
    ...tour,
    steps: tour.steps.map((s) => {
      if (!s.modelId || loaded.some((m) => m.id === s.modelId)) return s
      const id = idByName.get(fileOf[s.modelId] ?? '')
      // Express ids mean nothing in another file: without the model, drop them.
      return id ? { ...s, modelId: id } : { ...s, modelId: undefined, highlightedExpressIds: undefined }
    }),
  }
}
