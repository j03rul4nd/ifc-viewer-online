import { useEffect, useRef, useState } from 'react'
import type { bringNow } from '../../../lib/workspace/share/live'

/** One after another, and whether all came. */
export function useBring(): { busy: boolean; bad: boolean; bring: (l: ReadonlyArray<() => ReturnType<typeof bringNow>>) => Promise<void> } {
  const [busy, setBusy] = useState(false), [bad, setBad] = useState(false), on = useRef(true)
  useEffect(() => { on.current = true; return () => { on.current = false } }, [])
  const bring = async (l: ReadonlyArray<() => ReturnType<typeof bringNow>>): Promise<void> => {
    setBusy(true); setBad(false); let ok = true
    for (const one of l) ok = (await one().catch(() => 'failed')) === 'fine' && ok
    if (on.current) { setBusy(false); setBad(!ok) }
  }
  return { busy, bad, bring }
}
