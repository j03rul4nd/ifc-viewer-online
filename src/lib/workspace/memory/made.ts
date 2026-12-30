// The made project of the tests, and what has to be there on each of its days,
// written by hand before any code (docs/SITE_EVIDENCE.md, "One day for the whole
// project"). Day 0 is 20 March 2026: on day 9 the hour changes in Lisbon.
//
// Of these things, only one is of another day for somebody in Tokyo: the pipes,
// that arrived at 22:30 of day 5 in Lisbon and at 7:30 of day 6 there.

import type { Row } from '../../evidence/rows'
import type { Over, Proof, Said, SiteMap } from '../../evidence/types'
import type { Decision } from '../decide/types'
import type { Issue } from '../issues/model'
import type { Delivery, Project } from '../projects/model'
import type { Memory } from './data'

export const dayN = (n: number): string => new Date(Date.UTC(2026, 2, 20 + n)).toISOString().slice(0, 10)
/** Day n at that hour, UTC. */
export const at = (n: number, hour: string): string => `${dayN(n)}T${hour}:00.000Z`

/** The day of an instant for somebody in that zone, without touching the clock of the computer. */
export const dayIn = (zone: string) => {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' })
  return (iso: string): string => f.format(new Date(iso))
}

const version = (stream: string, label: string, when: string): Delivery => ({ id: `${stream}-${label}`, stream, label, at: when, fileName: `${stream}.ifc`, size: 1 }) as unknown as Delivery
export const PROJECT = { id: 'p', name: 'Casa', discipline: 'A', check: { kind: 'profile', id: 'quality' }, deliveries: [
  version('A', 'v1', at(1, '09:00')), version('S', 'v1', at(1, '09:30')), version('A', 'v2', at(5, '09:00')), version('M', 'v1', at(5, '22:30')),
  // v2 of the structure was deleted later: only a decision still names it.
  version('S', 'v3', at(9, '00:30')),
] } as unknown as Project

const NOTHING = { v: 1, at: null, zone: null, gpsAt: null, place: null, altM: null, look: null, focal35: null, fov: null, orientation: null, make: null, model: null, drone: null, pano: null } as unknown as Proof['read']
export const said = (s: Record<string, unknown>, id = 's'): Said => ({ id, at: at(7, '11:00'), by: 'Marta', ...s }) as unknown as Said
export const photo = (id: string, taken: string | null, added: string, floor: string | null, more: Said[] = []): Proof => ({ v: 1, id, projectId: 'p', kind: 'photo', name: `${id}.jpg`, type: 'image/jpeg', bytes: 1, addedAt: added, by: 'Marta', read: { ...NOTHING, at: taken }, said: [...(floor ? [said({ what: 'storey', value: floor, how: 'by-hand' })] : []), ...more], kept: { work: true, original: true } })
export const PHOTOS: Proof[] = [
  photo('p1', `${dayN(4)}T10:00:00`, at(7, '10:00'), 'Level 1'), photo('p2', `${dayN(4)}T10:05:00`, at(7, '10:00'), 'Level 1'), photo('p3', `${dayN(4)}T10:10:00`, at(7, '10:00'), 'Level 2'),
  // Taken in Tokyo at seven in the morning of day 8, and brought five minutes later: in Lisbon it was still day 7.
  photo('p4', `${dayN(8)}T07:00:00`, at(7, '22:05'), 'Level 1'),
  photo('none', null, at(7, '10:00'), 'Level 1'),
  // A clock that is a year ahead.
  photo('ahead', '2027-03-24T10:00:00', at(7, '10:00'), 'Level 2'),
  photo('w1', `${dayN(9)}T12:00:00`, at(9, '14:00'), null), photo('w2', `${dayN(9)}T12:00:20`, at(9, '14:00'), null),
]
const paper = (id: string, name: string, added: string): Proof => ({ ...photo(id, null, added, null), kind: 'document', name })
export const PAPERS: Proof[] = [paper('d1', 'planta.pdf', at(7, '10:00')), paper('d2', 'planta rev B.pdf', at(8, '10:00')), paper('d3', 'nube.las', at(8, '12:00')), paper('off', 'taken off.pdf', at(8, '12:00'))]
const over = (id: string, proof: string, name: string, when: string, more: Partial<Over> = {}): Over => ({ id, proof, page: 1, name, storey: 'Level 1', d: 'A-v1', pairs: [], opacity: 1, on: true, at: when, by: 'Marta', ...more })
export const MAP: SiteMap = { v: 1, projectId: 'p', base: null, over: [
  over('o1', 'd1', 'planta.pdf', at(7, '10:00'), { since: dayN(3) }), over('o2', 'd2', 'planta rev B.pdf', at(8, '10:00'), { doc: 'o1' }), over('o3', 'd3', 'nube.las', at(8, '12:00'), { since: dayN(8) }),
] }

