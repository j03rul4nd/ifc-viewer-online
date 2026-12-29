// The three questions of a free trial, and what the workspace says about it: a
// line on top, or one page in front when a week went by without an answer.
// The server decides what may be done; here it is only said (cloudAccountStore.company).

import { useState, type ReactNode } from 'react'
import { useCloudAccountStore } from '../../../stores/cloudAccountStore'
import { paidApi, type TrialAnswers } from '../../../lib/cloud/paid-client'
import { fmtEur } from '../../../lib/pricing/checkout'
import { PRICES } from '../../../lib/pricing/plans'
import { pricingPath } from '../../../lib/pricing/pricing-paths'
import { Banner, Dialog, Field, inputClass, Primary, Quiet } from '../ui'
import { useT3 } from './strings'

const LOOK = 'ifc:trial-look', LAST_DAYS = 14
const day = (iso: string, lang: string): string => new Date(iso).toLocaleDateString(lang, { day: 'numeric', month: 'long' })

export function Questions({ onDone, id }: { onDone: () => void; id: string }) {
  const { t, lang } = useT3(), [a, setA] = useState<{ used_for: string; missing: string; would_pay: TrialAnswers['would_pay'] | null; quote: string; quote_by: string }>({ used_for: '', missing: '', would_pay: null, quote: '', quote_by: '' })
  const [busy, setBusy] = useState(false), [wrong, setWrong] = useState('')
  const box = `${inputClass} !h-auto min-h-[76px] py-2 !text-[15px] resize-y`, set = (p: Partial<typeof a>): void => setA((x) => ({ ...x, ...p }))
  const send = async (): Promise<void> => {
    if (busy) return
    if (!a.used_for.trim() || !a.missing.trim() || !a.would_pay) { setWrong(t('Answer the three, even with one word.')); return }
    if (a.quote.trim() && !a.quote_by.trim()) { setWrong(t('Say how to sign your sentence, or leave it empty.')); return }
    setBusy(true); setWrong('')
    const r = await paidApi.answerTrial({ used_for: a.used_for.trim(), missing: a.missing.trim(), would_pay: a.would_pay, ...(a.quote.trim() ? { quote: a.quote.trim(), quote_by: a.quote_by.trim() } : {}) })
    setBusy(false)
    if (!r.ok) { setWrong(t('It could not be sent. What you wrote is still here: try again in a minute.')); return }
    // Paused or not, an answer opens everything again: the server says so in its reply.
    useCloudAccountStore.setState({ company: { readUntil: null, trial: r.value.trial } })
    onDone()
  }
  const pay: [TrialAnswers['would_pay'], string][] = [['yes', t('Yes')], ['not_yet', t('Not yet')], ['no', t('No')]]
  return (
    <form id={id} className="space-y-5" onSubmit={(e) => { e.preventDefault(); void send() }}>
      <Field label={t('What have you used it for?')}><textarea autoFocus maxLength={2000} rows={3} className={box} value={a.used_for} onChange={(e) => set({ used_for: e.target.value })} placeholder={t('For example: to check the structure before each meeting')} /></Field>
      <Field label={t('What got in your way, or was missing?')}><textarea maxLength={2000} rows={3} className={box} value={a.missing} onChange={(e) => set({ missing: e.target.value })} /></Field>
      <fieldset><legend className="text-[12px] text-[var(--text-dim)]">{t('If the trial ended today, would you pay {{price}} a month for your whole company?', { price: fmtEur(PRICES.project.monthly, lang) })}</legend>
        <div className="mt-2 flex flex-wrap gap-2">{pay.map(([v, label]) => <label key={v} className={`inline-flex items-center gap-2 h-[44px] px-4 rounded-[8px] border text-[14px] cursor-pointer ${a.would_pay === v ? 'border-[var(--accent)] bg-[var(--surface)]' : 'border-[var(--border)]'}`}>
          <input type="radio" name={`${id}-pay`} checked={a.would_pay === v} onChange={() => set({ would_pay: v })} className="accent-[var(--accent)]" />{label}</label>)}</div>
      </fieldset>
      <details className="text-[14px]"><summary className="cursor-pointer min-h-[32px] text-[var(--text-dim)]">{t('May we quote you? Only if you want to')}</summary>
        <p className="mt-1 text-[13px] text-[var(--text-dim)] max-w-[56ch]">{t('We would put it on our page, saying that you tried it for free. Good or bad, it changes nothing in your trial.')}</p>
        <div className="mt-3 space-y-3"><Field label={t('Your sentence')}><textarea maxLength={600} rows={2} className={box} value={a.quote} onChange={(e) => set({ quote: e.target.value })} /></Field>
          <Field label={t('How to sign it: name and company')}><input maxLength={160} className={`${inputClass} !h-[44px]`} value={a.quote_by} onChange={(e) => set({ quote_by: e.target.value })} /></Field></div>
      </details>
      {wrong && <p role="alert" className="text-[14px] text-[var(--danger)]">{wrong}</p>}
      <Primary type="submit" className="!h-[44px] !px-6" disabled={busy}>{t('Send')}</Primary>
    </form>
  )
}

