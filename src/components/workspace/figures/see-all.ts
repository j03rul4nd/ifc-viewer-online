// "See them all": the page they are of, with exactly these and no others. A list
// that its page cannot show as it is does not offer it.

import { useCallback } from 'react'
import type { Fact, Subject } from '../../../lib/workspace/figures/types'
import { issueIn, NO_FILTER, type Entry } from '../../../lib/workspace/work/work-all'
import { openWorkspace } from '../sections/MyChecklist'
import { readPlace, writePlace } from '../sections/all-work/address'
import { useFig } from './strings'

/** An address is not endless. */
const MOST = 300
export function useSeeAll(by: ReadonlyMap<string, Entry>): (of: Subject, l: readonly Fact[]) => { text: string; open: () => void } | null {
  const { t } = useFig()
  return useCallback((of, l) => {
    if (of !== 'issues' || !l.length) return null
    const keys = [...new Set(l.map((f) => f.key))], n = keys.flatMap((k) => { const e = by.get(k), i = e && issueIn(e); return i ? [i.guid] : [] })
    if (n.length !== keys.length || n.length > MOST || new Set(n).size !== n.length) return null
    return { text: t('See them all in Work'), open: () => openWorkspace(writePlace({ these: n, open: null, whose: true, filter: { ...NO_FILTER, state: 'all', kind: 'problem' } }, readPlace('/workspace/work', ''), '').replace(/^workspace\//, '')) }
  }, [by, t])
}
