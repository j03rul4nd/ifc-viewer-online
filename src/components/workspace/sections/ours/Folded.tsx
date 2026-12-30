// A block of Today that somebody folded: its name, and it opens where it is.

import { useMemo, type ReactNode } from 'react'
import { arranged, type Block, type Place } from '../../../../lib/workspace/theirs/arrange'
import { useTh } from '../../theirs/strings'
import { useMine, useTheirs } from '../../theirs/use'
import { Fold } from '../../ui'
import { blockName } from './Order'

export function Folded({ id, children }: { id: Block; children: ReactNode }) {
  const { t } = useTh()
  return children ? <div className="mt-6" data-block={id}><Fold label={blockName(t, id)}>{children}</Fold></div> : null
}
/** In which order. With nobody's, the one of always: what came last from the site goes first. */
export function useToday(siteFirst: boolean): Place[] {
  const company = useTheirs(), mine = useMine()
  return useMemo(() => {
    const l = arranged(company, mine); if (!siteFirst || l.some((p) => p.from !== 'ours')) return l
    const site = l.find((p) => p.id === 'site')!, rest = l.filter((p) => p !== site); rest.splice(rest.findIndex((p) => p.id === 'waits'), 0, site); return rest
  }, [company, mine, siteFirst])
}
