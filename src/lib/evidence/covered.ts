// ─── What must not be seen of a photo ───────────────────────────────────────
// It is of the photo, and not of the paper it was covered for: a face covered in
// the report of a week was bare again in the one of the month. Said once, it goes
// in everything that leaves the project; the photo that is kept does not change.

import { useCallback, useMemo, useState } from 'react'
import { placesOf, tellRows, usePlaces, valueOf, type Row } from './rows'
import { copyToGive, type Cover } from './share'
import { fileOf } from './store'

export interface CoverSaid { photo: string; covers: Cover[] }
export type CoversOf = ReadonlyMap<string, readonly Cover[]>

const isCover = (c: unknown): c is Cover => { const x = c as Cover; return !!x && [x.x0, x.y0, x.x1, x.y1].every((n) => Number.isFinite(n)) }
export const coversIn = (rows: readonly Row[]): Map<string, Cover[]> => new Map(rows.flatMap((r) => { const v = r.kind === 'cover' ? valueOf(r as Row<'cover'>) : null; return v?.photo && Array.isArray(v.covers) ? [[v.photo, v.covers.filter(isCover)] as const] : [] }))

/** Of a whole project, for something that leaves it. It throws when they cannot be read: nobody would know what was covered. */
export async function coversNow(projectId: string): Promise<CoversOf> {
  const { rows, ok } = await placesOf(projectId)
  if (!ok) throw new Error('covers')
  return coversIn(rows)
}
export const sayCovers = async (projectId: string, by: string, photo: string, covers: readonly Cover[]): Promise<boolean> =>
  !!(await tellRows(projectId, by, 'person', [{ id: `cv:${photo}`, kind: 'cover', set: { photo, covers: covers.map(({ x0, y0, x1, y1 }) => ({ x0, y0, x1, y1 })) } }]))

/** A photo as it may leave. Null: it is not in this browser. It throws when it has something covered and that cannot be painted. */
export async function toGive(id: string, covers: CoversOf, order: readonly ('work' | 'thumb')[] = ['work', 'thumb'], most = 1600): Promise<Blob | null> {
  let file: Blob | null = null
  for (const k of order) { file = await fileOf(id, k); if (file) break }
  const hide = covers.get(id) ?? []
  if (!file || !hide.length) return file
  const copy = await copyToGive(file, hide, [], most)
  if (!copy) throw new Error('cover')
  return copy
}

/** For the screen. `put` is false when it was not kept. */
export function useCovers(projectId: string): { of: (id: string) => readonly Cover[]; has: (id: string) => boolean; put: (id: string, by: string, l: readonly Cover[]) => Promise<boolean> } {
  const read = usePlaces(projectId), [mine, setMine] = useState<{ on: unknown; l: CoversOf }>({ on: null, l: new Map() })
  // What was just drawn is seen at once, until what is kept is read again.
  const kept = useMemo(() => (read === 'loading' ? new Map<string, Cover[]>() : coversIn(read.rows)), [read]), now = mine.on === read ? mine.l : null
  const has = useCallback((id: string) => !!now?.has(id) || kept.has(id), [kept, now]), of = useCallback((id: string): readonly Cover[] => now?.get(id) ?? kept.get(id) ?? [], [kept, now])
  const put = useCallback(async (id: string, by: string, l: readonly Cover[]): Promise<boolean> => {
    setMine((m) => ({ on: read, l: new Map([...(m.on === read ? m.l : []), [id, l]]) }))
    const ok = await sayCovers(projectId, by, id, l)
    if (!ok) setMine((m) => { const x = new Map(m.l); x.delete(id); return { ...m, l: x } })
    return ok
  }, [projectId, read])
  return { of, has, put }
}
