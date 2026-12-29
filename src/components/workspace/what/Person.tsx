// Who somebody is: what they have open and where. The same as the list of work
// says, and nothing that measures them: no totals of what was done, no marks.

import type { About } from '../../../lib/workspace/what/about'
import { filesNow } from '../../../lib/workspace/what/read'
import { personKey } from '../../../lib/workspace/round-send/person'
import { counts, isOpen, ME, NO_FILTER } from '../../../lib/workspace/work/work-all'
import { useProjects } from '../../../lib/workspace/projects/store'
import { shortDay } from '../dates'
import { workPath } from '../sections/all-work/address'
import { useAll } from '../sections/all-work/data'
import { fmtInt, Skeleton } from '../ui'
import { useQ } from './strings'
import { Actions, dim, Go, link, More, Part, useRead, type In } from './parts'

export default function OfPerson({ who, i }: { who: string; i: In }) {
  const q = useQ(), all = useAll(), projects = useProjects(), key = personKey(who), me = !!all.me && personKey(all.me) === key
  const brought = useRead(`w${key}`, async () => Object.values((await filesNow())?.nodes ?? {}).flatMap((n) => (n.kind === 'file' && n.addedBy?.trim() && personKey(n.addedBy) === key ? [n] : [])).sort((a, b) => (a.added < b.added ? 1 : -1)).slice(0, 2)) ?? []
  if (!all.ready) return <Skeleton rows={3} />
  const id = me ? ME : all.people.find((p) => personKey(p.name) === key)?.id ?? who, has = (w: string): boolean => (w === ME ? me : personKey(all.name(w)) === key)
  const theirs = all.entries.filter((e) => e.who.some(has)), open = theirs.filter((e) => isOpen(e) && counts(e)).sort((a, b) => (a.due || '9').localeCompare(b.due || '9')), of = projects.filter((p) => theirs.some((e) => e.projectId === p.id))
  return <>
    <p>{me ? q('This is you: the name you wrote in this browser.') : q('Somebody who is named in your projects.')}</p>
    <Part title={open.length ? q('Open now: {{n}}', { n: fmtInt(open.length) }) : q('Nothing open now')}>
      {open.length > 0 && <ul>{open.slice(0, 4).map((e) => <li key={e.key} className="flex gap-3"><button type="button" className={`${link} flex-1 min-w-0`} onClick={() => i.go(workPath({ open: e.key, all: true }))}>{e.title}</button>{e.due && <span className={`shrink-0 ${e.due < all.today ? 'text-[var(--danger)]' : dim}`}>{shortDay(e.due)}</span>}</li>)}</ul>}
      {open.length > 4 && <span className={dim}>{q('and {{n}} more', { n: fmtInt(open.length - 4) })}</span>}
    </Part>
    {of.length > 0 && <Part title={q('In these projects')}><span className="flex flex-wrap gap-x-3">{of.slice(0, 6).map((p) => <More key={p.id} of={{ kind: 'project', project: p } satisfies About} i={i}>{p.name}</More>)}</span></Part>}
    {brought.length > 0 && <Part title={q('The last thing they brought')}><ul>{brought.map((n) => <li key={n.id} className="flex gap-3"><span className="flex-1 min-w-0"><More of={{ kind: 'node', id: n.id }} i={i}>{n.name}</More></span><span className={`shrink-0 ${dim}`}>{shortDay(n.added)}</span></li>)}</ul></Part>}
    <Part title={q('Where this comes from')}><span className={dim}>{q('From what is written in this browser. What they do somewhere else is not here.')}</span></Part>
    <Actions><Go i={i} path={workPath({ filter: { ...NO_FILTER, who: id }, all: true })}>{q('See their work')}</Go></Actions>
  </>
}
