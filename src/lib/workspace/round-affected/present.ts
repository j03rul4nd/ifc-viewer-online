import type { Project } from '../projects/model'
import type { ClashRun } from '../round-clash/types'

/** Who was affected was measured against the version before. Once somebody deletes that one, it is of a change that is not in the project any more. */
export function ofPresent<T extends ClashRun | null | undefined>(run: T, p: Pick<Project, 'deliveries'> | undefined): T {
  if (!run?.affected || !p) return run
  const here = new Set(p.deliveries.map((d) => d.id)), affected = run.affected.filter((a) => here.has(a.from.deliveryId))
  return affected.length === run.affected.length ? run : { ...run, affected }
}
