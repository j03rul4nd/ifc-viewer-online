// A piece found by its name: where it is, in its model, and what is known of it on the site.

import { Suspense } from 'react'
import { createPortal } from 'react-dom'
import { isSiteOn } from '../../../lib/evidence/flag'
import { page } from '../page'
import type { Piece } from './pieces'
import { openWorkspace } from '../sections/MyChecklist'
import { useNames } from '../what/names'
import OnSite from '../what/OnSite'
import { useQ } from '../what/strings'
import { useFiles } from '../sections/round/review/files'
import ReviewViewer from '../sections/round/viewer/ReviewViewer'
import { Dialog, Primary, Quiet } from '../ui'
import { useTx } from '../i18n'

const Attached = page(() => import('../attach/Attached'), true), RowsOf = page(() => import('../attach/table/RowsOf'), true)

export default function PieceFound({ of: { project: p, delivery: d, el }, onClose }: { of: Piece; onClose: () => void }) {
  const q = useQ(), tx = useTx(), { elementName } = useNames(), files = useFiles(p, [d.id]), go = (path: string): void => { onClose(); openWorkspace(path) }
  // Out of the bar at the top, where it is called from: there the menu of the phone was over its last lines.
  return createPortal(
    <Dialog title={elementName(el)} size="xl" onClose={onClose} footer={<><Quiet onClick={onClose}>{tx('Close')}</Quiet><Primary onClick={() => go(`projects/${p.id}`)}>{q('Open the project')}</Primary></>}>
      <p className="mb-3 text-[13.5px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{[el.storey, p.name, d.label].filter(Boolean).join(' · ')}</p>
      <div className="h-[46dvh] min-h-[240px]"><ReviewViewer className="h-full" scene={{ key: `${d.id}|${el.g}`, parts: [{ d: d.id, ids: [el.g] }], show: [d.id] }} next={null} files={files} name={() => d.fileName} /></div>
      <OnSite p={p} d={d} g={el.g} storey={el.storey} i={{ go }} />
      {isSiteOn() && <Suspense fallback={null}><div className="mt-4"><Attached quiet projectId={p.id} spot={{ to: /^IfcSpace$/i.test(el.c) ? 'zone' : 'element', id: el.g, name: elementName(el), d: d.id }} onAll={(path) => go(path)} /></div><RowsOf projectId={p.id} deliveryId={d.id} guid={el.g} /></Suspense>}
    </Dialog>, document.getElementById('workspace-main') ?? document.body)
}
