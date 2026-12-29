// What can be done with it: three places that never change, 1, 2 and 3. Which
// one is proposed does change, and it is the one in colour. What an action needs
// (a reason, a day, a person) is asked in the place of the buttons, never in a
// window: there are never two "Accept" on the screen, nor a button that means
// something else than a moment ago. What was written stays when it could not be
// saved. The same for one decision and for several at once.

import { Suspense, forwardRef, useEffect, useId, useImperativeHandle, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Primary, Quiet, fmtInt, inputClass } from '../../../ui'
import type { ReviewAction } from '../../../../../lib/workspace/decide/types'
import { localDay } from '../../../../../lib/workspace/issues/model'
import { loadPerson, savePerson } from '../../../../../lib/workspace/projects/gate'
import Failed from '../Failed'
import { samePerson } from './act'
import type { Words } from './say'
import WhoField from './WhoField'
import { page } from '../../../page'

const UsualLine = page(() => import('../../all-work/UsualLine'))

export interface Answer { why?: string; day?: string; who?: string }
export interface ActionsHandle { /** Its key was pressed: 0, 1 or 2. A form opens; nothing that needs an answer is done without one. */ press(k: number): void; /** True when there was something open to close. */ close(): boolean; open(): boolean }
export interface Asking {
  /** Its three places, and which of them can be used now. */
  slots: readonly ReviewAction[]; can: readonly ReviewAction[]; propose: ReviewAction
  suggest: { who: string; because: string } | null; names: readonly string[]; reasons: readonly string[]
  /** How many at once: it is said in every button that does it. */
  count?: number
}
/** For when what is given is wanted: said once, it stays for the next ones until it is changed. Of this tab only, and never a day that has gone. */
const DUE = 'ifc-review-due'
const dueKept = (): string => { try { const d = sessionStorage.getItem(DUE) ?? ''; return d >= localDay() ? d : '' } catch { return '' } }
const keepDue = (d: string): void => { try { if (d) sessionStorage.setItem(DUE, d); else sessionStorage.removeItem(DUE) } catch { /* it is asked again */ } }
const tall = '!h-[46px] md:!h-[38px] [@media(max-height:520px)]:!h-[40px]', field = `${inputClass} !h-[46px] md:!h-[36px] [@media(max-height:520px)]:!h-[40px] !text-[16px] md:!text-[13.5px]`, ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]'
const chip = `inline-flex items-center min-h-[44px] md:min-h-[32px] max-w-full px-3 rounded-[8px] border border-[var(--border-control)] text-[13px] text-left text-[var(--text)] hover:bg-[var(--surface-2)] disabled:opacity-50 ${ring}`

/** `can`: what can be done with this one. One that can be opened again is closed. */
export function actionText(a: ReviewAction, w: Words, can: readonly ReviewAction[] = []): string {
  switch (a) {
    case 'assign': return w.t('Assign')
    case 'accept': return w.t('It is fine like this')
    case 'later': return w.t('Later')
    case 'close': return w.t('Close the issue')
    case 'reopen': return w.t('Open it again')
    case 'keep': return can.includes('reopen') ? w.t('Leave it closed') : w.t('Leave it open')
  }
}

