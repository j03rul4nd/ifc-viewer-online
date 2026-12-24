// The search that nobody has to ask for: when a version has arrived, clashes
// are looked for in the background, with its progress and its "Stop" on screen.
// Without it a person who followed the main button sent a round where nobody
// had looked. Not when it could choke the computer: then it is still a button.

import { isOption } from '../../../../../lib/workspace/projects/lines'
import { streamOf, type Project } from '../../../../../lib/workspace/projects/model'
import { sidesOf } from '../../../../../lib/workspace/round-clash/run'
import type { Line } from '../session'

/** All the models of a search together. The Buildwise campus, four disciplines, is 37 MB: 21 s. */
export const MOST = 150 * 1024 * 1024
/** GB, as the browser says it (never more than 8). */
const LEAST_MEMORY = 4

/** A few models, on a computer that can. */
export function fits(project: Project, deliveryId: string, memory?: number): boolean {
  const sides = sidesOf(project, deliveryId)
  return sides.length > 0 && sides.every((d) => !!d.fileId) && (memory === undefined || memory >= LEAST_MEMORY) && sides.reduce((n, d) => n + d.size, 0) <= MOST
}

/** Of what has just arrived, the last version of each project: one search looks at all its disciplines. */
export function toSearch(arrived: ReadonlyArray<NonNullable<Line['result']>>, projects: readonly Project[], memory?: number): Array<{ project: Project; deliveryId: string }> {
  return [...new Map(arrived.map((x) => [x.projectId, x.deliveryId]))].flatMap(([projectId, deliveryId]) => {
    const project = projects.find((p) => p.id === projectId), d = project?.deliveries.find((x) => x.id === deliveryId)
    // An option is looked at when somebody compares it; the example brings its own.
    return project && d && !project.archived && !project.example && !isOption(streamOf(d)) && fits(project, deliveryId, memory) ? [{ project, deliveryId }] : []
  })
}
