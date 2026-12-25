// ─── A walk to try before recording one ──────────────────────────────────────
// The same lobby of a made-up station on two nights, a week apart: a partition
// half built, and then finished. The pictures are drawings of ours. It is a
// project like any other, in the file that gives a project to somebody else, so
// nothing here knows how a walk is made.

import { restoreFullBackup } from '../workspace/projects/full-backup'
import { updateProject } from '../workspace/projects/model'
import { changeProjects, loadProjects } from '../workspace/projects/store'

export const WALK_EXAMPLE = {
  file: 'examples/walk-360.zip', project: 'p_my2qu8pq0as8d',
  /** Both nights at the partition, looking at it. */
  at: { walk: 'rt906358f2-530d-429e-b778-17129e3a5ae8', at: 'f33414b7aae83418144c0d6a0530b435a0505a958370b1f0d26e4624433812fd', with: 'rt6b2cef50-b74a-45b5-a836-9b49d642a798', to: '4' },
} as const

/** Null = it is there. If it was already, it stays as the person left it. */
export async function bringWalkExample(name: string, get: (url: string) => Promise<Response> = (u) => fetch(u)): Promise<null | 'no-net' | 'not-kept'> {
  if (loadProjects().some((p) => p.id === WALK_EXAMPLE.project)) return null
  const z = await get(`${import.meta.env.BASE_URL ?? '/'}${WALK_EXAMPLE.file}`).then((r) => (r.ok ? r.blob() : null)).catch(() => null)
  if (!z) return 'no-net'
  const r = await restoreFullBackup(z).catch(() => null)
  if (!r?.ok || !loadProjects().some((p) => p.id === WALK_EXAMPLE.project)) return 'not-kept'
  changeProjects((l) => updateProject(l, WALK_EXAMPLE.project, { name }))
  return null
}
