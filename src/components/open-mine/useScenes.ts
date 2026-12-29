// The scenes of one project, or of several, as they are now.

import { useCallback, useEffect, useMemo, useState } from 'react'
import { ANY_PLACE, placesOf, usePlacesTurn } from '../../lib/evidence/rows'
import { scenesIn, type Scene } from '../../lib/open-mine/scenes'

/** Undefined while they are read for the first time. */
export function useScenes(ids: readonly string[]): readonly Scene[] | undefined {
  const turn = usePlacesTurn(ids.length > 1 ? ANY_PLACE : ids[0] ?? ''), key = ids.join('|'), [v, set] = useState<{ key: string; l: Scene[] }>()
  const read = useCallback(async () => (await Promise.all(key.split('|').filter(Boolean).map((id) => placesOf(id)))).flatMap((p) => scenesIn(p.rows)), [key])
  useEffect(() => { let on = true; void read().then((l) => { if (on) set({ key, l }) }); return () => { on = false } }, [read, key, turn])
  return useMemo(() => (v?.key === key ? v.l : undefined), [v, key])
}
