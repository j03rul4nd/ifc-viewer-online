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
import { wordsIn } from '../../../lib/workspace/share/taken'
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
  const mine = wordsIn(id), i = it?.issue, w = it?.task, says = i ? issueMessages(i) : w ? workMessages(w, named) : [], text = i?.description ?? w?.body, who = i ? [i.assignee] : w?.assignees.map(named) ?? [], due = i?.due ?? w?.due, by = i?.author ?? named(w?.author ?? '')
  return (
    <Dialog title={it?.title ?? line?.title ?? ''} onClose={onClose} footer={it ? <><Quiet onClick={onClose}>{g('Close')}</Quiet><Primary onClick={() => void back()}>{g('Put it back in the project')}</Primary></> : <Primary onClick={onClose}>{g('Close')}</Primary>}>
      <div data-testid="moved-reading" className="space-y-3 text-[13px]">
        {it === undefined ? <Skeleton rows={2} /> : !it ? <p>{g('It is not kept here any more.')}</p> : <>
          <p className="text-[13px] text-[var(--text-dim)]">{g('{{who}} took “{{what}}” out of the project.', { who: it.by || g('Somebody'), what: it.title })} {g('Only {{who}} has it now. What it said is still here.', { who: firstName(it.by) || g('Somebody') })}</p>
          {text && <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{text}</p>}
          <p className="text-[13px] text-[var(--text-dim)]">{[by, who.filter(Boolean).join(', ') && `→ ${who.filter(Boolean).join(', ')}`, due && shortDay(due), it.project].filter(Boolean).join(' · ')}</p>
          {says.length > 0 && <ul className="space-y-2 border-t border-[var(--border)] pt-3">{says.map((m) => <li key={m.id} className="flex gap-2"><Face name={m.by} size={24} /><div className="min-w-0"><p className="text-[12px] text-[var(--text-dim)]">{m.by} · {ago(m.at, wsLocale())}</p><p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{m.text}</p></div></li>)}</ul>}
          {mine && <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{g('You had written: “{{text}}”', { text: mine })}</p>}
          {bad && <p role="alert" className="text-[var(--danger)]">{g('It could not be brought back.')}</p>}
        </>}
      </div>
    </Dialog>)
}

