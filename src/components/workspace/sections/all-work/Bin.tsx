// What was deleted in the last thirty days, and the way back of each thing.

import { useState } from 'react'
import { BIN_DAYS, bringBack, type Gone } from '../../../../lib/workspace/work/bin'
import { dueText as dayText } from '../../dates'
import { Dialog, Primary, Quiet, Skeleton } from '../../ui'
import { GoneList, useGoneFiles } from '../../attach/GoneFiles'
import type { All } from './data'
import { useGone } from './gone'
import { kindText } from './pick'
import { useA } from './strings'

export default function Bin({ all, onClose, onOpen }: { all: All; onClose: () => void; onOpen: (key: string) => void }) {
  const a = useA(), gone = useGone(), files = useGoneFiles(), [bad, setBad] = useState(''), [back, setBack] = useState<ReadonlyArray<{ id: string; title: string; key: string }>>([])
  const bring = async (g: Gone): Promise<void> => { setBad(''); if (await bringBack(g, all.work.commit)) setBack((l) => [{ id: g.id, title: g.title, key: g.issue ? `i-${g.issue.guid}` : `t-${g.task!.created}` }, ...l]); else setBad(g.id) }
  return (
    <Dialog title={a('Deleted')} onClose={onClose} footer={<Primary onClick={onClose}>{a('Close')}</Primary>}>
      <p className="text-[14px] leading-relaxed">{a('Tasks, issues, photos and documents stay here {{n}} days, in this browser. Then they are gone.', { n: BIN_DAYS })}</p>
      {back.map((x) => <p key={x.id} role="status" className="mt-2 text-[13px] flex items-center gap-2"><span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{a('“{{name}}” is back.', { name: x.title })}</span>{all.by.has(x.key) && <Quiet onClick={() => { onClose(); onOpen(x.key) }}>{a('Open it')}</Quiet>}</p>)}
      {!gone || !files ? <Skeleton rows={2} /> : !gone.length && !files.length ? <p className="mt-3 text-[14px] text-[var(--text-dim)]">{a('There is nothing deleted.')}</p> : (
        gone.length > 0 && <ul className="mt-3 border-t border-[var(--border)]">{gone.map((g) => (
          <li key={g.id} className="py-2.5 border-b border-[var(--border)] flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <h3 className="text-[14px] font-medium [overflow-wrap:anywhere]">{g.title}</h3>
              <p className="text-[12.5px] text-[var(--text-dim)]">{[kindText(a, g.issue ? 'problem' : g.task?.kind === 'review' ? 'delivery' : g.task?.ask ? 'question' : 'task'), g.project, dayText(g.at.slice(0, 10)), g.by].filter(Boolean).join(' · ')}</p>
              {bad === g.id && <p role="alert" className="text-[13px] text-[var(--danger)]">{a('It was not saved: this browser has no room left.')}</p>}
            </div>
            <Quiet aria-label={`${a('Bring back')}: ${g.title}`} onClick={() => void bring(g)}>{a('Bring back')}</Quiet>
          </li>))}</ul>)}
      {files && files.length > 0 && <GoneList list={files} />}
    </Dialog>
  )
}
