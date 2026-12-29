// Each option against the version that counts, one after another: it reads two
// models each time. What was worked out stays while the workspace is open, so
// going to a list and coming back does not start again.

import { useCallback, useEffect, useState } from 'react'
import { checkKey, latestIn, type Delivery, type Project } from '../../../../../lib/workspace/projects/model'
import type { Step } from '../../../../../lib/workspace/round/prepare'
import type { Round } from '../../../../../lib/workspace/round/types'
import { against } from '../choosing'

export type Got = { is: 'working'; step?: Step; pct: number } | { is: 'done'; round: Round } | { is: 'failed' }
const MOST = 6, kept = new Map<string, Round>()
const keyOf = (p: Project, a: Delivery, b: Delivery): string => [p.id, a.id, b.id, a.checkKey, b.checkKey, checkKey(p.check)].join('|')

export function useAgainst(p: Project, stream: string, options: readonly Delivery[]): { of: (id: string) => Got; again: () => void } {
  const current = latestIn(p, stream), [all, set] = useState<Readonly<Record<string, Got>>>({}), [turn, setTurn] = useState(0), ids = current ? options.map((d) => keyOf(p, d, current)).join('\n') : ''
  useEffect(() => {
    if (!current) return
    const c = new AbortController(), put = (k: string, g: Got): void => { if (!c.signal.aborted) set((s) => ({ ...s, [k]: g })) }
    void (async () => {
      for (const d of options) {
        const k = keyOf(p, d, current), had = kept.get(k)
        if (had) { put(k, { is: 'done', round: had }); continue }
        put(k, { is: 'working', pct: 0 })
        const round = await against(p.id, d.id, current.id, { signal: c.signal, onStep: (step, pct) => put(k, { is: 'working', step, pct }) }).catch(() => null)
        if (c.signal.aborted) return
        // One without its models is tried again the next time: the file may be back.
        if (round && !round.model.failure) { kept.set(k, round); while (kept.size > MOST) kept.delete(kept.keys().next().value!) }
        put(k, round ? { is: 'done', round } : { is: 'failed' })
      }
    })()
    return () => c.abort()
  }, [ids, turn]) // eslint-disable-line react-hooks/exhaustive-deps -- the ids say it all
  return { of: (id) => { const d = options.find((x) => x.id === id); return (d && current && all[keyOf(p, d, current)]) || { is: 'working', pct: 0 } }, again: useCallback(() => setTurn((n) => n + 1), []) }
}
