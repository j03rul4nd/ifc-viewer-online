// A copy came back, and not all of it: which file is missing and what was in it,
// what is damaged, and what to do with each thing. Nothing here undoes what did
// come in.

import { useRef } from 'react'
import type { FullResult } from '../../../../../lib/workspace/projects/full-backup'
import { Dialog, Primary, Quiet } from '../../../ui'
import { Names } from './names'
import { useC } from './strings'

export default function NotWhole({ of: r, busy, onMore, onClose }: { of: Extract<FullResult, { projects: number }>; busy: boolean; /** More files of the same copy. */ onMore: (files: File[]) => void; onClose: () => void }) {
  const c = useC(), input = useRef<HTMLInputElement>(null), short = r.short ?? []
  const WHY = [['damaged', c('Damaged in the copy'), c('If you have another copy, restore it too: it adds only what is missing.')], ['not-kept', c('Could not be kept here'), c('Perhaps there is no room in this browser. Make some, and restore the same copy again.')], ['not-in-copy', c('Came without its file'), c('The browser where the copy was made did not have it. If you have the file, add it again.')]] as const
  return (
    <Dialog title={c('The copy has not come in whole')} onClose={onClose} footer={r.lacks
      ? <><Quiet onClick={onClose}>{c('Close')}</Quiet><Primary disabled={busy} onClick={() => input.current?.click()}>{busy ? c('Bringing it in…') : c('Choose the file that is missing')}</Primary></>
      : <Primary onClick={onClose}>{c('Close')}</Primary>}>
      <p className="text-[14px] leading-relaxed">{c('What has come in stays here. Nothing that was here has been lost.')}</p>
      {r.lacks?.map((l) => <section key={l.part} data-testid="copy-lacks" className="mt-4"><h3 className="text-[14px] font-medium">{c('File {{n}} of {{of}} is missing', { n: l.part, of: l.of })}</h3>{l.things.length ? <Names of={l.things} open={l.things.length < 6} /> : <p className="text-[13px] text-[var(--text-dim)]">{c('It is not known what was in it.')}</p>}</section>)}
      {WHY.map(([w, title, what]) => { const l = short.filter((x) => x.why === w); return l.length > 0 && <section key={w} data-testid={`copy-${w}`} className="mt-4"><h3 className="text-[14px] font-medium">{title}</h3><p className="text-[13px]">{what}</p><Names of={l} open={l.length < 6} /></section> })}
      {r.shut && <section data-testid="copy-shut" className="mt-4"><h3 className="text-[14px] font-medium">{c('Could not be opened')}</h3><p className="text-[13px] [overflow-wrap:anywhere]">{r.shut.join(', ')}</p><p className="text-[13px]">{c('It is not a copy, or it was cut short. Download it or copy it again.')}</p></section>}
      {r.cut && <p className="mt-4 text-[14px]">{c('The end of this file is damaged. There may have been more in it that cannot be named.')}</p>}
      <input ref={input} type="file" multiple accept=".zip,application/zip" className="hidden" onChange={(e) => { const l = [...e.target.files ?? []]; e.target.value = ''; if (l.length) onMore(l) }} />
    </Dialog>
  )
}
