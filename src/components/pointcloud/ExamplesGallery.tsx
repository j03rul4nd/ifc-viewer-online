// ─── Examples gallery + scan covers ──────────────────────────────────────────
// Curated captures (manifest: lib/addmedia/examples) as cards with a cover,
// a plain-language type badge, source and licence. One tap downloads the file
// and hands it to the app's drop routing (addMediaStore), the same path a drop
// takes, so it works with no IFC in the scene. Covers that the manifest does
// not ship are drawn from the loaded cloud (lib/addmedia/cover) and cached.

import React, { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useShallow } from 'zustand/react/shallow'
import type { ViewerAPI } from '../../lib/viewer'
import {
  DEFAULT_MANIFEST_URL, exampleFileName, localized, parseExamplesManifest, pickVariant, type RealityExample,
} from '../../lib/addmedia/examples'
import { fallbackCover, readCover, renderPointCover, writeCover } from '../../lib/addmedia/cover'
import { isLowMemoryDevice } from '../../lib/geo/scene-budget'
import { useAddMediaStore } from '../../stores/addMediaStore'
import { usePointCloudStore } from '../../stores/pointCloudStore'
import { haptic } from '../../lib/haptics'

export type CaptureType = 'lidar' | 'photogrammetry' | 'splat' | 'colmap'

const LASER = new Set(['las', 'laz', 'copc', 'e57', 'pts', 'ptx'])

/** Plain-language type of a scan from its format; null when the format does not say. */
export function captureTypeOf(format: string, kind?: string): CaptureType | null {
  if (kind === 'splat') return 'splat'
  if (kind === 'colmap') return 'colmap'
  const f = format.toLowerCase()
  if (LASER.has(f)) return 'lidar'
  return null
}

export function TypeBadge({ type }: { type: CaptureType }) {
  const { t } = useTranslation('addmedia')
  return (
    <span
      title={t(`typeHelp.${type}`)}
      data-testid={`type-badge-${type}`}
      className="inline-flex items-center rounded-full px-1.5 py-[1px] text-[10.5px] font-semibold tracking-wide uppercase bg-[var(--surface-2)] text-[var(--accent-text)] border border-[var(--border)]"
    >
      {t(`types.${type}`)}
    </span>
  )
}

const manifestUrl = (import.meta.env.VITE_REALITY_EXAMPLES_URL as string | undefined) || DEFAULT_MANIFEST_URL
let manifestPromise: Promise<RealityExample[]> | null = null
function loadManifest(): Promise<RealityExample[]> {
  manifestPromise ??= fetch(manifestUrl)
    .then((r) => (r.ok ? r.json() : null))
    .then((j) => parseExamplesManifest(j, manifestUrl))
    .catch(() => { manifestPromise = null; return [] })
  return manifestPromise
}

function useCover(key: string | null): string | null {
  const cached = useAddMediaStore((s) => (key ? s.covers[key] : undefined))
  const setCover = useAddMediaStore((s) => s.setCover)
  useEffect(() => {
    if (!key || cached) return
    const stored = readCover(key)
    if (stored) setCover(key, stored)
  }, [key, cached, setCover])
  return cached ?? null
}

function CoverTile({ src, size, label }: { src: string | null; size: number; label: string }) {
  // No cover yet (example not loaded, cloud decoding): a drawn stand-in, never an empty slot.
  const fallback = useMemo(() => (src ? null : fallbackCover(label, Math.max(64, size * 2))), [src, label, size])
  const shown = src ?? fallback
  return shown
    ? <img src={shown} alt="" width={size} height={size} className="rounded-[8px] object-cover shrink-0 bg-[var(--surface-2)]" style={{ width: size, height: size }} />
    : (
      <span aria-hidden="true" className="rounded-[8px] shrink-0 grid place-items-center bg-[var(--surface-2)] text-[var(--accent-text)] text-[11px] font-semibold" style={{ width: size, height: size }}>
        {label.slice(0, 2).toUpperCase()}
      </span>
    )
}

