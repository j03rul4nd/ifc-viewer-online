// ─── Client updates on a real workspace ──────────────────────────────────────
// Write to clients, follow what was sent and keep consent. Everything here is
// the API's; the sample screen (ClientMail) is only for the preview, so a real
// client never receives a sample figure. The server sends: it checks consent
// and the monthly limit again, and adds each person's unsubscribe link.

import { useMemo, useState } from 'react'
import { Banner, DataList, Field, Head, Panel, Primary, Quiet, Skeleton, Tabs, inputClass, useSubTab } from '../../ui'
import { paidApi, type ApiContact, type ApiDelivery, type ApiMail, type PaidErrorCode } from '../../../../lib/cloud/paid-client'
import { usePaidQuery, useRefreshWhile } from '../../../../hooks/usePaidQuery'
import { loadCompanyBrand } from '../../../../lib/brand/company-brand'
import { DEFAULT_ACCENT, isHex } from './editorial/tokens'
import ContactsLive from './ContactsLive'
import { EmailPreview } from './EmailPreview'
import { isWebLink, renderLetter } from './letter'
import { useMx } from './strings'
import type { Mx } from './model'

export const LIVE_TAB_LABELS = ['Write', 'Sent', 'Clients'] as const
const TABS = [{ id: 'write', label: 'Write' }, { id: 'sent', label: 'Sent' }, { id: 'contacts', label: 'Clients' }] as const
type TabId = (typeof TABS)[number]['id']

export const MAIL_STATE_LABELS: Record<ApiMail['status'], string> = {
  awaiting: 'Waits for approval', queued: 'In the queue', sent: 'Sent', delivered: 'Delivered',
  bounced: 'The address does not work', complained: 'Marked as spam', failed: 'Could not be sent', cancelled: 'Cancelled',
}

export function mailError(code: PaidErrorCode | string, mx: Mx): string {
  if (code === 'quota_exceeded') return mx('Your plan has no e-mails left this month.')
  if (code === 'consent_required') return mx('This person has not agreed to receive updates. Record their consent in Clients.')
  if (code === 'unsubscribed') return mx('This person unsubscribed and gets no more updates.')
  if (code === 'plan_required') return mx('Your plan does not include client updates.')
  if (code === 'forbidden' || code === 'not_allowed_for_role') return mx('Your role cannot write to clients. Ask an admin.')
  if (code === 'service_disabled') return mx('Client updates are switched off on the server for now.')
  if (code === 'network') return mx('No connection. Try again: nobody gets it twice.')
  return mx('It did not work ({{error}}). Try again: nobody gets it twice.', { error: code })
}

/** Who can be written to: agreed, and has not left. */
export const reachable = (c: ApiContact) => !!c.consent_at && !c.unsubscribed_at

export default function ClientMailLive() {
  const { mx, lang } = useMx()
  const [tab, setTab] = useSubTab<TabId>('mail', TABS)
  const usage = usePaidQuery(() => paidApi.mailUsage(), null)
  const box = usePaidQuery(() => paidApi.outbox(), { messages: [] as ApiMail[] })
  const contacts = usePaidQuery(() => paidApi.contacts(), { contacts: [] as ApiContact[] })
  const [notice, setNotice] = useState<string | null>(null)
  const waiting = box.data.messages.filter((m) => m.status === 'awaiting').length
  const error = box.error ?? contacts.error
  useRefreshWhile(!!usage.data?.sending && box.data.messages.some((m) => m.status === 'queued'), box.reload)
  const show = (t: TabId) => { setTab(t); if (t === 'write') contacts.reload() }

  return (
    <div>
      <Head title={mx('Client updates')} sub={mx('Write to your clients, see what arrived and keep their consent on record.')} />
      {error && <Banner tone="warn" title={mx('Not connected')}>{mailError(error.code, mx)}</Banner>}
      {usage.data && <p className="mb-4 text-[12.5px] text-[var(--text-dim)] tabular-nums">{mx('{{used}} of {{limit}} e-mails used this month.', { used: usage.data.used, limit: usage.data.limit })}{!usage.data.sending && ` ${mx('Sending is not switched on yet: messages wait in the queue.')}`}</p>}
      {notice && <Banner tone="ok" title={notice} action={<Quiet onClick={() => setNotice(null)}>{mx('Close')}</Quiet>} />}
      <Tabs label={mx('Client updates')} tabs={TABS.map((t) => ({ ...t, label: mx(t.label), count: t.id === 'sent' && waiting ? waiting : undefined }))} value={tab} onChange={show} />
      {tab === 'write' && (contacts.source === 'loading' ? <Skeleton /> : (
        <Write mx={mx} contacts={contacts.data.contacts} toContacts={() => setTab('contacts')}
          onQueued={(n) => { setNotice(mx('E-mails in the queue: {{n}}', { n })); box.reload(); usage.reload(); setTab('sent') }} />
      ))}
      {tab === 'sent' && (box.source === 'loading' ? <Skeleton /> : <Sent mx={mx} lang={lang} rows={box.data.messages} reload={() => { box.reload(); usage.reload() }} />)}
      {tab === 'contacts' && <ContactsLive mx={mx} />}
    </div>
  )
}