/** What waits in the bell. */
export const useMovedMine = (): MovedLine[] => useMovedLines().filter((x) => x.mine && !x.read && x.by)
/** Several things that one person moved to other projects of the company are read at once: nothing is asked of whoever reads it. */
const FEW = 3
export function movedGroups(l: readonly MovedLine[]): MovedLine[][] {
  const is = (x: MovedLine): boolean => x.what === 'out' && !!x.to, name = (x: MovedLine): string => x.by.trim().toLowerCase(), n = new Map<string, number>(), out: MovedLine[][] = [], at = new Map<string, MovedLine[]>()
  for (const x of l) if (is(x)) n.set(name(x), (n.get(name(x)) ?? 0) + 1)
  for (const x of l) {
    if (!is(x) || n.get(name(x))! < FEW) { out.push([x]); continue }
    const had = at.get(name(x)); if (had) { had.push(x); continue }
    const g = [x]; at.set(name(x), g); out.push(g)
  }
  return out
}
interface Rows { name: (project: string) => string; onClose: () => void }
/** Each with the hour of its last one: in the bell they are among the rest, the newest first. */
export const movedItems = (l: readonly MovedLine[], { name, onClose }: Rows): Array<{ at: string; row: JSX.Element }> => movedGroups(l).map((x) => ({
  at: x.reduce((m, y) => (y.at > m ? y.at : m), ''), row: x.length > 1 ? <Several key={`many-${x[0].by}`} l={x} name={name} onClose={onClose} /> : <One key={`${x[0].key}${x[0].at}`} x={x[0]} name={name} onClose={onClose} />,
}))
const openOne = (x: MovedLine, onClose: () => void): void => { const project = x.what === 'back' ? x.project : x.to ?? ''; readMoved(x); onClose(); openThing({ kind: x.key[0] === 'i' ? 'issue' : 'task', project, id: x.key[0] === 'i' ? x.key.slice(2) : x.key }) }
function Several({ l, name, onClose }: { l: readonly MovedLine[] } & Rows) {
  const g = useG(), [open, setOpen] = useState(false), who = firstName(l[0].by) || g('Somebody'), to = new Set(l.map((x) => x.to)), last = l.reduce((m, x) => (x.at > m ? x.at : m), '')
  return (
    <li data-notice="moved" data-many={l.length} className="flex gap-3 px-4 py-3 text-[13px]"><Face name={l[0].by} size={32} />
      <div className="min-w-0 flex-1">
        <p className="leading-snug [overflow-wrap:anywhere]">{to.size === 1 ? g('{{who}} moved {{n}} things to {{project}}.', { who, n: l.length, project: name(l[0].to!) || '?' }) : g('{{who}} moved {{n}} things to other projects.', { who, n: l.length })}</p>
        <p className="mt-0.5 text-[12px] text-[var(--text-dim)]">{g('The last one, {{when}}', { when: ago(last, wsLocale()) })}</p>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
          <Quiet aria-expanded={open} onClick={() => setOpen(!open)}>{open ? g('Close') : g('See them')}</Quiet>
          <button type="button" className={small} onClick={() => { for (const x of l) readMoved(x) }}>{g('Take it out of the list')}</button>
        </div>
        {open && <ul className="mt-2 border-t border-[var(--border)]">{l.map((x) => (
          <li key={`${x.key}${x.at}`} className="flex items-center gap-3 py-1.5"><span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{x.title}<span className="block text-[12px] text-[var(--text-dim)]">{[to.size > 1 && (name(x.to!) || '?'), ago(x.at, wsLocale())].filter(Boolean).join(' · ')}</span></span><button type="button" className={small} onClick={() => openOne(x, onClose)}>{g('Open')}</button></li>))}</ul>}
      </div>
    </li>)
}
function One({ x, name, onClose }: { x: MovedLine } & Rows) {
  const g = useG(), v = { who: firstName(x.by) || g('Somebody'), what: x.title }, only = x.what === 'out' && !!x.to
  return (
    <li data-notice="moved" className="flex gap-3 px-4 py-3 text-[13px]"><Face name={x.by} size={32} />
      <div className="min-w-0 flex-1">
        <p className="leading-snug [overflow-wrap:anywhere]">{x.what === 'back' ? g('{{who}} put “{{what}}” back in {{project}}.', { ...v, project: x.name }) : x.to ? g('{{who}} moved “{{what}}” to {{project}}.', { ...v, project: name(x.to) || '?' }) : g('{{who}} took “{{what}}” out of the project.', v)}</p>
        {x.what === 'out' && !x.to && <p className="mt-0.5 text-[var(--text-dim)]">{g('Only {{who}} has it now. What it said is still here.', { who: v.who })}</p>}
        <p className="mt-0.5 text-[12px] text-[var(--text-dim)]">{[x.name, ago(x.at, wsLocale())].filter(Boolean).join(' · ')}</p>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
          {x.what === 'back' || x.to ? <Quiet onClick={() => openOne(x, onClose)}>{g('Open')}</Quiet>
            : <><Quiet onClick={() => { readGoneOne(x.key); onClose() }}>{g('Read it')}</Quiet><Quiet onClick={() => void goneOne(x.key).then(async (y) => { if (y && await backInProject(y)) { onClose(); openThing(linkOf(y)) } else readGoneOne(x.key) })}>{g('Put it back in the project')}</Quiet></>}
          {!only && <button type="button" className={small} onClick={() => readMoved(x)}>{g('Understood')}</button>}
        </div>
      </div>
    </li>)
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