const row = (id: string, kind: string, when: string, set: unknown, by = 'Marta', undone?: string): Row => ({ v: 1, id, projectId: 'p', kind, said: [{ id: `${id}!`, at: when, by, from: 'person', set, ...(undone ? { undone } : {}) }] }) as unknown as Row
export const ROWS: Row[] = [
  row('bu:1', 'built', at(6, '12:00'), { state: 'done', ids: ['g1', 'g2'], d: 'A-v2', s: 'A', day: dayN(2) }),
  row('bu:2', 'built', at(7, '12:00'), { state: 'part', ids: ['g3'], d: 'A-v2', s: 'A', day: dayN(7) }),
  row('bu:3', 'built', at(7, '13:00'), { state: 'done', ids: ['g9'], d: 'A-v2', s: 'A', day: dayN(3) }, 'Marta', at(8, '09:00')),
  row('bu:4', 'built', at(9, '10:00'), { state: 'none', ids: ['g1'], d: 'A-v2', s: 'A', day: dayN(9) }, 'Kenji'),
  row('ro:1', 'route', at(9, '14:00'), { name: 'Ronda', day: dayN(9), set: null, shots: [{ proof: 'w1', t: 0 }, { proof: 'w2', t: 20 }], legs: [{ level: 'L2', via: null, path: [[0, 0], [5, 0]] }], pins: [], still: null, north: null }),
]

const issue = (n: number, created: string, events: Array<[string, string, string?]>, status: Issue['status'] = 'open'): Issue => ({ guid: `i${n}`, n, title: `Issue ${n}`, description: '', status, priority: 'normal', assignee: '', author: 'Marta', created, updated: created, due: null, projectId: 'p', elements: [], viewpoints: [], comments: [], events: events.map(([when, what, to]) => ({ at: when, by: 'Marta', what, ...(to ? { to } : {}) })) }) as unknown as Issue
export const ISSUES: Issue[] = [
  issue(1, at(3, '10:00'), [[at(3, '10:00'), 'created'], [at(6, '10:00'), 'status', 'closed'], [at(8, '10:00'), 'status', 'open']]),
  // It was written in another program, and came here in a BCF.
  issue(2, at(2, '10:00'), [[at(7, '10:00'), 'imported']]),
  // 23:30 in Greenwich is the next day in Lisbon, but only since that morning.
  issue(3, at(9, '23:30'), [[at(9, '23:30'), 'created']]),
]

const line = (id: string, when: string, o: Partial<Decision> = {}): Decision => ({ v: 1, id, projectId: 'p', stream: 'S', deliveryId: 'S-v2', label: 'v2', at: when, by: 'Kenji', what: 'accept', why: 'x', prints: [], ...o })
export const LOG: Decision[] = [line('k1', at(6, '09:00')), line('k2', at(6, '09:10')), line('u', at(7, '09:00'), { what: 'undo', of: 'k2' })]