/** In front of the workspace while the questions of a trial are overdue. Looking and downloading is one press away. */
export function Paused({ children, onNavigateHome }: { children: ReactNode; onNavigateHome: () => void }) {
  const { t, lang } = useT3(), c = useCloudAccountStore((s) => s.company)
  const [look, setLook] = useState(() => { try { return sessionStorage.getItem(LOOK) === '1' } catch { return false } })
  if (look || c?.trial?.state !== 'paused') return <>{children}</>
  return (
    <div className="min-h-[100dvh] bg-[var(--bg)] text-[var(--text)]" data-testid="trial-paused">
      <header className="flex items-center h-[48px] px-4 sm:px-6 border-b border-[var(--border)]"><button type="button" onClick={onNavigateHome} className="min-h-[44px] text-[13.5px] font-semibold">IFC Viewer Online</button></header>
      <main className="max-w-[560px] mx-auto px-4 sm:px-6 py-10 sm:py-14">
        <h1 className="text-[26px] sm:text-[32px] leading-tight font-semibold tracking-[-0.02em] text-balance">{t('Three short questions and you carry on')}</h1>
        <p className="mt-3 mb-7 text-[15.5px] leading-relaxed text-[var(--text-dim)] max-w-[56ch]">{t('They have been waiting since {{date}}. When somebody in your company answers, everything opens again. Nothing has been lost.', { date: day(c.trial.asksAt, lang) })}</p>
        <Questions id="trial-paused-form" onDone={() => {}} />
        <Quiet className="mt-4 !h-[44px]" onClick={() => { try { sessionStorage.setItem(LOOK, '1') } catch { /* only this time */ } setLook(true) }}>{t('Only look and download')}</Quiet>
      </main>
    </div>
  )
}

/** One line on top of the workspace, only when there is something to do or a date to know. */
export function TrialBar() {
  const { t, lang } = useT3(), c = useCloudAccountStore((s) => s.company), [open, setOpen] = useState(false), [thanks, setThanks] = useState(false)
  if (!c) return null
  const { trial, readUntil } = c, asks = trial?.state === 'asked' || trial?.state === 'paused'
  const left = trial ? (Date.parse(trial.endsAt) - Date.now()) / 86_400_000 : Infinity
  const plan = <Quiet onClick={() => window.location.assign(pricingPath(lang.slice(0, 2)))}>{t('See the plan')}</Quiet>, answer = <Primary onClick={() => setOpen(true)}>{t('Answer')}</Primary>
  return (
    <>
      {thanks && <Banner tone="ok" title={t('Thank you. We read every answer.')} />}
      {trial?.state === 'asked' && <Banner tone="info" title={t('Three short questions about your trial, before {{date}}', { date: day(trial.dueAt, lang) })} action={answer} />}
      {trial?.state === 'paused' && <Banner tone="warn" title={t('You can look and download. To carry on, answer three questions.')} action={answer} />}
      {readUntil && !asks && <Banner tone="warn" title={trial ? t('Your trial has ended') : t('Your plan has ended')} action={plan}>{t('You can look at everything and download it until {{date}}.', { date: day(readUntil, lang) })}</Banner>}
      {trial?.state === 'running' && left <= LAST_DAYS && <Banner tone="info" title={t('Your trial ends on {{date}}', { date: day(trial.endsAt, lang) })} action={plan}>{t('Nothing will be charged.')}</Banner>}
      {open && <Dialog title={t('Three short questions')} onClose={() => setOpen(false)}><Questions id="trial-form" onDone={() => { setOpen(false); setThanks(true) }} /></Dialog>}
    </>
  )
}
