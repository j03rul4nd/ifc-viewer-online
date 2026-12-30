// Questions already made, so that nobody begins with an empty form. Only the
// ones that have something to answer are offered, up to eight.

import { ask } from './ask'
import type { Ask } from './types'

/** `streams`: the lines of versions of the project, "project/chain". */
export function readyAsks(project: string, streams: readonly string[]): Ask[] {
  const where = project ? { project: [project] } : {}, last = { last: 12, unit: 'week' } as const, half = { last: 6, unit: 'month' } as const, s = streams[0]
  return [
    ask('issues', 'open', 'week', { where, span: last }), ask('issues', 'closed', 'week', { where, span: last }),
    ...(project ? [ask('issues', 'open', 'discipline', { where })] : [ask('issues', 'open', 'project')]),
    ask('issues', 'took', 'month', { where, span: half }), ask('tasks', 'open', 'week', { where, span: last }), ask('tasks', 'late', project ? 'person' : 'project', { where }),
    ask('hours', 'booked', 'week', { where, span: last }),
    ...(project && s ? [ask('versions', 'problems', 'version', { where: { project: [project], stream: [s] } }), ask('versions', 'pieces', 'version', { where: { project: [project], stream: [s] }, split: 'kind' })] : [ask('versions', 'came', 'month', { where, span: half })]),
    ask('photos', 'taken', 'week', { where, span: last }), ...(project ? [ask('pieces', 'built', 'week', { where, span: last })] : []), ask('papers', 'came', 'month', { where, span: half }),
  ]
}
export const MOST_READY = 8