export const made = (zone: string): Memory => ({ project: PROJECT, today: dayN(10), log: LOG, issues: ISSUES, proofs: PHOTOS, papers: PAPERS, map: MAP, rows: ROWS, dayOf: dayIn(zone), floorOf: (text, level) => ((level ?? text) === 'L2' ? { key: 'Level 2', name: 'Level 2' } : text ? { key: text, name: text } : null) })

/** What there has to be, for somebody in Lisbon. `(n)`: it was brought or said on day n. */
export interface Truth { things: string[]; /** Of each discipline: the version in force, and `+` one that was deleted. */ models: string; open: string; closed: string; built: string; plan: string; /** Of each floor, how many days since its last photo. */ floors: string }
export const TRUTH: Truth[] = [
  /* 0 */ { things: [], models: 'A - · S - · M -', open: '', closed: '', built: '', plan: 'planta.pdf before', floors: '' },
  /* 1 */ { things: ['version A v1', 'version S v1'], models: 'A v1 · S v1 · M -', open: '', closed: '', built: '', plan: 'planta.pdf before', floors: '' },
  /* 2 */ { things: ['built done g1,g2 (6)', 'issue opened 2 (7)'], models: 'A v1 · S v1 · M -', open: '2', closed: '', built: 'g1 done · g2 done', plan: 'planta.pdf before', floors: '' },
  /* 3 */ { things: ['plan planta.pdf (7)', 'issue opened 1'], models: 'A v1 · S v1 · M -', open: '1 2', closed: '', built: 'g1 done · g2 done', plan: 'planta.pdf undated', floors: '' },
  /* 4 */ { things: ['photo p1 (7)', 'photo p2 (7)', 'photo p3 (7)'], models: 'A v1 · S v1 · M -', open: '1 2', closed: '', built: 'g1 done · g2 done', plan: 'planta.pdf undated', floors: 'Level 1 0 · Level 2 0' },
  /* 5 */ { things: ['version A v2', 'version M v1'], models: 'A v2 · S v1 · M v1', open: '1 2', closed: '', built: 'g1 done · g2 done', plan: 'planta.pdf undated', floors: 'Level 1 1 · Level 2 1' },
  /* 6 */ { things: ['issue closed 1', 'decision k1'], models: 'A v2 · S v1+v2 · M v1', open: '2', closed: '1', built: 'g1 done · g2 done', plan: 'planta.pdf undated', floors: 'Level 1 2 · Level 2 2' },
  /* 7 */ { things: ['built part g3'], models: 'A v2 · S v1+v2 · M v1', open: '2', closed: '1', built: 'g1 done · g2 done · g3 part', plan: 'planta.pdf undated', floors: 'Level 1 3 · Level 2 3' },
  /* 8 */ { things: ['photo p4', 'scan nube.las', 'plan planta rev B.pdf', 'issue reopened 1'], models: 'A v2 · S v1+v2 · M v1', open: '1 2', closed: '', built: 'g1 done · g2 done · g3 part', plan: 'planta rev B.pdf', floors: 'Level 1 0 · Level 2 4' },
  /* 9 */ { things: ['version S v3', 'built none g1', 'walk Ronda'], models: 'A v2 · S v3 · M v1', open: '1 2', closed: '', built: 'g1 none · g2 done · g3 part', plan: 'planta rev B.pdf', floors: 'Level 1 1 · Level 2 0' },
  /* 10 */ { things: ['issue opened 3'], models: 'A v2 · S v3 · M v1', open: '1 2 3', closed: '', built: 'g1 none · g2 done · g3 part', plan: 'planta rev B.pdf', floors: 'Level 1 2 · Level 2 1' },
]
/** And in Tokyo: the pipes came on day 6. */
export const TOKYO: Record<number, Partial<Truth>> = {
  5: { things: ['version A v2'], models: 'A v2 · S v1 · M -' },
  6: { things: ['version M v1', 'issue closed 1', 'decision k1'] },
}
