// The last files that came in, and the way back of each one, days after their window was closed.

import { useEffect, useState } from 'react'
import { tagOf } from '../../../../lib/workspace/share/number'
import { traces, undoImport, type Trace, type Undone } from '../../../../lib/workspace/bcf/undo'
import { BIN_DAYS } from '../../../../lib/workspace/work/bin'
import { Banner, Dialog, Primary, Quiet, Skeleton } from '../../ui'
import { useTeamTx } from '../team/i18n'
import { useB } from './bcf-strings'
import { Names } from './BcfCame'
import { momentText } from './shared'
import { listed } from './Went'

export function UndoneText({ u, file }: { u: Undone; file: string }) {
  const { b, many } = useB()
  if (!u.ok) return <Banner tone="danger" title={b('It could not be undone, and nothing changed. Try again.')} />
  return (
    <div role="status" data-testid="bcf-undone" className="flex flex-col gap-2">
      <Banner tone="ok" title={!u.stay.length ? b('Everything is as it was before.') : b('What “{{file}}” brought is not here any more.', { file })} />
      {u.stay.length > 0 && <div><p className="text-[13px] font-medium">{many('{{n}} was changed after, and stays as it is now:/{{n}} were changed after, and stay as they are now:', u.stay.length)}</p><Names list={u.stay.map((i) => `${tagOf(i)}${i.title}`)} /></div>}
    </div>
  )
}

export default function UndoImport({ onClose }: { onClose: () => void }) {
  const tt = useTeamTx(), { b, many, lang } = useB(), [list, setList] = useState<Trace[] | null>(null), [busy, setBusy] = useState(false), [did, setDid] = useState<{ u: Undone; file: string } | null>(null)
  useEffect(() => { let on = true; void traces().catch(() => []).then((l) => { if (on) setList(l) }); return () => { on = false } }, [])
  const undo = async (t: Trace): Promise<void> => { setBusy(true); const u = await undoImport(t).catch(() => ({ ok: false as const })); setDid({ u, file: t.file }); setList(await traces().catch(() => [])); setBusy(false) }
  const what = (t: Trace): string => listed([t.fresh && many('{{n}} new/{{n}} new', t.fresh), t.back && many('{{n}} that was deleted/{{n}} that were deleted', t.back), t.changed && many('{{n}} that was here, with news/{{n}} that were here, with news', t.changed)].filter((x): x is string => !!x), lang)
  return (
    <Dialog title={b('Undo an import (BCF)')} onClose={onClose} footer={<Primary onClick={onClose}>{tt('Close')}</Primary>}>
      <div className="flex flex-col gap-4" data-testid="undo-import">
        <p className="text-[14px] leading-relaxed">{b('What a file brought goes, and what it changed is as before. What somebody changed after stays. The last ten files are here, for {{n}} days.', { n: BIN_DAYS })}</p>
        {did && <UndoneText u={did.u} file={did.file} />}
        {!list ? <Skeleton rows={2} /> : !list.length ? <p className="text-[14px] text-[var(--text-dim)]">{b('No file came in lately.')}</p> : (
          <ul className="m-0 p-0 list-none border-t border-[var(--border)]">{list.map((t) => (
            <li key={t.id} className="py-2.5 border-b border-[var(--border)] flex items-center gap-3">
              <div className="min-w-0 flex-1"><h3 className="text-[14px] font-medium [overflow-wrap:anywhere]">{t.file}</h3><p className="text-[12.5px] text-[var(--text-dim)]">{[momentText(t.at), t.by, what(t)].filter(Boolean).join(' · ')}</p></div>
              <Quiet disabled={busy} aria-label={`${b('Undo')}: ${t.file}`} onClick={() => void undo(t)}>{b('Undo')}</Quiet>
            </li>))}</ul>)}
      </div>
    </Dialog>
  )
}
