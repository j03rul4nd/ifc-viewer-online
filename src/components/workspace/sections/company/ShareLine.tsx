// On the page of the project: the company works on it too, or it could. Whoever
// shares it says what happens with the IFC files, which until then have never
// left the browser.

import { useState } from 'react'
import { MoreHorizontal } from 'lucide-react'
import { usePaidLive } from '../../../../hooks/usePaidQuery'
import type { Project } from '../../../../lib/workspace/projects/model'
import { againNow, shareNow, stopNow, useSharing, type How } from '../../../../lib/workspace/share/live'
import { useAway } from '../../../../lib/workspace/live/reach'
import { MenuItem, Pop } from '../../Pop'
import { Dialog, Primary, Quiet } from '../../ui'
import { ago } from './ago'
import { LookOnly } from '../../together/may'
import { useOffered } from './ShareFirst'
import type { ApiShared } from '../../../../lib/cloud/paid-client'
import type { Shared } from '../../../../lib/workspace/share/state'
import { useC } from './strings'

const tall = '!h-[44px] sm:!h-[36px]'

/** The list of the company is asked for now and then, and each project is read as soon as somebody saves it: who was the last one is said by the newest of the two. */
export const lastOf = (p: ApiShared | undefined, s: Pick<Shared, 'rev' | 'at' | 'by' | 'byMe'> | undefined): ApiShared | undefined => (p && s && s.rev >= p.rev ? { ...p, rev: s.rev, updated_at: s.at, updated_by: s.by, by_me: s.byMe } : p)
export default function ShareLine({ project, brief }: { project: Project; /** What is not shared, and never was, says nothing: it is in "More". */ brief?: boolean }) {
  const live = usePaidLive(), { t, lang } = useC(), { list, mine, how } = useSharing(), away = useAway(), offered = useOffered(project), [ask, setAsk] = useState<'share' | 'stop' | null>(null), [wrong, setWrong] = useState('')
  if (!live || project.example || (list === null && !mine[project.id])) return null
  const s = mine[project.id], p = lastOf(list?.find((x) => x.id === project.id), s), h = how[project.id], working = h?.now === 'working'
  const said = (x: How | undefined): string => {
    switch (x?.now) {
      case 'working': return x.pct ? t('Saving… {{pct}} %', { pct: x.pct }) : up()
      case 'no-net': return away?.why === 'server' ? t('Our server does not answer. Your work is on this computer, and is shared when it answers.') : t('No connection. Your work is on this computer, and is shared when the connection comes back.')
      case 'no-room': return t('There is no room left on the server. Your last work is only on this computer.')
      case 'looks': return up()
      case 'unread': return t('This browser could not read the whole project, so nothing was sent. Reload the page.')
      case 'failed': return t('It could not be shared. Your work is on this computer.')
      default: return up()
    }
  }
  const up = (): string => (p && !p.by_me ? t('Up to date. Last change by {{who}}, {{when}}.', { who: p.updated_by ?? t('Somebody'), when: ago(p.updated_at, lang) }) : t('Up to date.'))
  const on = !!s || !!p, over = !on && h?.now === 'over', bad = h && h.now !== 'fine' && h.now !== 'working' && h.now !== 'looks' && h.now !== 'over'
  // Just made: it is said that nobody else has it, and with one press they do.
  const fresh = !on && Date.now() - Date.parse(project.created) < 864e5
  // At the top it is said already.
  if (brief && offered && !ask) return null
  if (brief && !fresh && !on && !bad && !working && !over && !ask && !wrong) return null
  const start = async (withFiles: boolean): Promise<void> => { setAsk(null); setWrong(''); await shareNow(project.id, withFiles) }
  const end = async (): Promise<void> => { const r = await stopNow(project.id); if (r === 'fine') { setAsk(null); setWrong('') } else setWrong(r === 'no-net' ? t('The server could not be reached. Check your connection.') : r === 'looks' ? t('Only whoever shared it, or whoever manages the team, can stop sharing it.') : t('This could not be saved. Try again.')) }
  return (
    <div data-testid="project-share" data-now={h?.now} className={`grid gap-x-8 gap-y-3 py-5 border-t border-[var(--border)] items-start ${on && !bad ? 'grid-cols-[minmax(0,1fr)_auto]' : 'sm:grid-cols-[minmax(0,1fr)_auto]'}`}>
      <div className="min-w-0">
        <h3 className="text-[15px] font-medium">{on ? t('Shared with your company') : t('Work on this project with your company')}</h3>
        <p role="status" className={`mt-1 text-[13.5px] max-w-[64ch] ${bad ? '' : 'text-[var(--text-dim)]'}`}>{on || bad || working ? said(h) : over ? t('Nobody shares it any more. It is still on this computer.') : fresh ? t('Only you have it. Share it, and your colleagues open it on their computer.') : t('Your colleagues open it on their computer, and the work of all of you is joined.')}</p>
        <LookOnly project={project.id} className="mt-1" />
      </div>
      <div className="flex items-center gap-2 justify-self-start">
        {!on && <Quiet className={tall} disabled={working} onClick={() => setAsk('share')}>{t('Share')}</Quiet>}
        {on && bad && <Quiet className={tall} onClick={againNow}>{t('Try again')}</Quiet>}
        {on && <Pop label={t('More about sharing')} align="end" button={({ open, toggle, ref }) => <button ref={ref} type="button" aria-haspopup="dialog" aria-expanded={open} aria-label={t('More about sharing')} onClick={toggle} className="grid place-items-center w-[44px] h-[44px] sm:w-[36px] sm:h-[36px] rounded-[8px] hover:bg-[var(--surface-2)]"><MoreHorizontal size={18} aria-hidden /></button>}>
          {(close) => <MenuItem onClick={() => { close(); setWrong(''); setAsk('stop') }}>{t('Stop sharing')}</MenuItem>}
        </Pop>}
      </div>
      {ask === 'share' && <ShareWindow onClose={() => setAsk(null)} onShare={(files) => void start(files)} />}
      {ask === 'stop' && <Dialog title={t('Stop sharing this project?')} onClose={() => setAsk(null)} footer={<><Quiet onClick={() => setAsk(null)}>{t('Cancel')}</Quiet><Primary onClick={() => void end()}>{t('Stop sharing')}</Primary></>}>
        <p className="text-[14px] leading-relaxed">{t('It is deleted from the server. Each person keeps what is on their computer.')}</p>
        {wrong && <p role="alert" className="mt-3 text-[14px] text-[var(--danger)]">{wrong}</p>}
      </Dialog>}
    </div>
  )
}

