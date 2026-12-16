// ─── Proxy -> class preview (F4b, D-444) ──────────────────────────────────────
// Loaded lazily by ConfirmFixDialog. One row per group of proxies (same label,
// same suggested class): count, sample names, an editable class, confidence and
// where the suggestion came from. High-confidence groups start checked; medium
// and shape-based (low) ones never do. Each confirmed proxy keeps its
// expressID, GlobalId and relationships.

import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ConfirmPreviewProps } from '../../lib/autofix/types'
import {
  defaultProxySelection, groupProxies, resolveProxyPlan, PROXY_TARGETS, PROXY_TARGET_LABEL,
  type ProxySelection,
} from '../../lib/autofix/confirm/proxy-class'
import type { ProxyTarget } from '../../lib/autofix/proxy'
import type { ProxyProbeResult } from '../../workers/probes/proxy'

export default function ProxyFixPreview({ probe, onSelectionChange }: ConfirmPreviewProps) {
  const { t } = useTranslation('autofix-proxy')
  const data = probe as ProxyProbeResult
  const grouping = useMemo(() => groupProxies(data), [data])
  const [checked, setChecked] = useState<Set<string>>(() => new Set(defaultProxySelection(grouping).groups.map((g) => g.key)))
  const [targets, setTargets] = useState<Record<string, ProxyTarget>>(() =>
    Object.fromEntries(grouping.groups.map((g) => [g.key, g.target])))

  const selected: ProxySelection['groups'] = useMemo(() => grouping.groups
    .filter((g) => checked.has(g.key))
    .map((g) => ({ key: g.key, target: targets[g.key] ?? g.target })), [checked, targets, grouping])
  // Why each left-out proxy is left out (typed proxies are all-or-nothing per type).
  const plan = useMemo(() => resolveProxyPlan(data, { groups: selected }), [data, selected])

  useEffect(() => {
    onSelectionChange(selected.length && plan.diffs.length ? { groups: selected } : null)
  }, [selected, plan, onSelectionChange])

  const toggle = (key: string) => setChecked((prev) => {
    const next = new Set(prev)
    if (next.has(key)) next.delete(key); else next.add(key)
    return next
  })

  if (grouping.groups.length === 0) {
    return <p className="text-[12px] text-[var(--text-dim)]" data-testid="proxy-fix-empty">{t('empty')}</p>
  }

  return (
    <div className="flex flex-col gap-2" data-testid="proxy-fix-preview">
      <p className="text-[12px] text-[var(--text-dim)]">{t('intro')}</p>
      <div className="overflow-x-auto">
        <table className="w-full text-[12px]">
          <thead>
            <tr className="text-left text-[var(--text-dim)]">
              <th className="p-1" />
              <th className="p-1">{t('col.group')}</th>
              <th className="p-1 text-right">{t('col.count')}</th>
              <th className="p-1">{t('col.class')}</th>
              {/* Phones: confidence and source move under the group name. */}
              <th className="p-1 hidden sm:table-cell">{t('col.confidence')}</th>
              <th className="p-1 hidden sm:table-cell">{t('col.source')}</th>
            </tr>
          </thead>
          <tbody>
            {grouping.groups.map((g) => (
              <tr key={g.key} className="border-t border-[var(--border)] align-top" data-testid="proxy-fix-group">
                <td className="p-1">
                  <input
                    type="checkbox"
                    aria-label={t('select', { name: g.label })}
                    checked={checked.has(g.key)}
                    onChange={() => toggle(g.key)}
                  />
                </td>
                <td className="p-1">
                  <div className="text-[var(--text)] break-all">{g.label}</div>
                  {g.samples.length > 0 && (
                    <div className="text-[11px] text-[var(--text-dim)] break-all">{g.samples.join(' · ')}</div>
                  )}
                  <div className="sm:hidden text-[11px] text-[var(--text-dim)]" data-testid="proxy-fix-meta">
                    {t(`confidence.${g.confidence}`)} · {t(`source.${g.source}`)}
                  </div>
                </td>
                <td className="p-1 text-right tabular-nums">{g.ids.length}</td>
                <td className="p-1">
                  <select
                    aria-label={t('col.class')}
                    value={targets[g.key] ?? g.target}
                    onChange={(e) => setTargets((prev) => ({ ...prev, [g.key]: e.target.value as ProxyTarget }))}
                    className="max-w-[9.5rem] sm:max-w-none bg-[var(--surface-2)] border border-[var(--border)] rounded-[6px] px-1 py-0.5"
                  >
                    {PROXY_TARGETS.map((c) => <option key={c} value={c}>{PROXY_TARGET_LABEL[c]}</option>)}
                  </select>
                </td>
                <td className="p-1 hidden sm:table-cell">{t(`confidence.${g.confidence}`)}</td>
                <td className="p-1 hidden sm:table-cell">{t(`source.${g.source}`)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {(plan.skipped.length > 0 || grouping.unmatched > 0 || data.truncated) && (
        <ul className="text-[11px] text-[var(--text-dim)] list-disc pl-4" data-testid="proxy-fix-skipped">
          {plan.skipped.map((s) => (
            <li key={`${s.reason}|${s.typeName}`}>{t(`skip.${s.reason}`, { count: s.ids.length, type: s.typeName })}</li>
          ))}
          {grouping.unmatched > 0 && <li>{t('unmatched', { count: grouping.unmatched })}</li>}
          {data.truncated && <li>{t('truncated')}</li>}
        </ul>
      )}
      <p className="text-[11px] text-[var(--text-dim)]">{t('keeps')}</p>
      <p className="text-[11px] text-[var(--text-dim)]">{t('warning')}</p>
    </div>
  )
}
