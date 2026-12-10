// Renders a structured project Ev (code + params) through the `project` namespace.
// Evidence without a code (older cached contexts) falls back to `detail`.

import type { Ev } from '../../lib/project/types'

export type EvT = (key: string, opts?: Record<string, unknown>) => string

export function evidenceText(e: Ev, t: EvT): string {
  if (!e.code) return e.detail
  const p = e.params ?? {}
  const opts: Record<string, unknown> = { ...p }
  if (e.code === 'share' || e.code === 'differs') opts.signal = t(`ev.signal.${p.signal}`, { defaultValue: String(p.signal) })
  if (e.code === 'check.expected') opts.expected = t(`ui.discipline.${p.expected}`, { defaultValue: String(p.expected) })
  let text = t(`ev.${e.code}`, { ...opts, defaultValue: e.detail })
  if (p.not) text = t('ev.sig.not', { text })
  if (p.discipline != null) text = `${t(`ui.discipline.${p.discipline}`, { defaultValue: String(p.discipline) })}: ${text}`
  if (p.file != null) text = `${p.file}: ${text}`
  return text
}
