// What is known of some versions, read only when it is asked for.

import { useEffect, useState } from 'react'
import type { Rounds } from '../../../lib/workspace/figures/from/versions'
import { getRound } from '../../../lib/workspace/round/store'
import type { RoundItem } from '../../../lib/workspace/round/types'

const NOTHING: Rounds = new Map()
/** `ids`: with a bar between them. Null in one of them: it is not here. Not in it: it is being read. */
export function useRounds(ids: string): Rounds {
  const [got, set] = useState<Rounds>(NOTHING)
  useEffect(() => { if (!ids) return; let on = true; void Promise.all(ids.split('|').map(async (id) => [id, await getRound(id).catch(() => null)] as const)).then((l) => { if (on) set(new Map(l)) }); return () => { on = false } }, [ids])
  return ids ? got : NOTHING
}
/** Each problem by its version and its line. */
export const itemsOf = (r: Rounds): ReadonlyMap<string, RoundItem> => new Map([...r].flatMap(([id, x]) => (x?.items ?? []).map((i) => [`${id}|${i.id}`, i] as const)))
