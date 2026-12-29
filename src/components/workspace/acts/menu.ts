// What can be done with what was found: Tab on it. Each row begins its sentence,
// so that the next time it is written without looking for it.

import { begin, type Begun } from '../../../lib/workspace/acts/say-it'
import type { World } from '../../../lib/workspace/acts/types'
import { pathOf } from '../../../lib/workspace/acts/pick'
import { isOpen, issueIn, workIn, type Entry } from '../../../lib/workspace/work/work-all'
import type { SearchItem } from '../search/items'
import { about, numbered, type Told, type Words } from './line'

/** The entry of a row of the search: a task and an issue have their own numbers. */
export function entryOf(i: SearchItem, w: World): Entry | null {
  const known = w.by.get(i.key.replace(/^asked:/, '')); if (known) return known
  const m = /^(task|issue):(\d+)$/.exec(i.key); return m ? w.entries.find((e) => String(e.n) === m[2] && (m[1] === 'issue' ? !!issueIn(e) : !!workIn(e))) ?? null : null
}
export function menuOf(i: SearchItem, w: World, x: Words): Told {
  const { y } = x, row = (key: string, label: string, target: SearchItem['target']): SearchItem => ({ key: `act:menu:${key}`, kind: 'act', label, target }), e = entryOf(i, w), open = row('open', y('Open'), e ? { type: 'path', path: pathOf(e) } : i.target)
  if (e?.n) {
    const does = (what: Begun, label: string): SearchItem => row(what, label, { type: 'fill', ...begin(what, { n: e.n!, issue: !!issueIn(e) }, x.lang) })
    return { title: '', note: `${numbered(e)} · ${about(e, w, x)}`, items: [open, isOpen(e) ? does('finish', y('Mark as done')) : does('reopen', y('Open it again')), does('give', y('Give to somebody')), does('day', y('Move to a day')), does('comment', y('Write in its conversation')), does('label', y('Put a label')), ...(e.high ? [] : [does('urgent', y('Mark as urgent'))])] }
  }
  if (i.target.type === 'project') { const id = i.target.id; return { title: '', note: i.label, items: [open, row('work', y('See its work'), { type: 'path', path: `work?view=list&mine=0&project=${encodeURIComponent(id)}` }), row('meeting', y('Prepare its meeting'), { type: 'path', path: `meeting?project=${encodeURIComponent(id)}` }), row('minutes', y('Open its minutes'), { type: 'path', path: `projects/${id}?tab=minutes` })] } }
  if (i.kind === 'person') return { title: '', note: i.label, items: [row('work', y('See its work'), i.target), row('message', y('Open their message'), { type: 'path', path: 'team' })] }
  return { title: '', note: i.label, items: [open] }
}
