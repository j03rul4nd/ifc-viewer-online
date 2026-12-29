// In the page of a version: what it says of itself and who has to look at it, in
// one line, and the way to its sheet.

import { useMemo } from 'react'
import { ChevronRight } from 'lucide-react'
import { usePlaces, type Row } from '../../../../lib/evidence/rows'
import { handoverOf, handoverRow } from '../../../../lib/workspace/work/extra'
import { deliveryKey } from '../../../../lib/workspace/work/work-all'
import { openWorkspace } from '../MyChecklist'
import { workPath } from './address'
import { standText } from './Handover'
import { ring } from './pick'
import { useA } from './strings'

export default function HandoverLine({ projectId, id }: { projectId: string; id: string }) {
  const a = useA(), places = usePlaces(projectId), h = useMemo(() => { const r = places === 'loading' ? undefined : places.rows.find((x) => x.id === handoverRow(id)); return r ? handoverOf(r as Row<'handover'>) : null }, [places, id])
  if (places === 'loading') return null
  return <button type="button" data-testid="handover-line" onClick={() => openWorkspace(workPath({ open: deliveryKey(id) }))} className={`inline-flex items-center gap-1 min-h-[var(--tap,36px)] sm:min-h-[28px] text-left text-[13px] text-[var(--text-dim)] hover:text-[var(--text)] hover:underline underline-offset-4 rounded-[6px] ${ring}`}>{h ? `${a('Delivery')}: ${standText(a, h.state)}${h.state === 'ready' && h.who.length ? ` · ${h.who.join(', ')}` : ''}` : a('Say what changes and ask for a look')}<ChevronRight aria-hidden size={14} /></button>
}
