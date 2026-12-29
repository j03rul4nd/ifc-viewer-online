// Only for the tests: how many plans the job has and how many days its end moved,
// read from the rows as the page of the job reads them.
import { rowsOut, type Row } from '../../../evidence/rows'
import { plansIn } from '../../build/plans'

export async function againstOf(projectId: string): Promise<{ plans: number; endMovedDays: number }> {
  const plans = plansIn((await rowsOut(projectId)) as Row[], ['', 'S', 'M']).slice(1), end = (p: (typeof plans)[number]): number => Math.max(...[...p.said.values()].flatMap((s) => (s?.rows ?? []).map((r) => r[2] ?? 0)))
  return { plans: plans.length, endMovedDays: end(plans[1]) - end(plans[0]) }
}
