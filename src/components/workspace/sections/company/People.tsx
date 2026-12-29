// Who has an account in the company, and inviting somebody by a link that is
// sent as each one likes. Nobody chooses from a list of roles: either they work
// on the projects or they look and comment.

import { useStoredCompanyBrand } from '../../../../hooks/useCompanyBrand'
import type { LinkLook } from '../../../../lib/brand/link-look'
import { lookOf } from '../../../../lib/brand/link-look-make'
import { Suspense, useEffect, useRef, useState } from 'react'
import { readTogether, useTogether } from '../../../../lib/workspace/live/together'
import { page } from '../../page'
import { MoreHorizontal } from 'lucide-react'
import { usePaidQuery } from '../../../../hooks/usePaidQuery'
import { paidApi, type ApiMember, type ApiRole, type ApiTeam, type PaidErrorCode, type PaidResult } from '../../../../lib/cloud/paid-client'
import { useOut } from '../../../../lib/workspace/live/out'
import { loadPerson, savePerson } from '../../../../lib/workspace/projects/gate'
import { MenuItem, Pop } from '../../Pop'
import { Banner, Dialog, Field, inputClass, Primary, Quiet, Skeleton } from '../../ui'
import { useC } from './strings'

const LeftOpen = page(() => import('../../together/LeftOpen'))
const NONE: ApiTeam = { members: [], seats: { paid: 0, used: 0 } }, tall = '!h-[44px] sm:!h-[36px]'
/** With the look of the company, so that its page has its face before anybody has an account. */
export const joinUrl = (origin: string, token: string, look?: LinkLook): string => `${origin}/workspace/join#t=${token}${look ? `&${new URLSearchParams({ ...look })}` : ''}`
type Ask = { is: 'new' } | { is: 'link'; name: string; url: string; until: string } | { is: 'out'; m: ApiMember } | { is: 'name' } | null

