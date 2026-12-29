// ─── <Cover of={…} /> ─────────────────────────────────────────────────────────
// What a thing looks like, next to its name and never instead of it. While
// there is no picture, or when there cannot be one, a tile with what is known.
// Put `data-cover-card` on the row or card, and its clip plays with all of it.

import { Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { Box, Building2, Camera, Columns3, Fan, Layers, Map as MapIcon, Plug, Wrench, type LucideIcon } from 'lucide-react'
import { isService, type CoverOf, type Why } from '../../lib/covers/recipes'
import { streamOf, type Project } from '../../lib/workspace/projects/model'
import { newest } from '../../lib/workspace/projects/lines'
import { isSiteOn } from '../../lib/evidence/flag'
import { page } from '../workspace/page'
import { grows } from '../workspace/kit/grow'
import type { Picture } from '../../lib/covers/store'
import Moving from './Moving'
import Sign from './Sign'
import { altOf, whyOf } from './say'
import { useK } from './strings'
import { useCoverOf, useNear, useUrl } from './useCoverOf'

const ViewPicker = page(() => import('./ViewPicker'), true)
const ProjectPhoto = page(() => import('./ProjectPhoto'), true)

const TRADES: Array<[RegExp, LucideIcon]> = [[/^(A|ARQ|ARC)/i, Building2], [/^(S|E?STR?|EST)/i, Columns3], [/^(M|H|HVAC|CLIM)/i, Fan], [/^(E|EL)/i, Plug], [/^(P|F|PL|FON|SAN|MEP)/i, Wrench], [/^(L|C|CIV|TOP|URB)/i, MapIcon]]
const iconOf = (o: CoverOf): LucideIcon => { if (o.kind === 'project') return newest(o.project).length > 1 ? Layers : TRADES.find(([r]) => r.test(o.project.discipline))?.[1] ?? Building2; if (o.kind === 'storey') return Camera; const s = o.kind === 'file' ? '' : 'delivery' in o ? streamOf(o.delivery) || o.project.discipline : ''; return (s && TRADES.find(([r]) => r.test(s))?.[1]) || Box }
export { altOf, thingName, whyOf } from './say'

/** Of a project with several files, the two biggest that are not inside the walls. */
function facesOf(p: Project): CoverOf[] { const l = newest(p); return l.length < 2 ? [] : l.filter((d) => !isService(d)).sort((x, y) => y.size - x.size).slice(0, 2).map((delivery) => ({ kind: 'version', project: p, delivery })) }

export interface CoverProps {
  of: CoverOf
  /** `sm`: in a row; `md`: in a card; `lg`: the big one of a page. */
  size?: 'sm' | 'md' | 'lg'
  /** One or two short lines of the tile: discipline, size, how many… */
  lines?: string[]
  /** The person may choose the view, and go back. Only for a whole model. */
  turns?: boolean
  className?: string
  /** The person pressed to see this very thing: it does not wait for a model that is open. */
  asked?: boolean
  /** What it shows is written under it too: the colours of what changed do not explain themselves. */
  says?: boolean
  /** What goes on it once it is there: it points at places of this very picture, so the picture stays still. */
  over?: (picture: Picture) => ReactNode
  /** What goes under it once it is there, by what is in it. */
  below?: (about: Picture['about']) => ReactNode
  /** Instead of the tile when there is no picture: `null` for nothing at all, or what to put for each reason. */
  otherwise?: ReactNode | ((why: Why, said: string | null) => ReactNode)
}
const BOX = { sm: 'w-[72px] h-[45px] rounded-[6px]', md: 'w-full aspect-[8/5] rounded-[8px]', lg: 'w-full aspect-[8/5] rounded-[10px]' }

export default function Cover({ of, size = 'md', lines, turns, asked, says, over, below, className = '', otherwise }: CoverProps) {
  const k = useK(), box = useRef<HTMLSpanElement>(null), near = useNear(box), { state, ask } = useCoverOf(of, near, size === 'lg'), [open, setOpen] = useState(false)
  useEffect(() => { if (asked) ask() }, [asked]) // eslint-disable-line react-hooks/exhaustive-deps
  // Reading them all takes a while: until then, the building of one of its files, the first that is ready.
  const [a, b] = of.kind === 'project' && state.is !== 'here' && state.is !== 'none' ? facesOf(of.project) : [], sa = useCoverOf(a ?? null, near).state, sb = useCoverOf(b ?? null, near && size === 'lg').state
  const own = state.is === 'here', [shown, what] = state.is === 'here' ? [state, of] : a && sa.is === 'here' ? [sa, a] : b && sb.is === 'here' ? [sb, b] : [null, of]
  const here = shown?.picture ?? null, small = size === 'sm' ? here?.row : undefined, image = useUrl(small ?? here?.image, here ? `${here.key} ${here.at}` : undefined), clip = useUrl(small || over ? undefined : here?.clip), Icon = iconOf(of)
  if (state.is === 'none' && otherwise !== undefined) return <>{typeof otherwise === 'function' ? otherwise(state.why, whyOf(k, of, state.why)) : otherwise}</>
  const why = state.is === 'none' ? whyOf(k, of, state.why) : null
  const sign = of.kind === 'project' && state.is === 'none' && state.why === 'nothing' && isSiteOn() ? of.project.name : ''
  return <>
    <span ref={box} {...grows(of.kind === 'project' ? `project|${of.project.id}` : of.kind === 'version' && `version|${of.delivery.id}`)} data-testid="cover" data-state={state.is} data-why={state.is === 'none' ? state.why : undefined} aria-busy={state.is === 'looking' || state.is === 'waiting' || undefined}
      className={`group/cover relative block shrink-0 overflow-hidden border border-[var(--border-subtle)] bg-[var(--surface-2)] ${BOX[size]} ${className}`}>
      {image && here ? <Moving image={image} clip={clip} alt={altOf(k, what, small ? { ...here.about, little: undefined } : here.about)} calm={size === 'sm'} onAsk={ask} /> : (
        <span className={`absolute inset-0 flex ${size === 'sm' ? 'items-center justify-center' : 'flex-col justify-end p-3 sm:p-3.5 [container-type:size]'} text-left`} data-testid="cover-tile" {...(size === 'sm' && why ? { role: 'img', 'aria-label': why, title: why } : {})}>
          {sign ? <Sign name={sign} size={size} /> : <Icon aria-hidden strokeWidth={size === 'sm' ? 1.4 : 1.1} className={size === 'sm' ? 'w-[19px] h-[19px] text-[var(--text-dim)]' : `[@container(max-height:90px)]:hidden absolute left-1/2 top-[42%] -translate-x-1/2 -translate-y-1/2 ${size === 'lg' ? 'w-[52px] h-[52px]' : 'w-[40px] h-[40px]'} text-[var(--text-faint)]`} />}
          {size !== 'sm' && [...(lines ?? []), ...(why ? [why] : [])].map((x, i) => <span key={x} className={`block relative [overflow-wrap:anywhere] ${i ? 'text-[12px] text-[var(--text-dim)]' : 'text-[13px] font-medium'}`}>{x}</span>)}
        </span>
      )}
      {near && of.kind === 'project' && state.is === 'none' && state.why === 'nothing' && isSiteOn() && <Suspense fallback={null}><ProjectPhoto projectId={of.project.id} /></Suspense>}
      {over && state.is === 'here' && over(state.picture)}
      {turns && own && state.picture.chosen && <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen(true) }} aria-haspopup="dialog"
        className="absolute left-2 bottom-2 min-h-[44px] sm:min-h-[30px] px-3 rounded-[8px] text-[12.5px] font-medium bg-[var(--surface)] text-[var(--text)] border border-[var(--border)] sm:opacity-0 sm:group-hover/cover:opacity-100 focus-visible:opacity-100 transition-opacity focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]">{k('Change the view')}</button>}
      {open && state.is === 'here' && <Suspense fallback={null}><ViewPicker of={of} from={state.subject} picture={state.picture} onClose={() => setOpen(false)} /></Suspense>}
    </span>
    {says && here && <span aria-hidden className="block mt-1.5 text-[12.5px] leading-[1.4] text-[var(--text-dim)] [overflow-wrap:anywhere]">{altOf(k, what, here.about)}</span>}
    {own && below?.(state.picture.about)}
  </>
}
