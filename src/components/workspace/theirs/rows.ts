// What was written in the fields of the company, of every kind of thing, now.

import { useCallback, useEffect, useMemo, useState } from 'react'
import { ANY_PLACE, placesOf, usePlacesTurn, type Row } from '../../../lib/evidence/rows'
import { loadPerson } from '../../../lib/workspace/projects/gate'
import { NONE_OWN, ownedIn, ownRow, type Owned, type OwnSaid } from '../../../lib/workspace/theirs/fields'
import { NO_PROJECT, say } from '../../../lib/workspace/work/extra'

/** Null while they are read. `ids`: of the projects, joined with a bar. */
export function useRows(ids: string): Row[] | null {
  const turn = usePlacesTurn(ANY_PLACE), [rows, setRows] = useState<Row[] | null>(null)
  useEffect(() => { let on = true; void Promise.all([NO_PROJECT, ...ids.split('|').filter(Boolean)].map((id) => placesOf(id))).then((l) => { if (on) setRows(l.flatMap((p) => p.rows.filter((r) => r.kind === 'own'))) }).catch(() => { if (on) setRows([]) }); return () => { on = false } }, [ids, turn])
  return rows
}
/** Of the things of these projects, and how to write one. False: it did not fit. */
export function useOwned(ids: string): { owned: Owned; write: (projectId: string, thing: string, set: OwnSaid) => Promise<boolean> } {
  const rows = useRows(ids), write = useCallback(async (projectId: string, thing: string, set: OwnSaid) => (await say(projectId, loadPerson(), [{ id: ownRow(thing), kind: 'own', set }])) !== null, [])
  return { owned: useMemo(() => (rows ? ownedIn(rows) : NONE_OWN), [rows]), write }
}
