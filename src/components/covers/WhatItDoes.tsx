// ─── "What does this do?" ─────────────────────────────────────────────────────
// A short clip and one sentence. The clip is of the person's own model when
// there is something to show with it, and says so; if not, of the example.

import { Suspense, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import type { CoverOf } from '../../lib/covers/recipes'
import { useIssues } from '../../lib/workspace/issues/store'
import type { Project } from '../../lib/workspace/projects/model'
import { useProjects } from '../../lib/workspace/projects/store'
import { altOf } from './Cover'
import { exampleOf, FUNCTIONS, mineOf, type Example, type FunctionId } from './functions'
import { page } from '../workspace/page'
import Moving from './Moving'
import { useK } from './strings'
import { useCoverOf, useMood, useNear, useUrl } from './useCoverOf'

interface Pictured { id: FunctionId; project?: Project; className?: string; /** Of the line that says whose it is. */ under?: string; small?: boolean }
const HelpClip = page(() => import('../workspace/help/clip/HelpClip'), true)
/** A list of work has nothing to do with a model: it is shown working (help/clip), and it is an example. */
function ClipPicture({ className, under, small }: { className: string; under: string; small?: boolean }) {
  const k = useK()
  return <>
    <span data-testid="function-picture" data-own="false" className={`relative block overflow-hidden aspect-[8/5] bg-[var(--surface-2)] ${className}`}><Suspense fallback={null}><HelpClip id="work" calm={small} /></Suspense></span>
    {!small && <span className={`block mt-1.5 min-h-[18px] text-[12px] leading-[18px] text-[var(--text-dim)] ${under}`}>{k('Example')}</span>}
  </>
}
/** Only its picture. `plays`: from the start, because it was opened to be seen. */
export function FunctionPicture({ id, className = '', under = '', ...rest }: Pictured): JSX.Element { return id === 'work' ? <ClipPicture className={className} under={under} small={rest.small} /> : <ModelPicture id={id} className={className} under={under} {...rest} /> }
function ModelPicture({ id, project, className = '', under = '', small }: Pictured & { id: Example }) {
  const k = useK(), resolvedTheme = useMood(), projects = useProjects(), issues = useIssues(), box = useRef<HTMLSpanElement>(null), near = useNear(box, '60px'), fn = FUNCTIONS[id]
  const mine = mineOf(projects, project), list: CoverOf[] = mine ? fn.real(mine, issues ?? []) : [], [n, setN] = useState(0), of = list[n] ?? null, { state, ask } = useCoverOf(of, near)
  const own = state.is === 'here' && of ? state.picture : null, image = useUrl(own?.image, own ? `${own.key} ${own.at}` : undefined), clip = useUrl(own?.clip), sample = near ? exampleOf(id, resolvedTheme) : null
  const who = `${mine?.id ?? ''}|${id}`
  useEffect(() => { setN(0) }, [who])
  useEffect(() => { if (of && state.is === 'none') setN((x) => x + 1) }, [of, state.is])
  // While theirs is being made the example is there, and it says that it is one.
  const shown = own && image ? { image, clip, alt: altOf(k, of!, own.about), mine: true } : sample ? { ...sample, alt: `${k('Example')}. ${k(fn.says)}`, mine: false } : null
  return <>
    <span ref={box} data-testid="function-picture" data-own={shown ? String(shown.mine) : undefined} className={`relative block overflow-hidden aspect-[8/5] bg-[var(--surface-2)] ${className}`}>
      {shown && (fn.page ? <OnPage name={shown.mine ? mine!.name : k('Example')}><Moving key={shown.image} image={shown.image} clip={shown.clip} alt={shown.alt} calm={small} onAsk={ask} /></OnPage> : <Moving key={shown.image} image={shown.image} clip={shown.clip} alt={shown.alt} calm={small} onAsk={ask} />)}
    </span>
    {/* Under it and never over it: whose it is matters, and so does what is in the corner. */}
    {!small && <span className={`block mt-1.5 min-h-[18px] text-[12px] leading-[18px] text-[var(--text-dim)] ${under}`}>{shown && (shown.mine ? k('With your model') : k('Example'))}</span>}
  </>
}
/** The page of a client, drawn small: a bar with the name, and the model under it. */
function OnPage({ name, children }: { name: string; children: ReactNode }) {
  return (
    <span className="absolute inset-x-[9%] top-[11%] bottom-0 flex flex-col rounded-t-[8px] border border-b-0 border-[var(--border)] bg-[var(--surface)] overflow-hidden">
      <span className="flex items-center gap-2 px-3 py-2"><span aria-hidden className="w-[14px] h-[14px] rounded-[4px] bg-[var(--accent)] shrink-0" /><span className="text-[12px] font-semibold truncate">{name}</span></span>
      <span className="relative flex-1 min-h-0">{children}</span>
      <span aria-hidden className="px-3 py-2.5 flex flex-col gap-1.5"><span className="h-[5px] w-[62%] rounded-full bg-[var(--border-strong,var(--border))]" /><span className="h-[5px] w-[40%] rounded-full bg-[var(--border)]" /></span>
    </span>
  )
}

/** For an empty page, or a dialog where something is chosen. */
export default function WhatItDoes({ id, project, name, onOpen, className = '' }: { id: FunctionId; project?: Project; /** When the function has no title of its own. */ name?: string; onOpen?: () => void; className?: string }) {
  const k = useK(), fn = FUNCTIONS[id], title = name ?? (fn.title ? k(fn.title) : ''), says = useId()
  const inside = <>
    <FunctionPicture id={id} project={project} className="rounded-[10px] border border-[var(--border-subtle)]" />
    {title && <span className="block mt-1 text-[14.5px] font-medium [overflow-wrap:anywhere]">{title}</span>}
    <span id={says} className="block mt-0.5 text-[13.5px] leading-[1.45] text-[var(--text-dim)] [overflow-wrap:anywhere]">{k(fn.says)}</span>
  </>
  return onOpen
    ? <button type="button" data-cover-card data-testid="what-it-does" data-id={id} onClick={onOpen} aria-label={title || undefined} aria-describedby={says} className={`block w-full text-left rounded-[10px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--focus-ring)] ${className}`}>{inside}</button>
    : <div data-cover-card data-testid="what-it-does" data-id={id} className={className}>{inside}</div>
}
