// "12 PDF: lay the ones that are plans." Which ones they are is known by who
// looks at them; the page of the site asks for the level of each one.

import { useState } from 'react'
import { Dialog, Primary, Quiet } from '../../ui'
import { layPlans } from '../../sections/site/intake'
import type { Heap } from './state'
import { useH } from './strings'
import { filesFor } from './plan-files'

const drawn = (heap: Heap): Heap['rows'][number][] => heap.rows.filter((r) => r.put?.fresh && r.place === 'document' && (r.kind === 'pdf' || r.kind === 'drawing'))

export default function Plans({ projectId, heap, onClose }: { projectId: string; heap: Heap; onClose: () => void }) {
  const { t } = useH(), [on, setOn] = useState<ReadonlySet<number>>(() => { const l = drawn(heap); return new Set(l.length === 1 ? [l[0].id] : []) }), [bad, setBad] = useState('')
  const rows = drawn(heap)
  const lay = async (): Promise<void> => {
    const { files, lost } = await filesFor(rows.filter((r) => on.has(r.id)))
    if (lost.length) { setBad(lost.join(', ')); setOn(new Set([...on].filter((id) => !rows.some((r) => r.id === id && lost.includes(r.name))))); return }
    onClose(); layPlans(projectId, files)
  }
  return (
    <Dialog title={t('Which ones are plans?')} onClose={onClose} footer={<><Quiet onClick={onClose}>{t('Cancel')}</Quiet><Primary disabled={!on.size} onClick={() => void lay()}>{t('Lay them')}</Primary></>}>
      <p className="mb-2 text-[13.5px] text-[var(--text-dim)]">{t('You are asked for the level of each one, one after another. The rest stay as documents.')}</p>
      <ul>
        {rows.map((r) => (
          <li key={r.id} style={{ contentVisibility: 'auto', containIntrinsicSize: 'auto 44px' }}>
            <label className="flex items-center gap-3 min-h-[44px] sm:min-h-[32px] text-[13.5px] cursor-pointer">
              <input type="checkbox" className="h-[18px] w-[18px] shrink-0 accent-[var(--accent)]" checked={on.has(r.id)} onChange={(e) => setOn((s) => { const n = new Set(s); if (e.target.checked) n.add(r.id); else n.delete(r.id); return n })} />
              <span className="min-w-0 [overflow-wrap:anywhere]">{r.name}</span>
            </label>
          </li>
        ))}
      </ul>
      {bad && <p role="alert" className="mt-2 text-[13px] text-[var(--danger)] [overflow-wrap:anywhere]">{t('These could not be moved, and they stay where they were: {{names}}', { names: bad })}</p>}
    </Dialog>
  )
}
