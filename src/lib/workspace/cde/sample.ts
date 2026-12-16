// A starting tree for the preview: one project laid out the ISO 19650 way, so
// the screen shows pins, colours, statuses and assignments before anyone drops
// a file. Folder and file names are the customer's own content (not translated).

import { addFolder, addFile, assign, setImportant, setPinned, setStatus, styleFolder, emptyState, type CdeState } from './model'

export function sampleCdeState(me: string, others: string[]): CdeState {
  const now = '2026-11-11T09:00:00.000Z'
  let s = emptyState()
  let root: string, wip: string, shared: string, pub: string, ref: string
  ;[s, root] = addFolder(s, null, 'Hospital Comarcal — Ampliación', { now, color: 'accent', icon: 'building' })
  ;[s, wip] = addFolder(s, root, '01 WIP', { now, color: 'warn', icon: 'wrench' })
  ;[s, shared] = addFolder(s, root, '02 Shared', { now, color: 'info', icon: 'layers' })
  ;[s, pub] = addFolder(s, root, '03 Published', { now, color: 'ok', icon: 'star' })
  ;[s, ref] = addFolder(s, root, '00 Reference', { now, color: 'muted', icon: 'archive' })
  ;[s] = addFolder(s, null, 'CEIP Les Moreres', { now, color: 'ok', icon: 'building' })
  s = setPinned(s, [root], true)
  let a: string, b: string, c: string, d: string
  ;[s, a] = addFile(s, wip, { name: 'HCA-ARQ-M3-ZZ-0001.ifc', size: 48_200_000, by: me, now })
  ;[s, b] = addFile(s, shared, { name: 'HCA-MEP-M3-ZZ-0002.ifc', size: 91_500_000, by: others[0] ?? me, now })
  ;[s, c] = addFile(s, shared, { name: 'Quantity takeoff L02.xlsx', size: 820_000, by: others[1] ?? me, now })
  ;[s, d] = addFile(s, pub, { name: 'HCA-ARQ-DR-A-0101 Plantas.pdf', size: 6_300_000, by: me, now })
  ;[s] = addFile(s, ref, { name: 'BEP Hospital Comarcal v3.pdf', size: 2_100_000, by: me, now })
  s = setStatus(s, [b, c], 'shared')
  s = setStatus(s, [d], 'published')
  s = setImportant(s, [b], true)
  s = setPinned(s, [d], true)
  s = assign(s, [b], { to: me, by: others[0] ?? me, comment: 'Clashes with structure on level 2 — please review before Friday.', due: '2026-11-14', at: now })
  s = assign(s, [a], { to: others[1] ?? me, by: me, comment: 'Check room names against the brief.', at: now })
  void styleFolder
  return s
}