const Actions = forwardRef<ActionsHandle, { ask: Asking; w: Words; busy: boolean; failed: string; /** Whose days are the usual ones. */ projectId?: string; /** A reason that was left half written. */ draft?: string; onDraft?: (why: string) => void; onDo: (a: ReviewAction, x: Answer) => void; /** Beside "Somebody else": what was just done. */ children?: ReactNode }>(function Actions({ ask, w, busy, failed, projectId, draft = '', onDraft, onDo, children }, ref) {
  const { slots, can, suggest, names, reasons, count } = ask, id = useId(), box = useRef<HTMLDivElement>(null), first = useRef<HTMLInputElement>(null), back = useRef<string | null>(null)
  const [form, setForm] = useState<'assign' | 'accept' | 'later' | null>(draft && can.includes('accept') ? 'accept' : null)
  const [why, setWhyText] = useState(draft), [who, setWho] = useState(''), [day, setDay] = useState(''), [me, setMe] = useState(loadPerson), [asked] = useState(() => !loadPerson()), [due, setDueText] = useState(dueKept), setDue = (d: string): void => { setDueText(d); keepDue(d) }, /** Pressed without a name: it is said, or the button looks broken. */ [noName, setNoName] = useState(false)
  // Before the next key comes: what is typed after the 1 is already the name.
  useLayoutEffect(() => {
    if (form && form !== 'later') { first.current?.focus(); first.current?.select() } else if (form) box.current?.querySelector<HTMLElement>('form button')?.focus()
  }, [form])
  // Closed: the focus goes back to the button that opened it.
  useEffect(() => { if (!form && back.current) { box.current?.querySelector<HTMLElement>(`[data-action="${back.current}"] button`)?.focus(); back.current = null } }, [form])

  const setWhy = (x: string): void => { setWhyText(x); onDraft?.(x) }
  const sign = (): boolean => { if (!me.trim()) { setNoName(true); document.getElementById(`${id}me`)?.focus(); return false } savePerson(me); return true }
  const open = (a: ReviewAction, name = suggest?.who ?? ''): void => {
    if (busy || !can.includes(a)) return
    setDay(a === 'assign' ? due : '')
    if (a === 'assign') setWho(name)
    if (a === 'assign' || a === 'accept' || a === 'later') { setForm(a); return }
    if (asked && !me.trim()) savePerson('')
    onDo(a, {})
  }
  // With its name on the button, one click is enough; its key opens the form with that name, and Enter ends it.
  const quick = !!suggest && !asked && count === undefined && can.includes('assign')
  const shut = (): void => { back.current = form; setForm(null) }
  useImperativeHandle(ref, () => ({ press: (k) => { if (!form && slots[k]) open(slots[k]) }, close: () => { if (!form) return false; shut(); return true }, open: () => !!form }))

  const go = (a: 'assign' | 'accept' | 'later', x: Answer): void => { if (busy || !sign()) return; onDo(a, x) }
  const send = (e: FormEvent): void => { e.preventDefault(); if (form === 'accept' && why.trim()) go('accept', { why }); else if (form === 'assign' && who.trim()) { setDue(day); go('assign', { who, ...(day ? { day } : {}) }) } else if (form === 'later' && day) go('later', { day }) }
  const many = (text: string): string => (count === undefined ? text : `${text} (${fmtInt(count)})`)
  const person = asked && <label className="block"><span className="block mb-1 text-[12.5px] text-[var(--text-dim)]">{w.t('Your name, to sign it')}</span><input id={`${id}me`} className={field} value={me} maxLength={120} autoComplete="name" aria-invalid={noName || undefined} aria-describedby={noName ? `${id}no` : undefined} onChange={(e) => { setMe(e.target.value); setNoName(false) }} />{noName && <span id={`${id}no`} role="alert" className="block mt-1 text-[12.5px] text-[var(--danger)]">{w.t('Write your name here: it says who decided it.')}</span>}</label>
  const cancel = <Quiet disabled={busy} onClick={shut} className={`${tall} flex-1 md:flex-none !text-[14px]`}>{w.t('Cancel')}</Quiet>, sure = `${tall} flex-[2] md:flex-none !text-[14px]`

  return (
    <div data-testid="review-actions" ref={box}>
      {!form ? (
        <>
          <div className="flex gap-2">
            {slots.map((a) => {
              const main = a === ask.propose, Button = main ? Primary : Quiet, look = main ? '' : '!text-[var(--text)] !border-[var(--border-control)]'
              return <span key={a} data-action={a} data-proposed={main || undefined} className="contents"><Button onClick={() => (a === 'assign' && quick ? onDo('assign', { who: suggest.who, ...(due ? { day: due } : {}) }) : open(a))} disabled={busy || !can.includes(a)} className={`${tall} !px-2.5 md:!px-3.5 md:flex-none !text-[14px] !whitespace-normal !leading-[1.15] ${a === 'assign' && quick ? 'flex-[2] min-w-0' : 'flex-1 min-w-min'} ${look}`}><span className="line-clamp-2 [overflow-wrap:anywhere]">{a === 'assign' && quick ? w.t('Assign to {{who}}', { who: suggest.who }) : many(actionText(a, w, can))}</span></Button></span>
            })}
          </div>
          {quick && <p className="mt-1.5 hidden md:block text-[12.5px] leading-relaxed text-[var(--text-dim)]">{suggest.because}</p>}
        </>
      ) : (
        <form onSubmit={send} className="space-y-3" data-testid={`form-${form}`}>
          {form === 'accept' && <>
            <label className="block"><span className="block mb-1 text-[12.5px] text-[var(--text-dim)]">{count === undefined ? w.t('Why it is fine as it is') : w.t('Why they are fine as they are')}</span><input ref={first} className={field} value={why} maxLength={500} onChange={(e) => setWhy(e.target.value)} /></label>
            {reasons.length > 0 && <ul aria-label={w.t('Reasons given before')} className="flex flex-wrap gap-2">{reasons.map((x) => <li key={x} className="max-w-full"><button type="button" disabled={busy} className={chip} onClick={() => { setWhy(x); go('accept', { why: x }) }}><span className="[overflow-wrap:anywhere] py-1">{x}</span></button></li>)}</ul>}
            {person}<div className="flex gap-2"><Primary type="submit" disabled={busy || !why.trim()} className={sure}>{many(w.t('It is fine like this'))}</Primary>{cancel}</div>
          </>}
          {form === 'assign' && <>
            <div className="grid gap-3 sm:grid-cols-[1.4fr_1fr]">
              <WhoField label={w.t('Who takes it')} list={w.t('People already in your work')} value={who} names={names} disabled={busy} className={field} input={first} onChange={setWho} onPick={() => box.current?.querySelector<HTMLElement>('button[type=submit]')?.focus()} />
              <label className="block min-w-0"><span className="block mb-1 text-[12.5px] text-[var(--text-dim)]">{w.t('For when (optional)')}</span><input type="date" className={field} min={localDay()} value={day} onChange={(e) => setDay(e.target.value)} /></label>
            </div>
            {projectId && <Suspense fallback={null}><UsualLine like={{ projectId }} day={day} me={me} onDay={setDay} /></Suspense>}
            {suggest?.because && samePerson(suggest.who, who) && <p className="text-[12.5px] text-[var(--text-dim)]">{suggest.because}</p>}
            {person}<div className="flex gap-2"><Primary type="submit" disabled={busy || !who.trim()} className={sure}>{many(w.t('Assign'))}</Primary>{cancel}</div>
          </>}
          {form === 'later' && <>
            {person}
            <button type="button" disabled={busy} className={chip} onClick={() => go('later', {})}>{many(w.t('When the next version comes'))}</button>
            <div className="flex flex-wrap items-end gap-2"><label className="block min-w-[150px] flex-1 md:flex-none md:w-[190px]"><span className="block mb-1 text-[12.5px] text-[var(--text-dim)]">{w.t('Or on a day')}</span><input type="date" className={field} min={localDay(new Date(Date.now() + 864e5))} value={day} onChange={(e) => setDay(e.target.value)} /></label><Quiet type="submit" disabled={busy || !day} className={`${tall} !text-[var(--text)] !border-[var(--border-control)]`}>{many(w.t('Leave it for that day'))}</Quiet>{cancel}</div>
          </>}
        </form>
      )}
      <div className="flex flex-wrap items-center justify-between md:justify-start gap-x-4">
        {quick && !form && <button type="button" disabled={busy} onClick={() => open('assign', '')} className={`min-h-[44px] min-w-[44px] md:min-h-[28px] text-[13px] text-[var(--accent-text)] hover:underline rounded-[6px] ${ring}`}>{w.t('Somebody else')}</button>}
        {quick && !form && <label className="inline-flex items-center gap-2 min-h-[44px] md:min-h-[32px] text-[13px] text-[var(--text-dim)]">{w.t('For when')}<input type="date" data-testid="quick-due" min={localDay()} value={due} onChange={(e) => setDue(e.target.value)} className={`h-[36px] md:h-[28px] px-2 rounded-[6px] border border-[var(--border-control)] bg-transparent text-[16px] md:text-[13px] text-[var(--text)] ${ring}`} /></label>}
        {children}
      </div>
      {failed && <Failed className="mt-3 text-[13.5px]">{failed}</Failed>}
    </div>
  )
})
export default Actions
