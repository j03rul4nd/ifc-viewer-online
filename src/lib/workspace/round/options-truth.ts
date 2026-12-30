// A made-up project for the tests: a house with its current version, one option
// being studied, one put away and one that was chosen. Next to it, the same
// house as if nobody had ever studied an option: what the workspace says of the
// two has to be the same, except where a person asks about options.

import type { Decision } from '../decide/types'
import type { Delivery, Project } from '../projects/model'

export const day = (n: number): string => `2026-12-${String(n).padStart(2, '0')}`
const at = (n: number): string => `${day(n)}T10:00:00.000Z`
const d = (id: string, label: string, n: number, total: number, more: Partial<Delivery> = {}): Delivery => ({
  id, label, at: at(n), fileName: `${id}.ifc`, fileId: `f-${id}`, size: 100, sha256: `s-${id}`, score: 100 - total, total, errors: 0, warnings: total, byRule: { R: total }, newIssues: 2, fixedIssues: 1, checkKey: 'profile:quality', ...more,
})
/** v1, then three options from it; v2 went on by itself; and v3 is option C, chosen. Option A had a version later than all of them. */
export const HOUSE: Project = {
  id: 'p', name: 'House', client: 'Ana', discipline: 'Architecture', check: { kind: 'profile', id: 'quality' }, minScore: 80, created: at(1), updated: at(9),
  lines: [
    { id: '~oA', name: 'patio', from: 'v1', told: true, who: 'Marc', at: at(2) },
    { id: '~oB', name: 'stairs', from: 'v1', told: true, at: at(3), end: { what: 'kept', at: at(6), by: 'Ana', why: 'dear' } },
    { id: '~oC', name: 'two storeys', from: 'v1', told: true, at: at(4), end: { what: 'chosen', at: at(6), by: 'Ana', as: 'v3' } },
  ],
  deliveries: [
    d('v1', 'v1', 1, 30), d('a1', 'A1', 2, 90, { stream: '~oA' }), d('b1', 'B1', 3, 91, { stream: '~oB' }), d('c1', 'C1', 4, 12, { stream: '~oC' }), d('v2', 'v2', 5, 20),
    // The very file of option C.
    d('v3', 'v3', 6, 12, { fileName: 'c1.ifc', fileId: 'f-c1', sha256: 's-c1', from: 'c1' }), d('a2', 'A2', 9, 95, { stream: '~oA' }),
  ],
}
export const OPTIONS = ['a1', 'b1', 'c1', 'a2']
/** The same house without options. */
export const PLAIN: Project = (() => { const { lines: _, ...rest } = HOUSE; return { ...rest, deliveries: HOUSE.deliveries.filter((x) => !OPTIONS.includes(x.id)).map(({ from: _from, ...x }) => x) } })()

const said = (id: string, n: number, delivery: string, stream: string, label: string): Decision => ({ v: 1, id, projectId: 'p', stream, deliveryId: delivery, label, at: at(n), by: 'Ana', what: 'accept', why: 'As agreed', prints: [{ k: 'problem', rule: 'R', key: `R|${id}`, g: `g-${id}`, n: 'Beam', c: 'IfcBeam', m: 'm' }] }) as unknown as Decision
/** One in the current line, and one in the option being studied. */
export const SAID: readonly Decision[] = [said('of-house', 5, 'v2', '', 'v2'), said('of-option', 9, 'a2', '~oA', 'A2')]
