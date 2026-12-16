// ─── ClashGate ────────────────────────────────────────────────────────────────
// Pro early-access card for clash detection (D-371). Billing is off, so there
// is no checkout: the honest ask is an email, kept with a source tag. Shown
// once per surface per mount; the counts above it are always the real ones.

import { useEffect, useRef } from 'react'
import NotifyMeForm from '../pricing/NotifyMeForm'
import { useCloudAccountStore } from '../../stores/cloudAccountStore'
import { trackClashGateShown, trackClashLead, type ClashGateSurface } from '../../lib/analytics'
import type { ClashTextKey } from '../../lib/clash/i18n'

type T = (key: ClashTextKey, vars?: Record<string, string | number>) => string

export default function ClashGate({ surface, hidden, t }: { surface: ClashGateSurface; hidden: number; t: T }) {
  const email = useCloudAccountStore((s) => (s.status === 'signed-in' ? s.email : null))
  const sent = useRef('')
  useEffect(() => {
    const k = `${surface}:${hidden}`
    if (sent.current === k) return
    sent.current = k
    trackClashGateShown({ surface, hidden })
  }, [surface, hidden])
  return (
    <div className="rounded-[8px] border border-[var(--border-strong)] p-2.5 space-y-1.5" data-testid="clash-gate">
      <div className="flex items-baseline gap-2">
        <span className="text-[11.5px] font-semibold text-[var(--text)] flex-1">{t('gateTitle')}</span>
        <span className="text-[9.5px] font-mono uppercase tracking-[0.08em] text-[var(--text-dim)]">Pro</span>
      </div>
      <p className="text-[10.5px] leading-relaxed text-[var(--text-dim)]">{t('gateBody')}</p>
      <NotifyMeForm
        compact
        source={`clash:early_access:${surface}`}
        label={t('gateLabel')}
        initialEmail={email}
        text={{ submit: t('gateSubmit'), thanks: t('gateThanks'), error: t('gateError') }}
        onDone={() => trackClashLead({ surface })}
      />
    </div>
  )
}
