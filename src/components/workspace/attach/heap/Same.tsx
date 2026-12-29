// Among what came, the papers that look like a new version of one that was here.

import { useState } from 'react'
import { sameDocument } from '../../../../lib/evidence/spots'
import { useEvidence } from '../../../../lib/evidence/store'
import SameAsk, { type Told } from '../SameAsk'
import { useF } from '../strings'
import { fmtInt } from '../../ui'
import { openWorkspace } from '../../sections/MyChecklist'
import type { Heap } from './state'

/** So many questions at once: the rest are asked where each document is. */
const MOST = 3
export default function Same({ projectId, heap }: { projectId: string; heap: Heap }) {
  const f = useF(), all = useEvidence(projectId), [said, setSaid] = useState<Told | null>(null), [bad, setBad] = useState(false)
  if (all === 'loading') return null
  const mine = new Set(heap.rows.flatMap((r) => (r.put?.fresh && r.place === 'document' ? [r.put.id] : []))), ask = all.papers.filter((p) => mine.has(p.id) && sameDocument(all.papers, p)?.later.id === p.id)
  const act = async (what: Promise<Told | null>): Promise<void> => { setBad(false); const r = await what.catch(() => null); if (r) setSaid(r); else setBad(true) }
  const press = 'min-h-[44px] sm:min-h-[28px] text-[var(--accent-text)] hover:underline rounded-[4px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'
  return <>
    {ask.slice(0, MOST).map((p) => <SameAsk key={p.id} named projectId={projectId} every={all.papers} p={p} act={act} className="mt-2 pt-2 border-t border-[var(--border-subtle)]" />)}
    {ask.length > MOST && <button type="button" className={`${press} mt-1.5 text-[13px]`} onClick={() => openWorkspace(`projects/${projectId}?tab=documents`)}>{f('{{n}} more could be a new version too: see them', { n: fmtInt(ask.length - MOST) })}</button>}
    {said && <p className="mt-2 text-[13px] flex flex-wrap items-center gap-x-3"><span>{said.text}</span>{said.undo && <button type="button" className={press} onClick={() => void said.undo!().then((ok) => { if (ok) setSaid(null); else setBad(true) })}>{f('Undo')}</button>}</p>}
    {bad && <p role="alert" className="mt-2 text-[13px] text-[var(--danger)]">{f('It could not be saved, and nothing changed. Try again.')}</p>}
  </>
}
