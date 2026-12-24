// What can be done with it. The proposed one first and in colour; what an action
// needs (a reason, a day, a person) is asked in the place of the buttons, never
// in a window: there are never two "Accept" on the screen, nor a button that
// means something else than a moment ago. What was written stays when it could
// not be saved.

import { forwardRef, useEffect, useId, useImperativeHandle, useMemo, useRef, useState } from 'react'
import { Primary, Quiet, inputClass } from '../../../ui'
import type { ReviewInput } from '../../../../../lib/workspace/decide/review'
import type { ReviewAction, ReviewItem } from '../../../../../lib/workspace/decide/types'
import { localDay, people } from '../../../../../lib/workspace/issues/model'
import { loadPerson, savePerson } from '../../../../../lib/workspace/projects/gate'
import Failed from '../Failed'
import { reasonsOf, samePerson, sameThing, suggestFor } from './act'
import { draftOf, keepDraft } from './place'
import type { Words } from './say'

export interface Answer { why?: string; day?: string; who?: string }
export interface ActionsHandle { /** As if its button had been pressed. */ press(k: number): void; /** True when there was something open to close. */ close(): boolean }
const tall = '!h-[46px] md:!h-[38px]', field = `${inputClass} !h-[46px] md:!h-[36px] !text-[16px] md:!text-[13.5px]`
const chip = 'inline-flex items-center min-h-[44px] md:min-h-[32px] max-w-full px-3 rounded-[8px] border border-[var(--border-control)] text-[13px] text-left text-[var(--text)] hover:bg-[var(--surface-2)] disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]'

export function actionText(a: ReviewAction, w: Words): string {
  switch (a) {
    case 'assign': return w.t('Assign')
    case 'accept': return w.t('Accept')
    case 'later': return w.t('Later')
    case 'close': return w.t('Close it')
    case 'reopen': return w.t('Open it again')
    case 'keep': return w.t('Leave it as it is')
  }
}

