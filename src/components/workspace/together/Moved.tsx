// Somebody took out of a shared project something of this person: they are told
// in the bell, can go on reading it, and put it back for everybody. And whoever
// takes it out knows it before, in the list where the project is chosen.

import { useEffect, useState, useSyncExternalStore } from 'react'
import { memberOf, togetherNow } from '../../../lib/workspace/live/together'
import { backInProject, goneKey, goneOne, peopleIn, readMoved, useMovedLines, type MovedLine } from '../../../lib/workspace/share/moved'
import { inCompany } from '../../../lib/workspace/share/number'
import { loadPerson } from '../../../lib/workspace/projects/gate'
import type { Issue } from '../../../lib/workspace/issues/model'
import type { WorkItem } from '../../../lib/workspace/work/model'
import { issueMessages, workMessages } from '../../../lib/workspace/work/work-all'
import type { Gone } from '../../../lib/workspace/work/bin'
import { shortDay } from '../dates'
import { wsLocale } from '../i18n'
import { ago } from '../sections/company/ago'
import { Dialog, Primary, Quiet, Skeleton } from '../ui'
import { small } from './bits'
import Face, { firstName } from './Face'
import { useG, type Gt } from './strings'
import { openThing } from './usePassed'

/** Who stops seeing it if it leaves its project for `to`: '' when nobody does. For a list, where there is only text. */
export function stopsText(g: Gt, i: Issue | null | undefined, w: WorkItem | null | undefined, to: string, after = false): string {
  const from = (i ?? w)?.projectId, { on, people } = togetherNow(); if (!on || people.length < 2 || !inCompany(from) || to === from || inCompany(to)) return ''
  const it = [...new Set(peopleIn(i, w).flatMap((x) => memberOf(x, people)?.name ?? []))]
  const who = it.map(firstName).join(', ')
  return it.length && it.length < 3 ? (after ? g('{{who}} does not see it any more.', { who }) : g('{{who}} will stop seeing it', { who })) : after ? '' : g('Your company will stop seeing it')
}
/** The end of an option of that list. */
export const stops = (g: Gt, i: Issue | null | undefined, w: WorkItem | null | undefined, to: string): string => { const t = stopsText(g, i, w, to); return t && ` · ${t}` }

/** In the thing itself, for who took it out. */
export function OnlyHere({ thing, project, otherwise = null }: { thing: string | null; project: string; otherwise?: React.ReactNode }) {
  const g = useG(), x = useMovedLines().find((y) => thing && y.key === thing.replace('|', '-') && y.what === 'out' && !y.by)
  return x && !x.to && project !== x.project && !inCompany(project) ? <p data-testid="only-here" className="mt-3 text-[13px] text-[var(--text-dim)]">{g('Only you see it: you took it out of {{project}}.', { project: x.name })}</p> : <>{otherwise}</>
}

let asked = ''; const hear = new Set<() => void>()
export const readGoneOne = (key: string): void => { asked = key; for (const f of hear) f() }
export function MovedAsked() {
  const key = useSyncExternalStore((f) => { hear.add(f); return () => { hear.delete(f) } }, () => asked); return key ? <Reading key={key} id={key} onClose={() => readGoneOne('')} /> : null
}
const linkOf = (x: Gone): { kind: 'issue' | 'question' | 'task'; project: string; id: string } => ({ kind: x.issue ? 'issue' : x.task?.ask ? 'question' : 'task', project: x.projectId, id: x.issue?.guid ?? goneKey(x) })
/** Whole, as it was: who wrote it, for whom, what was said in it. Only to read. */
function Reading({ id, onClose }: { id: string; onClose: () => void }) {
  const g = useG(), line = useMovedLines().find((x) => x.key === id), [it, setIt] = useState<Gone | null>(), [bad, setBad] = useState(false), me = loadPerson(), named = (x: string): string => (x === 'm1' ? me : x)
  useEffect(() => { let on = true; void goneOne(id).then((x) => { if (on) setIt(x) }); return () => { on = false } }, [id])
  const back = async (): Promise<void> => { if (!it) return; const ok = await backInProject(it); setBad(!ok); if (ok) { onClose(); openThing(linkOf(it)) } }
  const i = it?.issue, w = it?.task, says = i ? issueMessages(i) : w ? workMessages(w, named) : [], text = i?.description ?? w?.body, who = i ? [i.assignee] : w?.assignees.map(named) ?? [], due = i?.due ?? w?.due, by = i?.author ?? named(w?.author ?? '')
  return (
    <Dialog title={it?.title ?? line?.title ?? ''} onClose={onClose} footer={it ? <><Quiet onClick={onClose}>{g('Close')}</Quiet><Primary onClick={() => void back()}>{g('Put it back in the project')}</Primary></> : <Primary onClick={onClose}>{g('Close')}</Primary>}>
      <div data-testid="moved-reading" className="space-y-3 text-[13px]">
        {it === undefined ? <Skeleton rows={2} /> : !it ? <p>{g('It is not kept here any more.')}</p> : <>
          <p className="text-[13px] text-[var(--text-dim)]">{g('{{who}} took “{{what}}” out of the project.', { who: it.by || g('Somebody'), what: it.title })} {g('Only {{who}} has it now. What it said is still here.', { who: firstName(it.by) || g('Somebody') })}</p>
          {text && <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{text}</p>}
          <p className="text-[13px] text-[var(--text-dim)]">{[by, who.filter(Boolean).join(', ') && `→ ${who.filter(Boolean).join(', ')}`, due && shortDay(due), it.project].filter(Boolean).join(' · ')}</p>
          {says.length > 0 && <ul className="space-y-2 border-t border-[var(--border)] pt-3">{says.map((m) => <li key={m.id} className="flex gap-2"><Face name={m.by} size={24} /><div className="min-w-0"><p className="text-[12px] text-[var(--text-dim)]">{m.by} · {ago(m.at, wsLocale())}</p><p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{m.text}</p></div></li>)}</ul>}
          {bad && <p role="alert" className="text-[var(--danger)]">{g('It could not be brought back.')}</p>}
        </>}
      </div>
    </Dialog>)
}

