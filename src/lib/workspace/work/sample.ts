// The sample studio's tasks. Dates are relative to today so the preview always
// looks like a working week. Passed through `tx` so the preview reads in one language.

import { createWork, localDay, vote, comment, setState, type WorkItem } from './model'

export function sampleWork(now = new Date(), tx: (s: string) => string = (s) => s): WorkItem[] {
  const at = (days: number, h = 9) => { const d = new Date(now); d.setDate(d.getDate() + days); d.setHours(h, 0, 0, 0); return d.toISOString() }
  const day = (days: number) => { const d = new Date(now); d.setDate(d.getDate() + days); return localDay(d) }
  let w: WorkItem[] = []
  const add = (x: Parameters<typeof createWork>[1], when: string) => { const [n, i] = createWork(w, x, when); w = n; return i.n }

  const c7 = add({ title: tx('Align column C-7 with grid D/4'), author: 'm1', assignees: ['m3'], labels: ['est'], projectId: 'school', due: day(-6) }, at(-12))
  w = setState(w, c7, 'done', 'm3', at(-7))
  add({ title: tx('Send the room schedule to the client'), author: 'm6', assignees: ['m1'], labels: ['client'], projectId: 'hospital', due: day(-1) }, at(-5))
  const duct = add({ title: tx('Lower the supply duct under beam B-12'), author: 'm1', assignees: ['m2'], labels: ['mep', 'clash'], projectId: 'hospital', priority: 'high', due: day(1),
    body: tx('The 600×300 supply duct crosses the downstand of B-12 over corridor 2.04. Structures does not accept a sleeve.'),
    checklist: [{ text: tx('Check the false ceiling height'), done: true }, { text: tx('Reroute in the MEP model'), done: false }, { text: tx('Run the clash test again'), done: false }],
    links: [{ type: 'view', id: 'sv-hq-2', label: tx('Level 01 from above'), parent: 'sc1' }] }, at(-4))
  w = setState(w, duct, 'doing', 'm2', at(-3))
  w = comment(w, duct, tx('Lowering it 250 mm fits under the false ceiling. Updating in the next version.'), 'm2', at(-3, 12))
  w = comment(w, duct, tx('Lowering is fine for us. No sleeve in B-12, please.'), 'm3', at(-2, 10))
  add({ title: tx('Extend the entrance ramp to stay under 8 %'), author: 'm6', assignees: ['m4'], labels: ['arq'], projectId: 'school', due: day(3) }, at(-3))
  const scan = add({ title: tx('Does the structure match the site scan?'), kind: 'review', author: 'm3', reviewers: [{ who: 'm1', state: 'pending' }, { who: 'm4', state: 'pending' }], labels: ['est', 'scan'], projectId: 'warehouse', due: day(2),
    body: tx('I compared the structural model with the site scan. The slab edge on the north side is the part to look at.'),
    links: [{ type: 'scene', id: 'sc4', label: tx('Site scan against the structure') }] }, at(-1))
  w = vote(w, scan, 'm4', 'approved', '', at(0, 8))
  add({ title: tx('Classify the façade panels for the cost plan'), author: 'm1', assignees: [], labels: ['fac'], projectId: 'hospital', priority: 'low' }, at(-2))
  const pres = add({ title: tx('Client presentation: ready to show?'), kind: 'review', author: 'm1', reviewers: [{ who: 'm6', state: 'pending' }], labels: ['client'], projectId: 'hospital', due: day(4),
    links: [{ type: 'scene', id: 'sc2', label: tx('Client presentation — level 3') }] }, at(-1, 16))
  w = vote(w, pres, 'm6', 'approved', tx('Start with the tower from the street, it is the one they remember.'), at(0, 9))
  return w
}
