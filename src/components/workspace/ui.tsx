// ─── Workspace building blocks ────────────────────────────────────────────────
// Shared by every paid screen so a new feature section is composition, not
// copy-paste. Responsive by CSS only (no JS breakpoint), so the markup is the
// same on the server and on every device:
//   phone   < 768  → lists render as cards, dialogs as bottom sheets
//   tablet  ≥ 768  → tables, centred dialogs
//   desktop ≥ 1024 → wider grids

import { X } from 'lucide-react'
import { cloneElement, isValidElement, useCallback, useEffect, useId, useRef, useState } from 'react'
import { wsLocale, wsT, useTx, useTxMaybe } from './i18n'
import { useRoundOn } from './sections/round/on'
import HelpButton from './help/HelpButton'
import { WaitRows } from './kit/Bits'
import Button, { type BtnProps } from './kit/Button'
import { useFloat } from './kit/float'
import Table from './kit/Table'
import Track, { part, useThumb } from './kit/Track'

// With the round on, the pieces are the ones of ./kit (docs/CRAFT.md): the same
// names and the same props, so no screen has to know. Off, they are as they were.

export function scoreColor(score: number): string {
  return score >= 80 ? 'var(--ok)' : score >= 60 ? 'var(--warn)' : 'var(--danger)'
}

export const fmtInt = (n: number) => new Intl.NumberFormat(wsLocale()).format(n)

export function Panel({ children, className = '', tour }: { children: React.ReactNode; className?: string; tour?: string }) {
  const round = useRoundOn()
  return <div data-tour={tour} className={round ? `rounded-[8px] bg-[var(--surface)] ${className}` : `rounded-[10px] border border-[var(--border)] bg-[var(--surface)] ${className}`}>{children}</div>
}

export function Head({ title, sub, action, help, icon }: { /** Its action is one icon: it stays beside the title on a phone too. */ icon?: boolean; title: string; sub?: React.ReactNode; action?: React.ReactNode; /** Its entry of the help: a "?" next to the title, with the round on. */ help?: string }) {
  const round = useRoundOn(), h1 = <h1 className={`${round ? 'text-[20px] leading-[26px] sm:leading-[34px]' : 'text-[20px] sm:text-[22px]'} font-semibold tracking-[-0.015em] [overflow-wrap:anywhere]`}>{title}</h1>
  return (
    // On a phone a short button goes beside the title, and not in a line of its own.
    <div className={`flex ${icon ? 'items-start' : round ? 'flex-wrap sm:flex-nowrap items-start' : 'flex-col'} sm:flex-row ${round ? '' : 'sm:items-end'} justify-between gap-3 mb-6`}>
      <div className={`min-w-0 ${round && !icon ? 'max-sm:flex-[1_1_160px]' : ''}`}>
        {help && round ? <div className="flex items-center gap-1.5">{h1}<HelpButton id={help} name={title} /></div> : h1}
        {sub && <p className={`text-[13px] text-[var(--text-dim)] ${round ? 'mt-0.5' : 'mt-1'} max-w-[640px] [overflow-wrap:anywhere]`}>{sub}</p>}
      </div>
      {action && <div data-tour="page-action" className="shrink-0 flex flex-wrap gap-2">{action}</div>}
    </div>
  )
}

export function SectionLabel({ children, id, as: H = 'h2' }: { children: React.ReactNode; id?: string; /** In a window the title is the h2. */ as?: 'h2' | 'h3' }) {
  return <H id={id} className="text-[13px] font-medium text-[var(--text-dim)] mb-2.5">{children}</H>
}


/** The accent is reserved for the one action that moves the user forward. */
export function Primary(p: BtnProps) {
  const { children, onClick, disabled, type = 'button', className = '', busy, ...rest } = p
  if (useRoundOn()) return <Button look="main" {...p} />
  return (
    <button type={type} onClick={onClick} disabled={disabled || !!busy} {...rest}
      className={`inline-flex items-center justify-center gap-1.5 h-[var(--tap,38px)] sm:h-[34px] px-3.5 rounded-[8px] text-[13px] font-medium whitespace-nowrap bg-[var(--accent)] text-white hover:brightness-90 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${className}`}>
      {children}
    </button>
  )
}