/** What waits in the bell. */
export const useMovedMine = (): MovedLine[] => useMovedLines().filter((x) => x.mine && !x.read && x.by)
export function MovedRows({ l, name, onClose }: { l: readonly MovedLine[]; name: (project: string) => string; onClose: () => void }) {
  const g = useG(); if (!l.length) return null
  return <ul className="divide-y divide-[var(--border)] border-b border-[var(--border)]">{l.map((x) => {
    const v = { who: firstName(x.by) || g('Somebody'), what: x.title }, there = x.what === 'back' ? x.project : x.to
    return (
      <li key={`${x.key}${x.at}`} data-notice="moved" className="flex gap-3 px-4 py-3 text-[13px]"><Face name={x.by} size={32} />
        <div className="min-w-0 flex-1">
          <p className="leading-snug [overflow-wrap:anywhere]">{x.what === 'back' ? g('{{who}} put “{{what}}” back in {{project}}.', { ...v, project: x.name }) : x.to ? g('{{who}} moved “{{what}}” to {{project}}.', { ...v, project: name(x.to) || '?' }) : g('{{who}} took “{{what}}” out of the project.', v)}</p>
          {x.what === 'out' && !x.to && <p className="mt-0.5 text-[var(--text-dim)]">{g('Only {{who}} has it now. What it said is still here.', { who: v.who })}</p>}
          <p className="mt-0.5 text-[12px] text-[var(--text-dim)]">{[x.name, ago(x.at, wsLocale())].filter(Boolean).join(' · ')}</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
            {there ? <Quiet onClick={() => { readMoved(x); onClose(); openThing({ kind: x.key[0] === 'i' ? 'issue' : 'task', project: there, id: x.key[0] === 'i' ? x.key.slice(2) : x.key }) }}>{g('Open')}</Quiet>
              : <><Quiet onClick={() => { readGoneOne(x.key); onClose() }}>{g('Read it')}</Quiet><Quiet onClick={() => void goneOne(x.key).then(async (y) => { if (y && await backInProject(y)) { onClose(); openThing(linkOf(y)) } else readGoneOne(x.key) })}>{g('Put it back in the project')}</Quiet></>}
            <button type="button" className={small} onClick={() => readMoved(x)}>{g('Understood')}</button>
          </div>
        </div>
      </li>)
  })}</ul>
}
/** An address of one of them, instead of "it is not here". */
export function MovedAt({ asked, otherwise }: { asked: string; otherwise: React.ReactNode }) {
  const g = useG(), x = useMovedLines().find((y) => y.what === 'out' && y.by && !y.to && (y.key === asked || y.key.slice(2) === asked)); if (!x) return <>{otherwise}</>
  return <div role="status" data-testid="moved-at" className="rounded-[8px] bg-[var(--surface-2)] px-4 py-3 text-[13px]"><p className="font-medium [overflow-wrap:anywhere]">{g('{{who}} took “{{what}}” out of the project.', { who: firstName(x.by), what: x.title })}</p><p className="mt-0.5 text-[var(--text-dim)]">{g('Only {{who}} has it now. What it said is still here.', { who: firstName(x.by) })}</p><div className="mt-2.5"><Quiet onClick={() => readGoneOne(x.key)}>{g('Read it')}</Quiet></div></div>
}
/** What a person took out of the projects, before taking them out of the company and after: it goes with them, and here there is a copy. */
export function LeavesWith({ name }: { name: string }) {
  const g = useG(), l = useMovedLines().filter((x) => x.what === 'out' && !x.to && x.by.trim().toLowerCase() === name.trim().toLowerCase()); if (!name.trim() || !l.length) return null
  return (
    <div data-testid="leaves-with" className="mt-4 rounded-[8px] border border-[var(--border)] px-3 py-3 text-[15px]">
      <p className="font-medium">{g('{{who}} took these out of the projects, and only {{who}} has them: {{n}}', { who: firstName(name), n: l.length })}</p><p className="text-[13px] text-[var(--text-dim)]">{g('A copy of each is still here, as it was that day.')}</p>
      <ul className="mt-1">{l.map((x) => <li key={x.key} className="flex items-center gap-3 text-[13px]"><span className="min-w-0 flex-1 truncate">{x.title} · {x.name}</span><button type="button" className={small} onClick={() => readGoneOne(x.key)}>{g('Read it')}</button></li>)}</ul>
    </div>)
}
