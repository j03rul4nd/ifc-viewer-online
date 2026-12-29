// One that was pressed in the 3D: a paper is read as in its page, and a photo is
// seen whole. Closing it, the 3D is as it was.

import { useState } from 'react'
import type { Proof } from '../../../../lib/evidence/types'
import Place from '../../attach/Place'
import { usePicture } from '../../sections/site/Thumb'
import { Dialog } from '../../ui'
import { unsay } from '../../../../lib/evidence/store'
import { linkToAll } from '../../../../lib/evidence/attach'
import { loadPerson } from '../../../../lib/workspace/projects/gate'
import { newRow, sayLabel, sayPaper, named } from '../../../../lib/workspace/papers/order'
import { useActs } from '../acts'
import { useModel, type Paper } from '../model'
import Notice from '../Notice'
import Reader from '../Reader'
import { useY } from '../strings'
import type { Main } from './on'
import type { Pinned } from './Pins'

function Photo({ x, onClose }: { x: Pinned; onClose: () => void }) { const y = useY(), url = usePicture(x.p.id, 'work'); return <Dialog size="xl" title={x.name} onClose={onClose}>{url ? <img src={url} alt={x.name} className="mx-auto max-h-[70dvh] max-w-full rounded-[8px] object-contain" /> : <p>{url === null ? y('Looking…') : y('The file itself is not in this browser.')}</p>}</Dialog> }
function Read({ main, x, list, onOpen, onClose }: Props) {
  const y = useY(), m = useModel(main.project), acts = useActs(main.project.id), [placing, setPlacing] = useState<Proof | null>(null), [id, setId] = useState(x.p.id), its = m ? [...new Set(list.map((q) => q.p.id))].flatMap((q): Paper[] => { const f = m.by.get(q); return f ? [f] : [] }) : [], now = m?.by.get(id)
  if (!m || !now) return null
  return <Reader project={main.project} m={m} list={its} x={now} acts={acts} tools={() => null} onClose={onClose} onAttach={setPlacing} onOpen={(q) => { setId(q); const p = list.find((k) => k.p.id === q); if (p) onOpen(p) }}
    onName={(q, typed) => { const p = m.by.get(q), name = p ? named(typed, p.p.name) : ''; if (name) void acts.tell(sayPaper([q], { name }), y('Its name is now {{name}}.', { name })) }}
    onNewLabel={(ids, name, tint) => { const l = newRow('paperlabel'); void acts.tell([{ id: l, kind: 'paperlabel', set: { name, tint } }, ...sayLabel(ids, l, true)], y('{{label}}: put on {{n}}.', { label: name, n: ids.length })) }}>
    <Notice acts={acts} />{placing && <Place project={main.project} of={[placing]} onClose={() => setPlacing(null)} onPlace={(spots, text) => acts.act(linkToAll(main.project.id, loadPerson(), [placing.id], spots).then((s) => (s === null ? null : { text, ...(s ? { undo: () => unsay(main.project.id, s) } : {}) }))).then((ok) => { if (ok) setPlacing(null) })} />}</Reader>
}
interface Props { main: Main; x: Pinned; list: readonly Pinned[]; onOpen: (x: Pinned) => void; onClose: () => void }
export default function Opened(p: Props) { return <div data-ground="" className="fixed inset-0 z-[60] text-[var(--text)] empty:hidden">{p.x.s.as === 'photo' || !['document', 'scan'].includes(p.x.p.kind) ? <Photo x={p.x} onClose={p.onClose} /> : <Read {...p} />}</div> }
