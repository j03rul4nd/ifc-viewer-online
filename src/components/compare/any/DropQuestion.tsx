// "Compare or add?" when what is dropped looks like what is on screen.

import { useEffect, useMemo, useRef } from 'react'
import { createPortal } from 'react-dom'
import { addedKnowing } from '../../../lib/compare/any/asked-files'
import { takeKeys } from '../../../lib/compare/any/gate'
import { closeCompare, showCompared, type Dropped } from '../../../lib/compare/any/open'
import { ofFile } from '../../../lib/compare/any/version'
import { themeOf } from './look'
import { useA } from './strings'

const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]'

export default function DropQuestion({ dropped: d }: { dropped: Dropped }) {
  const a = useA(), box = useRef<HTMLDivElement>(null), theme = useMemo(themeOf, [])
  useEffect(() => { box.current?.querySelector('button')?.focus() }, [])
  const compare = (): void => { try { performance.mark('compare:open') } catch { /* no marks */ } showCompared(d.asked, [d.like, ofFile(d.file)]) }
  const add = (): void => { addedKnowing(d.file.name); closeCompare(); d.add() }
  const onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') { e.preventDefault(); closeCompare(); return }
    if (e.key !== 'Tab') return
    const f = [...(box.current?.querySelectorAll('button') ?? [])], at = document.activeElement
    if (e.shiftKey && at === f[0]) { e.preventDefault(); f[f.length - 1].focus() } else if (!e.shiftKey && at === f[f.length - 1]) { e.preventDefault(); f[0].focus() }
  }
  useEffect(() => takeKeys(onKey), [])
  return createPortal(
    <div role="dialog" aria-modal="true" aria-labelledby="compare-drop-title" data-testid="compare-drop" data-theme={theme.data} onClick={closeCompare}
      onDragOver={(e) => { e.preventDefault(); e.stopPropagation() }} onDrop={(e) => { e.preventDefault(); e.stopPropagation() }}
      className={`${theme.cls} fixed inset-0 z-[110] flex items-end sm:items-center justify-center bg-[var(--overlay)] sm:p-4 text-[var(--text)]`}>
      <div ref={box} onClick={(e) => e.stopPropagation()} className="w-full sm:max-w-[460px] rounded-t-[16px] sm:rounded-[14px] border border-[var(--border)] bg-[var(--surface)] shadow-2xl p-5 sm:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <h2 id="compare-drop-title" className="text-[19px] font-semibold tracking-[-0.01em]">{a('Compare or add?')}</h2>
        <p className="mt-1.5 text-[14px] [overflow-wrap:anywhere]">{a('{{name}} looks like another version of {{other}}.', { name: d.file.name, other: d.like.fileName })}</p>
        <p className="mt-1 text-[13px] text-[var(--text-dim)]">{a('Comparing does not change your scene.')}</p>
        <div className="mt-5 flex flex-col sm:flex-row gap-2">
          <button type="button" data-testid="compare-drop-compare" onClick={compare} className={`min-h-[44px] sm:min-h-[38px] px-5 rounded-[9px] bg-[var(--accent)] text-[var(--accent-contrast)] text-[14px] font-medium hover:brightness-90 ${ring}`}>{a('Compare them')}</button>
          <button type="button" data-testid="compare-drop-add" onClick={add} className={`min-h-[44px] sm:min-h-[38px] px-4 rounded-[9px] border border-[var(--border)] text-[14px] hover:bg-[var(--surface-2)] ${ring}`}>{a('Add it to the scene')}</button>
        </div>
      </div>
    </div>, document.body)
}
