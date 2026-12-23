// ─── billing UI blocks ────────────────────────────────────────────────────────
// Shared by /billing/return and /billing/buy (same lazy chunk).

const btnBase = 'inline-flex items-center justify-center gap-1.5 h-[40px] px-4 rounded-[8px] text-[13.5px] font-medium whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]'
export const primaryCls = `${btnBase} bg-[var(--accent)] text-[var(--accent-contrast)] hover:brightness-90`
export const quietCls = `${btnBase} border border-[var(--border)] text-[var(--text)] hover:bg-[var(--surface-2,var(--surface))]`

export type Tone = 'ok' | 'warn' | 'danger' | 'info' | 'busy'
const TONE_COLOR: Record<Tone, string> = { ok: 'var(--ok)', warn: 'var(--warn)', danger: 'var(--danger)', info: 'var(--text-dim)', busy: 'var(--accent)' }

function Mark({ tone }: { tone: Tone }) {
  const color = TONE_COLOR[tone]
  return (
    <span aria-hidden className="inline-flex items-center justify-center w-10 h-10 rounded-full mb-5"
      style={{ background: `color-mix(in srgb, ${color} 12%, transparent)`, border: `1px solid color-mix(in srgb, ${color} 35%, var(--border))` }}>
      {tone === 'busy' ? (
        <span className="w-4 h-4 rounded-full border-2 animate-spin" style={{ borderColor: `${color} transparent ${color} ${color}` }} />
      ) : tone === 'ok' ? (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
      ) : tone === 'info' ? (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round"><path d="M12 11v6M12 7.5v.01" /></svg>
      ) : (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round"><path d="M12 7v6M12 16.5v.01" /></svg>
      )}
    </span>
  )
}

export function Card({ tone, title, body, children, state }: { tone: Tone; title: string; body?: React.ReactNode; children?: React.ReactNode; state: string }) {
  return (
    <section data-billing-state={state} aria-live="polite"
      className="w-full max-w-[480px] rounded-[12px] border border-[var(--border)] bg-[var(--surface)] px-6 sm:px-8 py-8">
      <Mark tone={tone} />
      <h1 className="text-[21px] sm:text-[23px] font-semibold tracking-[-0.015em] leading-tight">{title}</h1>
      {body && <p className="mt-2 text-[14px] leading-relaxed text-[var(--text-dim)]">{body}</p>}
      {children}
    </section>
  )
}

export function Actions({ children }: { children: React.ReactNode }) {
  return <div className="mt-6 flex flex-wrap gap-2">{children}</div>
}

export function Facts({ rows }: { rows: Array<[string, string] | null | false> }) {
  const list = rows.filter(Boolean) as Array<[string, string]>
  if (!list.length) return null
  return (
    <ul className="mt-5 rounded-[8px] border border-[var(--border)] divide-y divide-[var(--border)] text-[13.5px]">
      {list.map(([k, v]) => (
        <li key={k} className="flex items-center justify-between gap-4 px-4 py-2.5">
          <span className="text-[var(--text-dim)]">{k}</span>
          <span className="font-medium tabular-nums text-right">{v}</span>
        </li>
      ))}
    </ul>
  )
}