export default function People({ calm }: { /** Something of the page is more urgent than inviting. */ calm?: boolean } = {}) {
  const Invite = calm ? Quiet : Primary, brand = useStoredCompanyBrand()
  const { t, lang } = useC(), q = usePaidQuery(() => paidApi.members(), NONE), [ask, setAsk] = useState<Ask>(null), [wrong, setWrong] = useState(''), [busy, setBusy] = useState(false), team = q.data, { reload } = q
  // Colleagues see the name this person already uses here.
  const me = team.members.find((m) => m.user_id === team.me), nameless = q.source === 'live' && !!me && !me.name, told = useRef(false)
  useEffect(() => { const name = loadPerson().trim(); if (nameless && name && !told.current) { told.current = true; void paidApi.setMyName(name.slice(0, 80)).then((r) => { if (r.ok) reload() }) } }, [nameless, reload])
  const { left } = useTogether(), out = useOut()
  // Taken out: that is said at the top, and it is not a matter of the connection.
  if (out && q.source !== 'live') return null
  if (q.source === 'loading') return <Skeleton rows={3} />
  if (q.source === 'error') return <Banner tone="warn" title={t('The server could not be reached. Check your connection.')} action={<Quiet onClick={reload}>{t('Try again')}</Quiet>} />
  const day = (iso: string): string => new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'long' }).format(new Date(iso))
  const roles: Record<ApiRole, string> = { owner: t('Owner'), admin: t('Manages the team'), editor: t('Works on the projects'), reviewer: t('Looks and comments'), viewer: t('Only looks'), guest: t('Guest') }
  const why = (c: PaidErrorCode): string => (c === 'no_seat' ? t('All the places to work are taken. Take somebody out, or invite them to look and comment.') : c === 'network' ? t('The server could not be reached. Check your connection.') : t('This could not be saved. Try again.'))
  // Whoever is invited to work has their place kept.
  const taken = team.seats.used + (team.invites ?? []).filter((i) => !i.expired && (i.role === 'editor' || i.role === 'admin')).length
  const run = async <T,>(f: () => Promise<PaidResult<T>>): Promise<T | null> => { setBusy(true); setWrong(''); const r = await f(); setBusy(false); if (r.ok) { reload(); void readTogether(); return r.value } setWrong(why(r.error.code)); return null }
  const linked = (r: { invite: { name: string; expires_at: string }; token: string } | null): void => { if (r) void lookOf(brand).catch(() => undefined).then((look) => setAsk({ is: 'link', name: r.invite.name, url: joinUrl(location.origin, r.token, look), until: day(r.invite.expires_at) })) }
  const row = 'flex items-start justify-between gap-4 py-2.5'
  const more = (name: string, items: (close: () => void) => React.ReactNode) => <Pop label={t('More about {{name}}', { name })} align="end" button={({ open, toggle, ref }) => <button ref={ref} type="button" aria-haspopup="dialog" aria-expanded={open} aria-label={t('More about {{name}}', { name })} onClick={toggle} className="grid place-items-center w-[44px] h-[44px] sm:w-[34px] sm:h-[34px] rounded-[8px] hover:bg-[var(--surface-2)]"><MoreHorizontal size={18} aria-hidden /></button>}>{items}</Pop>
  return (
    <section data-testid="company-people" className="mb-12 max-w-[760px]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0"><h2 className="text-[15px] font-semibold">{t('People of {{company}}', { company: team.company ?? '' })}</h2>
          <p className="mt-0.5 text-[13px] text-[var(--text-dim)] max-w-[60ch]">{t('{{n}} of {{all}} places to work are taken. To look and comment there is no limit.', { n: taken, all: team.seats.paid })}</p></div>
        {team.manage && <Invite className={tall} onClick={() => { setWrong(''); setAsk({ is: 'new' }) }}>{t('Invite somebody')}</Invite>}
      </div>
      {wrong && !ask && <p role="alert" className="mt-3 text-[15px] text-[var(--danger)]">{wrong}</p>}
      <ul className="mt-3 k-rows">
        {team.members.map((m) => { const name = m.name || t('No name yet'), mine = m.user_id === team.me; return (
          <li key={m.user_id} data-testid="company-person" className={row}>
            <div className="min-w-0"><h3 className="text-[15px] font-medium [overflow-wrap:anywhere]">{name}{mine && <span className="font-normal text-[var(--text-dim)]"> · {t('you')}</span>}</h3><p className="text-[13px] text-[var(--text-dim)]">{roles[m.role]}</p></div>
            {mine && !m.name && <Quiet className={tall} onClick={() => { setWrong(''); setAsk({ is: 'name' }) }}>{t('Write your name')}</Quiet>}
            {team.manage && !mine && m.role !== 'owner' && more(name, (close) => <>
              {(['editor', 'reviewer'] as const).filter((x) => x !== m.role).map((x) => <MenuItem key={x} onClick={() => { close(); void run(() => paidApi.setRole(m.user_id, x)) }}>{t('Change to: {{what}}', { what: roles[x] })}</MenuItem>)}
              <MenuItem onClick={() => { close(); setWrong(''); setAsk({ is: 'out', m }) }}>{t('Take out of the company')}</MenuItem>
            </>)}
          </li>) })}
        {(team.invites ?? []).map((i) => (
          <li key={i.id} data-testid="company-invite" className={row}>
            <div className="min-w-0"><h3 className="text-[15px] font-medium [overflow-wrap:anywhere]">{i.name}</h3><p className="text-[13px] text-[var(--text-dim)]">{roles[i.role]} · {i.expired ? t('Has not come in, and the link has expired.') : t('Has not come in yet. The link works until {{day}}.', { day: day(i.expires_at) })}</p></div>
            {more(i.name, (close) => <>
              <MenuItem onClick={() => { close(); void run(() => paidApi.inviteAgain(i.id)).then(linked) }}>{t('New link')}</MenuItem>
              <MenuItem onClick={() => { close(); void run(() => paidApi.withdrawInvite(i.id)) }}>{t('Take back the invitation')}</MenuItem>
            </>)}
          </li>))}
      </ul>
      {left.length > 0 && <Suspense fallback={null}><LeftOpen list={left} /></Suspense>}
      {ask?.is === 'new' && <NewInvite seats={team.seats.paid} busy={busy} wrong={wrong} onClose={() => setAsk(null)} onMake={(name, role) => void run(() => paidApi.invite(name, role)).then(linked)} />}
      {ask?.is === 'link' && <TheLink {...ask} onClose={() => setAsk(null)} />}
      {ask?.is === 'name' && <MyName busy={busy} wrong={wrong} onClose={() => setAsk(null)} onSave={(name) => void run(() => paidApi.setMyName(name)).then((r) => { if (r) { savePerson(name); setAsk(null) } })} />}
      {ask?.is === 'out' && <Dialog title={t('Take {{name}} out?', { name: ask.m.name || t('No name yet') })} onClose={() => setAsk(null)} footer={<><Quiet onClick={() => setAsk(null)}>{t('Cancel')}</Quiet><Primary disabled={busy} onClick={() => void run(() => paidApi.removeMember(ask.m.user_id)).then((r) => { if (r) setAsk(null) })}>{t('Take out')}</Primary></>}>
        <p className="text-[15px] leading-relaxed">{t('They stop seeing the shared projects at once. What they had already brought to their computer stays there.')}</p>
        <Suspense fallback={null}><LeftOpen before list={[{ id: ask.m.user_id, name: ask.m.name ?? null }]} /></Suspense>
        {wrong && <p role="alert" className="mt-3 text-[15px] text-[var(--danger)]">{wrong}</p>}
      </Dialog>}
    </section>
  )
}

