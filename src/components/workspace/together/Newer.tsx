// An old version says that it is old: on its page, before it is passed and in
// what was passed, with one press to the last one. Nobody is stopped.

import type { Thing } from '../../../lib/workspace/links/link'
import { newerFile } from '../../../lib/workspace/projects/newer'
import { latestIn, streamOf, type Delivery, type Project } from '../../../lib/workspace/projects/model'
import { useProjects } from '../../../lib/workspace/projects/store'
import { useR } from '../sections/round/strings'
import { chainText } from '../sections/round/words'
import { Quiet } from '../ui'
import { small } from './bits'
import { useG } from './strings'
import { openThing } from './usePassed'

export interface Newer { label: string; last: Delivery; thing: Thing }
/** The last one of its line, when this is not it. A comparison is of the two that it says. */
export function newerOf(projects: readonly Project[], t: Thing | null | undefined): Newer | null {
  if (!t?.id || (t.kind !== 'version' && t.kind !== 'review')) return null
  const p = projects.find((x) => x.id === t.project), d = p?.deliveries.find((x) => x.id === t.id), last = p && d && latestIn(p, streamOf(d))
  return d && last && last.id !== d.id ? { label: d.label, last, thing: { ...t, id: last.id } } : null
}
/** "Architecture v2", as it is called here, and not by the name of its file. */
export function useVersionName(): (t: Thing | null | undefined) => string {
  const projects = useProjects(), r = useR()
  return (t) => { const p = t?.kind === 'version' ? projects.find((x) => x.id === t.project) : undefined, d = p?.deliveries.find((x) => x.id === t!.id); return p && d ? [chainText(r, p, d), d.label].filter(Boolean).join(' ') : '' }
}
export function NewerLine({ thing, className = '' }: { thing: Thing; className?: string }) {
  const g = useG(), x = newerOf(useProjects(), thing); if (!x) return null
  return <div role="note" data-testid="newer" className={`flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-[15px] ${className}`}><p className="min-w-0 flex-1 basis-[220px]">{g('This is {{label}}. There is a newer one: {{last}}.', { label: x.label, last: x.last.label })}</p><Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => openThing(x.thing)}>{g('See {{label}}', { label: x.last.label })}</Quiet></div>
}
/** Under something that was passed. */
export function NewerOne({ thing, onGo }: { thing: Thing | null | undefined; onGo: () => void }) {
  const g = useG(), x = newerOf(useProjects(), thing)
  return x && <button type="button" data-testid="newer-one" className={`${small} !text-[var(--accent-text)] font-medium`} onClick={() => { if (openThing(x.thing)) onGo() }}>{g('There is a newer one: {{label}}', { label: x.last.label })}</button>
}
/** Before it is passed. */
export function BeforeOld({ list, onLast }: { list: ReadonlyArray<{ of: Thing }>; onLast: (was: Thing, x: Newer) => void }) {
  const g = useG(), projects = useProjects(), old = list.flatMap(({ of }) => { const x = newerOf(projects, of); return x ? [{ of, x }] : [] })
  return <>{old.map(({ of, x }) => <div key={of.id} role="note" data-testid="passes-old" className="text-[13px]"><p>{g('{{label}} is not the last one: there is {{last}}.', { label: x.label, last: x.last.label })}</p><Quiet className="mt-1.5 !h-[44px] sm:!h-[34px]" onClick={() => onLast(of, x)}>{g('Pass {{label}} instead', { label: x.last.label })}</Quiet></div>)}</>
}
/** Where a kept file is seen: the versions among them that have a later one, and one press to it. `onFile`: opens it in the same place, when its file is here. */
export function OldFiles({ ids, has, onFile, only, className = '' }: { ids: readonly string[]; has?: (file: string) => boolean; onFile?: (file: string, was: string) => void; /** Only to read it, in a list. */ only?: true; className?: string }) {
  const g = useG(), projects = useProjects(), old = ids.flatMap((id) => { const x = newerFile(projects, id); return x ? [{ id, ...x }] : [] }); if (!old.length) return null
  if (only) return <span data-testid="old-file" className={`text-[var(--warn)] ${className}`}>{g('This is {{label}}. There is a newer one: {{last}}.', { label: old[0].d.label, last: old[0].last.label })}</span>
  const go = (x: (typeof old)[number]): void => { const f = x.last.fileId; if (f && onFile && has?.(f)) onFile(f, x.id); else openThing({ kind: 'version', project: x.project.id, id: x.last.id }) }
  return <>{old.map((x) => <div key={x.id} role="note" data-testid="old-file" className={`flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[8px] border border-[var(--warn)] bg-[var(--surface)] px-3 py-2 text-[13px] ${className}`}><p className="min-w-0 flex-1 basis-[220px] [overflow-wrap:anywhere]">{g('This is {{label}}. There is a newer one: {{last}}.', { label: old.length > 1 ? `${x.d.stream || x.d.fileName} ${x.d.label}` : x.d.label, last: x.last.label })}</p><Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => go(x)}>{g('See {{label}}', { label: x.last.label })}</Quiet></div>)}</>
}
