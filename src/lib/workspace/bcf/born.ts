// An issue that was born here is written by the writer of the app, that the free
// viewer uses too. What it does not write is put on top: the IFC file it is
// about, who touched it last, and who changed a comment in another program.

import { strFromU8, strToU8 } from 'fflate'
import type { Issue } from '../issues/model'
import { APP, asNow } from '../issues/told'
import type { Ver } from './kept'
import { setField, wordsNow, type Going } from './out'
import { attrOf, Edits, esc, kid, kids, readXml } from './xml'

/** The last person that did something in it. `skip`: comments that are told already. Null: nobody is known. '': a file changed it last and did not say who. */
export function lastHand(i: Issue, skip: ReadonlySet<string> = new Set()): string | null {
  // Who brought a file in did not write what is in it.
  const did = i.events.flatMap((e) => (e.what === 'imported' ? (e.who === undefined ? [] : [{ at: e.at, by: e.who, file: true }]) : [{ at: e.at, by: e.by, file: e.file !== undefined }]))
  const l = [...did, ...[...i.comments.filter((c) => !skip.has(c.guid)), ...i.comments.flatMap((c) => c.stays ?? [])].map((x) => ({ at: x.at, by: x.by, file: false }))].filter((x) => x.file || x.by.trim())
  return l.reduce<{ at: string; by: string } | null>((a, x) => (!a || x.at >= a.at ? x : a), null)?.by ?? null
}
const GID = /^[0-9A-Za-z_$]{22}$/
/** `gid`: of its IfcProject. */
export interface About { name: string; gid?: string }
const headOf = (l: readonly About[], v: Ver): string => { const files = l.map((f) => `<File${f.gid && GID.test(f.gid) ? ` IfcProject="${f.gid}"` : ''} ${v === '3.0' ? 'IsExternal' : 'isExternal'}="true"><Filename>${esc(f.name)}</Filename></File>`).join(''); return `<Header>${v === '3.0' ? `<Files>${files}</Files>` : files}</Header>` }

export function finish(b: Uint8Array, v: Ver, g: Going): Uint8Array {
  const s = strFromU8(b), root = readXml(s), t = kid(root, 'Topic'); if (!root || !t) return b
  const e = new Edits(s), i = g.issue, mine = new Map(g.topic.comments.map((c) => [c.guid, c.text])), here = new Map(i.comments.map((c) => [c.guid, c]))
  if (g.about?.length) e.add(root, ['Header', 'Topic'], 'Header', headOf(g.about, v))
  if (!kid(t, 'CreationAuthor')) setField(e, t, v, 'CreationAuthor', APP)
  if (i.updated > i.created) { setField(e, t, v, 'ModifiedDate', i.updated); const who = lastHand(i); if (who) setField(e, t, v, 'ModifiedAuthor', who) }
  for (const n of v === '3.0' ? kids(kid(t, 'Comments'), 'Comment') : kids(root, 'Comment')) { const id = attrOf(s, n, 'Guid'), c = here.get(id); if (c) wordsNow(e, n, asNow(i, c), mine.get(id) ?? c.text) }
  return strToU8(e.done())
}