/** Cover for a row of the scan list: the example's cover if it came from one, else its own. */
export function ScanCover({ fileName, fileKey, size = 40 }: { fileName: string; fileKey: string; size?: number }) {
  const exampleId = useAddMediaStore((s) => s.exampleOf[fileName])
  const own = useCover(fileKey)
  const fromExample = useCover(exampleId ? `example:${exampleId}` : null)
  return <CoverTile src={fromExample ?? own} size={size} label={fileName} />
}

/**
 * Source credit of a layer opened from the examples gallery ("Name · licence"),
 * null for the user's own files.
 */
export function useExampleCredit(fileName: string | null): string | null {
  const exampleId = useAddMediaStore((s) => (fileName ? s.exampleOf[fileName] : undefined))
  const [credit, setCredit] = useState<string | null>(null)
  useEffect(() => {
    if (!exampleId) { setCredit(null); return }
    let live = true
    void loadManifest().then((list) => { if (live) setCredit(list.find((e) => e.id === exampleId)?.attribution ?? null) })
    return () => { live = false }
  }, [exampleId])
  return credit
}

/**
 * Draws a cover for every ready scan that has none yet (once per scan). A
 * sample of 12 k points on a 2D canvas: no GPU work, safe on iPhone.
 */
export function CoverMaker({ viewerApiRef }: { viewerApiRef: React.MutableRefObject<ViewerAPI | null> }) {
  const ready = usePointCloudStore(useShallow((s) => s.clouds
    .filter((c) => c.status === 'ready' && c.pointCount > 0)
    .map((c) => `${c.id}|${c.fileKey}|${c.fileName}`)))
  const setCover = useAddMediaStore((s) => s.setCover)
  useEffect(() => {
    const pcs = viewerApiRef.current?.peekPointClouds()
    if (!pcs) return
    const store = useAddMediaStore.getState()
    for (const row of ready) {
      const [id, fileKey, fileName] = row.split('|')
      const exampleId = store.exampleOf[fileName]
      const key = exampleId ? `example:${exampleId}` : fileKey
      if (store.covers[key] || readCover(key)) continue
      const sample = pcs.samplePoints(id, 12_000)
      if (!sample) continue
      const url = renderPointCover(sample, 160)
      if (!url) continue
      writeCover(key, url)
      setCover(key, url)
    }
  }, [ready, viewerApiRef, setCover])
  return null
}

const GROUP_ORDER: CaptureType[] = ['lidar', 'photogrammetry', 'splat', 'colmap']

/** Examples grouped by plain-language type (LiDAR, splats…), manifest order kept inside a group. */
export function groupExamples(list: readonly RealityExample[]): Array<[CaptureType, RealityExample[]]> {
  const groups = new Map<CaptureType, RealityExample[]>()
  for (const ex of list) {
    const type = captureTypeOf(ex.format, ex.kind) ?? 'lidar'
    const g = groups.get(type) ?? []
    g.push(ex)
    groups.set(type, g)
  }
  return GROUP_ORDER.filter((k) => groups.has(k)).map((k) => [k, groups.get(k)!])
}

