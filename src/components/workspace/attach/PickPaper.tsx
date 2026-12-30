// One of the papers that the project has already, to attach it to one more thing.

import { useMemo, useState } from 'react'
import { newestOf } from '../../../lib/evidence/spots'
import type { Proof } from '../../../lib/evidence/types'
import { fmtBytes } from '../../../lib/workspace/cde/model'
import { shortDay } from '../dates'
import { wsLocale } from '../i18n'
import { Dialog, fmtInt, inputClass, Quiet } from '../ui'
import { FileIcon } from './Attached'
import { finder, folderOf } from './find'
import { useF } from './strings'

const STEP = 40
export default function PickPaper({ papers, here, title, onPick, onClose }: { title?: string; papers: readonly Proof[]; here: readonly Proof[]; onPick: (p: Proof) => void; onClose: () => void }) {
  const f = useF(), lang = wsLocale(), [s, setS] = useState(''), [n, setN] = useState(STEP)
  // The newest first, and the ones that have a newer one after all of them.
  const list = useMemo(() => papers.filter((p) => !here.some((x) => x.id === p.id)).map((p) => ({ p, old: !!newestOf(papers, p.id) })).sort((a, b) => Number(a.old) - Number(b.old) || b.p.addedAt.localeCompare(a.p.addedAt)), [papers, here])
  const has = finder(s), shown = list.filter(({ p }) => has(p.name, p.from))
  return (
    <Dialog title={title ?? f('Choose a document of the project')} onClose={onClose} footer={<Quiet onClick={onClose}>{f('Cancel')}</Quiet>}>
      {list.length > 6 && <input data-autofocus value={s} onChange={(e) => { setS(e.target.value); setN(STEP) }} placeholder={f('Search a name or a folder')} aria-label={f('Search a name or a folder')} className={`${inputClass} mb-2`} />}
      {!shown.length ? <p className="text-[14px] text-[var(--text-dim)]">{list.length ? f('Nothing with that.') : f('All of them are here already.')}</p> : <ul data-testid="pick-paper" className="m-0 p-0 list-none">{shown.slice(0, n).map(({ p, old }) => (
        <li key={p.id}><button type="button" onClick={() => onPick(p)} className="w-full min-h-[52px] py-1.5 px-1 flex items-center gap-3 text-left rounded-[8px] hover:bg-[var(--surface-2)] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--focus-ring)]">
          <FileIcon p={p} size={36} /><span className="min-w-0"><span className="block text-[14px] [overflow-wrap:anywhere]">{p.name}</span><span className="block text-[12.5px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{[old && f('Older version'), folderOf(p.from), fmtBytes(p.bytes, lang), shortDay(p.addedAt)].filter(Boolean).join(' · ')}</span></span>
        </button></li>))}</ul>}
      {shown.length > n && <Quiet className="mt-2 !h-[44px] sm:!h-[34px]" onClick={() => setN(n + STEP)}>{f('Show more ({{n}})', { n: fmtInt(shown.length - n) })}</Quiet>}
    </Dialog>
  )
}
