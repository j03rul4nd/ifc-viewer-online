// What was just done, with its way back. Everything that moves, names or takes
// out a paper goes through here, so that all of it has an Undo.

import { useCallback, useMemo, useRef, useState } from 'react'
import { tellRows, untellRows, type Telling } from '../../../lib/evidence/rows'
import { loadPerson } from '../../../lib/workspace/projects/gate'
import { useY } from './strings'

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
  const y = useY(), [said, setSaid] = useState<Done | null>(null), [bad, setBad] = useState(''), now = useRef<Done | null>(null); now.current = said
  const say = useCallback((d: Done | null): void => { setBad(''); setSaid(d) }, []), wrong = useCallback((t: string): void => { setSaid(null); setBad(t) }, [])
  const act = useCallback(async (what: Promise<Done | null>): Promise<boolean> => { const r = await what.catch(() => null); if (r) say(r); else wrong(y('It could not be saved, and nothing changed. This browser may have no room left.')); return !!r }, [say, wrong, y])
  const tell = useCallback((what: readonly Telling[], text: string): Promise<boolean> => act(tellRows(projectId, loadPerson(), 'person', what).then((id) => (id === null ? null : { text, ...(id ? { undo: () => untellRows(projectId, id) } : {}) }))), [act, projectId])
  const undo = useCallback((): void => { const d = now.current; if (d?.undo) void d.undo().then((ok) => { if (ok) say(null); else wrong(y('It could not be undone. Reload the page and look at it.')) }) }, [say, wrong, y])
  return useMemo(() => ({ said, bad, tell, act, say, wrong, undo }), [said, bad, tell, act, say, wrong, undo])
}