export function ExamplesGallery() {
  const { t, i18n } = useTranslation('addmedia')
  const [examples, setExamples] = useState<RealityExample[] | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const request = useAddMediaStore((s) => s.request)
  const noteExample = useAddMediaStore((s) => s.noteExample)

  useEffect(() => { let alive = true; void loadManifest().then((l) => { if (alive) setExamples(l) }); return () => { alive = false } }, [])
  if (!examples || examples.length === 0) return null
  const lowMemory = isLowMemoryDevice()

  const open = async (ex: RealityExample): Promise<void> => {
    haptic('tick')
    setBusy(ex.id); setFailed(null)
    try {
      const variant = pickVariant(ex, lowMemory)
      const res = await fetch(variant.url)
      if (!res.ok) throw new Error(String(res.status))
      const blob = await res.blob()
      const name = exampleFileName(ex, variant)
      noteExample(name, ex.id)
      const files = [new File([blob], name, { type: 'application/octet-stream' })]
      // The fitted model (model.glb + model.json) rides along: the drop routing
      // pairs it by stem and hangs it under the capture. Optional, never fatal.
      if (ex.model) {
        try {
          const [g, j] = await Promise.all([fetch(ex.model.glb), fetch(ex.model.json)])
          if (g.ok && j.ok) {
            files.push(
              new File([await g.blob()], `${ex.id}-model.glb`, { type: 'model/gltf-binary' }),
              new File([await j.blob()], `${ex.id}-model.json`, { type: 'application/json' }),
            )
          }
        } catch { /* the capture still opens on its own */ }
      }
      request(files)
      haptic('success')
    } catch {
      setFailed(ex.id)
    } finally {
      setBusy(null)
    }
  }

  return (
    <section className="flex flex-col gap-2" data-testid="examples-gallery" aria-label={t('examples.title')}>
      <div>
        <div className="text-[13px] font-semibold text-[var(--text)]">{t('examples.title')}</div>
        <div className="text-[12px] text-[var(--text-dim)]">{t('examples.hint')}</div>
      </div>
      <div className="max-h-[min(60vh,560px)] overflow-y-auto overscroll-contain -mx-1 px-1 flex flex-col gap-3" data-testid="examples-scroll">
        {groupExamples(examples).map(([type, list]) => (
          <div key={type} className="flex flex-col gap-1.5" data-testid={`examples-group-${type}`}>
            <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-faint)]">{t(`types.${type}`)}</div>
            <ul className="grid grid-cols-1 gap-2">
              {list.map((ex) => (
                <ExampleCard key={ex.id} ex={ex} lang={i18n.language} busy={busy === ex.id} disabled={busy !== null}
                  failed={failed === ex.id} lowMemory={lowMemory} onOpen={() => void open(ex)} />
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  )
}

function ExampleCard({ ex, lang, busy, disabled, failed, lowMemory, onOpen }: {
  ex: RealityExample; lang: string; busy: boolean; disabled: boolean; failed: boolean; lowMemory: boolean; onOpen: () => void
}) {
  const { t } = useTranslation('addmedia')
  const cached = useCover(`example:${ex.id}`)
  const title = localized(ex.title, lang)
  const type = captureTypeOf(ex.format, ex.kind)
  const variant = pickVariant(ex, lowMemory)
  return (
    <li>
      <button
        type="button"
        data-testid={`example-${ex.id}`}
        disabled={disabled}
        onClick={onOpen}
        aria-busy={busy}
        className="w-full text-left flex gap-3 rounded-[12px] border border-[var(--border)] p-2 min-h-[64px] active:bg-[var(--surface-2)] md:hover:bg-[var(--surface-2)] disabled:opacity-60"
      >
        <CoverTile src={ex.cover ?? cached} size={64} label={title} />
        <span className="flex flex-col min-w-0 flex-1 gap-0.5">
          <span className="flex items-center gap-1.5">
            <span className="text-[13.5px] font-medium text-[var(--text)] truncate">{title}</span>
            {type && <TypeBadge type={type} />}
          </span>
          <span className="text-[11.5px] text-[var(--text-dim)] leading-snug line-clamp-2">{localized(ex.description, lang)}</span>
          <span className="text-[10.5px] text-[var(--text-faint)] truncate">
            {variant.points ? `${t('examples.points', { count: variant.points })} · ` : ''}
            {t('examples.size', { mb: (variant.bytes / 1e6).toFixed(1) })} · {ex.attribution}
          </span>
          {failed && <span className="text-[11.5px] text-[var(--danger)]" role="alert">{t('examples.failed')}</span>}
        </span>
        <span className="self-center shrink-0 text-[12.5px] font-semibold text-[var(--accent-text)] min-w-[44px] text-right">
          {busy ? t('examples.opening') : t('examples.open')}
        </span>
      </button>
    </li>
  )
}