export function Quiet(p: BtnProps) {
  const { children, onClick, disabled, type = 'button', className = '', busy, ...rest } = p
  if (useRoundOn()) return <Button look="quiet" {...p} />
  return (
    <button type={type} onClick={onClick} disabled={disabled || !!busy} {...rest}
      className={`inline-flex items-center justify-center gap-1.5 h-[var(--tap,38px)] sm:h-[32px] px-3 rounded-[8px] text-[13px] whitespace-nowrap text-[var(--text-dim)] border border-[var(--border)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)] ${className}`}>
      {children}
    </button>
  )
}

/** Empty state: what this place is for, and the one next step. */
export function Empty({ title, body, action, picture }: { title: string; body?: string; action?: React.ReactNode; /** What will be here, seen: `<WhatItDoes>`. */ picture?: React.ReactNode }) {
  // Where the content will be, and not in the middle of a box: the eye is already there when it comes.
  if (useRoundOn()) return (
    <div className="py-2">
      {picture && <div className="mb-5 max-w-[360px]">{picture}</div>}
      <p className="text-[15px] font-medium">{title}</p>
      {body && <p className="text-[13px] leading-[20px] text-[var(--text-dim)] mt-1 max-w-[56ch]">{body}</p>}
      {action && <div className="mt-4 flex flex-wrap gap-2">{action}</div>}
    </div>
  )
  return (
    <div className="rounded-[10px] border border-dashed border-[var(--border-strong,var(--border))] px-5 sm:px-6 py-10 text-center">
      {picture && <div className="mb-6 mx-auto max-w-[360px] text-left">{picture}</div>}
      <p className="text-[14px] font-medium">{title}</p>
      {body && <p className="text-[13px] text-[var(--text-dim)] mt-1 max-w-[460px] mx-auto">{body}</p>}
      {action && <div className="mt-4 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  )
}

export type Tone = 'danger' | 'warn' | 'info' | 'ok'
const TONE: Record<Tone, string> = { danger: 'var(--danger)', warn: 'var(--warn)', info: 'var(--text-dim)', ok: 'var(--ok)' }

/** A message about the account as a whole (payment failed, plan ending…). */
export function Banner({ tone, title, children, action }: { tone: Tone; title: string; children?: React.ReactNode; action?: React.ReactNode }) {
  const round = useRoundOn()
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={`mb-5 flex flex-col sm:flex-row sm:items-center gap-3 px-4 py-3 ${round ? 'rounded-[8px]' : 'rounded-[10px] border'}`}
      style={round ? { background: `color-mix(in srgb, ${TONE[tone]} 9%, var(--surface))` } : { borderColor: `color-mix(in srgb, ${TONE[tone]} 32%, var(--border))`, background: `color-mix(in srgb, ${TONE[tone]} 7%, transparent)` }}>
      <div className="flex-1 min-w-0">
        <p className={`${round ? 'text-[13px]' : 'text-[13.5px]'} font-medium`}>{title}</p>
        {children && <p className={`${round ? 'text-[13px]' : 'text-[12.5px]'} text-[var(--text-dim)] mt-0.5`}>{children}</p>}
      </div>
      {action}
    </div>
  )
}

export function Dot({ color }: { color: string }) {
  return <span aria-hidden className="inline-block w-1.5 h-1.5 rounded-full shrink-0" style={{ background: color }} />
}

/** Placeholder blocks while data loads. Static on purpose: no pulsing. */
export function Skeleton({ rows = 3 }: { rows?: number }) {
  const tx = useTx()
  if (useRoundOn()) return <WaitRows rows={rows} label={tx("Loading")} />
  return (
    <div aria-busy="true" aria-label={tx("Loading")} className="space-y-2">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-[52px] rounded-[10px] bg-[var(--surface-2)]" style={{ opacity: 1 - i * 0.2 }} />
      ))}
    </div>
  )
}

export function Sparkline({ values, width = 110, height = 28, className = '' }: { values: number[]; width?: number; height?: number; className?: string }) {
  const tx = useTx()
  if (values.length < 2) return <span className="text-[12px] text-[var(--text-faint)]">{tx("First delivery")}</span>
  const min = Math.min(...values, 50), max = Math.max(...values, 100)
  const x = (i: number) => (i / (values.length - 1)) * (width - 6) + 3
  const y = (v: number) => height - 3 - ((v - min) / (max - min || 1)) * (height - 6)
  const d = values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')
  const last = values[values.length - 1]
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} preserveAspectRatio="none" className={`max-w-full ${className}`} role="img" aria-label={wsT('Score per delivery: {{values}}', { values: values.join(', ') })}>
      <path d={d} fill="none" stroke="var(--text-dim)" strokeWidth={1.4} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <circle cx={x(values.length - 1)} cy={y(last)} r={2.6} fill={scoreColor(last)} />
    </svg>
  )
}

