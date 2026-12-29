// What was just done, with its way back. Everything that moves, names or takes
// out a paper goes through here, so that all of it has an Undo, also what was
// done before the last thing.

import { useCallback, useMemo, useRef, useState } from 'react'
import { tellRows, untellRows, type Telling } from '../../../lib/evidence/rows'
import { loadPerson } from '../../../lib/workspace/projects/gate'
import { useY } from './strings'

/** As many as somebody would go back through. */
const MOST = 20
export interface Done { text: string; undo?: () => Promise<boolean> }
export interface Acts {
  said: Done | null; bad: string
  /** Rows of the order of the papers, said together and taken back together. */
  tell: (what: readonly Telling[], text: string) => Promise<boolean>
  /** Anything else. Null: it was not saved. */
  act: (what: Promise<Done | null>) => Promise<boolean>
  say: (d: Done | null) => void; wrong: (text: string) => void; undo: () => void
}
export function useActs(projectId: string): Acts {
  const y = useY(), [said, setSaid] = useState<Done | null>(null), [bad, setBad] = useState(''), past = useRef<Done[]>([])
  const say = useCallback((d: Done | null): void => { setBad(''); if (d?.undo) past.current = [...past.current.slice(-(MOST - 1)), d]; setSaid(d) }, []), wrong = useCallback((t: string): void => { setSaid(null); setBad(t) }, [])
  const act = useCallback(async (what: Promise<Done | null>): Promise<boolean> => { const r = await what.catch(() => null); if (r) say(r); else wrong(y('It could not be saved, and nothing changed. This browser may have no room left.')); return !!r }, [say, wrong, y])
  const tell = useCallback((what: readonly Telling[], text: string): Promise<boolean> => act(tellRows(projectId, loadPerson(), 'person', what).then((id) => (id === null ? null : { text, ...(id ? { undo: () => untellRows(projectId, id) } : {}) }))), [act, projectId])
  // One at a time, the last one first; then the one before says itself again, with its way back.
  const busy = useRef(false), undo = useCallback((): void => {
    const d = past.current[past.current.length - 1]; if (!d?.undo || busy.current) return; busy.current = true
    void d.undo().catch(() => false).then((ok) => { busy.current = false; if (!ok) { wrong(y('It could not be undone. Reload the page and look at it.')); return } past.current = past.current.filter((x) => x !== d); setBad(''); setSaid(past.current[past.current.length - 1] ?? null) })
  }, [wrong, y])
  return useMemo(() => ({ said, bad, tell, act, say, wrong, undo }), [said, bad, tell, act, say, wrong, undo])
}
