// ─── Where in the job something is ───────────────────────────────────────────
// A task, a question, a review or an issue lives in its own store. What is kept
// beside it (../work/extra, the row `w:<key>`) is only where in time and on what
// it was put, and what it is when its store has no word for it. Pure.
// docs/JOB_IN_TIME.md, "B. As it was built".

/** `note`: nobody has to do anything with it. `stage`: a stretch of the job, with a name and what goes in it. */
export type As = 'note' | 'review' | 'stage'
export const AS: readonly As[] = ['note', 'review', 'stage']

export interface OnPiece { g: string; /** Its name that day: for the day it is not here any more. */ n?: string; /** Its model, by its chain of versions (`streamOf`). */ m?: string }
export interface OnBar {
  /** The day that was in sight when it was written, and the last one when a stretch was pressed. */
  day: string; to?: string
  pieces?: OnPiece[]
  /** Tasks of the plan, by name, and the model whose plan it is. */
  tasks?: string[]; m?: string
  /** The version it was seen in. */
  d?: string
  /** The day its piece or its task began when it was put. A later plan is held against it. */
  begins?: string
}

const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)
const str = (v: unknown): string => (typeof v === 'string' ? v : '')
const MOST = 200
export const readAs = (v: unknown): As | '' => (AS.includes(v as As) ? (v as As) : '')
/** Of a copy, or of another version of the app: only what is understood. */
export function readOn(v: unknown): OnBar | null {
  const o = v as Partial<OnBar> | null
  if (!o || typeof o !== 'object' || !isDay(o.day)) return null
  const pieces = Array.isArray(o.pieces) ? o.pieces.flatMap((p): OnPiece[] => (p && typeof p === 'object' && str(p.g) ? [{ g: p.g, ...(str(p.n) ? { n: str(p.n) } : {}), ...(typeof p.m === 'string' ? { m: p.m } : {}) }] : [])).slice(0, MOST) : []
  const tasks = Array.isArray(o.tasks) ? [...new Set(o.tasks.filter((t): t is string => typeof t === 'string' && !!t))].slice(0, MOST) : []
  return { day: o.day, ...(isDay(o.to) && o.to > o.day ? { to: o.to } : {}), ...(pieces.length ? { pieces } : {}), ...(tasks.length ? { tasks } : {}), ...(typeof o.m === 'string' ? { m: o.m } : {}), ...(str(o.d) ? { d: str(o.d) } : {}), ...(isDay(o.begins) ? { begins: o.begins } : {}) }
}
