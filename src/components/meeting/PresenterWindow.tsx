// ─── Presenter window ────────────────────────────────────────────────────────
// A second window with what only the presenter should see: notes, the next
// stop, the clock and the actions so far. Share or project the main window and
// keep this one on the laptop.
//
// It is a portal into a same-origin popup, not a second app: same stores, no
// sync protocol, nothing to reconnect, and it closes with the player.

import React, { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import * as Icons from '../Icons'
import MeetingItemForm, { type ItemDraft } from './MeetingItemForm'
import type { MeetingItem } from '../../lib/meeting/meeting'
import type { TourStep } from '../../types'

const LS_PLAN = 'ifc-meeting-minutes:v1'

/** mm:ss, or h:mm:ss past the hour. */
export function clock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  const p = (n: number): string => String(n).padStart(2, '0')
  const h = Math.floor(s / 3600)
  return h ? `${h}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}` : `${p(Math.floor(s / 60))}:${p(s % 60)}`
}

function readPlan(): number {
  try { const n = Number(localStorage.getItem(LS_PLAN)); return n >= 5 && n <= 480 ? n : 45 } catch { return 45 }
}

/** The popup starts empty: give it the app's styles and theme. */
function dress(target: Document, title: string): void {
  target.title = title
  for (const node of document.querySelectorAll('link[rel="stylesheet"], style')) target.head.appendChild(target.importNode(node, true))
  const src = document.documentElement
  for (const { name, value } of Array.from(src.attributes)) target.documentElement.setAttribute(name, value)
  target.body.className = document.body.className
  target.body.style.cssText = 'margin:0;overflow:auto;height:100vh;background:var(--bg-surface);color:var(--text)'
}

// Closing waits a tick: StrictMode unmounts and mounts again at once, and by
// then `window.open` with the same name would hand back the dying window.
let closing: ReturnType<typeof setTimeout> | undefined

export interface PresenterWindowProps {
  steps: TourStep[]
  stepIndex: number
  titleOf: (step: TourStep, index: number) => string
  items: MeetingItem[]
  owners: string[]
  blank: boolean
  onGo: (index: number) => void
  onBlank: () => void
  onSaveItem: (draft: ItemDraft) => void
  onKey: (e: KeyboardEvent) => void
  /** Closed by the user, or never opened because the browser blocked it. */
  onClose: (blocked: boolean) => void
}

