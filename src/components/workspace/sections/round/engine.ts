// The queue's engine (./session): what really opens, checks and compares.
// Loaded with the first file, not with the workspace.

import { ME } from '../team/sample'
import { loadPlainRule } from './plain-rule'
import { loadProjects } from '../../../../lib/workspace/projects/store'
import { previous, type Delivery } from '../../../../lib/workspace/projects/model'
import { chainDiscipline, chainFor, containerCode, points, proposeIntake } from '../../../../lib/workspace/round/intake'
import { guessPlan, guessSet, olderThan } from '../../../../lib/workspace/round/plan'
import { completeVersion, DamagedIfcError, holeOf, knownIds, lookAt, makeRound, NoFileError, NoRoomError, NotIfcError, openFile, prepareRound, type OtherModel } from '../../../../lib/workspace/round/prepare'
import { separate } from '../../../../lib/workspace/round/separate'
import { isOtherModel } from '../../../../lib/workspace/round/stale'
import { remake } from './again'
import { wsLocale } from '../../i18n'
import { roundT, type Rt } from './strings'
import { disciplineText, rowText } from './words'
import { goalsOf } from './goals'
import { mayChange } from '../../../../lib/workspace/live/together'
import type { Engine } from './session'

/** Its code says it is that very model: a person has to say which of the two is wrong. */
const sameContainer = (projectId: string, d: Delivery): boolean => {
  const p = find(projectId), before = p && previous(p, d.id), code = containerCode(d.fileName)
  return !!before && !!code && containerCode(before.fileName) === code
}

const said: Rt = (t, v) => roundT(wsLocale(), t, v)
const find = (id: string) => loadProjects().find((p) => p.id === id)
/** Where this person can add a version. */
const theirs = () => loadProjects().filter((p) => mayChange(p.id))

export const engine: Engine = {
  // The very same file is said wherever it is; as a version it is only offered where it can be added.
  open: async (file, signal) => { const o = await openFile(file, signal); return o.proposal.kind === 'twin' ? o : { ...o, proposal: proposeIntake(theirs(), o.facts) } },
  barred: (facts) => {
    if (theirs().length === loadProjects().length) return null
    const p = proposeIntake(loadProjects(), facts), c = p.kind === 'sure' ? [p.pick] : p.kind === 'ask' ? p.candidates.filter((x) => points(x)) : []
    return c.length && c.every((x) => !mayChange(x.projectId)) ? c[0].projectId : null
  },
  look: (file, signal) => lookAt(file, signal),
  plan: async (files, into, one) => { const projects = theirs().filter((p) => !p.example); return { projects, guess: one ? guessSet(projects, files, await knownIds(projects)) : guessPlan(projects, files, await knownIds(projects), into) } },
  goals: (p) => goalsOf(p, p.guess.choice, { row: (x, y) => rowText(said, x, y), discipline: (c) => disciplineText(said, c) }),
  unsaid: (projectId, p) => { const x = find(projectId); return !!x?.deliveries.length && (p.kind === 'new' || (p.kind === 'ask' && !p.candidates[0].as && !points(p.candidates[0]))) && p.discipline === 'X' && chainDiscipline(x) !== 'X' },
  chain: (projectId, discipline, fileName) => { const p = find(projectId); return p ? chainFor(p, discipline, fileName).stream : '' },
  older: (projectId, stream, fileName) => { const p = find(projectId); return (p && olderThan(p, stream, fileName)?.label) ?? null },
  within: (o, projectId) => proposeIntake(loadProjects().filter((p) => p.id === projectId), o.facts),
  prepare: async (o) => {
    const { onOther, ...rest } = o, code = containerCode(o.opened.file.name); let own = false
    // When the app chose the place and the code is not the same, the app puts it right by itself, below: there is nothing to ask.
    const asks = async (x: OtherModel): Promise<boolean> => { if (!onOther || (o.auto && !(code && containerCode(x.current.fileName) === code))) return true; const a = await onOther(x); own = a === 'own'; return a !== null }
    const r = await prepareRound({ ...rest, onOther: asks, by: ME, ruleTitle: await loadPlainRule() })
    if (!r.ok || !isOtherModel(r.round) || (!own && (!o.auto || sameContainer(r.projectId, r.delivery)))) return r
    // The app chose the project, and what is inside says it is another building: the app puts it right. Its page tells it, with "Undo".
    const s = await separate(r.projectId, r.delivery.id, { facts: o.opened.facts, remake }).catch(() => null)
    return s?.ok ? { ...r, projectId: s.home } : r
  },
  make: (projectId, deliveryId, o) => makeRound(projectId, deliveryId, o),
  hole: async (facts, into) => { const p = proposeIntake(loadProjects().filter((x) => !into || x.id === into), facts); return p.kind === 'twin' && (await holeOf(p.projectId, p.deliveryId)) ? p : null },
  complete: ({ opened, ...o }) => completeVersion({ ...o, file: opened.file, bytes: opened.bytes, sha256: opened.sha256, by: ME }),
  trouble: (err) => (err instanceof DamagedIfcError ? 'cut' : err instanceof NotIfcError ? 'not-ifc' : err instanceof NoRoomError ? 'no-room' : err instanceof NoFileError ? 'no-file' : 'failed'),
  place: (projectId, label, stream, discipline = '') => { const p = find(projectId); return [p?.name, stream !== null && rowText(said, { stream, discipline }, p), label].filter(Boolean).join(' · ') },
}
