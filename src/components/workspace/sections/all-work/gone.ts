// What was deleted here, as a hook. Apart from its window, which is read when it opens.

import { useEffect, useState } from 'react'
import { traces } from '../../../../lib/workspace/bcf/undo'
import { BIN_EVENT, readGone, type Gone } from '../../../../lib/workspace/work/bin'

/** What is there now; null while it is read, or when it cannot be. */
export function useGone(): Gone[] | null {
  const [l, setL] = useState<Gone[] | null>(null)
  useEffect(() => {
    let on = true
    const read = (): void => { void readGone().then((x) => { if (on) setL(x) }) }
    read(); addEventListener(BIN_EVENT, read)
    return () => { on = false; removeEventListener(BIN_EVENT, read) }
  }, [])
  return l
}
/** Some file that came in can still be undone. */
export function useCame(): boolean {
  const [is, setIs] = useState(false)
  useEffect(() => {
    let on = true
    const read = (): void => { void traces().catch(() => []).then((x) => { if (on) setIs(x.length > 0) }) }
    read(); addEventListener(BIN_EVENT, read)
    return () => { on = false; removeEventListener(BIN_EVENT, read) }
  }, [])
  return is
}
