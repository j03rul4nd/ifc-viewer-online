// Next to the client page in the builder: put it on the net, send its link, and
// know whether the client sees what is here now.

import { useCallback, useEffect, useState } from 'react'
import { MoreHorizontal } from 'lucide-react'
import { paidApi, type ApiClientPage, type PaidErrorCode } from '../../../../lib/cloud/paid-client'
import type { ClientPage } from '../../../../lib/client-pages/config'
import { clientPageUrl, hashOf, toPublish, withPictures } from '../../../../lib/client-pages/publish'
import type { FileScene } from '../../../../lib/workspace/cde/file-scenes'
import { countedIn, isOpen } from '../../../../lib/workspace/issues/model'
import { useProjects } from '../../../../lib/workspace/projects/store'
import { useIssues } from '../../../../lib/workspace/issues/store'
import type { WorkspaceData } from '../../sample-data'
import { MenuItem, Pop } from '../../Pop'
import { Dialog, Field, inputClass, Primary, Quiet } from '../../ui'
import { ago } from './ago'
import { useC } from './strings'

const tall = '!h-[44px] sm:!h-[34px]'
type Data = Pick<WorkspaceData, 'projects' | 'certificates' | 'own'>
/** Null while the server has not said it, or cannot. */
export function usePublished(on: boolean): { company: string; pages: ApiClientPage[] | null; reload: () => void } {
  const [got, setGot] = useState<{ company: string; pages: ApiClientPage[] } | null>(null)
  const reload = useCallback(() => { if (on) void paidApi.clientPages().then((r) => { if (r.ok) setGot(r.value) }) }, [on])
  useEffect(() => { reload(); addEventListener('focus', reload); return () => removeEventListener('focus', reload) }, [reload])
  return { company: got?.company ?? '', pages: got?.pages ?? null, reload }
}

