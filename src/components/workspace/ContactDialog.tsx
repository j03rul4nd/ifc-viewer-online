// One way to reach us from anywhere in the workspace: a question, something
// broken, billing, or a data request. A bug report attaches the technical
// context we would otherwise ask for (screen, browser, job id) — shown to the
// user before sending, and removable. Never the model file itself.
// It goes out from their own email (./support-mail): it never says "sent" by itself.

import { useMemo, useState } from 'react'
import type { TicketKind } from './sample-data'
import { Dialog, Field, Primary, Quiet, inputClass } from './ui'
import { useTx } from './i18n'
import { mailHref, mailText, SUPPORT_EMAIL } from './support-mail'

export const KIND_LABEL: Record<TicketKind, string> = {
  question: 'A question', bug: 'Something is not working', billing: 'Billing or invoices', data_request: 'My data (privacy)',
}

const PLACEHOLDER: Record<TicketKind, string> = {
  question: 'What are you trying to do?',
  bug: 'What did you do, what did you expect, and what happened instead?',
  billing: 'Which invoice or charge is it about?',
  data_request: 'What would you like us to do with your data?',
}

export function diagnostics(section: string, ref?: string): Record<string, string> {
  const nav = typeof navigator !== 'undefined' ? navigator : undefined
  return {
    Screen: `/workspace/${section}`,
    ...(ref ? { Related: ref } : {}),
    Browser: nav?.userAgent.match(/(Firefox|Edg|Chrome|Safari)\/[\d.]+/)?.[0] ?? 'unknown',
    Viewport: typeof innerWidth !== 'undefined' ? `${innerWidth}×${innerHeight}` : 'unknown',
    'App version': (import.meta.env.VITE_APP_VERSION as string | undefined) ?? 'dev',
    Time: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC',
  }
}

export default function ContactDialog({ kind: initialKind = 'question', section, refId, onClose }: {
  kind?: TicketKind
  section: string
  refId?: string
  onClose: () => void
}) {
  const tx = useTx()
  const [kind, setKind] = useState<TicketKind>(initialKind)
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [urgent, setUrgent] = useState(false)
  const [attach, setAttach] = useState(true)
  const [written, setWritten] = useState(false)
  const [copied, setCopied] = useState<'yes' | 'no' | null>(null)
  const diag = useMemo(() => diagnostics(section, refId), [section, refId])
  const ok = subject.trim().length > 2 && body.trim().length > 9

  const text = mailText(body, kind === 'bug' ? { ...(urgent ? { Urgent: 'It blocks a delivery due in the next 48 h' } : {}), ...(attach ? diag : {}) } : {})
  const mail = mailHref(subject, text)
  const copy = async (): Promise<void> => { try { await navigator.clipboard.writeText(`${subject.trim()}\n\n${text}`); setCopied('yes') } catch { setCopied('no') } }

  if (written) {
    return (
      <Dialog title={tx("Send it from your email")} onClose={onClose} footer={<><Quiet onClick={() => { setWritten(false); setCopied(null) }}>{tx("Back")}</Quiet><Primary onClick={onClose}>{tx("Done")}</Primary></>}>
        <p className="text-[14px]">{tx("Your email program should have opened with the message written. It reaches us when you send it there.")}</p>
        {mail.cut && <p className="mt-2 text-[14px]">{tx("The message is long and did not fit whole: copy it from here and paste it.")}</p>}
        <p className="mt-4 text-[14px]">{tx("Did nothing open? Copy the message and send it to this address:")}</p>
        <p className="mt-1 text-[14px] font-medium [overflow-wrap:anywhere] select-all">{SUPPORT_EMAIL}</p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Quiet onClick={() => void copy()}>{tx("Copy the message")}</Quiet>
          <span role="status" className="text-[13px] text-[var(--text-dim)]">{copied === 'yes' ? tx("Copied") : copied === 'no' ? tx("This browser did not let us copy it. Select it here:") : ''}</span>
        </div>
        {copied === 'no' && <textarea readOnly aria-label={tx("Details")} className={`${inputClass} mt-2 !h-[140px] py-2`} value={`${subject.trim()}\n\n${text}`} onFocus={(e) => e.currentTarget.select()} />}
      </Dialog>
    )
  }

  return (
    <Dialog title={tx("Contact support")} onClose={onClose} size="lg"
      footer={<><Quiet onClick={onClose}>{tx("Cancel")}</Quiet><Primary disabled={!ok} onClick={() => { window.location.href = mail.href; setWritten(true) }}>{tx("Write the email")}</Primary></>}>
      <div role="radiogroup" aria-label={tx("Topic")} className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {(Object.keys(KIND_LABEL) as TicketKind[]).map((k) => (
          <button key={k} role="radio" aria-checked={kind === k} onClick={() => setKind(k)}
            className={`text-left min-h-[var(--tap,0px)] sm:min-h-0 rounded-[9px] border px-3 py-2.5 text-[12.5px] ${kind === k ? 'border-[var(--accent)] bg-[var(--surface-2)]' : 'border-[var(--border)]'}`}>
            {tx(KIND_LABEL[k])}
          </button>
        ))}
      </div>

      <div className="mt-4 grid gap-3">
        <Field label={tx("Subject")}><input className={inputClass} value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={120} /></Field>
        <Field label={tx("Details")} hint={kind === 'bug' ? tx("Steps to reproduce help most.") : undefined}>
          <textarea className={`${inputClass} !h-[120px] py-2 resize-y`} value={body} placeholder={tx(PLACEHOLDER[kind])} onChange={(e) => setBody(e.target.value)} />
        </Field>
        <p className="text-[12.5px] text-[var(--text-dim)]">{tx("You can add screenshots or a BCF in the email. Don't attach models.")}</p>
        {kind === 'bug' && (
          <>
            <label className="flex items-start gap-2.5 text-[12.5px]">
              <input type="checkbox" checked={urgent} onChange={(e) => setUrgent(e.target.checked)} className="mt-0.5 w-4 h-4 shrink-0 accent-[var(--accent)]" />
              <span>{tx("It blocks a delivery due in the next 48 h")}</span>
            </label>
            <div className="rounded-[10px] bg-[var(--surface-2)] p-3">
              <label className="flex items-center gap-2.5 text-[12.5px]">
                <input type="checkbox" className="w-4 h-4 shrink-0 accent-[var(--accent)]" checked={attach} onChange={(e) => setAttach(e.target.checked)} />
                <span>{tx("Include technical details")}</span>
              </label>
              {attach && (
                <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-[12px] text-[var(--text-dim)] font-mono">
                  {Object.entries(diag).map(([k, v]) => <div key={k} className="contents"><dt className="text-[var(--text-faint)]">{k}</dt><dd className="[overflow-wrap:anywhere]">{v}</dd></div>)}
                </dl>
              )}
            </div>
          </>
        )}
      </div>
    </Dialog>
  )
}
