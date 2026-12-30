// ─── ModelInfoPanel ───────────────────────────────────────────────────────────
// Floating panel showing file weight, element count, and memory stats with
// contextual quality indicators so the user understands what the numbers mean.

import React, { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ModelInfo, MemoryStats } from '../types'
import type { GpuBackend } from '../stores/uiStore'
import { useCobieStore } from '../stores/cobieStore'
import { useLaneStore, selectOverlayReservePx } from '../stores/laneStore'
import type { FmTier } from '../lib/cobie/fm-readiness'
import { isRoundOn } from '../lib/workspace/round/flag'

interface ModelInfoPanelProps {
  modelInfo:    ModelInfo
  /** Active model id — lets the panel read the cached COBie/FM-readiness result. */
  modelId?:     string
  memoryStats:  MemoryStats
  isFromCache:  boolean
  qualityScore?: number
  gpuBackend?:  GpuBackend
  /** The page around it already says which file this is. */
  named?:       boolean
}

const FM_COLOR: Record<FmTier, string> = { ready: 'var(--ok)', partial: 'var(--warn)', insufficient: 'var(--danger)' }

function formatBytes(bytes: number): string {
  if (bytes === 0) return '—'
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

function formatCount(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K`
  return n.toString()
}

interface SizeHealth {
  label:   string
  color:   string
  bg:      string
  tip:     string
}

function getSizeHealth(bytes: number, t: (key: string, opts?: Record<string, unknown>) => string): SizeHealth {
  const mb = bytes / 1024 / 1024
  if (bytes === 0) return { label: t('health.unknown'), color: 'var(--text-muted)', bg: 'color-mix(in srgb, var(--text-muted) 12%, transparent)', tip: t('info.sizeUnavailable') }
  if (mb < 1)     return { label: t('health.tiny'),    color: 'var(--ok)', bg: 'color-mix(in srgb, var(--ok) 12%, transparent)', tip: t('info.sizeTip.tiny') }
  if (mb < 10)    return { label: t('health.light'),   color: 'var(--ok)', bg: 'color-mix(in srgb, var(--ok) 12%, transparent)', tip: t('info.sizeTip.light') }
  if (mb < 50)    return { label: t('health.normal'),  color: 'var(--info)', bg: 'color-mix(in srgb, var(--info) 12%, transparent)', tip: t('info.sizeTip.normal') }
  if (mb < 150)   return { label: t('health.large'),   color: 'var(--warn)', bg: 'color-mix(in srgb, var(--warn) 12%, transparent)', tip: t('info.sizeTip.large') }
  return            { label: t('health.heavy'),   color: 'var(--danger)', bg: 'color-mix(in srgb, var(--danger) 12%, transparent)', tip: t('info.sizeTip.heavy') }
}

function getElementHealth(count: number, t: (key: string, opts?: Record<string, unknown>) => string): SizeHealth {
  if (count < 1_000)  return { label: t('health.small'),   color: 'var(--ok)', bg: 'color-mix(in srgb, var(--ok) 12%, transparent)', tip: t('info.elementTip.small') }
  if (count < 10_000) return { label: t('health.typical'), color: 'var(--info)', bg: 'color-mix(in srgb, var(--info) 12%, transparent)', tip: t('info.elementTip.typical') }
  if (count < 50_000) return { label: t('health.complex'), color: 'var(--warn)', bg: 'color-mix(in srgb, var(--warn) 12%, transparent)', tip: t('info.elementTip.complex') }
  return                { label: t('health.dense'),   color: 'var(--danger)', bg: 'color-mix(in srgb, var(--danger) 12%, transparent)', tip: t('info.elementTip.dense') }
}

function HealthBadge({ h }: { h: SizeHealth }) {
  return (
    <span
      title={h.tip}
      className="whitespace-nowrap shrink-0 inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold leading-none cursor-help"
      style={{ color: h.color, background: h.bg }}
    >
      {h.label}
    </span>
  )
}

function Row({ label, value, sub, badge }: {
  label: string; value: string; sub?: string; badge?: SizeHealth
}) {
  return (
    <div className="flex items-center justify-between gap-2 py-1.5 border-b border-[var(--border)] last:border-0">
      <span className="text-[11px] text-[var(--text-dim)] shrink-0">{label}</span>
      <div className="flex items-center gap-1.5 min-w-0">
        {sub && <span className="text-[10px] text-[var(--text-muted)] hidden sm:block truncate">{sub}</span>}
        <span className="text-[12px] text-[var(--text)] font-medium tabular-nums">{value}</span>
        {badge && <HealthBadge h={badge} />}
      </div>
    </div>
  )
}

export default function ModelInfoPanel({ modelInfo, modelId, memoryStats, isFromCache, qualityScore, gpuBackend, named = false }: ModelInfoPanelProps) {
  const { t } = useTranslation('viewer')
  const [expanded, setExpanded] = useState(false)
  // Centred in the width an open content panel leaves free (0 when none).
  const reserve = useLaneStore(selectOverlayReservePx)

  // FM-readiness: present only once a COBie export has been run for this model
  // (the extraction is cached in cobieStore — no eager worker pass).
  const fm = useCobieStore((s) => (modelId ? s.byModel[modelId]?.readiness : undefined))
  const fmTierLabel = fm
    ? fm.tier === 'ready' ? t('fm.ready') : fm.tier === 'partial' ? t('fm.partial') : t('fm.insufficient')
    : ''

  const tAny = t as (key: string, opts?: Record<string, unknown>) => string
  const sizeHealth    = getSizeHealth(modelInfo.fileSize, tAny)
  const elementHealth = getElementHealth(modelInfo.elementCount, tAny)
  const totalMemMB    = memoryStats.heapMB + memoryStats.gpuEstimateMB

  const qualityLabel = qualityScore != null
    ? qualityScore >= 80 ? t('health.acceptable')
    : qualityScore >= 50 ? t('health.improvable')
    : t('health.deficient')
    : ''

  const qualityBadgeLabel = qualityScore != null
    ? qualityScore >= 80 ? t('health.good')
    : qualityScore >= 50 ? t('health.fair')
    : t('health.poor')
    : ''

  return (
    <div
      className="absolute bottom-[76px] sm:bottom-4 -translate-x-1/2 z-[8] select-none pointer-events-auto"
      style={{ left: `calc((100% - ${reserve}px) / 2)`, maxWidth: 'min(320px, calc(100vw - 120px))', minWidth: 200 }}
    >
      {/* Collapsed pill */}
      <button
        onClick={() => setExpanded((e) => !e)}
        className="w-full flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[color-mix(in_srgb,var(--bg-surface)_88%,transparent)] backdrop-blur-[14px] border border-[var(--border)] text-[var(--text-dim)] hover:text-[var(--text)] transition-colors"
      >
        {/* File size badge */}
        <HealthBadge h={sizeHealth} />
        {!named && <span className="text-[11px] font-medium truncate max-w-[140px]" title={modelInfo.fileName}>
          {modelInfo.fileName}
        </span>}
        <span className="text-[11px] text-[var(--text-muted)] tabular-nums ml-auto shrink-0">
          {formatBytes(modelInfo.fileSize)}
        </span>
        {qualityScore != null && (
          <span
            className="shrink-0 px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold border"
            style={(() => {
              const c = qualityScore >= 80 ? 'var(--ok)' : qualityScore >= 50 ? 'var(--warn)' : 'var(--danger)'
              return { color: c, borderColor: `color-mix(in srgb, ${c} 27%, transparent)`, background: `color-mix(in srgb, ${c} 8%, transparent)` }
            })()}
            title={t('info.qualityScore', { score: qualityScore })}
          >
            {qualityScore}
          </span>
        )}
        {fm && (
          <span
            className="shrink-0 px-1.5 py-0.5 rounded-full text-[9px] font-mono font-bold border leading-none"
            style={{ color: FM_COLOR[fm.tier], borderColor: `color-mix(in srgb, ${FM_COLOR[fm.tier]} 27%, transparent)`, background: `color-mix(in srgb, ${FM_COLOR[fm.tier]} 8%, transparent)` }}
            title={t('fm.tip', { score: fm.score })}
          >
            FM {fm.score}
          </span>
        )}
        {/* Which part of the graphics card draws it says nothing to who works with projects. */}
        {!isRoundOn() && gpuBackend && gpuBackend !== 'detecting' && (
          <span
            className="shrink-0 px-1.5 py-0.5 rounded-full text-[9px] font-mono font-semibold border leading-none"
            style={
              gpuBackend === 'webgpu'
                ? { color: 'var(--accent)', borderColor: 'color-mix(in srgb, var(--accent) 27%, transparent)', background: 'color-mix(in srgb, var(--accent) 8%, transparent)' }
                : { color: 'var(--text-muted)', borderColor: 'color-mix(in srgb, var(--text-muted) 27%, transparent)', background: 'color-mix(in srgb, var(--text-muted) 8%, transparent)' }
            }
            title={gpuBackend === 'webgpu' ? t('info.rendererTip.webgpu') : t('info.rendererTip.webgl')}
          >
            {gpuBackend === 'webgpu' ? 'WebGPU' : 'WebGL'}
          </span>
        )}
        <span className="text-[10px] opacity-50">{expanded ? '▲' : '▼'}</span>
      </button>

      {/* Expanded panel */}
      {expanded && (
        <div className="mt-1 px-3 py-2 rounded-lg bg-[color-mix(in_srgb,var(--bg-surface)_92%,transparent)] backdrop-blur-[14px] border border-[var(--border)]">
          <Row
            label={t('info.fileSize')}
            value={modelInfo.fileSize === 0 ? '—' : formatBytes(modelInfo.fileSize)}
            sub={isFromCache ? t('info.fromCache') : undefined}
            badge={sizeHealth}
          />
          <Row
            label={t('info.elements')}
            value={formatCount(modelInfo.elementCount)}
            sub={t('info.categories', { count: modelInfo.categories.length })}
            badge={elementHealth}
          />
          {totalMemMB > 0 && (
            <Row
              label={t('info.memory')}
              value={`${totalMemMB.toFixed(0)} MB`}
              sub={t('info.gpuMemory', { mb: memoryStats.gpuEstimateMB.toFixed(0) })}
            />
          )}

          {qualityScore != null && (
            <Row
              label={t('info.quality')}
              value={`${qualityScore} / 100`}
              sub={qualityLabel}
              badge={{
                label: qualityBadgeLabel,
                color: qualityScore >= 80 ? 'var(--ok)' : qualityScore >= 50 ? 'var(--warn)' : 'var(--danger)',
                bg:    qualityScore >= 80 ? 'color-mix(in srgb, var(--ok) 12%, transparent)' : qualityScore >= 50 ? 'color-mix(in srgb, var(--warn) 12%, transparent)' : 'color-mix(in srgb, var(--danger) 12%, transparent)',
                tip:   t('info.qualityScore', { score: qualityScore }),
              }}
            />
          )}

          {gpuBackend && (
            <Row
              label={t('info.renderer')}
              value={gpuBackend === 'detecting' ? t('info.detecting') : gpuBackend === 'webgpu' ? 'WebGPU' : 'WebGL'}
              badge={
                gpuBackend === 'webgpu'
                  ? { label: 'GPU', color: 'var(--accent)', bg: 'color-mix(in srgb, var(--accent) 12%, transparent)', tip: t('info.rendererTip.webgpu') }
                  : gpuBackend === 'webgl'
                  ? { label: 'GL', color: 'var(--text-muted)', bg: 'color-mix(in srgb, var(--text-muted) 12%, transparent)', tip: t('info.rendererTip.webgl') }
                  : undefined
              }
            />
          )}

          {/* Tip */}
          <p className="mt-2 text-[10px] text-[var(--text-muted)] leading-relaxed">
            {sizeHealth.tip}
          </p>

          {modelInfo.fileSize === 0 && (
            <p className="mt-1 text-[10px] text-[var(--text-muted)] leading-relaxed">
              {t('info.sizeUnavailable')}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