export default function PublishPage({ page, projects, scene, pages, reload }: { page: ClientPage; projects: Data['projects']; scene: FileScene | undefined; pages: ApiClientPage[]; reload: () => void }) {
  const { t, lang } = useC(), issues = useIssues(), on = pages.find((p) => p.id === page.id)
  const [ask, setAsk] = useState<'publish' | 'password' | 'withdraw' | null>(null), [busy, setBusy] = useState(false), [wrong, setWrong] = useState(''), [copied, setCopied] = useState(false), [now, setNow] = useState('')
  const [lock, setLock] = useState(false), [secret, setSecret] = useState('')
  const own = useProjects(), open = issues ? countedIn(issues.filter((i) => isOpen(i) && projects.some((p) => p.id === i.projectId)), own).ours.length : undefined
  const content = toPublish(page, projects, scene, open, lang.slice(0, 2)), key = JSON.stringify(content)
  useEffect(() => { let live = true; void hashOf(JSON.parse(key)).then((h) => { if (live) setNow(h) }); return () => { live = false } }, [key])
  useEffect(() => { if (!copied) return; const id = setTimeout(() => setCopied(false), 2500); return () => clearTimeout(id) }, [copied])
  const why = (c: PaidErrorCode): string => (c === 'network' ? t('The server could not be reached. Check your connection.') : c === 'too_large' ? t('The pictures are too large. Use a smaller one and publish again.') : t('It could not be published. Nothing has changed for your client.'))
  const publish = async (password?: string | null): Promise<void> => {
    setBusy(true); setWrong('')
    const r = await paidApi.publishPage(page.id, { name: page.name || projects[0]?.name || '–', content: await withPictures(content, scene), hash: await hashOf(content), ...(password !== undefined ? { password } : {}) })
    setBusy(false)
    if (!r.ok) { setWrong(why(r.error.code)); return }
    setAsk(null); setSecret(''); reload()
  }
  const run = async (f: () => Promise<{ ok: boolean }>): Promise<void> => { setBusy(true); setWrong(''); const r = await f(); setBusy(false); if (r.ok) { setAsk(null); reload() } else setWrong(t('This could not be saved. Try again.')) }
  const url = on ? clientPageUrl(location.origin, on.token) : '', behind = !!on && !!now && on.content_hash !== now, short = lock && secret.trim().length < 6
  const start = (what: 'publish' | 'password' | 'withdraw'): void => { setWrong(''); setSecret(''); setLock(what === 'password'); setAsk(what) }
  const field = <Field label={t('Password')} hint={t('At least 6 characters. Send it apart from the link.')}><input autoFocus autoComplete="off" maxLength={200} className={`${inputClass} !h-[44px]`} value={secret} onChange={(e) => setSecret(e.target.value)} /></Field>
  return (
    <div data-testid="cp-publish" data-behind={behind || undefined} className="mb-4 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
      {!on ? <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 flex-1 basis-[240px] text-[13.5px] text-[var(--text-dim)]">{t('Your client opens it with a link, on the computer or the phone, without an account. They see the page as it is now: what you change later is not seen until you publish it again.')}</p>
        <Primary className={tall} onClick={() => start('publish')}>{t('Publish')}</Primary>
      </div> : <>
        <div className="flex flex-wrap items-center gap-2">
          <p className="mr-auto min-w-0 text-[14px] font-medium">{t('Published')}{on.password && <span className="font-normal text-[var(--text-dim)]"> · {t('With password')}</span>}</p>
          {behind && <Primary className={tall} disabled={busy} onClick={() => void publish()}>{busy ? t('Publishing…') : t('Publish the changes')}</Primary>}
          <Quiet className={tall} onClick={() => { void navigator.clipboard.writeText(url).then(() => setCopied(true), () => undefined) }}>{copied ? t('Copied') : t('Copy the link')}</Quiet>
          <Pop label={t('More about the page')} align="end" button={({ open: isIt, toggle, ref }) => <button ref={ref} type="button" aria-haspopup="dialog" aria-expanded={isIt} aria-label={t('More about the page')} onClick={toggle} className="grid place-items-center w-[44px] h-[44px] sm:w-[34px] sm:h-[34px] rounded-[8px] hover:bg-[var(--surface-2)]"><MoreHorizontal size={18} aria-hidden /></button>}>
            {(close) => <>
              <MenuItem onClick={() => { close(); window.open(url, '_blank', 'noopener') }}>{t('See it as your client')}</MenuItem>
              <MenuItem onClick={() => { close(); start('password') }}>{on.password ? t('Change the password') : t('Put a password')}</MenuItem>
              {on.password && <MenuItem onClick={() => { close(); void publish(null) }}>{t('Remove the password')}</MenuItem>}
              <MenuItem onClick={() => { close(); void run(() => paidApi.newPageLink(page.id)) }}>{t('New link')}</MenuItem>
              <MenuItem onClick={() => { close(); start('withdraw') }}>{t('Take it off the net')}</MenuItem>
            </>}
          </Pop>
        </div>
        <p role="status" className="mt-1 text-[13.5px] text-[var(--text-dim)]">{on.locked ? t('Closed after too many wrong passwords. A new link opens it again.') : behind ? t('There are changes your client does not see yet.') : t('Your client sees it as it is here, since {{when}}.', { when: new Intl.DateTimeFormat(lang, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(on.published_at)) })} {on.viewed_at ? t('Opened {{n}} times, the last one {{when}}.', { n: on.views, when: ago(on.viewed_at, lang) }) : t('Nobody has opened it yet.')}</p>
      </>}
      {wrong && !ask && <p role="alert" className="mt-2 text-[14px] text-[var(--danger)]">{wrong}</p>}
      {ask === 'publish' && <Dialog title={t('Publish the page for your client')} onClose={() => setAsk(null)} footer={<><Quiet onClick={() => setAsk(null)}>{t('Cancel')}</Quiet><Primary disabled={busy || short} onClick={() => void publish(lock ? secret.trim() : null)}>{busy ? t('Publishing…') : t('Publish')}</Primary></>}>
        <p className="text-[14px] leading-relaxed">{t('Your client opens it with a link, on the computer or the phone, without an account. They see the page as it is now: what you change later is not seen until you publish it again.')} {t('The IFC files are not sent.')}</p>
        <label className="mt-4 flex items-center gap-3 min-h-[44px] text-[14px] cursor-pointer"><input type="checkbox" className="w-4 h-4 accent-[var(--accent)]" checked={lock} onChange={(e) => setLock(e.target.checked)} />{t('Ask for a password')}</label>
        {lock && field}
        {wrong && <p role="alert" className="mt-3 text-[14px] text-[var(--danger)]">{wrong}</p>}
      </Dialog>}
      {ask === 'password' && <Dialog title={on?.password ? t('Change the password') : t('Put a password')} onClose={() => setAsk(null)} footer={<><Quiet onClick={() => setAsk(null)}>{t('Cancel')}</Quiet><Primary disabled={busy || short} onClick={() => void publish(secret.trim())}>{t('Save')}</Primary></>}>
        {field}{wrong && <p role="alert" className="mt-3 text-[14px] text-[var(--danger)]">{wrong}</p>}
      </Dialog>}
      {ask === 'withdraw' && <Dialog title={t('Take it off the net')} onClose={() => setAsk(null)} footer={<><Quiet onClick={() => setAsk(null)}>{t('Cancel')}</Quiet><Primary disabled={busy} onClick={() => void run(() => paidApi.withdrawPage(page.id))}>{t('Take it off the net')}</Primary></>}>
        <p className="text-[14px] leading-relaxed">{t('Your client stops seeing it at once. Here it stays as it is.')}</p>{wrong && <p role="alert" className="mt-3 text-[14px] text-[var(--danger)]">{wrong}</p>}
      </Dialog>}
    </div>
  )
}

/** Deleted here, or made by a colleague: they are still on the net, and somebody has to be able to take them down. */
export function PublishedElsewhere({ pages, here, reload }: { pages: ApiClientPage[]; here: ReadonlySet<string>; reload: () => void }) {
  const { t, lang } = useC(), away = pages.filter((p) => !here.has(p.id))
  if (!away.length) return null
  return (
    <section className="mt-10 max-w-[760px]" data-testid="cp-elsewhere"><h2 className="text-[15.5px] font-semibold">{t('Published pages that are not in this browser')}</h2>
      <ul className="mt-2 border-t border-[var(--border)]">{away.map((p) => <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3 border-b border-[var(--border)]">
        <div className="min-w-0"><p className="text-[14.5px] font-medium [overflow-wrap:anywhere]">{p.name}</p><p className="text-[13.5px] text-[var(--text-dim)]">{p.viewed_at ? t('Opened {{n}} times, the last one {{when}}.', { n: p.views, when: ago(p.viewed_at, lang) }) : t('Nobody has opened it yet.')}</p></div>
        <div className="flex gap-2"><Quiet className={tall} onClick={() => window.open(clientPageUrl(location.origin, p.token), '_blank', 'noopener')}>{t('See the page')}</Quiet><Quiet className={tall} onClick={() => void paidApi.withdrawPage(p.id).then(reload)}>{t('Take it off the net')}</Quiet></div>
      </li>)}</ul>
    </section>
  )
}
