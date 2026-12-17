// Project memory under the validation summary: a one-line trend for this
// project ("62 → 81 since last run · v5 vs v4: 14 fixed, 3 new"), a tiny
// sparkline, a "this device only" label, and — at most once per session —
// a calm offer to keep the history on every device by signing in.

import { useEffect, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useProjectMemoryStore } from '../stores/projectMemoryStore'
import { trendOf } from '../lib/history/snapshot'
import { trackTrendShown } from '../lib/analytics'

function Sparkline({ scores }: { scores: number[] }) {
  if (scores.length < 2) return null
  const w = 44, h = 14
  const pts = scores.slice(-12).map((s, i, a) => `${(i / (a.length - 1)) * w},${h - (Math.max(0, Math.min(100, s)) / 100) * h}`)
  return (
    <svg width={w} height={h} viewBox={`0 -1 ${w} ${h + 2}`} aria-hidden="true" className="shrink-0">
      <polyline points={pts.join(' ')} fill="none" stroke="var(--accent)" strokeWidth="1.3" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  )
}

export default function ProjectMemoryBar({ hidden = false }: { hidden?: boolean }) {
  const { t } = useTranslation('validation')
  const history = useProjectMemoryStore((s) => s.history)
  const label = useProjectMemoryStore((s) => s.projectLabel)
  const storeKind = useProjectMemoryStore((s) => s.storeKind)
  const showOffer = useProjectMemoryStore((s) => s.showOffer)
  const canSignIn = useProjectMemoryStore((s) => s.onSignIn !== null)
  const acceptOffer = useProjectMemoryStore((s) => s.acceptOffer)
  const dismissOffer = useProjectMemoryStore((s) => s.dismissOffer)
  const trend = useMemo(() => trendOf(history), [history])

  const announced = useRef<number | null>(null)
  useEffect(() => {
    if (hidden || !trend || announced.current === trend.current.ts) return
    announced.current = trend.current.ts
    trackTrendShown({ delta: trend.current.score - trend.previous.score, new_version: trend.newVersion, runs: trend.runs })
  }, [trend, hidden])

  if (hidden || history.length === 0) return null

  const scores = [...history].sort((a, b) => a.ts - b.ts).map((s) => s.score)
  const delta = trend ? trend.current.score - trend.previous.score : 0
  const color = delta > 0 ? 'var(--ok)' : delta < 0 ? 'var(--danger)' : 'var(--text-dim)'

  let versus: string | null = null
  if (trend) {
    const { current: c, previous: p, fixed, added } = trend
    versus = trend.newVersion && c.versionLabel && p.versionLabel && c.versionLabel !== p.versionLabel
      ? t('memory.versus', { cur: c.versionLabel, prev: p.versionLabel, fixed, added })
      : t('memory.changes', { fixed, added })
  }

  return (
    <div className="border-b border-[var(--border-subtle)] shrink-0" data-testid="project-memory">
      <div className="flex items-center gap-2 px-3 py-1.5 min-w-0">
        <Sparkline scores={scores} />
        <span className="text-[10px] text-[var(--text-dim)] truncate min-w-0" title={label ?? undefined}>
          {trend ? (
            <>
              <span className="font-mono font-semibold" style={{ color }}>
                {t('memory.sinceLast', { from: trend.previous.score, to: trend.current.score })}
              </span>
              {versus && <span> · {versus}</span>}
            </>
          ) : (
            t('memory.firstRun', { project: label ?? '' })
          )}
        </span>
        <span
          className="ml-auto shrink-0 text-[9px] px-1.5 py-0.5 rounded border border-[var(--border-subtle)] text-[var(--text-faint)]"
          title={storeKind === 'local' ? t('memory.deviceOnlyTitle') : undefined}
        >
          {storeKind === 'local' ? t('memory.deviceOnly') : t('memory.synced')}
        </span>
      </div>
      {showOffer && canSignIn && (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 px-3 pb-1.5" data-testid="memory-signin-offer">
          <span className="text-[10px] text-[var(--text-dim)]">{t('memory.offer')}</span>
          <button
            onClick={acceptOffer}
            className="text-[10px] font-medium text-[var(--accent-text)] hover:underline"
          >
            {t('memory.offerCta')}
          </button>
          <button
            onClick={dismissOffer}
            className="text-[10px] text-[var(--text-faint)] hover:text-[var(--text)]"
          >
            {t('memory.offerDismiss')}
          </button>
        </div>
      )}
    </div>
  )
}
