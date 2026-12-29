// The projects others share that are not in this browser: one press and they are.

import { usePaidLive } from '../../../../hooks/usePaidQuery'
import { useProjects } from '../../../../lib/workspace/projects/store'
import { bringNow, useSharing } from '../../../../lib/workspace/share/live'
import { openWorkspace } from '../MyChecklist'
import { Quiet } from '../../ui'
import { ago } from './ago'
import { AskedToShare, AskToShare } from './AskToShare'
import { useC } from './strings'

export default function FromCompany() {
  const live = usePaidLive(), { t, lang } = useC(), { list, how } = useSharing(), here = new Set(useProjects().map((p) => p.id)), away = (list ?? []).filter((p) => !here.has(p.id) || (how[p.id]?.now === 'working' && how[p.id].pct > 0 && !here.has(p.id)))
  if (!live || !away.length) return <><AskedToShare /><AskToShare /></>
  const open = async (id: string): Promise<void> => { if (await bringNow(id) === 'fine') openWorkspace(`projects/${id}`) }
  return <>
    <AskedToShare />
    <section data-testid="from-company" className="mb-8">
      <h2 className="text-[15px] font-semibold">{t('Projects of your company')}</h2>
      <p className="mt-0.5 text-[13.5px] text-[var(--text-dim)]">{t('They are not on this computer yet.')}</p>
      <ul className="mt-3 border-t border-[var(--border)]">{away.map((p) => {
        const h = how[p.id], working = h?.now === 'working', bad = h && !working && h.now !== 'fine'
        return <li key={p.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3 border-b border-[var(--border)]">
          <div className="min-w-0 basis-[180px] flex-1"><h3 className="text-[15px] font-medium [overflow-wrap:anywhere]">{p.name}</h3>
            <p role={bad ? 'alert' : 'status'} className={`text-[13.5px] ${bad ? 'text-[var(--danger)]' : 'text-[var(--text-dim)]'}`}>{working ? t('Bringing it… {{pct}} %', { pct: h.pct }) : bad ? (h.now === 'no-room' ? t('There is no room in this browser for it.') : h.now === 'no-net' ? t('The server could not be reached. Check your connection.') : t('It could not be brought. Try again.')) : t('Last change by {{who}}, {{when}}', { who: p.updated_by ?? t('Somebody'), when: ago(p.updated_at, lang) })}</p></div>
          <Quiet className="!h-[44px] sm:!h-[34px]" disabled={working} aria-label={`${t('Open')}: ${p.name}`} onClick={() => void open(p.id)}>{t('Open')}</Quiet>
        </li>
      })}</ul>
    </section>
  </>
}
