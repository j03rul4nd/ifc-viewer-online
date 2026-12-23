// The queue's engine (./session): what really opens, checks and compares.
// Loaded with the first file, not with the workspace.

import { ME } from '../team/sample'
import { loadPlainRule } from './plain-rule'
import { loadProjects } from '../../../../lib/workspace/projects/store'
import { proposeIntake } from '../../../../lib/workspace/round/intake'
import { DamagedIfcError, makeRound, NotIfcError, openFile, prepareRound } from '../../../../lib/workspace/round/prepare'
import type { Engine } from './session'

export const engine: Engine = {
  open: (file, signal) => openFile(file, signal),
  within: (o, projectId) => proposeIntake(loadProjects().filter((p) => p.id === projectId), o.facts),
  prepare: async (o) => prepareRound({ ...o, by: ME, ruleTitle: await loadPlainRule() }),
  make: (projectId, deliveryId, o) => makeRound(projectId, deliveryId, o),
  trouble: (err) => (err instanceof DamagedIfcError ? 'cut' : err instanceof NotIfcError ? 'not-ifc' : 'failed'),
  place: (projectId, label) => [loadProjects().find((p) => p.id === projectId)?.name, label].filter(Boolean).join(' · '),
}
