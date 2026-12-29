// The files others send by the project's link: the link itself, and one line
// for each file with what is missing and one thing to do, adding it to the
// project, where it is compared with the version before like any other.

import { useEffect, useRef, useState } from 'react'
import { MoreHorizontal } from 'lucide-react'
import { paidApi, type ApiDelivery, type PaidResult } from '../../../../lib/cloud/paid-client'
import { projectLinkUrl } from '../../../../lib/cloud/inbox'
import type { Project } from '../../../../lib/workspace/projects/model'
import { MenuItem, Pop } from '../../Pop'
import { Banner, Dialog, Field, inputClass, Primary, Quiet, Skeleton } from '../../ui'
import { checkName } from '../projects/ProjectForm'
import { useJ } from '../projects/strings'
import { session } from '../round/session'
import Faults, { StandingText } from './Faults'
import { useI } from './strings'
import { asksOf, behind, createLink, settingsOf, useInbox, type Arrived } from './useInbox'

const tall = '!h-[44px] sm:!h-[36px]'
type Ask = { is: 'new' | 'close' } | { is: 'return'; d: ApiDelivery } | null
class Other extends Error {}

/** Down from the storage, and the same bytes that were sent. */
async function bring(d: ApiDelivery, onPct: (n: number) => void): Promise<File> {
  const r = await paidApi.deliveryFile(d.id)
  if (!r.ok) throw new Error(r.error.code)
  const res = await fetch(r.value.url)
  if (!res.ok || !res.body) throw new Error('download')
  const total = r.value.size_bytes, parts: Uint8Array[] = [], reader = res.body.getReader()
  for (let got = 0; ;) {
    const { done, value } = await reader.read()
    if (done) break
    parts.push(value); got += value.length; onPct(total ? Math.min(99, Math.floor((got / total) * 100)) : 0)
  }
  const file = new File(parts as BlobPart[], r.value.file_name)
  const { sha256Hex } = await import('../../../../lib/certify/canonical')
  if (await sha256Hex(await file.arrayBuffer()) !== r.value.file_hash) throw new Other()
  return file
}
function save(file: File): void {
  const url = URL.createObjectURL(file), a = document.createElement('a')
  a.href = url; a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

export default function InboxPage({ project }: { project: Project }) {
  const { t, lang } = useI(), box = useInbox(project), { set, arrived, reload } = box, j = useJ()
  const [working, setWorking] = useState(false), [failed, setFailed] = useState<string | null>(null), [copied, setCopied] = useState<'link' | 'message' | null>(null), [ask, setAsk] = useState<Ask>(null), [reason, setReason] = useState('')
  const [bringing, setBringing] = useState<Record<string, number>>({}), [note, setNote] = useState<string | null>(null), [kept, setKept] = useState(false), [taken, setTaken] = useState<ReadonlySet<string>>(new Set()), field = useRef<HTMLInputElement>(null)
  useEffect(() => { if (!kept) return; const x = setTimeout(() => setKept(false), 2500); return () => clearTimeout(x) }, [kept])
  if (box.is === 'loading') return <Skeleton rows={5} />
  if (box.is === 'error') return box.error?.code === 'forbidden' ? <p className="text-[14px]">{t('Whoever manages the company can create the link.')}</p> : <Banner tone="warn" title={t('The server could not be reached. Check your connection.')} action={<Quiet onClick={reload}>{t('Try again')}</Quiet>} />
  if (box.is === 'off') return null

  const url = set?.link ? projectLinkUrl(location.origin, set.link) : '', settings = set ? settingsOf(set) : {}, said = note ?? settings.note ?? ''
  const wrong = (code: string): string => (code === 'forbidden' ? t('Whoever manages the company can create the link.') : t('This could not be saved. Try again.'))
  /** One thing at a time, and the list as the server has it afterwards. */
  const run = async (f: () => Promise<PaidResult<unknown>>): Promise<boolean> => {
    setWorking(true); setFailed(null)
    const r = await f()
    setWorking(false); if (r.ok) reload(); else setFailed(wrong(r.error.code))
    return r.ok
  }
  const create = (): Promise<boolean> => run(() => createLink(project, set))
  const asSame = (text = said): Promise<boolean> => { const a = asksOf(project, text); return run(() => paidApi.updateRequirementSet(set!.id, { name: a.name, min_score: a.min, content: a.content, ids: a.ids })) }
  const keepNote = async (): Promise<void> => {
    if (!set || said.trim() === (settings.note ?? '')) return
    const { note: _, ...rest } = settings, content = JSON.stringify({ ...rest, ...(said.trim() ? { note: said.trim() } : {}) })
    if (await run(() => paidApi.updateRequirementSet(set.id, { content }))) { setNote(null); setKept(true) }
  }
  const copy = async (what: 'link' | 'message'): Promise<void> => {
    const text = what === 'link' ? url : t('Hello. Please send the IFC of {{project}} here: {{link}} You do not need an account. It is checked when you choose it, and you see at once if anything is missing.', { project: project.name, link: url })
    try { await navigator.clipboard.writeText(text); setCopied(what); setTimeout(() => setCopied(null), 2000) } catch { field.current?.select() }
  }
  const take = async (d: ApiDelivery, how: 'add' | 'save'): Promise<void> => {
    setFailed(null); setBringing((b) => ({ ...b, [d.id]: 0 }))
    try {
      const file = await bring(d, (n) => setBringing((b) => ({ ...b, [d.id]: n })))
      if (how === 'save') save(file); else { session.take([file], { into: project.id }); setTaken((x) => new Set([...x, d.id])) }
    } catch (e) { setFailed(e instanceof Other ? t('What came down is not the file that was sent. Try again.') : t('It could not be brought. Try again.')) }
    setBringing(({ [d.id]: _, ...rest }) => rest)
  }
  const fmt = (iso: string): string => new Intl.DateTimeFormat(lang, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso))

  const item = ({ d, s, had }: Arrived): React.ReactNode => {
    const pct = bringing[d.id], inIt = had || taken.has(d.id), can = d.uploaded && s !== 'broken'
    const score = d.score === null || s === 'broken' ? '' : s === 'fails' && d.score < d.required_score ? t('{{score}} out of 100, and at least {{min}} is asked for', { score: d.score, min: d.required_score }) : t('{{score}} out of 100', { score: d.score })
    return (
      <li key={d.id} data-testid="inbox-item" data-s={s} className="grid gap-x-8 gap-y-3 py-4 border-b border-[var(--border)] sm:grid-cols-[minmax(0,1fr)_auto] items-start">
        <div className="min-w-0">
          <h3 className="text-[15px] font-medium [overflow-wrap:anywhere]">{d.supplier}</h3>
          <p className="mt-0.5 text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{[d.file_name, fmt(d.received_at)].join(' · ')}{d.contact && <> · {/^[^\s@<>"']+@[^\s@<>"']+$/.test(d.contact) ? <a className="text-[var(--accent-text)] hover:underline" href={`mailto:${encodeURIComponent(d.contact)}`}>{d.contact}</a> : d.contact}</>}</p>
          <div className="mt-1.5"><StandingText s={s} note={score} /></div>
          {d.review?.reason && <p className="mt-1 text-[13.5px] whitespace-pre-line [overflow-wrap:anywhere]">{d.review.reason}</p>}
          {(s === 'fails' || s === 'returned') && <Faults specs={d.specs ?? []} rules={d.score !== null && d.score < d.required_score ? (d.rules ?? []).map((x) => ({ rule: x.rule_id, n: x.count })) : []} />}
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          {pct !== undefined ? <p role="status" className="text-[13px] text-[var(--text-dim)] tabular-nums">{t('Bringing it… {{pct}} %', { pct })}</p>
            : inIt ? <p className="text-[13px] text-[var(--text-dim)]">✓ {t('In the project')}</p> : can && !project.archived && <Quiet className={tall} onClick={() => void take(d, 'add')} aria-label={`${t('Add to the project')}: ${d.file_name}`}>{t('Add to the project')}</Quiet>}
          {can && <Pop label={t('More about {{name}}', { name: d.file_name })} align="end" width={230} button={({ open, toggle, ref }) => <button ref={ref as React.Ref<HTMLButtonElement>} type="button" aria-haspopup="dialog" aria-expanded={open} aria-label={t('More about {{name}}', { name: d.file_name })} onClick={toggle} className="h-[44px] w-[44px] sm:h-[36px] sm:w-[36px] inline-flex items-center justify-center rounded-[8px] text-[var(--text-dim)] hover:text-[var(--text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"><MoreHorizontal size={18} aria-hidden /></button>}>
            {(close) => <div className="py-1.5">
              <MenuItem onClick={() => { close(); void take(d, 'save') }}>{t('Download')}</MenuItem>
              {s !== 'accepted' && s !== 'meets' && s !== 'checking' && s !== 'not-checked' && <MenuItem onClick={() => { close(); void run(() => paidApi.decide(d.id, 'accepted')) }}>{t('Accept it as it is')}</MenuItem>}
              {s !== 'returned' && <MenuItem onClick={() => { close(); setReason(''); setAsk({ is: 'return', d }) }}>{t('Return it')}</MenuItem>}
            </div>}
          </Pop>}
        </div>
      </li>
    )
  }

  return (
    <div data-testid="inbox">
      {failed && <div className="mb-4"><Banner tone="danger" title={failed} /></div>}
      {!set?.link ? (
        <section className="max-w-[620px]">
          <p className="text-[15px]">{set ? t('The link is closed: nobody can send with it.') : t('Share one link. Whoever has it sends their IFC without an account. It is checked by itself and arrives here.')}</p>
          {!set && <p className="mt-2 text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{[t('Checked with: {{what}}', { what: checkName(project.check, j) }), project.minScore ? t('At least {{min}} out of 100', { min: project.minScore }) : ''].filter(Boolean).join(' · ')}</p>}
          <Primary className="mt-4 !h-[44px] !px-5" disabled={working} onClick={() => void create()}>{t('Create the link')}</Primary>
        </section>
      ) : (
        <section className="max-w-[720px]" aria-label={t('Link of this project')}>
          <div className="flex flex-wrap gap-2">
            <input ref={field} readOnly aria-label={t('Link of this project')} data-testid="inbox-link" value={url} onFocus={(e) => e.currentTarget.select()} className={`${inputClass} !h-[44px] !w-auto min-w-[220px] flex-1 font-mono !text-[12.5px]`} />
            <Primary className="!h-[44px]" onClick={() => void copy('link')}>{copied === 'link' ? t('Copied') : t('Copy the link')}</Primary>
            <Pop label={t('More about the link')} align="end" width={270} button={({ open, toggle, ref }) => <button ref={ref as React.Ref<HTMLButtonElement>} type="button" aria-haspopup="dialog" aria-expanded={open} aria-label={t('More about the link')} onClick={toggle} className="h-[44px] w-[44px] inline-flex items-center justify-center rounded-[8px] text-[var(--text-dim)] hover:text-[var(--text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"><MoreHorizontal size={18} aria-hidden /></button>}>
              {(close) => <div className="py-1.5"><MenuItem onClick={() => { close(); setAsk({ is: 'new' }) }}>{t('Change the link for a new one')}</MenuItem><MenuItem onClick={() => { close(); setAsk({ is: 'close' }) }}>{t('Close the link')}</MenuItem></div>}
            </Pop>
          </div>
          <button type="button" className="mt-1 min-h-[44px] sm:min-h-[30px] text-[13.5px] text-[var(--accent-text)] hover:underline" onClick={() => void copy('message')}>{copied === 'message' ? t('Copied') : t('Copy a message with the link')}</button>
          {behind(set, project) ? <div className="mt-3"><Banner tone="warn" title={t('This project now asks for something else, and the link still asks for the old.')} action={<Quiet disabled={working} onClick={() => void asSame()}>{t('Ask for the same')}</Quiet>} /></div>
            : <p className="mt-2 text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{[t('Checked with: {{what}}', { what: checkName(project.check, j) }), project.minScore ? t('At least {{min}} out of 100', { min: project.minScore }) : ''].filter(Boolean).join(' · ')}</p>}
          <div className="mt-4"><Field label={t('A note for whoever sends')}><textarea rows={2} maxLength={600} value={said} placeholder={t('For example: IFC4, one file for each floor')} onChange={(e) => setNote(e.target.value)} onBlur={() => void keepNote()} className={`${inputClass} !h-auto py-2 !text-[14px]`} /></Field>{kept && <p role="status" className="mt-1 text-[13px] text-[var(--text-dim)]">✓ {t('Saved')}</p>}</div>
        </section>
      )}

      {(arrived.length > 0 || set?.link) && (
        <section className="mt-8 border-t border-[var(--border)]" data-testid="inbox-list">
          {arrived.length ? <><ul>{arrived.map(item)}</ul>{arrived.some((x) => x.d.by_link) && <p className="mt-3 text-[13px] text-[var(--text-dim)]">{t('Each one writes the name of their company when they send: nobody has checked it.')}</p>}</>
            : <p className="py-5 text-[14px] text-[var(--text-dim)]">{t('Nothing has arrived yet. Send the link to whoever has to hand over a model.')}</p>}
        </section>
      )}

      {ask && ask.is !== 'return' && set && (
        <Dialog title={ask.is === 'new' ? t('Change the link for a new one') : t('Close the link')} onClose={() => setAsk(null)} footer={<><Quiet onClick={() => setAsk(null)}>{t('Cancel')}</Quiet><Primary disabled={working} onClick={() => { const a = ask.is; setAsk(null); void run(() => (a === 'new' ? paidApi.makeProjectLink(set.id) : paidApi.closeProjectLink(set.id))) }}>{ask.is === 'new' ? t('Change the link for a new one') : t('Close the link')}</Primary></>}>
          <p className="text-[14px]">{ask.is === 'new' ? t('The link you shared stops working. Whoever already sent something with it can go on.') : t('Nobody new can come in with it. What arrived stays here.')}</p>
        </Dialog>
      )}
      {ask?.is === 'return' && (
        <Dialog title={`${t('Return it')}: ${ask.d.file_name}`} onClose={() => setAsk(null)} footer={<><Quiet onClick={() => setAsk(null)}>{t('Cancel')}</Quiet><Primary disabled={working || !reason.trim()} onClick={() => { const { d } = ask; setAsk(null); void run(() => paidApi.decide(d.id, 'rejected', reason.trim())) }}>{t('Return it')}</Primary></>}>
          <Field label={t('What has to be fixed')}><textarea autoFocus rows={4} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} className={`${inputClass} !h-auto py-2 !text-[14px]`} /></Field>
          <p className="mt-2 text-[13px] text-[var(--text-dim)]">{t('{{who}} reads this on the page of the link. No e-mail is sent.', { who: ask.d.supplier })}</p>
        </Dialog>
      )}
    </div>
  )
}