function MyName({ busy, wrong, onClose, onSave }: { busy: boolean; wrong: string; onClose: () => void; onSave: (name: string) => void }) {
  const { t } = useC(), [name, setName] = useState(loadPerson()), ready = !!name.trim() && !busy, save = (): void => { if (ready) onSave(name.trim().slice(0, 80)) }
  return (
    <Dialog title={t('Write your name')} onClose={onClose} footer={<><Quiet onClick={onClose}>{t('Cancel')}</Quiet><Primary disabled={!ready} onClick={save}>{t('Save')}</Primary></>}>
      <Field label={t('Your name, as your colleagues will see it')}><input autoFocus autoComplete="name" maxLength={80} className={`${inputClass} !h-[44px]`} value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); save() } }} /></Field>
      {wrong && <p role="alert" className="mt-2 text-[15px] text-[var(--danger)]">{wrong}</p>}
    </Dialog>
  )
}

function NewInvite({ seats, busy, wrong, onClose, onMake }: { seats: number; busy: boolean; wrong: string; onClose: () => void; onMake: (name: string, role: ApiRole) => void }) {
  const { t } = useC(), [name, setName] = useState(''), [role, setRole] = useState<'editor' | 'reviewer'>('editor'), ready = !!name.trim() && !busy
  const make = (): void => { if (ready) onMake(name.trim().slice(0, 80), role) }
  const what = [['editor', t('Work on the projects'), t('Adds versions, decides and gives work. Takes one of the {{all}} places.', { all: seats })], ['reviewer', t('Look and comment'), t('Sees everything and writes issues. Free, as many people as you want.')]] as const
  return (
    <Dialog title={t('Invite somebody')} onClose={onClose} footer={<><Quiet onClick={onClose}>{t('Cancel')}</Quiet><Primary disabled={!ready} onClick={make}>{t('Create their link')}</Primary></>}>
      <Field label={t('Their name')}><input autoFocus maxLength={80} className={`${inputClass} !h-[44px]`} value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); make() } }} /></Field>
      <fieldset className="mt-5"><legend className="text-[12px] text-[var(--text-dim)]">{t('What can they do?')}</legend>
        {what.map(([k, title, more]) => <label key={k} className="flex gap-3 py-2.5 min-h-[44px] cursor-pointer"><input type="radio" name="invite-role" className="mt-0.5" checked={role === k} onChange={() => setRole(k)} /><span><span className="block text-[15px] font-medium">{title}</span><span className="block text-[13px] text-[var(--text-dim)]">{more}</span></span></label>)}
      </fieldset>
      {wrong && <p role="alert" className="mt-2 text-[15px] text-[var(--danger)]">{wrong}</p>}
    </Dialog>
  )
}

function TheLink({ name, url, until, onClose }: { name: string; url: string; until: string; onClose: () => void }) {
  const { t } = useC(), [copied, setCopied] = useState<'link' | 'message' | null>(null), field = useRef<HTMLInputElement>(null)
  const copy = async (what: 'link' | 'message'): Promise<void> => {
    try { await navigator.clipboard.writeText(what === 'link' ? url : t('Hello, {{name}}. This link lets you into our projects in IFC Viewer Online: {{link}} It is only for you and works until {{day}}.', { name, link: url, day: until })); setCopied(what) } catch { field.current?.select() }
  }
  return (
    <Dialog title={t('Send this link to {{name}}', { name })} onClose={onClose} footer={<Quiet onClick={onClose}>{t('Close')}</Quiet>}>
      <div className="flex flex-wrap gap-2"><input ref={field} readOnly aria-label={t('Send this link to {{name}}', { name })} className={`${inputClass} !h-[44px] flex-1 min-w-[200px] font-mono`} value={url} onFocus={(e) => e.target.select()} /><Primary className="!h-[44px]" onClick={() => void copy('link')}>{copied === 'link' ? t('Copied') : t('Copy the link')}</Primary></div>
      <button type="button" onClick={() => void copy('message')} className="mt-2 min-h-[44px] sm:min-h-[34px] text-[13px] text-[var(--accent-text)] hover:underline">{copied === 'message' ? t('Copied') : t('Copy a message with the link')}</button>
      <p className="mt-2 text-[13px] text-[var(--text-dim)]">{t('It is for one person only, and works until {{day}}. No e-mail is sent.', { day: until })}</p>
    </Dialog>
  )
}
