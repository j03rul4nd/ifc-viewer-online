// The groups that somebody made by hand: rows of the project, so they go with it
// in its copies, and each change can be taken back.

import { useMemo } from 'react'
import { tellRows, untellRows, usePlaces, valueOf, type Row, type Telling } from '../../evidence/rows'
import { loadPerson } from '../projects/gate'
import type { GroupSaid } from './groups'

export type HandGroup = { id: string } & Partial<GroupSaid>
export const handGroups = (rows: readonly Row[]): HandGroup[] => rows.flatMap((r) => { const v = r.kind === 'group' ? valueOf(r as unknown as Row<'group'>) : null; return v ? [{ ...v, id: r.id }] : [] }).sort((a, b) => (a.name ?? '').localeCompare(b.name ?? ''))
const NONE: HandGroup[] = []
export function useHandGroups(projectId: string): HandGroup[] { const p = usePlaces(projectId); return useMemo(() => (p === 'loading' ? NONE : handGroups(p.rows)), [p]) }

const say = (projectId: string, id: string, set: Partial<GroupSaid>): Promise<string | null> => tellRows(projectId, loadPerson(), 'person', [{ id, kind: 'group', set } as Telling]).catch(() => null)
/** What undoes it (`takeBack`); null: it was not saved. */
export const keepGroup = (projectId: string, name: string, streams: readonly string[], id = `group:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`): Promise<string | null> => say(projectId, id, { name: name.trim().slice(0, 60), streams: [...streams], gone: false })
export const dropGroup = (projectId: string, id: string): Promise<string | null> => say(projectId, id, { gone: true })
export const takeBack = (projectId: string, undo: string): Promise<boolean> => untellRows(projectId, undo)