export default function PresenterWindow(props: PresenterWindowProps) {
  const { t } = useTranslation('meeting')
  const [root, setRoot] = useState<HTMLElement | null>(null)
  const live = useRef(props)
  live.current = props

  useEffect(() => {
    clearTimeout(closing)
    const win = window.open('', 'ifc-presenter', 'popup,width=560,height=760')
    if (!win) { live.current.onClose(true); return }
    win.document.head.replaceChildren()
    win.document.body.replaceChildren()
    dress(win.document, t('presenter.title'))
    const el = win.document.createElement('div')
    win.document.body.appendChild(el)
    const onKey = (e: KeyboardEvent): void => live.current.onKey(e)
    win.document.addEventListener('keydown', onKey)
    setRoot(el)
    // `pagehide` of an about:blank popup is not fired everywhere on close.
    const poll = window.setInterval(() => { if (win.closed) live.current.onClose(false) }, 500)
    const closeWithUs = (): void => win.close()
    window.addEventListener('pagehide', closeWithUs)
    return () => {
      window.clearInterval(poll)
      window.removeEventListener('pagehide', closeWithUs)
      win.document?.removeEventListener('keydown', onKey)
      closing = setTimeout(() => win.close(), 0)
    }
  // One window for the life of this component.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return root ? createPortal(<PresenterView {...props} />, root) : null
}

export function PresenterView({ steps, stepIndex, titleOf, items, owners, blank, onGo, onBlank, onSaveItem }: Omit<PresenterWindowProps, 'onKey' | 'onClose'>) {
  const { t } = useTranslation('meeting')
  const step = steps[stepIndex]
  const next = steps[stepIndex + 1]

  const [now, setNow] = useState(() => Date.now())
  const [start, setStart] = useState(now)
  const stopStart = useRef({ index: stepIndex, at: now })
  if (stopStart.current.index !== stepIndex) stopStart.current = { index: stepIndex, at: Date.now() }
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 500)
    return () => window.clearInterval(id)
  }, [])

  const [plan, setPlan] = useState(readPlan)
  const changePlan = (n: number): void => {
    const v = Math.min(480, Math.max(5, Math.round(n) || 5))
    setPlan(v)
    try { localStorage.setItem(LS_PLAN, String(v)) } catch { /* private mode */ }
  }
  const elapsed = now - start
  const left = plan * 60_000 - elapsed
  // What remains, shared between the stops still to come (this one included).
  const perStop = Math.max(0, left) / Math.max(1, steps.length - stepIndex)
  const [big, setBig] = useState(false)

  const btn = 'h-10 px-4 rounded-lg border border-[var(--border-strong)] text-[13px] font-medium text-[var(--text)] hover:bg-[var(--surface-2)] disabled:opacity-30'
  const label = 'text-[11px] font-semibold uppercase tracking-wider text-[var(--text-faint)]'

  return (
    <div className="flex flex-col gap-4 p-4 min-h-screen" data-testid="presenter-view">
      <div className="flex items-end gap-5 flex-wrap">
        <div>
          <div className={label}>{t('presenter.elapsed')}</div>
          <div className="text-[30px] leading-tight font-semibold tabular-nums">{clock(elapsed)}</div>
        </div>
        <div>
          <div className={label}>{left >= 0 ? t('presenter.left') : t('presenter.over')}</div>
          <div className="text-[30px] leading-tight font-semibold tabular-nums" style={left < 0 ? { color: 'var(--danger)' } : undefined}>{clock(Math.abs(left))}</div>
        </div>
        <div>
          <div className={label}>{t('presenter.thisStop')}</div>
          <div className="text-[18px] leading-tight tabular-nums text-[var(--text-dim)] pb-1">{clock(now - stopStart.current.at)} / {clock(perStop)}</div>
        </div>
        <div className="flex-1" />
        <label className="flex items-center gap-1.5 text-[12px] text-[var(--text-dim)]">
          {t('presenter.planned')}
          <input type="number" min={5} max={480} step={5} defaultValue={plan} onBlur={(e) => changePlan(Number(e.target.value))}
            onKeyDown={(e) => { if (e.key === 'Enter') changePlan(Number(e.currentTarget.value)) }}
            className="w-16 h-8 px-2 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text)]" />
        </label>
        <button className="h-8 px-2.5 rounded-lg text-[12px] text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)]" onClick={() => { const at = Date.now(); setStart(at); setNow(at); stopStart.current.at = at }}>
          {t('presenter.restart')}
        </button>
      </div>

      <div>
        <div className={label}>{stepIndex + 1} / {steps.length}</div>
        <h1 className="m-0 mt-0.5 text-[20px] leading-snug font-semibold break-words">{step ? titleOf(step, stepIndex) : ''}</h1>
        {step?.body && <p className="m-0 mt-1 text-[13px] leading-relaxed text-[var(--text-dim)] whitespace-pre-wrap break-words">{step.body}</p>}
      </div>

      <div className="flex-1 min-h-[120px] rounded-xl border border-[var(--border)] p-3">
        <div className="flex items-center">
          <span className={label}>{t('presenter.notes')}</span>
          <div className="flex-1" />
          <button onClick={() => setBig((v) => !v)} aria-pressed={big} title={t('presenter.bigger')} aria-label={t('presenter.bigger')} className="w-8 h-8 rounded-lg text-[var(--text-dim)] hover:bg-[var(--surface-2)] text-[15px] font-semibold">A</button>
        </div>
        <p className={`m-0 whitespace-pre-wrap break-words ${big ? 'text-[24px] leading-normal' : 'text-[16px] leading-relaxed'} ${step?.notes ? 'text-[var(--text)]' : 'text-[var(--text-faint)]'}`}>
          {step?.notes || t('presenter.noNotes')}
        </p>
      </div>

      <div className="flex items-center gap-2">
        <button className={btn} disabled={stepIndex === 0} onClick={() => onGo(stepIndex - 1)}>{t('presenter.prev')}</button>
        <button className={`${btn} !bg-[var(--accent)] !text-[var(--accent-contrast)] !border-transparent flex-1 truncate`} disabled={!next} onClick={() => onGo(stepIndex + 1)}>
          {next ? t('presenter.next', { title: titleOf(next, stepIndex + 1) }) : t('presenter.lastStop')}
        </button>
        <button className={`${btn} ${blank ? '!border-[var(--accent)]' : ''}`} aria-pressed={blank} onClick={onBlank}>{t('tools.blank')}</button>
      </div>

      <label className="flex items-center gap-2 text-[12px] text-[var(--text-dim)]">
        {t('presenter.jump')}
        <select value={stepIndex} onChange={(e) => onGo(Number(e.target.value))} className="flex-1 min-w-0 h-9 px-2 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-[13px] text-[var(--text)]">
          {steps.map((s, i) => <option key={s.id} value={i}>{i + 1}. {titleOf(s, i)}</option>)}
        </select>
      </label>

      <div className="border-t border-[var(--border)] pt-3">
        <MeetingItemForm owners={owners} onSave={onSaveItem} autoFocus={false} />
        {items.length > 0 && (
          <ul className="m-0 mt-2 p-0 list-none flex flex-col gap-1">
            {items.slice(-6).reverse().map((i) => (
              <li key={i.id} className="flex items-start gap-2 text-[12.5px] text-[var(--text-dim)]">
                {i.kind === 'action' ? <Icons.ArrowRight size={12} className="mt-1 shrink-0" /> : <Icons.Check size={12} className="mt-1 shrink-0" />}
                <span className="min-w-0 break-words">{i.text}{i.owner || i.due ? ` — ${[i.owner, i.due].filter(Boolean).join(' · ')}` : ''}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