// ── Responsive list ───────────────────────────────────────────────────────────
// One column definition renders a table from tablet up and stacked cards on a
// phone, so no screen needs a horizontal scroll to read a row.

export interface Column<T> {
  key: string
  header: string
  cell: (row: T) => React.ReactNode
  /** Left out of the phone card (secondary detail). */
  hideOnPhone?: boolean
  /** Phone card: the value needs the full card width (long names, lists). */
  wide?: boolean
  /** Only on desktop (≥1024): low-priority columns that would crush a tablet table. */
  desktopOnly?: boolean
  align?: 'right'
  className?: string
  /** What it is ordered by, when a press on its head may order it. */
  sort?: (row: T) => string | number
}

export function DataList<T>(p: {
  tour?: string
  rows: T[]
  primaryHeader: string
  columns: Column<T>[]
  rowKey: (row: T) => string
  /** Title of the phone card. */
  primary: (row: T) => React.ReactNode
  actions?: (row: T) => React.ReactNode
  rowClassName?: (row: T) => string
  primarySort?: (row: T) => string | number
}) {
  const { rows, columns, rowKey, primary, primaryHeader, actions, rowClassName, tour } = p, tx = useTx()
  if (useRoundOn()) return <Table {...p} />
  return (
    <Panel tour={tour}>
      <ul className="md:hidden divide-y divide-[var(--border)]">
        {rows.map((r) => (
          <li key={rowKey(r)} data-cover-card className={`px-4 py-3 ${rowClassName?.(r) ?? ''}`}>
            <div className="text-[13.5px] min-w-0 [overflow-wrap:anywhere]">{primary(r)}</div>
            <dl className="mt-2 grid grid-cols-2 [&>*:only-child]:col-span-2 gap-x-3 gap-y-1.5 text-[12.5px]">
              {columns.filter((c) => !c.hideOnPhone).map((c) => (
                <div key={c.key} className={`min-w-0 ${c.wide ? 'col-span-2' : ''}`}>
                  <dt className="text-[12px] text-[var(--text-faint)]">{c.header}</dt>
                  <dd className="[overflow-wrap:anywhere]">{c.cell(r)}</dd>
                </div>
              ))}
            </dl>
            {actions && <div className="mt-3 flex flex-wrap gap-2">{actions(r)}</div>}
          </li>
        ))}
      </ul>
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-[13px]">
          <thead className="text-left text-[12px] text-[var(--text-faint)]">
            <tr>
              <th className="px-4 py-2.5 font-medium">{primaryHeader}</th>
              {columns.map((c) => <th key={c.key} className={`py-2.5 pr-4 font-medium ${c.align === 'right' ? 'text-right' : ''} ${c.desktopOnly ? 'hidden lg:table-cell' : ''}`}>{c.header}</th>)}
              {actions && <th className="pr-4 text-right"><span className="sr-only">{tx("Actions")}</span></th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {rows.map((r) => (
              <tr key={rowKey(r)} data-cover-card className={`hover:bg-[var(--surface-2)] ${rowClassName?.(r) ?? ''}`}>
                <td className={`px-4 py-2 min-w-[150px] lg:min-w-[200px]`}>{primary(r)}</td>
                {columns.map((c) => <td key={c.key} className={`py-2 pr-4 ${c.align === 'right' ? 'text-right' : ''} ${c.desktopOnly ? 'hidden lg:table-cell' : ''} ${c.className ?? ''}`}>{c.cell(r)}</td>)}
                {actions && <td className="pr-4 py-2 text-right whitespace-nowrap"><div className={`inline-flex gap-1.5`}>{actions(r)}</div></td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  )
}

// ── Dialog ────────────────────────────────────────────────────────────────────
// Bottom sheet on a phone (thumb reach, full width), centred card from tablet
// up. Escape and the backdrop close it; focus moves in on open and returns to
// the opener on close; the page behind does not scroll.

/**
 * The footer with the round on. All the buttons have one height; what deletes, when it is not what was asked for, stands
 * alone on the left; and on a phone the main one is on top, whole, and the others share the row under it, the link with only its icon.
 */
const ROUND_FOOT = 'flex flex-wrap items-center justify-end sm:[&>button]:!h-[34px] sm:[&>[data-danger]:not(:last-child)]:mr-auto '
  + 'max-sm:[&>*]:basis-full max-sm:[&>[data-copy-link]]:basis-auto max-sm:[&>button:not(:last-child)]:basis-0 max-sm:[&>button:not(:last-child)]:grow max-sm:[&>button:last-child]:-order-1'

export function Dialog({ title, onClose, children, footer, size = 'md', dismissable = true }: {
  title: string
  onClose: () => void
  children: React.ReactNode
  footer?: React.ReactNode
  size?: 'md' | 'lg' | 'xl'
  /** False while something irreversible is in flight (payment redirect). */
  dismissable?: boolean
}) {
  const tx = useTx(), round = useRoundOn()
  const titleId = useId()
  const ref = useRef<HTMLDivElement>(null), veil = useRef<HTMLDivElement>(null), inside = useRef<HTMLDivElement>(null)
  // The line over the buttons is there only when something goes on under it.
  const [long, setLong] = useState(false)
  useEffect(() => { const el = inside.current; if (round && el) setLong(el.scrollHeight - el.scrollTop - el.clientHeight > 4) })
  const close = useRef(onClose)
  close.current = onClose
  // Who opened the dialog, read while rendering: an `autoFocus` field inside
  // moves focus before any effect runs, and focus must go back to the opener.
  const [opener] = useState(() => (typeof document === 'undefined' ? null : document.activeElement as HTMLElement | null))
  // Out of the button that opened it; and on a phone it goes with the finger, and is closed by throwing it.
  useFloat(ref, true, round, { veil, close: () => (dismissable ? close.current : null), from: () => { const a = opener?.isConnected && opener !== document.body ? opener.getBoundingClientRect() : null, b = ref.current?.getBoundingClientRect(); return a?.width && b ? `${Math.round(a.left + a.width / 2 - b.left)}px ${Math.round(a.top + a.height / 2 - b.top)}px` : '' } })
  useEffect(() => {
    // What comes first in it, so it opens from its beginning also on a phone.
    const first = ref.current?.querySelector<HTMLElement>(round ? 'input, select, textarea, summary, button:not([data-close]), [href]' : 'input, select, button:not([data-close]), [href]')
    if (!ref.current?.contains(document.activeElement)) first?.focus()
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      // With another one opened from it, the keys are of the one on top.
      if (round) { const all = document.querySelectorAll('[role="dialog"][aria-modal="true"]'); if (all.length > 1 && all[all.length - 1] !== ref.current?.parentElement) return }
      if (e.key === 'Escape' && dismissable) close.current()
      // From any field, a text of several lines too.
      if (round && e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !e.defaultPrevented) { const main = [...ref.current?.querySelectorAll<HTMLButtonElement>('[data-main]:not(:disabled)') ?? []].pop(); if (main) { e.preventDefault(); main.click() } }
      if (e.key === 'Tab' && ref.current) {
        const f = [...ref.current.querySelectorAll<HTMLElement>('button, input, select, [href], [tabindex]:not([tabindex="-1"])')].filter((el) => !el.hasAttribute('disabled'))
        if (f.length === 0) return
        // What had the focus is not there any more (it was saved, it was deleted): it stays in the dialog.
        if (round && !ref.current.contains(document.activeElement)) { e.preventDefault(); f[0].focus(); return }
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus() }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus() }
      }
    }
    addEventListener('keydown', onKey)
    return () => { removeEventListener('keydown', onKey); document.body.style.overflow = prev; if (opener?.isConnected) opener.focus(); if (round && (!document.activeElement || document.activeElement === document.body)) document.getElementById('workspace-main')?.focus({ preventScroll: true }) }
  }, [dismissable, opener, round])

  return (
    <div ref={veil} role="dialog" aria-modal="true" aria-labelledby={titleId}
      className="fixed inset-0 !m-0 z-50 flex items-end sm:items-center justify-center bg-[var(--overlay)] sm:p-4"
      onClick={dismissable ? onClose : undefined}>
      <div ref={ref} onClick={(e) => e.stopPropagation()}
        className={`w-full ${size === 'xl' ? 'sm:max-w-[780px]' : size === 'lg' ? 'sm:max-w-[640px]' : 'sm:max-w-[500px]'} max-h-[92dvh] flex flex-col ${round ? 'rounded-t-[12px] sm:rounded-[12px] shadow-[var(--float-far)]' : 'rounded-t-[16px] sm:rounded-[14px] border border-[var(--border)] shadow-2xl'} bg-[var(--surface)] text-[var(--text)]`}>
        <div className="sm:hidden mx-auto mt-2 h-1 w-10 rounded-full bg-[var(--border)]" aria-hidden />
        <div className="flex items-center gap-3 px-5 sm:px-6 pt-4 sm:pt-5">
          <h2 id={titleId} className={`flex-1 min-w-0 ${round ? 'text-[15px] leading-[20px]' : 'text-[17px]'} font-semibold [overflow-wrap:anywhere]`}>{title}</h2>
          {dismissable && (
            <button data-close onClick={onClose} aria-label={tx("Close")} className="w-[var(--tap,40px)] h-[var(--tap,40px)] sm:w-8 sm:h-8 -mr-2 grid place-items-center rounded-[7px] text-[var(--text-dim)] hover:bg-[var(--surface-2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]">{round ? <X aria-hidden size={16} /> : '✕'}</button>
          )}
        </div>
        <div ref={inside} onScroll={round ? (e) => { const el = e.currentTarget; setLong(el.scrollHeight - el.scrollTop - el.clientHeight > 4) } : undefined} className="flex-1 overflow-y-auto overscroll-contain px-5 sm:px-6 py-4">{children}</div>
        {footer && (
          <div className={`px-5 sm:px-6 ${round ? 'py-4 sm:pb-5' : 'py-4'} border-t ${round && !long ? 'border-transparent' : 'border-[var(--border)]'} ${round ? ROUND_FOOT : 'flex flex-col-reverse sm:flex-row sm:flex-wrap sm:items-center sm:justify-end'} gap-2 pb-[max(1rem,env(safe-area-inset-bottom))]`}>
            {footer}
          </div>
        )}
      </div>
    </div>
  )
}

// ── Forms and settings ────────────────────────────────────────────────────────

// theme-allow-color: the grey a field already had for what it asks for; only the round gives it another (--hint)
export const inputClass = 'w-full h-[var(--tap,38px)] sm:h-[34px] rounded-[8px] border border-[var(--border-control)] bg-[var(--surface-2)] px-2.5 text-[13px] text-[var(--text)] placeholder:text-[var(--hint,#9ca3af)] focus:outline focus:outline-2 focus:outline-[var(--accent)]'

export function Field({ label, hint, children, className = '', help }: { label: string; hint?: React.ReactNode; children: React.ReactNode; className?: string; /** Its entry of the help: a "?" next to the name, with the round on. The field is then one element that takes an `id`. */ help?: string }) {
  const own = useId(), round = useRoundOn()
  // The "?" is out of the label: it is not part of the name of the field, and pressing the name does not open it.
  if (help && round && isValidElement<{ id?: string }>(children)) {
    const id = children.props.id ?? own
    return (
      <div data-help-host className={`min-w-0 text-[12px] text-[var(--text-dim)] ${className}`}>
        <div className="flex items-center gap-1"><label htmlFor={id} className="min-w-0">{label}</label><HelpButton id={help} name={label} /></div>
        <div className="mt-1">{cloneElement(children, { id })}</div>
        {hint && <span className="block mt-1 text-[12px] text-[var(--text-faint)]">{hint}</span>}
      </div>
    )
  }
  return (
    <label className={`block min-w-0 text-[12px] text-[var(--text-dim)] ${className}`}>
      {label}
      <div className="mt-1">{children}</div>
      {hint && <span className="block mt-1 text-[12px] text-[var(--text-faint)]">{hint}</span>}
    </label>
  )
}

/** One of two to four, all of them seen: nothing to open to know what there is. */
export function Choose<T extends string>({ label, options, value, onChange }: { label: string; options: readonly { id: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  const name = useId()
  if (useRoundOn()) return (
    <fieldset className="min-w-0">
      <legend className="mb-1 text-[12px] text-[var(--text-dim)]">{label}</legend>
      <Track wide>
        {options.map((o) => <label key={o.id} data-on={value === o.id} className={`${part(value === o.id)} !whitespace-normal text-center`}><input type="radio" className="sr-only" name={name} checked={value === o.id} onChange={() => onChange(o.id)} />{o.label}</label>)}
      </Track>
    </fieldset>
  )
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1 text-[12px] text-[var(--text-dim)]">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label key={o.id} className={`flex-1 min-w-[96px] min-h-[var(--tap,38px)] sm:min-h-[34px] px-3 py-1.5 inline-flex items-center justify-center text-center rounded-[8px] border text-[13px] cursor-pointer has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--accent)] ${value === o.id ? 'border-[var(--accent)] font-medium' : 'border-[var(--border)] text-[var(--text-dim)] hover:text-[var(--text)]'}`}>
            <input type="radio" className="sr-only" name={name} checked={value === o.id} onChange={() => onChange(o.id)} />{o.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/** What is asked rarely, closed under one line. It opens by itself when something in it is not as usual. */
export function Fold({ label, open, children, testid }: { label: React.ReactNode; open?: boolean; children: React.ReactNode; testid?: string }) {
  const [at] = useState(!!open)
  return (
    <details open={at} data-testid={testid} className="group/fold">
      <summary className="flex w-fit max-w-full items-center gap-1.5 min-h-[var(--tap,38px)] sm:min-h-[28px] cursor-pointer list-none [&::-webkit-details-marker]:hidden rounded-[4px] text-[13px] font-medium text-[var(--text-dim)] hover:text-[var(--text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]">
        <span aria-hidden className="inline-block w-[7px] h-[7px] -mt-0.5 mr-0.5 border-r-[1.5px] border-b-[1.5px] border-current -rotate-45 group-open/fold:rotate-45 transition-transform motion-reduce:transition-none" />
        <span className="min-w-0 [overflow-wrap:anywhere]">{label}</span>
      </summary>
      <div className="pt-2">{children}</div>
    </details>
  )
}

export function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  const round = useRoundOn()
  if (round) return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)}
      className={`relative shrink-0 w-[38px] h-[22px] rounded-full transition-colors duration-[160ms] disabled:opacity-50 before:absolute before:content-[''] before:-inset-x-[6px] before:-inset-y-[11px] sm:before:inset-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] ${checked ? 'bg-[var(--accent)]' : 'bg-[var(--border-control)]'}`}>
      <span aria-hidden className={`absolute top-[2px] left-[2px] w-[18px] h-[18px] rounded-full bg-[var(--accent-contrast)] shadow-[0_1px_2px_var(--thumb-line)] transition-transform duration-[160ms] motion-reduce:transition-none ${checked ? 'translate-x-[16px]' : ''}`} />
    </button>
  )
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)}
      className={`relative shrink-0 w-[38px] h-[22px] rounded-full transition-colors disabled:opacity-50 before:absolute before:content-[''] before:-inset-x-[6px] before:-inset-y-[calc((var(--tap,38px)-20px)/2)] sm:before:inset-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${checked ? 'bg-[var(--accent)]' : 'bg-[var(--surface-2)] border border-[var(--knob,var(--border))]'}`}>
      <span aria-hidden className={`absolute top-[3px] w-4 h-4 rounded-full ${checked ? 'bg-white' : 'bg-[var(--knob,white)]'} transition-[left] ${checked ? 'left-[19px]' : 'left-[3px]'}`} />
    </button>
  )
}