// ── Write ─────────────────────────────────────────────────────────────────────

function Write({ mx, contacts, toContacts, onQueued }: { mx: Mx; contacts: ApiContact[]; toContacts: () => void; onQueued: (n: number) => void }) {
  const brand = useMemo(() => loadCompanyBrand(), [])
  // Plans without Reception answer plan_required: the picker simply is not there.
  const deliveries = usePaidQuery(() => paidApi.deliveries({ limit: 20 }), { deliveries: [] as ApiDelivery[] })
  const [to, setTo] = useState<string[]>([])
  const [f, setF] = useState({ company: brand?.name ?? '', replyTo: '', subject: '', headline: '', body: '', buttonLabel: '', buttonHref: '', delivery: '' })
  // One id per message written: sending again after a failure never repeats an e-mail.
  const [draft, setDraft] = useState(() => crypto.randomUUID())
  const [busy, setBusy] = useState(false)
  const [problems, setProblems] = useState<string[]>([])
  const people = contacts.filter(reachable)
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF((x) => ({ ...x, [k]: e.target.value }))
  const picked = deliveries.source === 'live' ? deliveries.data.deliveries.find((d) => d.id === f.delivery) : undefined
  const letter = (lang: string) => ({
    company: f.company.trim(), headline: f.headline.trim() || f.subject.trim(), body: f.body, lang,
    accent: brand?.accent && isHex(brand.accent) ? brand.accent : DEFAULT_ACCENT,
    result: picked ? { file: picked.file_name, score: picked.score ?? null } : undefined,
    button: f.buttonLabel.trim() ? { label: f.buttonLabel, href: f.buttonHref.trim() } : undefined,
  })
  const badLink = !!f.buttonLabel.trim() && !isWebLink(f.buttonHref.trim())
  const ready = to.length > 0 && !!f.company.trim() && !!f.subject.trim() && !!f.body.trim() && !badLink

  const send = async () => {
    setBusy(true); setProblems([])
    const failed: { id: string; text: string }[] = []
    let queued = 0
    for (const c of people.filter((x) => to.includes(x.id))) {
      const { html, text } = renderLetter(letter(c.lang))
      const r = await paidApi.queueMail({
        to: c.email, subject: f.subject.trim(), body: text, html, sender_name: f.company.trim(),
        ...(f.replyTo.trim() ? { reply_to: f.replyTo.trim() } : {}), ...(picked ? { ref_type: 'delivery' as const, ref_id: picked.id } : {}),
      }, `letter:${draft}:${c.id}`)
      if (r.ok) queued++
      else failed.push({ id: c.id, text: `${c.email}: ${mailError(r.error.code, mx)}` })
    }
    setBusy(false)
    if (failed.length) { setProblems(failed.map((x) => x.text)); setTo(failed.map((x) => x.id)); return }
    setDraft(crypto.randomUUID())
    onQueued(queued)
  }

  if (people.length === 0) {
    return (
      <Panel className="p-6">
        <p className="text-[14px] font-medium">{mx('Add your first client')}</p>
        <p className="mt-1 mb-4 text-[13px] text-[var(--text-dim)] max-w-[560px]">{mx('Updates only go to people who agreed to receive them. Add a contact and write down where that consent comes from.')}</p>
        <Primary onClick={toContacts}>{mx('Add a client contact')}</Primary>
      </Panel>
    )
  }
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <Panel className="p-4 min-w-0">
        <fieldset>
          <legend className="text-[12px] text-[var(--text-dim)] mb-1.5">{mx('To')}</legend>
          <div className="max-h-[180px] overflow-auto space-y-1.5">
            {people.map((c) => (
              <label key={c.id} className="flex items-center gap-2 text-[13px]">
                <input type="checkbox" className="w-4 h-4 shrink-0 accent-[var(--accent)]" checked={to.includes(c.id)} onChange={(e) => setTo((t) => (e.target.checked ? [...t, c.id] : t.filter((x) => x !== c.id)))} />
                <span className="min-w-0 truncate">{c.name ?? c.email} <span className="text-[var(--text-faint)]">{c.name ? c.email : ''}</span></span>
              </label>
            ))}
          </div>
          <p className="mt-1.5 text-[12px] text-[var(--text-faint)]">{mx('Each person gets their own e-mail and does not see the others.')}</p>
        </fieldset>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Field label={mx('Your name or company')}><input className={inputClass} maxLength={80} value={f.company} onChange={set('company')} /></Field>
          <Field label={mx('Replies go to')}><input className={inputClass} type="email" value={f.replyTo} onChange={set('replyTo')} /></Field>
          <Field className="sm:col-span-2" label={mx('Subject')}><input className={inputClass} maxLength={200} value={f.subject} onChange={set('subject')} /></Field>
          <Field className="sm:col-span-2" label={mx('Heading (optional)')}><input className={inputClass} maxLength={200} value={f.headline} onChange={set('headline')} /></Field>
          <Field className="sm:col-span-2" label={mx('Message')}><textarea className={`${inputClass} h-auto min-h-[160px] py-2`} maxLength={8000} value={f.body} onChange={set('body')} /></Field>
          {deliveries.source === 'live' && deliveries.data.deliveries.length > 0 && (
            <Field className="sm:col-span-2" label={mx('Add the result of a delivery (optional)')}>
              <select className={inputClass} value={f.delivery} onChange={set('delivery')}>
                <option value="">{mx('None')}</option>
                {deliveries.data.deliveries.map((d) => <option key={d.id} value={d.id}>{d.file_name}{d.score == null ? '' : ` · ${Math.round(d.score)}/100`}</option>)}
              </select>
            </Field>
          )}
          <Field label={mx('Button text (optional)')}><input className={inputClass} maxLength={60} value={f.buttonLabel} onChange={set('buttonLabel')} /></Field>
          <Field label={mx('Button link')}><input className={inputClass} type="url" placeholder="https://" value={f.buttonHref} onChange={set('buttonHref')} aria-invalid={badLink} /></Field>
        </div>
        {badLink && <p className="mt-2 text-[12.5px] text-[var(--danger)]">{mx('Write the full link, starting with https://.')}</p>}
        {problems.length > 0 && <ul role="alert" className="mt-3 space-y-1 text-[12.5px] text-[var(--danger)]">{problems.map((p) => <li key={p} className="[overflow-wrap:anywhere]">{p}</li>)}</ul>}
        <Primary className="mt-4" disabled={!ready || busy} onClick={() => void send()}>{busy ? mx('Sending…') : mx('Send to {{n}}', { n: to.length })}</Primary>
      </Panel>
      <EmailPreview mx={mx} html={(theme) => renderLetter(letter(people.find((c) => to.includes(c.id))?.lang ?? people[0].lang), theme).html} />
    </div>
  )
}

