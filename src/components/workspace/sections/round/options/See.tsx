// What a number of the page to decide counts: its list, and each thing in 3D.
// It has its own address, so the way back of the browser is the way back here.

import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeft } from 'lucide-react'
import { Quiet } from '../../../ui'
import { page } from '../../../page'
import type { CdeFile } from '../../../../../lib/workspace/cde/model'
import type { Delivery, Project } from '../../../../../lib/workspace/projects/model'
import { keptFile } from '../../../../../lib/workspace/projects/store'
import type { Round } from '../../../../../lib/workspace/round/types'
import Amounts from '../cost/Amounts'
import { Changes, Problems } from '../Lists'
import Stage from '../Stage'
import { useR } from '../strings'
import { firstChange } from '../alike'
import { KINDS, type Look } from '../view'
import { ring } from './Cell'
import type { List } from './Column'
import { markOf } from './facts'
import { useO } from './strings'

const RoundViewer = page(() => import('../viewer/RoundViewer'), true)
const media = '(min-width: 1024px)'
function useWide(): boolean {
  const [wide, set] = useState(() => (typeof matchMedia === 'undefined' ? true : matchMedia(media).matches))
  useEffect(() => { const m = matchMedia(media), on = (): void => set(m.matches); m.addEventListener('change', on); return () => m.removeEventListener('change', on) }, [])
  return wide
}
/** Null: it is not in this browser. */
function useFile(d: Delivery): CdeFile | null | undefined {
  const [f, set] = useState<CdeFile | null>()
  useEffect(() => { let on = true; set(undefined); void keptFile(d.fileId).then((x) => { if (on) set(x) }).catch(() => { if (on) set(null) }); return () => { on = false } }, [d.fileId])
  return f
}

export default function See({ project, d, current, name, list, inside, round, onBack }: { project: Project; d: Delivery; current: Delivery; name: string; list: List; /** The 3D was asked for, and not the list. */ inside?: boolean; round: Round; onBack: () => void }) {
  const o = useO(), r = useR(), wide = useWide(), title = useRef<HTMLHeadingElement>(null), opener = useRef<HTMLElement | null>(null), after = useFile(d), before = useFile(current)
  // Beside the list there is always something to look at: the first of what is different.
  const [first] = useState(() => (list === 'pieces' && (inside || wide) ? firstChange(round, KINDS) : null)), [look, setLook] = useState<Look | null>(first), [side, setSide] = useState<'before' | 'after'>(first?.side ?? 'after'), [mounted, setMounted] = useState(!!first), [full, setFull] = useState(!!first), known = after !== undefined && before !== undefined
  useEffect(() => { title.current?.focus({ preventScroll: true }); scrollTo({ top: 0 }) }, [])
  const onLook = (l: Look): void => { opener.current = document.activeElement as HTMLElement | null; setLook(l); setSide(l.side); setMounted(true); setFull(true) }
  const close = useCallback(() => { setFull(false); (opener.current ?? title.current)?.focus() }, []), v = { option: name, label: current.label }
  const said = list === 'only' ? o('Problems that {{option}} has and {{label}} does not', v) : list === 'both' ? o('Problems that {{option}} and {{label}} both have', v) : list === 'without' ? o('Problems of {{label}} that are not in {{option}}', v) : list === 'unknown' ? o('Problems of {{option}} and of {{label}} that nobody can compare', v) : list === 'pieces' ? o('What is different in {{option}} from {{label}}', v) : o('Quantities of {{option}} against {{label}}', v)
  const lists = { project, d, round, chosen: look?.key ?? null, onLook }
  return (
    <div data-testid="options-see">
      <button type="button" onClick={onBack} className={`inline-flex items-center gap-1 min-h-[44px] sm:min-h-[32px] mb-2 text-[13px] text-[var(--text-dim)] hover:text-[var(--text)] rounded-[6px] ${ring}`}><ChevronLeft aria-hidden size={15} />{o('Back to the two solutions')}</button>
      <h1 ref={title} tabIndex={-1} className="text-[20px] font-semibold tracking-[-0.015em] outline-none [overflow-wrap:anywhere]">{said}</h1>
      {list !== 'amounts' && <p className="mt-1 mb-4 text-[13px] text-[var(--text-dim)]">{o('“Before” is {{label}}, and “after” is {{option}}. Only to look: nothing is decided here.', v)}</p>}
      {list === 'amounts' ? <div className="mt-4 max-w-[760px]"><Amounts round={round} project={project} /></div> : (
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-6">
          <div className="min-w-0">
            {list === 'pieces' ? <Changes round={round} chosen={lists.chosen} onLook={onLook} as={markOf} />
              : list === 'without' ? <>{round.counts.fixed > 0 && <Problems {...lists} state="fixed" />}{round.counts.gone > 0 && <><p className="mt-5 mb-2 text-[13px] text-[var(--text-dim)]">{o('Of pieces that {{option}} does not have:', v)}</p><Problems {...lists} state="gone" /></>}</>
                : <Problems {...lists} state={list === 'only' ? 'new' : list === 'both' ? 'same' : 'unknown'} />}
          </div>
          <div className="min-w-0">
            <Stage testId="options-3d" mounted={mounted} full={full} wide={wide} onClose={close} idle={known && !after && !before ? <p className="px-8 text-center text-[13.5px] text-[var(--text-dim)]">{o('Neither of the two files is in this browser, so they cannot be seen in 3D.')}</p> : <Quiet disabled={!known} onClick={() => { setMounted(true); setFull(true) }}>{r('See in 3D')}</Quiet>}>
              {known && (after || before) && <Suspense fallback={<div className="flex-1" aria-busy="true" />}><RoundViewer className="flex-1" before={before ? { file: before, label: current.label } : null} after={after ? { file: after, label: d.label } : null} target={look ? { now: look.now, before: look.before, change: look.change } : null} side={side} onSide={setSide} shift={round.model.originShift} onReady={() => undefined} /></Suspense>}
            </Stage>
          </div>
        </div>
      )}
    </div>
  )
}
