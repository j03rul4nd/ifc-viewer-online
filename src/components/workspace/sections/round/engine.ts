// The queue's engine (./session): what really opens, checks and compares.
// Loaded with the first file, not with the workspace.

import { ME } from '../team/sample'
import { wsLocale } from '../../i18n'
import { NotIfcError } from '../../../../lib/workspace/projects/check'
import { ruleName } from '../../../../lib/workspace/projects/model'
import { loadProjects } from '../../../../lib/workspace/projects/store'
import { proposeIntake } from '../../../../lib/workspace/round/intake'
import { makeRound, openFile, prepareRound } from '../../../../lib/workspace/round/prepare'
import type { Engine } from './session'

export const engine: Engine = {
  open: (file, signal) => openFile(file, signal),
  within: (o, projectId) => proposeIntake(loadProjects().filter((p) => p.id === projectId), o.facts),
  prepare: (o) => prepareRound({ ...o, by: ME, ruleTitle: (x) => ruleName(x, wsLocale()) }),
  make: (projectId, deliveryId, o) => makeRound(projectId, deliveryId, o),
  notIfc: (err) => err instanceof NotIfcError,
  place: (projectId, label) => [loadProjects().find((p) => p.id === projectId)?.name, label].filter(Boolean).join(' · '),
}
