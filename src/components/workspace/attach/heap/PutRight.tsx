// Everything that came, by where it is, and where each one should be. Nothing
// moves until it is saved: with the arrows of the keyboard a list goes through
// all its answers.

import { useState } from 'react'
import type { Place, Row } from '../../../../lib/workspace/heap/work'
import { Dialog, inputClass, Primary, Quiet } from '../../ui'
import { layPlans } from '../../sections/site/intake'
import { filesFor } from './plan-files'
import { placesFor, putRight } from './run'
import type { Heap } from './state'
import { useH, type Ht } from './strings'
import { namesOf } from './text'

type To = Place | 'plan'
const nameOf = (t: Ht, p: To): string => (p === 'version' ? t('A version of the model') : p === 'photo' ? t('A photo of the site') : p === 'plan' ? t('A plan, to lay it on its level') : p === 'document' ? t('A document') : t('Do not keep it'))
/** Where it is now. */
const isAt = (r: Row): Place => (r.no || r.out || r.left || (r.version && 'said' in r.version) ? 'none' : r.place)
const isPlan = (r: Row): boolean => !!r.put && r.place === 'document' && (r.kind === 'pdf' || r.kind === 'drawing' || r.kind === 'scan' || r.kind === 'picture')

export default function PutRight({ projectId, heap, onClose }: { projectId: string; heap: Heap; onClose: () => void }) {
  const w = useH(), { t } = w, [to, setTo] = useState<ReadonlyMap<number, To>>(new Map()), [busy, setBusy] = useState(false), [bad, setBad] = useState<string[]>([])
  const rows = heap.rows.filter((r) => !r.of && !(r.put && !r.put.fresh) && !(r.version && 'had' in r.version))
  const groups: Array<[string, Row[]]> = [[t('Not kept'), rows.filter((r) => isAt(r) === 'none')], [t('Documents'), rows.filter((r) => isAt(r) === 'document')], [t('Photos of the site'), rows.filter((r) => isAt(r) === 'photo')], [t('Versions'), rows.filter((r) => isAt(r) === 'version')]]
  const save = async (): Promise<void> => {
    setBusy(true); setBad([])
    const plans = rows.filter((r) => to.get(r.id) === 'plan'), moves = new Map([...to].filter((x): x is [number, Place] => x[1] !== 'plan'))
    const lost = await putRight(projectId, moves).catch(() => rows.filter((r) => moves.has(r.id)).map((r) => r.name)), got = await filesFor(plans)
    setBusy(false); setTo(new Map())
    if (got.files.length) layPlans(projectId, got.files)
    if (lost.length + got.lost.length) setBad([...lost, ...got.lost]); else onClose()
  }
  return (
    <Dialog title={t('Where does each one go?')} size="lg" onClose={onClose} dismissable={!busy} footer={<><Quiet disabled={busy} onClick={onClose}>{t('Cancel')}</Quiet><Primary disabled={busy || !to.size} onClick={() => void save()}>{t('Save')}</Primary></>}>
      {bad.length > 0 && <p role="alert" className="mb-3 text-[13px] text-[var(--danger)] [overflow-wrap:anywhere]">{t('These could not be moved, and they stay where they were: {{names}}', { names: namesOf(w, bad) })}</p>}
      {groups.filter(([, l]) => l.length).map(([title, l]) => (
        <section key={title} aria-label={title} className="mb-4">
          <h3 className="text-[13px] font-medium text-[var(--text-dim)]">{title} · {l.length}</h3>
          <ul>
            {l.map((r) => {
              const at = isAt(r), can: To[] = [...placesFor(r), ...(isPlan(r) ? ['plan' as const] : [])]
              return (
                <li key={r.id} className="flex flex-col sm:flex-row sm:items-center gap-x-3 py-1.5 border-b border-[var(--border)] last:border-0" style={{ contentVisibility: 'auto', containIntrinsicSize: 'auto 48px' }}>
                  <span id={`heap-row-${r.id}`} className="flex-1 min-w-0 text-[13.5px] [overflow-wrap:anywhere]">{r.name}{r.path !== r.name && <span className="block text-[12px] text-[var(--text-dim)]">{r.path}</span>}</span>
                  {can.length > 0 && <select aria-labelledby={`heap-row-${r.id}`} disabled={busy} className={`${inputClass} sm:!w-[240px] shrink-0`} value={to.get(r.id) ?? at}
                    onChange={(e) => { const v = e.target.value as To; setTo((m) => { const n = new Map(m); if (v === at) n.delete(r.id); else n.set(r.id, v); return n }) }}>{can.map((p) => <option key={p} value={p}>{nameOf(t, p)}</option>)}</select>}
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </Dialog>
  )
}
