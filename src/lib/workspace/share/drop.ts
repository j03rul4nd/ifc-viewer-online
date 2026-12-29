// A version and everything that is only its own, as when somebody deletes it here.
import { removeDelivery } from '../projects/model'
import { versionDeleted } from '../projects/gate'
import { changeProjects, dropIssues, loadProjects } from '../projects/store'
import { keepBuilt } from '../round-built/gone'
import { dropRounds } from '../round/store'
import { dropClashRuns } from '../round-clash/store'
import { dropSiteModels } from '../../evidence/store'

export async function dropVersion(projectId: string, id: string): Promise<boolean> {
  const p = loadProjects().find((x) => x.id === projectId), d = p?.deliveries.find((x) => x.id === id)
  // What somebody said that is built outlives the version it was said on.
  if (p && d && !(await keepBuilt(p, d).catch(() => false))) return false
  if (!changeProjects((l) => removeDelivery(l, projectId, id))) return false
  if (p && d) versionDeleted(p, d, '')
  await Promise.all([dropIssues([id]), dropRounds([id]), dropClashRuns([id]), dropSiteModels([id])])
  return true
}
