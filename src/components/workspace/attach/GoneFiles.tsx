// The photos and documents that were deleted in the last thirty days, with the
// way back of each one, and the way of throwing it away for good: who takes out
// a photo because of who is in it wants it nowhere.

import { useEffect, useState } from 'react'
import { eraseGone, goneFiles, type GoneFile } from '../../../lib/evidence/bin'
import { loadProjects } from '../../../lib/workspace/projects/store'
import { BIN_DAYS, BIN_EVENT } from '../../../lib/workspace/work/bin'
import { shortDay } from '../dates'
import { Danger, Dialog, Primary, Quiet, Skeleton } from '../ui'
import { useF } from './strings'

/** Null while it is read. Of one project, or of all the ones that are here. */
export function useGoneFiles(project = ''): GoneFile[] | null {
  const [l, setL] = useState<GoneFile[] | null>(null)
  useEffect(() => {
    let on = true
    const read = (): void => { void goneFiles().catch(() => []).then((x) => { const here = new Set(loadProjects().map((p) => p.id)); if (on) setL(x.filter((g) => (project ? g.projectId === project : here.has(g.projectId)))) }) }
    read(); addEventListener(BIN_EVENT, read); return () => { on = false; removeEventListener(BIN_EVENT, read) }
  }, [project])
  return l
}

function One({ g, project }: { g: GoneFile; project: string }) {
  const f = useF(), [sure, setSure] = useState(false), [busy, setBusy] = useState(false), [bad, setBad] = useState(''), name = g.proof.name, url = useThumb(g), where = project ? '' : loadProjects().find((p) => p.id === g.projectId)?.name ?? ''
  const back = async (): Promise<void> => { setBusy(true); setBad(''); const ok = await import('../../../lib/evidence/deleted').then((m) => m.putBackFile(g.projectId, g.proof, g.files, g.next)).catch(() => false); setBusy(false); if (!ok) setBad(f('It could not be brought back: this browser may have no room left. It is still here.')) }
  return (
    <li data-testid="gone-file" className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-[var(--hair)] py-2.5">
      {url && <img src={url} alt="" className="h-[44px] w-[44px] shrink-0 rounded-[6px] object-cover" />}
      <div className="min-w-0 flex-1 basis-[180px]"><h3 className="text-[15px] font-medium [overflow-wrap:anywhere]">{name}</h3><p className="text-[12px] text-[var(--text-dim)]">{[where, shortDay(g.at), g.by].filter(Boolean).join(' · ')}</p>
        {sure && <p className="mt-1 text-[13px]">{f('It will not come back.')}</p>}{bad && <p role="alert" className="mt-1 text-[13px] text-[var(--danger)]">{bad}</p>}</div>
      {sure ? <><Quiet onClick={() => setSure(false)}>{f('Cancel')}</Quiet><Danger onClick={() => void eraseGone([g.id])}>{f('Delete it for good')}</Danger></>
        : <><Quiet aria-label={f('Delete for good: {{name}}', { name })} onClick={() => setSure(true)}>{f('For good')}</Quiet><Quiet aria-label={f('Bring back: {{name}}', { name })} disabled={busy} onClick={() => void back()}>{f('Bring back')}</Quiet></>}
    </li>)
}
function useThumb(g: GoneFile): string {
  const [url, setUrl] = useState('')
  useEffect(() => { const b = g.files.thumb ?? (/^image\/(jpeg|png|webp)$/.test(g.files.original?.type ?? '') && g.files.original!.size < 4e6 ? g.files.original : null); if (!b || !URL.createObjectURL) return; const u = URL.createObjectURL(b); setUrl(u); return () => URL.revokeObjectURL(u) }, [g.id]) // eslint-disable-line react-hooks/exhaustive-deps
  return url
}
export function GoneList({ list, project = '' }: { list: readonly GoneFile[]; project?: string }) { return <ul className="mt-3 border-t border-[var(--hair)]">{list.map((g) => <One key={g.id} g={g} project={project} />)}</ul> }

export default function GoneFiles({ project, onClose }: { project: string; onClose: () => void }) {
  const f = useF(), l = useGoneFiles(project)
  return (
    <Dialog title={f('Deleted files')} onClose={onClose} footer={<Primary onClick={onClose}>{f('Close')}</Primary>}>
      <p className="text-[15px]">{f('They stay here {{n}} days, in this browser, with their original.', { n: BIN_DAYS })}</p>
      {!l ? <Skeleton rows={2} /> : l.length ? <GoneList list={l} project={project} /> : <p className="mt-3 text-[15px] text-[var(--text-dim)]">{f('There is nothing deleted.')}</p>}
    </Dialog>)
}