/** What happens with the IFC files is asked each time, wherever the project is shared from. */
export function ShareWindow({ onClose, onShare }: { onClose: () => void; onShare: (withFiles: boolean) => void }) {
  const { t } = useC()
  return (
    <Dialog title={t('Share with your company')} onClose={onClose} footer={<Quiet onClick={onClose}>{t('Cancel')}</Quiet>}>
      <p className="text-[14px] leading-relaxed">{t('The project is saved on the server: its versions, what was found, the decisions, the issues, the photos and the plans. Everybody in your company can see it.')}</p>
      <h3 className="mt-5 text-[15px] font-medium">{t('And the IFC files?')}</h3>
      <div className="mt-3 grid gap-4">
        <div><Primary className="!h-[44px]" onClick={() => onShare(true)}>{t('Share them too')}</Primary><p className="mt-1.5 text-[13.5px] text-[var(--text-dim)]">{t('Your colleagues see the 3D without asking you for anything. They are saved on the server.')}</p></div>
        <div><Quiet className="!h-[44px]" onClick={() => onShare(false)}>{t('Keep them only on my computer')}</Quiet><p className="mt-1.5 text-[13.5px] text-[var(--text-dim)]">{t('They do not leave this browser. To see the 3D, each person adds the file.')}</p></div>
      </div>
    </Dialog>
  )
}