/** One setting: what it is on the left, its control on the right (stacked on a phone). */
export function SettingRow({ title, detail, children, help }: { title: string; detail?: React.ReactNode; children?: React.ReactNode; /** Its entry of the help. */ help?: string }) {
  const round = useRoundOn(), beside = round && isValidElement(children) && children.type === Toggle
  return (
    // A switch is small: on a phone too it stays beside what it is of.
    <div data-help-host={help ? '' : undefined} className={`flex ${beside ? 'items-center gap-4' : 'flex-col sm:flex-row sm:items-center gap-2'} sm:gap-6 px-4 sm:px-5 py-3.5`}>
      <div className="flex-1 min-w-0">
        <div className={`${round ? 'text-[13px]' : 'text-[13.5px]'} font-medium`}>{title}{help && <HelpButton id={help} name={title} className="ml-1" />}</div>
        {detail && <p className="text-[12px] text-[var(--text-dim)] mt-0.5">{detail}</p>}
      </div>
      {children && <div className="shrink-0 flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  )
}

/** A titled group of settings rows. */
export function SettingGroup({ title, children, tone, tour }: { title: string; children: React.ReactNode; tone?: 'danger'; tour?: string }) {
  if (useRoundOn()) return (
    <section className="mb-8" data-tour={tour}>
      <SectionLabel>{title}</SectionLabel>
      <div className="rounded-[8px] bg-[var(--surface)] [&>*+*]:relative [&>*+*]:before:absolute [&>*+*]:before:content-[''] [&>*+*]:before:top-0 [&>*+*]:before:right-0 [&>*+*]:before:left-4 sm:[&>*+*]:before:left-5 [&>*+*]:before:h-px [&>*+*]:before:bg-[var(--hair)]">{children}</div>
    </section>
  )
  return (
    <section className="mb-6" data-tour={tour}>
      <SectionLabel>{title}</SectionLabel>
      <div className="rounded-[10px] border bg-[var(--surface)] divide-y divide-[var(--border)]" style={{ borderColor: tone === 'danger' ? 'color-mix(in srgb, var(--danger) 45%, var(--border))' : 'var(--border)' }}>
        {children}
      </div>
    </section>
  )
}

export function Danger(p: BtnProps) {
  const { children, onClick, disabled, type = 'button', className = '' } = p
  if (useRoundOn()) return <Button look="danger" {...p} />
  return (
    <button type={type} onClick={onClick} disabled={disabled} data-danger
      className={`inline-flex items-center justify-center h-[var(--tap,38px)] sm:h-[32px] px-3 rounded-[8px] text-[13px] font-medium whitespace-nowrap border text-[var(--danger)] hover:bg-[color-mix(in_srgb,var(--danger)_10%,transparent)] disabled:opacity-50 ${className}`}
      style={{ borderColor: 'color-mix(in srgb, var(--danger) 50%, var(--border))' }}>
      {children}
    </button>
  )
}

/** Fired after any in-workspace pushState, so the shell knows the URL changed. */
export const NAV_EVENT = 'workspace:navigate'
export const notifyNav = () => { if (typeof dispatchEvent === 'function') dispatchEvent(new Event(NAV_EVENT)) }

// ── Tabs inside a section ─────────────────────────────────────────────────────
// The tab is the second URL segment (/workspace/settings/security), so every
// screen is linkable and survives a refresh — the same rule as sections.

export function subFromPath<T extends string>(tabs: readonly { id: T }[], pathname = typeof location !== 'undefined' ? location.pathname : ''): T {
  const seg = pathname.split('/workspace/')[1]?.split('/')[1]
  return tabs.find((t) => t.id === seg)?.id ?? tabs[0].id
}

export function useSubTab<T extends string>(section: string, tabs: readonly { id: T }[]): [T, (t: T) => void] {
  const [tab, setTab] = useState<T>(() => subFromPath(tabs))
  const go = useCallback((t: T) => {
    setTab(t)
    const base = `${import.meta.env.BASE_URL ?? '/'}workspace/${section}`
    const url = t === tabs[0].id ? base : `${base}/${t}`
    if (typeof history !== 'undefined' && location.pathname !== url) { history.pushState(null, '', url); notifyNav() }
  }, [section, tabs])
  useEffect(() => {
    const onPop = () => setTab(subFromPath(tabs))
    addEventListener('popstate', onPop)
    return () => removeEventListener('popstate', onPop)
  }, [tabs])
  return [tab, go]
}

export function Tabs<T extends string>({ tabs, value, onChange, label }: { tabs: readonly { id: T; label: string; count?: number }[]; value: T; onChange: (t: T) => void; label: string }) {
  const tx = useTxMaybe(), round = useRoundOn()
  const stop = tabs.some((t) => t.id === value) ? value : tabs[0]?.id
  // The arrows only go to the next one: opening some of them loads a model, and passing by is not asking for it. Enter opens it.
  const onKey = (e: React.KeyboardEvent<HTMLDivElement>): void => {
    const all = [...e.currentTarget.querySelectorAll<HTMLElement>('[role=tab]')], at = all.indexOf(e.target as HTMLElement), n = all.length
    const to = at < 0 ? -1 : ({ ArrowRight: (at + 1) % n, ArrowLeft: (at - 1 + n) % n, Home: 0, End: n - 1 } as Record<string, number>)[e.key] ?? -1
    if (to < 0 || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
    e.preventDefault(); e.stopPropagation(); all[to].focus()
  }
  const line = useThumb(true)
  if (round) {
    const track = tabs.length < 5, tab = (t: (typeof tabs)[number], cls: string) => (
      <button key={t.id} type="button" role="tab" data-on={value === t.id} aria-selected={value === t.id} tabIndex={stop !== t.id ? -1 : undefined} onClick={() => onChange(t.id)} className={cls}>
        {tx(t.label)}{t.count ? <span className="text-[12px] font-normal tabular-nums text-[var(--text-dim)]">{t.count}</span> : null}
      </button>)
    // Two or three with short names are seen on a phone too: a list would hide them behind a press.
    const small = tabs.length < 4 && tabs.reduce((n, t) => n + tx(t.label).length + 4, 0) < 38
    return <>
      {!small && <select data-tour="tabs" aria-label={label} className={`${inputClass} sm:hidden mb-5 font-medium`} value={value} onChange={(e) => onChange(e.target.value as T)}>{tabs.map((t) => <option key={t.id} value={t.id}>{tx(t.label)}{t.count ? ` (${t.count})` : ''}</option>)}</select>}
      {track ? <div className={`${small ? 'flex' : 'hidden sm:flex'} mb-5`}><Track data-tour="tabs" role="tablist" aria-label={label} onKeyDown={onKey} className={small ? 'max-sm:w-full' : ''}>{tabs.map((t) => tab(t, part(value === t.id)))}</Track></div>
        : <div ref={line.box} data-tour="tabs" role="tablist" aria-label={label} onKeyDown={onKey} className="relative hidden sm:flex flex-wrap gap-x-5 mb-5 [box-shadow:inset_0_-1px_0_var(--hair)]">
          {tabs.map((t) => tab(t, `k-still shrink-0 h-[34px] inline-flex items-center gap-1.5 text-[13px] font-medium whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)] ${value === t.id ? 'text-[var(--text)]' : 'text-[var(--text-dim)] hover:text-[var(--text)]'}`))}
          <span ref={line.thumb} aria-hidden className="absolute top-0 left-0 bg-[var(--accent)]" style={{ opacity: 0 }} />
        </div>}
    </>
  }
  return (
    <>
    {/* Phone: a select, so no tab hides past the edge of a sideways-scrolling strip. */}
    <select data-tour="tabs" aria-label={label} className={`${inputClass} sm:hidden mb-5 font-medium`} value={value} onChange={(e) => onChange(e.target.value as T)}>
      {tabs.map((t) => <option key={t.id} value={t.id}>{tx(t.label)}{t.count ? ` (${t.count})` : ''}</option>)}
    </select>
    <div data-tour="tabs" role="tablist" aria-label={label} className={`hidden sm:flex gap-1 overflow-x-auto overflow-y-hidden border-b border-[var(--border)] mb-5`}>
      {tabs.map((t) => (
        <button key={t.id} role="tab" aria-selected={value === t.id} onClick={() => onChange(t.id)}
          className={`shrink-0 h-[38px] px-3 -mb-px border-b-2 text-[13px] whitespace-nowrap ${value === t.id ? 'border-[var(--accent)] text-[var(--text)] font-medium' : 'border-transparent text-[var(--text-faint)] hover:text-[var(--text)]'}`}>
          {tx(t.label)}{t.count ? <span className="ml-1.5 text-[12px] tabular-nums text-[var(--text-faint)]">{t.count}</span> : null}
        </button>
      ))}
    </div>
    </>
  )
}

// ── Inline help ───────────────────────────────────────────────────────────────
// Help sits next to what it explains, collapsed to one "?" so the form stays
// calm; a guided tour can open the same text via its data-tour anchor.

export function Hint({ children, label = 'What is this?' }: { children: React.ReactNode; label?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <span className="inline">
      <button type="button" aria-expanded={open} aria-label={label} onClick={(e) => { e.preventDefault(); setOpen((o) => !o) }}
        className="ml-1 inline-grid place-items-center w-[16px] h-[16px] rounded-full border border-[var(--border)] text-[10px] leading-none text-[var(--text-faint)] hover:text-[var(--text)] align-[1px]">?</button>
      {open && <span role="note" className="block mt-1.5 mb-1 rounded-[8px] bg-[var(--surface-2)] px-3 py-2 text-[12px] text-[var(--text-dim)] font-normal normal-case tracking-normal">{children}</span>}
    </span>
  )
}

/** Copy-to-clipboard for URLs, secrets shown once and code samples. */
export function CopyField({ value, label, secret, mono = true }: { value: string; label: string; secret?: boolean; mono?: boolean }) {
  const tx = useTx()
  const [copied, setCopied] = useState(false)
  const [shown, setShown] = useState(!secret)
  return (
    <div className="flex gap-2">
      <input readOnly aria-label={label} value={shown ? value : '•'.repeat(Math.min(value.length, 32))} className={`${inputClass} ${mono ? 'font-mono text-[12px]' : ''}`} onFocus={(e) => e.currentTarget.select()} />
      {secret && <Quiet className="shrink-0 !h-[38px] sm:!h-[34px]" onClick={() => setShown((s) => !s)}>{shown ? tx("Hide") : tx("Show")}</Quiet>}
      <Quiet className="shrink-0 !h-[38px] sm:!h-[34px]" onClick={() => { void navigator.clipboard?.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 1500) }}>{copied ? tx("Copied") : tx("Copy")}</Quiet>
    </div>
  )
}