// ── Sent ──────────────────────────────────────────────────────────────────────

function Sent({ mx, lang, rows, reload }: { mx: Mx; lang: string; rows: ApiMail[]; reload: () => void }) {
  const [msg, setMsg] = useState<string | null>(null)
  const when = (iso: string) => new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(iso))
  const act = async (run: ReturnType<typeof paidApi.cancelMail>) => {
    const r = await run
    setMsg(r.ok ? null : r.error.code === 'conflict' ? mx('This message has already left.') : mailError(r.error.code, mx))
    reload()
  }
  if (rows.length === 0) return <Panel className="p-6 text-[13px] text-[var(--text-dim)]">{mx('Nothing sent yet. What you write appears here.')}</Panel>
  return (
    <div>
      {msg && <p role="alert" className="mb-3 text-[12.5px] text-[var(--danger)]">{msg}</p>}
      <DataList rows={rows} rowKey={(m) => m.id} primaryHeader={mx('Message')}
        primary={(m) => <span className="min-w-0"><span className="block text-[13px] font-medium [overflow-wrap:anywhere]">{m.subject}</span><span className="block text-[12px] text-[var(--text-faint)] [overflow-wrap:anywhere]">{m.to} · {when(m.sent_at ?? m.created_at)}{m.created_by === 'automation' ? ` · ${mx('Written by an automation')}` : ''}</span></span>}
        columns={[{ key: 'status', header: mx('Status'), cell: (m) => <span className="text-[12px]" style={{ color: ['bounced', 'complained', 'failed'].includes(m.status) ? 'var(--danger)' : undefined }}>{mx(MAIL_STATE_LABELS[m.status])}</span> }]}
        actions={(m) => (m.status === 'awaiting' || m.status === 'queued' ? (
          <span className="flex gap-2">
            {m.status === 'awaiting' && <Quiet onClick={() => void act(paidApi.approveMail(m.id))}>{mx('Approve and send')}</Quiet>}
            <Quiet onClick={() => void act(paidApi.cancelMail(m.id))}>{mx('Cancel')}</Quiet>
          </span>
        ) : null)} />
    </div>
  )
}