const Actions = forwardRef<ActionsHandle, { i: ReviewItem; input: ReviewInput; w: Words; busy: boolean; failed: string; onDo: (a: ReviewAction, x: Answer) => void }>(function Actions({ i, input, w, busy, failed, onDo }, ref) {
  const id = useId(), [draft] = useState(() => (i.actions.includes('accept') ? draftOf(input.delivery.id, i.id) : '')), [form, setForm] = useState<'assign' | 'accept' | 'later' | null>(draft ? 'accept' : null), box = useRef<HTMLDivElement>(null), back = useRef<string | null>(null)
  const suggest = useMemo(() => (i.actions.includes('assign') ? suggestFor(i, input) : null), [i, input]), names = useMemo(() => people(input.issues.filter((x) => x.assignee), loadPerson()), [input.issues])
  const reasons = useMemo(() => reasonsOf(input.decisions, sameThing(i, input), i.was?.by.what === 'accept' ? i.was.by.why : undefined), [input, i])
  const [why, setWhyText] = useState(draft), [who, setWho] = useState(''), [day, setDay] = useState(''), [me, setMe] = useState(loadPerson), [asked] = useState(() => !loadPerson()), first = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (form && form !== 'later') first.current?.focus(); else if (form) box.current?.querySelector<HTMLElement>('button')?.focus()
    // Closed: the focus goes back to the button that opened it.
    else if (back.current) { box.current?.querySelector<HTMLElement>(`[data-action="${back.current}"] button`)?.focus(); back.current = null }
  }, [form])

  const setWhy = (x: string): void => { setWhyText(x); keepDraft(input.delivery.id, i.id, x) }
  const sign = (): boolean => { if (!me.trim()) { document.getElementById(`${id}me`)?.focus(); return false } savePerson(me); return true }
  const press = (a: ReviewAction): void => {
    if (busy) return
    if (a === 'assign' && suggest && a === i.actions[0] && !asked) { onDo('assign', { who: suggest.who }); return }
    if (a === 'assign') { setWho((x) => x || suggest?.who || ''); setDay('') }
    if (a === 'later') setDay('')
    if (a === 'assign' || a === 'accept' || a === 'later') { setForm(a); return }
    if (asked && !me.trim()) savePerson('')
    onDo(a, {})
  }
  const shut = (): void => { back.current = form; setForm(null) }
  useImperativeHandle(ref, () => ({ press: (k) => { const a = i.actions[k]; if (a) press(a) }, close: () => { if (!form) return false; shut(); return true } }))

  const go = (a: 'assign' | 'accept' | 'later', x: Answer): void => { if (busy || !sign()) return; onDo(a, x) }
  const send = (e: React.FormEvent): void => { e.preventDefault(); if (form === 'accept' && why.trim()) go('accept', { why }); else if (form === 'assign' && who.trim()) go('assign', { who, ...(day ? { day } : {}) }); else if (form === 'later' && day) go('later', { day }) }
  const person = asked && <label className="block"><span className="block mb-1 text-[12.5px] text-[var(--text-dim)]">{w.t('Your name, to sign it')}</span><input id={`${id}me`} className={field} value={me} maxLength={120} autoComplete="name" onChange={(e) => setMe(e.target.value)} /></label>
  const main = i.actions[0], quick = main === 'assign' && suggest && !asked

  const because = suggest && (suggest.why === 'same-rule' ? w.t('{{who}} had the same the last time.', { who: suggest.who }) : w.t('{{who}} has the most of this discipline.', { who: suggest.who }))
  const cancel = <Quiet disabled={busy} onClick={shut} className={`${tall} flex-1 md:flex-none !text-[14px]`}>{w.t('Cancel')}</Quiet>, sure = `${tall} flex-[2] md:flex-none !text-[14px]`

  return (
    <div data-testid="review-actions" ref={box}>
      {!form && (
        <div className="flex flex-wrap gap-2">
          {i.actions.map((a, k) => {
            const Button = k ? Quiet : Primary, look = k ? '!text-[var(--text)] !border-[var(--border-control)]' : 'max-w-full [&]:whitespace-normal [overflow-wrap:anywhere]'
            return <span key={a} data-action={a} className="contents"><Button onClick={() => press(a)} disabled={busy} className={`${tall} flex-1 min-w-fit md:flex-none !text-[14px] [word-break:keep-all] ${look}`}>{a === 'assign' && quick ? w.t('Assign to {{who}}', { who: suggest.who }) : actionText(a, w)}</Button></span>
          })}
        </div>
      )}
      {quick && !form && <p className="mt-1 flex flex-wrap items-center gap-x-3 text-[12.5px] text-[var(--text-dim)]">{because}<button type="button" disabled={busy} onClick={() => { setWho(''); setForm('assign') }} className="min-h-[44px] md:min-h-[28px] text-[13px] text-[var(--accent-text)] hover:underline rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]">{w.t('Somebody else')}</button></p>}
        {form && (
          <form onSubmit={send} className="space-y-3" data-testid={`form-${form}`}>
            {form === 'accept' && <>
              <label className="block"><span className="block mb-1 text-[12.5px] text-[var(--text-dim)]">{w.t('Why it is fine as it is')}</span><input ref={first} className={field} value={why} maxLength={500} onChange={(e) => setWhy(e.target.value)} /></label>
              {reasons.length > 0 && <ul aria-label={w.t('Reasons given before')} className="flex flex-wrap gap-2">{reasons.map((x) => <li key={x} className="max-w-full"><button type="button" disabled={busy} className={chip} onClick={() => { setWhy(x); go('accept', { why: x }) }}><span className="[overflow-wrap:anywhere] py-1">{x}</span></button></li>)}</ul>}
              {person}<div className="flex gap-2"><Primary type="submit" disabled={busy || !why.trim()} className={sure}>{w.t('Accept')}</Primary>{cancel}</div>
            </>}
            {form === 'assign' && <>
              <div className="grid gap-3 sm:grid-cols-[1.4fr_1fr]">
                <label className="block min-w-0"><span className="block mb-1 text-[12.5px] text-[var(--text-dim)]">{w.t('Who takes it')}</span><input ref={first} className={field} list={`${id}p`} value={who} maxLength={120} onChange={(e) => setWho(e.target.value)} /><datalist id={`${id}p`}>{names.map((n) => <option key={n} value={n} />)}</datalist></label>
                <label className="block min-w-0"><span className="block mb-1 text-[12.5px] text-[var(--text-dim)]">{w.t('For when (optional)')}</span><input type="date" className={field} min={localDay()} value={day} onChange={(e) => setDay(e.target.value)} /></label>
              </div>
              {because && samePerson(suggest!.who, who) && <p className="text-[12.5px] text-[var(--text-dim)]">{because}</p>}
              {person}<div className="flex gap-2"><Primary type="submit" disabled={busy || !who.trim()} className={sure}>{w.t('Assign')}</Primary>{cancel}</div>
            </>}
            {form === 'later' && <>
              {person}
              <button type="button" disabled={busy} className={chip} onClick={() => go('later', {})}>{w.t('When the next version comes')}</button>
              <div className="flex flex-wrap items-end gap-2"><label className="block min-w-[150px] flex-1 md:flex-none md:w-[190px]"><span className="block mb-1 text-[12.5px] text-[var(--text-dim)]">{w.t('Or on a day')}</span><input type="date" className={field} min={localDay(new Date(Date.now() + 864e5))} value={day} onChange={(e) => setDay(e.target.value)} /></label><Quiet type="submit" disabled={busy || !day} className={`${tall} !text-[var(--text)] !border-[var(--border-control)]`}>{w.t('Leave it for that day')}</Quiet></div>
              {cancel}
            </>}
          </form>
        )}
      {failed && <Failed className="mt-3 text-[13.5px]">{failed}</Failed>}
    </div>
  )
})
export default Actions
