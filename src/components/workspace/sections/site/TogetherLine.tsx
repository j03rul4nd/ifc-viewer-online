// All the models of a project at once, in the viewer, on the page of the
// project. When together they are too much for a tab, it is chosen which ones.

import { useMemo, useState } from 'react'
import { thatFit, togetherLimit } from '../../../../lib/evidence/together'
import { positionsOf } from '../../../../lib/evidence/positions'
import { usePlaces } from '../../../../lib/evidence/rows'
import { lookOf } from '../../../../lib/workspace/open-together'
import { newest } from '../../../../lib/workspace/projects/lines'
import { streamOf, type Project } from '../../../../lib/workspace/projects/model'
import { togetherUrl } from '../../../../lib/workspace/together-url'
import { wsLocale } from '../../i18n'
import { fmtInt, Quiet } from '../../ui'
import { listText } from '../round/clash/strings'
import { useR } from '../round/strings'
import { chainText } from '../round/words'
import { useS } from './strings'

export default function TogetherLine({ project }: { project: Project }) {
  const { t, many } = useS(), r = useR(), lang = wsLocale(), places = usePlaces(project.id), look = useMemo(() => (places === 'loading' ? null : lookOf(places.rows)), [places])
  const all = newest(project).filter((d) => d.fileId).map((d) => ({ s: streamOf(d), name: chainText(r, project, d) || d.fileName, bytes: d.size })), limit = togetherLimit((navigator as { deviceMemory?: number }).deviceMemory)
  const mb = (n: number): string => `${fmtInt(Math.max(1, Math.round(n / 1048576)))} MB`, sum = all.reduce((n, x) => n + x.bytes, 0), much = sum > limit
  const [mine, setMine] = useState<ReadonlySet<string> | null>(null), on = mine ?? new Set(thatFit(all, limit).map((x) => x.s)), picked = all.filter((x) => !much || on.has(x.s)), heavy = picked.reduce((n, x) => n + x.bytes, 0)
  if (all.length < 2) return null
  const those = (l: readonly string[] = []): string[] => l.flatMap((s) => all.find((x) => x.s === s)?.name ?? []), odd = those(look?.odd)
  // Said until somebody puts it: a position of its own answers it.
  const lost = those(look?.lost?.filter((s) => places !== 'loading' && !positionsOf(places.rows).has(s)))
  return (
    <div data-testid="project-together" className="grid gap-x-8 gap-y-3 py-5 border-t border-[var(--border)] sm:grid-cols-[minmax(0,1fr)_auto] items-start">
      <div className="min-w-0">
        <h3 className="text-[15px] font-medium">{t('All the models together')}</h3>
        <p className="mt-1 text-[13.5px] text-[var(--text-dim)]">{much ? t('Together they are {{mb}}, and the browser may close the tab. Choose the ones that you need.', { mb: mb(sum) }) : `${many('{{n}} model/{{n}} models', all.length)} · ${mb(sum)}`}</p>
        {look && <p className="mt-1 text-[13.5px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{t('They open as they were in “{{name}}”.', { name: look.name })}</p>}
        {odd.length > 0 && <p className="mt-1 text-[13.5px]">{t('{{list}}: stretched or leaning in the viewer. That is not kept, and here it is as in its file.', { list: listText(lang, odd) })}</p>}
        {lost.length > 0 && <p className="mt-1 text-[13.5px]">{t('{{list}}: moved in the viewer, but the file of the set does not say from where, or it is another version. Here it is as in its file.', { list: listText(lang, lost) })}</p>}
        {much && <ul className="mt-2 grid gap-x-6 sm:grid-cols-2">{all.map((x) => <li key={x.s}><label className="flex items-center gap-2.5 min-h-[44px] sm:min-h-[32px] text-[14px]"><input type="checkbox" className="w-[18px] h-[18px] accent-[var(--accent)]" checked={on.has(x.s)} onChange={() => { const n = new Set(on); if (!n.delete(x.s)) n.add(x.s); setMine(n) }} /><span className="min-w-0 truncate">{x.name}</span><span className="text-[var(--text-dim)] tabular-nums">{mb(x.bytes)}</span></label></li>)}</ul>}
        {much && heavy > limit && <p role="status" className="mt-1 text-[13.5px] text-[var(--danger)]">{t('{{mb}} chosen: more than this browser usually holds.', { mb: mb(heavy) })}</p>}
      </div>
      <Quiet className="!h-[44px] sm:!h-[36px] justify-self-start" disabled={!picked.length} onClick={() => window.open(togetherUrl(project.id, much ? picked.map((x) => x.s) : null), '_blank')}>{much ? many('Open {{n}} in 3D/Open {{n}} in 3D', picked.length) : t('Open all together')}</Quiet>
    </div>
  )
}
