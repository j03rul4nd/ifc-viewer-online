// A small sign over each paper of the 3D, that goes with the camera. A photo is
// seen on its foot; the rest say what they are and open there.

import { useEffect, useRef } from 'react'
import { FileText, Map as Plan, Sheet, Type } from 'lucide-react'
import type { ViewerAPI } from '../../../../lib/viewer'
import type { Proof } from '../../../../lib/evidence/types'
import { shapeOf } from '../../../../lib/workspace/papers/face'
import type { Seat, V } from '../../../../lib/workspace/papers/seats'
import Thumb from '../../sections/site/Thumb'
import { useY } from '../strings'

export interface Pinned { s: Seat; p: Proof; name: string; at: V }
const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'

export default function Pins({ api, list, onOpen }: { api: () => ViewerAPI | null; list: readonly Pinned[]; onOpen: (x: Pinned) => void }) {
  const y = useY(), els = useRef(new Map<string, HTMLElement>())
  useEffect(() => {
    let raf = 0; const last = new Map<string, string>()
    const tick = (): void => {
      const v = api()
      if (v) v.projectToScreen(list.map((x) => x.at)).forEach((q, i) => { const id = list[i].s.id, el = els.current.get(id); if (!el) return; const t = q.visible ? `translate(${Math.round(q.x)}px, ${Math.round(q.y)}px) translate(-50%, -100%)` : ''; if (last.get(id) === t) return; last.set(id, t); el.style.visibility = t ? '' : 'hidden'; if (t) el.style.transform = t })
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf)
  }, [api, list])
  return (
    <div data-testid="papers-pins" className="pointer-events-none absolute inset-0 z-[5] overflow-hidden">{list.map((x) => { const I = x.s.as === 'sheet' ? Plan : { table: Sheet, text: Type }[shapeOf(x.p.name) as string] ?? FileText; return (
      <button key={x.s.id} ref={(el) => { if (el) els.current.set(x.s.id, el); else els.current.delete(x.s.id) }} type="button" onClick={() => onOpen(x)} title={x.name} aria-label={y('Open {{name}}', { name: x.name })} style={{ visibility: 'hidden' }} className={`group pointer-events-auto absolute left-0 top-0 flex flex-col items-center rounded-[8px] hover:z-[2] ${ring}`}>
        {x.s.as === 'photo' ? <span className="block h-[56px] w-[72px] overflow-hidden rounded-[6px] border-2 border-[var(--surface)] bg-[var(--surface)] shadow-[var(--float)]"><Thumb id={x.p.id} alt="" turn={0} /></span>
          : <span className="flex h-[28px] items-center gap-1.5 rounded-[8px] bg-[var(--surface)] px-1.5 text-[12px] text-[var(--text)] shadow-[var(--float)]"><I aria-hidden size={15} strokeWidth={1.8} /><span className="hidden max-w-[180px] truncate group-hover:inline group-focus-visible:inline">{x.name}</span></span>}
        <span aria-hidden className="h-[14px] w-[2px] bg-[var(--surface)] shadow-[0_0_0_.5px_var(--border-strong)]" /></button>) })}</div>
  )
}
