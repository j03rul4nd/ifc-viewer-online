// ─── What is mine: one model for each discipline of each project ──────────────
// The last version first, and the others behind it. Pure.

import { isOption, officialStreams, openOptions } from '../workspace/projects/lines'
import { latestIn, streamOf, type Delivery, type Project } from '../workspace/projects/model'

export interface Mine { key: string; project: Project; stream: string; last: Delivery; /** Newest first, with the last one. */ all: Delivery[] }

/** What changed last goes first. An option that is still open is a model too; one that is closed is not. */
export function mineOf(projects: readonly Project[]): Mine[] {
  return projects.filter((p) => !p.archived).flatMap((project) =>
    officialStreams(project).flatMap((s) => [s, ...openOptions(project, s)]).flatMap((stream) => {
      const last = latestIn(project, stream), all = project.deliveries.filter((d) => streamOf(d) === stream)
      return last ? [{ key: `${project.id}|${stream}`, project, stream, last, all: [last, ...all.filter((d) => d.id !== last.id).reverse()] }] : []
    }),
  ).sort((a, b) => Number(!!a.project.example) - Number(!!b.project.example) || b.last.at.localeCompare(a.last.at) || Number(isOption(a.stream)) - Number(isOption(b.stream)))
}
export const findMine = (list: readonly Mine[], projectId: string, stream: string): Mine | undefined => list.find((m) => m.project.id === projectId && m.stream === stream)
const plain = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
/** Every word, wherever it is. */
export function matching(list: readonly Mine[], q: string, nameOf: (m: Mine) => string): Mine[] {
  const words = plain(q).split(/\s+/).filter(Boolean)
  return words.length ? list.filter((m) => { const t = plain([nameOf(m), m.project.name, m.last.label, ...m.all.map((d) => d.fileName)].join(' ')); return words.every((w) => t.includes(w)) }) : [...list]
}
