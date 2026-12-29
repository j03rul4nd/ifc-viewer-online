// The house of the reviewer, for the tests: architecture with its version that
// counts and two options beside it, plumbing and structure, and five issues.
import { endLine } from '../projects/lines'
import type { Delivery, Project } from '../projects/model'
import type { Issue } from './model'

const at = (n: number): string => `2026-12-${String(n).padStart(2, '0')}T10:00:00.000Z`
const d = (id: string, label: string, stream: string, n: number, more: Partial<Delivery> = {}): Delivery => ({ id, label, stream, at: at(n), fileName: `${id}.ifc`, fileId: `f-${id}`, size: 100, sha256: `s-${id}`, score: 90, total: 10, errors: 0, warnings: 10, byRule: { R: 10 }, newIssues: 0, fixedIssues: 0, checkKey: 'profile:quality', ...more })
export const WALL: Project = {
  id: 'wall', name: 'Casa del muro', client: 'Ana', discipline: '', check: { kind: 'profile', id: 'quality' }, minScore: null, created: at(1), updated: at(9),
  lines: [{ id: 'A~oB', name: 'tuberías', from: 'a2', told: true, at: at(5) }, { id: 'A~oC', from: 'a1', told: true, at: at(6) }],
  deliveries: [d('a1', 'v1', 'A', 1), d('p1', 'v1', 'P', 2), d('s1', 'v1', 'S', 3), d('a2', 'v2', 'A', 4), d('b1', 'B1', 'A~oB', 5), d('c1', 'C1', 'A~oC', 6)],
}
/** Option B, chosen on the 21st. */
const CHOSEN: Project = endLine([{ ...WALL, deliveries: [...WALL.deliveries, d('a3', 'v3', 'A', 21, { from: 'b1', fileId: 'f-b1', sha256: 's-b1' })] }], WALL.id, 'A~oB', { what: 'chosen', at: at(21), by: 'Inés', as: 'a3' })[0]
export const asOfOptions = { chosen: CHOSEN }

export const SOLVED = 'El muro nuevo cruza la tubería'
const issue = (n: number, title: string, assignee: string, more: Partial<Issue>): Issue => ({ guid: `g${n}`, n, title, description: '', status: 'open', priority: 'normal', assignee, author: 'Inés', created: at(7), updated: at(7), due: null, projectId: WALL.id, elements: [], viewpoints: [], comments: [], events: [{ at: at(7), by: 'Inés', what: 'created' }], ...more })
const clash = (a: string, b: string): Partial<Issue> => ({ clash: { cause: 'c', pairs: [`${a}|w~${b}|p`] } })
const lost = (a: string, b: string): Partial<Issue> => ({ lost: [{ pair: `${a}|w~${b}|v`, what: 'touch' }] as unknown as Issue['lost'] })
export const ISSUES: readonly Issue[] = [
  issue(1, 'El muro cruza 9 tuberías', 'Pau', { ...clash('A', 'P'), due: '2027-01-08' }), issue(2, 'Dos vigas ya no tocan el muro', 'Eva', lost('A', 'S')), issue(3, 'La viga 02 se queda sin apoyo', 'Eva', lost('A', 'S')),
  issue(4, SOLVED, 'Pau', { ...clash('A~oB', 'P'), status: 'resolved', updated: at(8), events: [{ at: at(7), by: 'Inés', what: 'created' }, { at: at(8), by: 'Inés', what: 'status', to: 'resolved' }] }),
  issue(5, 'A la puerta de la opción C le falta el fuego', 'Pau', { due: '2026-12-20', origin: { deliveryId: 'c1', label: 'C1', rule: 'R', checkKey: 'profile:quality', stream: 'A~oC' } }),
]
