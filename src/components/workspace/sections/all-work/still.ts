// What was called done and the last version still has: it is not finished,
// whatever its box says. Nobody shows it as finished (docs/LINKS.md, M1).

import { useMemo } from 'react'
import { isOpen, issueIn, type Entry } from '../../../../lib/workspace/work/work-all'
import { useChecks } from '../issues/shared'
import type { All } from './data'

export function useStill(l: readonly Entry[], projects: All['projects']): ReadonlySet<string> {
  const done = useMemo(() => l.filter((e) => !isOpen(e) && issueIn(e)), [l]), checks = useChecks(useMemo(() => done.flatMap((e) => issueIn(e) ?? []), [done]), projects)
  return useMemo(() => new Set(done.filter((e) => checks.get(issueIn(e)!.guid)?.state === 'still').map((e) => e.key)), [done, checks])
}
