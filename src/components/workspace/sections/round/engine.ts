// The queue's engine (./session): what really opens, checks and compares.
// Loaded with the first file, not with the workspace.

import { ME } from '../team/sample'
import { loadPlainRule } from './plain-rule'
import { loadProjects } from '../../../../lib/workspace/projects/store'
import { chainFor, proposeIntake } from '../../../../lib/workspace/round/intake'
import { guessPlan, olderThan } from '../../../../lib/workspace/round/plan'
import { DamagedIfcError, knownIds, lookAt, makeRound, NoRoomError, NotIfcError, openFile, prepareRound } from '../../../../lib/workspace/round/prepare'
import { goalsOf } from './goals'
import type { Engine } from './session'

const find = (id: string) => loadProjects().find((p) => p.id === id)

export const engine: Engine = {
  open: (file, signal) => openFile(file, signal),
  look: (file, signal) => lookAt(file, signal),
  plan: async (files, into) => { const projects = loadProjects(); return { projects, guess: guessPlan(projects, files, await knownIds(projects), into) } },
  goals: (p) => goalsOf(p, p.guess.choice),
  chain: (projectId, discipline, fileName) => { const p = find(projectId); return p ? chainFor(p, discipline, fileName).stream : '' },
  older: (projectId, stream, fileName) => { const p = find(projectId); return (p && olderThan(p, stream, fileName)?.label) ?? null },
  within: (o, projectId) => proposeIntake(loadProjects().filter((p) => p.id === projectId), o.facts),
  prepare: async (o) => prepareRound({ ...o, by: ME, ruleTitle: await loadPlainRule() }),
  make: (projectId, deliveryId, o) => makeRound(projectId, deliveryId, o),
  trouble: (err) => (err instanceof DamagedIfcError ? 'cut' : err instanceof NotIfcError ? 'not-ifc' : err instanceof NoRoomError ? 'no-room' : 'failed'),
  place: (projectId, label) => [find(projectId)?.name, label].filter(Boolean).join(' · '),
}
