// Somebody whose colleagues have buildings that they do not share sees an empty
// page, and the server cannot tell them why: it does not know what it was never
// sent. They can ask, with a link that says to whoever opens it what is wanted.

import { useState } from 'react'
import { usePaidLive } from '../../../../hooks/usePaidQuery'
import { useCloudAccountStore } from '../../../../stores/cloudAccountStore'
import { switchesNow, whole } from '../../../../lib/workspace/links/now'
import { togetherNow, useTogether } from '../../../../lib/workspace/live/together'
import { useProjects } from '../../../../lib/workspace/projects/store'
import { shareNow, useSharing } from '../../../../lib/workspace/share/live'
import { openWorkspace, replaceWorkspace } from '../MyChecklist'
import { inputClass, Primary, Quiet } from '../../ui'
import { ShareWindow } from './ShareLine'
import { useC } from './strings'

const tall = '!h-[44px] sm:!h-[34px]'
export const askLink = (company: string): string => whole(`/workspace/projects?${new URLSearchParams({ share: '1', ...(company ? { c: company } : {}), ...switchesNow() })}`)

/** Nobody shares anything, there is somebody who could, and here there is nothing either. */
export function AskToShare() {
  const { t } = useC(), live = usePaidLive(), { list, company } = useSharing(), { people, me } = useTogether(), own = useProjects().filter((p) => !p.example), [said, setSaid] = useState<'ok' | 'by-hand' | null>(null)
  if (!live || !list || asked() || list.length || own.length || !people.some((p) => p.id !== me)) return null
  const url = askLink(company || togetherNow().company), copy = (): void => { void navigator.clipboard.writeText(t('Can you share the building with the company in IFC Viewer Online? From here: {{link}}', { link: url })).then(() => setSaid('ok'), () => setSaid('by-hand')) }
  return (
    <section data-testid="ask-to-share" className="mb-8 rounded-[8px] bg-[var(--surface-2)] px-4 py-4">
      <h2 className="text-[15px] font-medium">{t('Nobody in your company has shared a building yet.')}</h2>
      <p className="mt-1 max-w-[62ch] text-[15px] text-[var(--text-dim)]">{t('Does a colleague have it? Ask whoever has the building to share it, and it appears here.')}</p>
      <div className="mt-3 flex flex-wrap items-center gap-3"><Quiet className={`${tall} !text-[var(--text)]`} onClick={copy}>{t('Copy a message to ask for it')}</Quiet><span role="status" className="text-[13px] text-[var(--text-dim)]">{said === 'ok' ? t('Copied. Paste it wherever you talk to them.') : said === 'by-hand' ? t('This browser does not let us copy. Copy it from here:') : ''}</span></div>
      {said === 'by-hand' && <input readOnly aria-label={t('Copy the link')} value={url} onFocus={(e) => e.currentTarget.select()} className={`${inputClass} mt-2`} />}
    </section>
  )
}

const asked = (): { c: string } | null => { const q = new URLSearchParams(location.search); return q.get('share') === '1' ? { c: q.get('c') ?? '' } : null }
/** Whoever opens that link: which one, and one press. */
export function AskedToShare() {
  const { t } = useC(), live = usePaidLive(), out = useCloudAccountStore((s) => s.status) === 'anonymous', { list, mine, company, how } = useSharing(), all = useProjects(), [want] = useState(asked), [gone, setGone] = useState(false), [pick, setPick] = useState('')
  if (!want || gone || (!out && (!live || !list))) return null
  const other = !out && !!want.c && !!company && want.c !== company, l = all.filter((p) => !p.example && !p.archived && p.deliveries.length > 0), left = l.filter((p) => !mine[p.id] && !list?.some((x) => x.id === p.id)), close = (): void => { setGone(true); replaceWorkspace('projects') }
  return (
    <section data-testid="asked-to-share" className="mb-8 rounded-[8px] bg-[var(--surface-2)] px-4 py-4">
      <h2 className="text-[15px] font-semibold">{t('Somebody of your company asks you to share a building')}</h2>
      <p className="mt-1 max-w-[62ch] text-[15px] text-[var(--text-dim)]">{out ? t('Sign in with the account of your company, and choose which one.') : other ? t('It comes from another company. Sign in with the account that you use with them.') : left.length ? t('Only you see these. Shared, the whole company does.') : l.length ? t('All that you have here is shared already.') : t('There is no building in this browser. If you have it in another computer, open this link there.')}</p>
      {!out && !other && left.length > 0 && <ul className="mt-2 divide-y divide-[var(--border)]">{left.map((p) => { const h = how[p.id], working = h?.now === 'working'; return (
        <li key={p.id} className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 py-2.5"><button type="button" onClick={() => openWorkspace(`projects/${p.id}`)} className="min-h-[44px] sm:min-h-[34px] min-w-0 flex-1 basis-[180px] text-left text-[15px] font-medium [overflow-wrap:anywhere] hover:underline underline-offset-2 rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]">{p.name}</button>
          <span role="status" className="text-[13px] text-[var(--text-dim)]">{working ? t('Saving… {{pct}} %', { pct: h.pct }) : h && h.now !== 'fine' ? t('It could not be shared. Your work is on this computer.') : ''}</span>
          <Primary className={tall} disabled={working} aria-label={`${t('Share')}: ${p.name}`} onClick={() => setPick(p.id)}>{t('Share')}</Primary></li>) })}</ul>}
      <div className="mt-3 flex flex-wrap gap-2">{out && <Primary className={tall} onClick={() => location.assign(`/sign-in?redirect_url=${encodeURIComponent(location.pathname + location.search)}`)}>{t('Sign in')}</Primary>}<Quiet className={tall} onClick={close}>{left.length && !out && !other ? t('Not now') : t('Close')}</Quiet></div>
      {pick && <ShareWindow onClose={() => setPick('')} onShare={(files) => { const id = pick; setPick(''); void shareNow(id, files) }} />}
    </section>
  )
}
