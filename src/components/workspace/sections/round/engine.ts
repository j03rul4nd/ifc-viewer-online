// The queue's engine (./session): what really opens, checks and compares.
// Loaded with the first file, not with the workspace.

import { ME } from '../team/sample'
import { loadPlainRule } from './plain-rule'
import { loadProjects } from '../../../../lib/workspace/projects/store'
import { previous, type Delivery } from '../../../../lib/workspace/projects/model'
import { chainFor, containerCode, proposeIntake } from '../../../../lib/workspace/round/intake'
import { guessPlan, olderThan } from '../../../../lib/workspace/round/plan'
import { DamagedIfcError, knownIds, lookAt, makeRound, NoRoomError, NotIfcError, openFile, prepareRound } from '../../../../lib/workspace/round/prepare'
import { separate } from '../../../../lib/workspace/round/separate'
import { isOtherModel } from '../../../../lib/workspace/round/stale'
import { remake } from './again'
import { wsLocale } from '../../i18n'
import { roundT, type Rt } from './strings'
import { disciplineText, rowText } from './words'
import { goalsOf } from './goals'
import type { Engine } from './session'

/** Its code says it is that very model: a person has to say which of the two is wrong. */
const sameContainer = (projectId: string, d: Delivery): boolean => {
  const p = find(projectId), before = p && previous(p, d.id), code = containerCode(d.fileName)
  return !!before && !!code && containerCode(before.fileName) === code
}

const said: Rt = (t, v) => roundT(wsLocale(), t, v)
const find = (id: string) => loadProjects().find((p) => p.id === id)

export const engine: Engine = {
  open: (file, signal) => openFile(file, signal),
  look: (file, signal) => lookAt(file, signal),
  plan: async (files, into) => { const projects = loadProjects().filter((p) => !p.example); return { projects, guess: guessPlan(projects, files, await knownIds(projects), into) } },
  goals: (p) => goalsOf(p, p.guess.choice, { row: (x, y) => rowText(said, x, y), discipline: (c) => disciplineText(said, c) }),
  chain: (projectId, discipline, fileName) => { const p = find(projectId); return p ? chainFor(p, discipline, fileName).stream : '' },
  older: (projectId, stream, fileName) => { const p = find(projectId); return (p && olderThan(p, stream, fileName)?.label) ?? null },
  within: (o, projectId) => proposeIntake(loadProjects().filter((p) => p.id === projectId), o.facts),
  prepare: async (o) => {
    const r = await prepareRound({ ...o, by: ME, ruleTitle: await loadPlainRule() })
    if (!r.ok || !o.auto || !isOtherModel(r.round) || sameContainer(r.projectId, r.delivery)) return r
    // The app chose the project, and what is inside says it is another building: the app puts it right. Its page tells it, with "Undo".
    const s = await separate(r.projectId, r.delivery.id, { facts: o.opened.facts, remake }).catch(() => null)
    return s?.ok ? { ...r, projectId: s.home } : r
  },
  make: (projectId, deliveryId, o) => makeRound(projectId, deliveryId, o),
  trouble: (err) => (err instanceof DamagedIfcError ? 'cut' : err instanceof NotIfcError ? 'not-ifc' : err instanceof NoRoomError ? 'no-room' : 'failed'),
  place: (projectId, label, stream, discipline) => { const p = find(projectId); return [p?.name, rowText(said, { stream, discipline }, p), label].filter(Boolean).join(' · ') },
}
