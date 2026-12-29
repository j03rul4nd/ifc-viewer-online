// For which place the weather is asked: the middle of the project, if it is known
// where it is. A place that a program writes by itself is not one: a forecast of
// another city would look right and nobody would notice.

import type { Project } from '../../workspace/projects/model'
import { doubtOf, ringsOf } from '../doubt'
import { middleOf } from '../middle'
import { placeSaid, WEATHER_ID } from '../own/said'
import { valueOf, type Row } from '../rows'
import { mapOf } from '../store'
import type { World } from '../world'
import type { Limits, Over } from './days'

export async function weatherPlace(project: Project, rows: readonly Row[]): Promise<World | 'doubt' | null> {
  const m = await middleOf(project, await mapOf(project.id), rows)
  if (m?.at && m.put) return m.at
  const said = placeSaid(rows); if (!m?.at) return said
  const { LAND } = await import('../../../tracker/land-data')
  return doubtOf(m.at.lat, m.at.lon, ringsOf(LAND)) ? said ?? 'doubt' : m.at
}
const ALL: readonly Over[] = ['rain', 'wind', 'low']
/** What somebody wrote that they do not want to go over in this project. */
export function limitsOf(rows: readonly Row[]): Limits {
  const r = rows.find((x) => x.id === WEATHER_ID && x.kind === 'brought') as Row<'brought'> | undefined, v = r && valueOf(r)?.limits, out: Limits = {}
  if (v && typeof v === 'object') for (const k of ALL) if (typeof v[k] === 'number' && Number.isFinite(v[k])) out[k] = v[k]
  return out
}
