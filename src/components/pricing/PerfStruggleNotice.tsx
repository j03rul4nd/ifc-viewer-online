// A heavy model this device handles badly: say what we measured, what helps
// now for free, and that streamed loading (upload to our servers, progressive
// loading adapted to the device) is coming — early access by email. A small
// card, never a modal: it never blocks the model and closes with one tap.

import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import NotifyMeForm from './NotifyMeForm'
import { trackPerfNotice } from '../../lib/analytics'
import { writeNoticeOptOut } from '../../lib/perf/perf-thresholds'
import type { StruggleReport } from '../../lib/perf/perf-monitor'
import { useCloudAccountStore } from '../../stores/cloudAccountStore'

/** The sentence for what we noticed, chosen from the report. */
export function perfObservationKey(r: Pick<StruggleReport, 'trigger' | 'fps' | 'load_s' | 'size_mb'>): string {
  switch (r.trigger) {
    case 'low_fps': return r.fps != null ? 'perfNotice.seen.fps' : 'perfNotice.seen.slow'
    case 'slow_load': return r.load_s != null ? 'perfNotice.seen.slowLoad' : 'perfNotice.seen.slow'
    case 'heap': return 'perfNotice.seen.heap'
    case 'context_lost': return 'perfNotice.seen.contextLost'
    case 'open_failure': return 'perfNotice.seen.openFailure'
    default: return 'perfNotice.seen.slow'
  }
}

export default function PerfStruggleNotice({ report, onClose, onHideCategories, onSectionBox }: {
  report: StruggleReport
  onClose: () => void
  onHideCategories?: () => void
  onSectionBox?: () => void
}) {
  const { t } = useTranslation('toasts')
  const email = useCloudAccountStore((s) => (s.status === 'signed-in' ? s.email : null))
  const [dontShow, setDontShow] = useState(false)
  const focused = useRef(false)
  const canUseTools = report.trigger !== 'open_failure' && report.trigger !== 'context_lost'

  const close = () => {
    if (dontShow) writeNoticeOptOut()
    trackPerfNotice('dismissed', { trigger: report.trigger, dont_show_again: dontShow })
    onClose()
  }

  const tool = (action: 'hide_categories' | 'section_box', fn?: () => void) => () => {
    trackPerfNotice('cta_clicked', { trigger: report.trigger, action })
    fn?.()
  }

  return (
    <aside
      role="status"
      aria-label={t('perfNotice.title')}
      data-testid="perf-struggle-notice"
      className="fixed z-[60] right-4 left-4 sm:left-auto sm:w-[360px] bottom-[calc(env(safe-area-inset-bottom)+76px)] sm:bottom-4 max-h-[70dvh] overflow-y-auto rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-3.5 shadow-lg text-[12.5px] text-[var(--text-dim)]"
    >
      <div className="flex items-start justify-between gap-2">
        <p className="font-semibold text-[13px] text-[var(--text)]">{t('perfNotice.title')}</p>
        <button type="button" onClick={close} aria-label={t('perfNotice.close')} className="-mt-1 -mr-1 h-7 w-7 rounded-[6px] text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)]">×</button>
      </div>
      <p className="mt-1 text-[var(--text)]">
        {t(perfObservationKey(report) as 'perfNotice.seen.fps', { fps: report.fps, seconds: Math.round(report.load_s ?? 0), size: report.size_mb ?? '?' })}
      </p>
      <p className="mt-2">{t('perfNotice.freeNow')}</p>
      <ul className="mt-1 ml-4 list-disc space-y-0.5">
        <li>{canUseTools && onHideCategories
          ? <button type="button" className="text-[var(--accent-text)] hover:underline text-left" onClick={tool('hide_categories', onHideCategories)}>{t('perfNotice.tipHide')}</button>
          : t('perfNotice.tipHide')}</li>
        <li>{canUseTools && onSectionBox
          ? <button type="button" className="text-[var(--accent-text)] hover:underline text-left" onClick={tool('section_box', onSectionBox)}>{t('perfNotice.tipSection')}</button>
          : t('perfNotice.tipSection')}</li>
        <li>{t('perfNotice.tipClose')}</li>
      </ul>
      <div className="mt-3 border-t border-[var(--border)] pt-2.5">
        <p className="font-medium text-[var(--text)]">{t('perfNotice.earlyTitle')}</p>
        <p className="mt-0.5">{t('perfNotice.earlyBody')}</p>
        <div onFocusCapture={() => { if (focused.current) return; focused.current = true; trackPerfNotice('cta_clicked', { trigger: report.trigger, action: 'email_focus' }) }}>
          <NotifyMeForm
            compact
            source={`perf_struggle:${report.trigger}`}
            label={t('perfNotice.notifyLabel')}
            initialEmail={email}
            text={{ submit: t('perfNotice.submit'), thanks: t('perfNotice.thanks'), error: t('largeFileDoor.error') }}
            lead={{
              surface: 'perf_struggle', trigger: report.trigger, fps: report.fps, load_s: report.load_s,
              size_mb: report.size_mb, device_memory: report.device_memory,
            }}
            onDone={() => trackPerfNotice('cta_clicked', { trigger: report.trigger, action: 'email_left' })}
          />
        </div>
      </div>
      <label className="mt-2.5 flex items-center gap-1.5 text-[11.5px] cursor-pointer select-none">
        <input type="checkbox" checked={dontShow} onChange={(e) => setDontShow(e.target.checked)} />
        {t('perfNotice.dontShow')}
      </label>
    </aside>
  )
}
