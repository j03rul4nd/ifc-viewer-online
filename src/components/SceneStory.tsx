// ─── SceneStory ───────────────────────────────────────────────────────────────
// The guided tour a scene can carry (lib/scene-doc/scene-story.ts), shown over
// the canvas where SceneExplorer runs.
//
// A digital twin is easy to open and hard to read: a 3D model with coloured
// posts says nothing to someone who does not know what the colours are, where
// the data comes from, or why it matters. The tour says it, in a few steps,
// next to the thing it is about: the camera goes there, and the text quotes
// the live value of what the step points at ("right now: 9 bikes"), so the
// value of the twin is visible in the first minute instead of left to guess.
//
// It never takes over: the first step keeps the scene's own view, the camera
// moves only when the reader asks for the next step, it folds into a pill
// with ×, and it steps aside on phones while an element's card is open.
//
// Next waits for the scene to settle: its start view lands once the models
// are in (App's presentation shot, 400 ms after the loads go quiet), and a
// step taken before that was undone under the reader's eyes.

import React, { useEffect, useMemo, useState } from 'react'
import { consentFromEventPage } from '../lib/url-params'
import { useTranslation } from 'react-i18next'
import type { ViewerAPI } from '../lib/viewer'
import type { SceneStory as Story } from '../lib/scene-doc/scene-story'
import { fillStoryText, pickText, restingBindings, stepCuts, stepGround } from '../lib/scene-doc/scene-story'
import { useTwinDeviceStore, selectShownReadings } from '../stores/twinDeviceStore'
import { useValidationStore } from '../stores/validationStore'
import { buildCatalog, buildGuidIndex, resolveLocs } from '../lib/twin/devices'
import { bindingItems } from '../lib/scene-explore/explore-items'
import { localizeBindings } from '../lib/twin/localize'
import { measuredWords } from '../lib/twin/label-text'
import { focusElements } from '../lib/scene-explore/focus'
import { useLoadingStore } from '../stores/loadingStore'
import { useSceneStore } from '../stores/sceneStore'
import { useGeoStore } from '../stores/geoStore'
import { useRootHeight } from '../hooks/useRootHeight'

/** Quiet after the last load before a step may move the camera. */
const SETTLE_MS = 1000

interface Props {
  viewerApiRef: React.MutableRefObject<ViewerAPI | null>
  story: Story
  /** An element's card is open: on a phone the tour gets out of its way. */
  cardOpen: boolean
  /** The last step's call to action (a demo that sells something). */
  cta?: { label: string; href: string }
  /** In the whole app a phone has its own bars: the tour waits behind its button there. */
  inApp?: boolean
}

export default function SceneStory({ viewerApiRef, story, cardOpen, cta, inApp }: Props) {
  const { t, i18n } = useTranslation(['viewer', 'common'])
  // The tour of a tunnel stands in the same place, above this.
  const heightRef = useRootHeight('--story-h', 8)
  const [index, setIndex] = useState(0)
  // On a phone inside the event page the visitor came to see the scene: the
  // tour starts folded (its button stays) instead of covering a third of it.
  const [open, setOpen] = useState(() => !((inApp || consentFromEventPage()) && typeof window !== 'undefined' && window.matchMedia?.('(max-width: 640px)').matches))
  const bindings = useTwinDeviceStore((s) => s.bindings)
  const readings = useTwinDeviceStore(selectShownReadings)
  const timeAt = useTwinDeviceStore((s) => s.timeAt)
  const trees = useValidationStore((s) => s.spatialTrees)
  const now = timeAt ?? Date.now()
  const lang = i18n.language || 'en'
  const items = useMemo(() => bindingItems(localizeBindings(bindings, lang), readings, now, measuredWords((k, o) => String(t(k as never, (o ?? {}) as never)), lang)), [bindings, lang, readings, now, t])

  const steps = story.steps
  const step = steps[Math.min(index, steps.length - 1)]
  const item = step.binding ? items.find((it) => it.id === step.binding) ?? null : null
  // A simulated state moves, and it is not live: it says so, once.
  const sourceId = item ? bindings.find((b) => b.id === item.id)?.sourceId : undefined
  const simulated = useTwinDeviceStore((s) => s.sources.some((x) => x.id === sourceId && x.url.startsWith('sim:')))
  const freshness = simulated ? t('explorer.story.simulated') : t('explorer.story.now')
  const saidByRule = simulated && item?.state === 'live' && !!item.ruleName?.toLowerCase().includes(freshness.toLowerCase())

  // A step may show some bindings and let others rest: before, the works, after.
  useEffect(() => { useTwinDeviceStore.getState().setResting(restingBindings(steps, index)) }, [steps, index])

  const loadsActive = useLoadingStore((s) => s.summary.managedActive > 0)
  const hasModels = useSceneStore((s) => s.models.length > 0)
  const [settled, setSettled] = useState(false)
  useEffect(() => {
    if (settled || loadsActive || !hasModels) return
    const timer = window.setTimeout(() => setSettled(true), SETTLE_MS)
    return () => window.clearTimeout(timer)
  }, [settled, loadsActive, hasModels])

  const goTo = async (i: number): Promise<void> => {
    const next = steps[i]
    if (!next) return
    setIndex(i)
    const v = viewerApiRef.current
    if (!v) return
    const cuts = stepCuts(steps, i)
    if (cuts) v.getSections().applyPlanes(cuts)
    const ground = stepGround(steps, i)
    if (ground && useGeoStore.getState().mapMode === 'on') {
      useGeoStore.getState().setSubsurfaceMode(ground)
      void v.getGeo().then((geo) => geo.setSubsurfaceMode(ground))
    }
    if (next.camera) {
      const [px, py, pz] = next.camera.position
      const [tx, ty, tz] = next.camera.target
      v.setCameraLookAt({ x: px, y: py, z: pz }, { x: tx, y: ty, z: tz }, true)
      return
    }
    if (next.binding) {
      const b = bindings.find((x) => x.id === next.binding)
      if (!b) return
      const locs = resolveLocs(b, buildGuidIndex(trees), buildCatalog(trees))
      if (!locs.length) return
      const modelId = locs[0].modelId
      await focusElements(v, locs.filter((l) => l.modelId === modelId).map((l) => l.expressId).slice(0, 500), modelId)
    }
  }

  // The whole app has the file's pill at the foot of the canvas, and bars of its own on a phone.
  const low = inApp ? 'bottom-[62px] max-md:bottom-[calc(var(--mobile-nav-clearance)+8px)]' : 'bottom-12 max-sm:bottom-[4.5rem]'
  if (!open) {
    return (
      <button ref={heightRef} type="button" onClick={() => setOpen(true)} data-testid="scene-story-resume"
        className={`absolute z-[22] ${low} left-1/2 -translate-x-1/2 pointer-events-auto flex items-center gap-1.5 h-8 px-3 rounded-full border border-[var(--border)] bg-[color-mix(in_srgb,var(--surface)_88%,transparent)] backdrop-blur-[8px] shadow-lg text-[12px] font-medium text-[var(--text)] hover:border-[var(--accent)]`}>
        <span aria-hidden>▶</span>{t('explorer.story.resume')}
      </button>
    )
  }
  // On a phone the element's card is a bottom sheet: the tour would sit on it.
  const hiddenOnPhone = cardOpen ? 'max-sm:hidden' : ''

  return (
    <section ref={heightRef}
      className={`absolute z-[22] ${low} left-1/2 -translate-x-1/2 w-[min(460px,calc(100%-1rem))] ${hiddenOnPhone}
        pointer-events-auto rounded-[14px] border border-[var(--border)] bg-[color-mix(in_srgb,var(--surface)_94%,transparent)] backdrop-blur-[10px] shadow-2xl text-[var(--text)]`}
      aria-label={t('explorer.story.label')} data-testid="scene-story">
      <div className="flex items-center gap-2 px-3.5 pt-3">
        <span className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[var(--accent-text)]">{t('explorer.story.label')}</span>
        <span className="text-[10.5px] text-[var(--text-faint)] tabular-nums">{t('explorer.story.step', { n: index + 1, total: steps.length })}</span>
        <span className="flex-1" />
        <button type="button" onClick={() => setOpen(false)} aria-label={t('explorer.story.close')} title={t('explorer.story.close')}
          className="w-7 h-7 -mr-1 flex items-center justify-center rounded-[7px] text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--bg-hover)]">×</button>
      </div>
      <div className="px-3.5 pt-1 pb-3" aria-live="polite">
        <h3 className="text-[15px] font-semibold leading-snug" data-testid="scene-story-title">{pickText(step.title, lang)}</h3>
        <p className="mt-1 text-[13px] leading-relaxed text-[var(--text-dim)]" data-testid="scene-story-text">
          {fillStoryText(pickText(step.text, lang), item?.value ?? null)}
        </p>
        {item && (
          <div className="mt-2 inline-flex items-center gap-2 h-7 px-2.5 rounded-full bg-[color-mix(in_srgb,var(--text-primary)_5%,transparent)] border border-[var(--border)] text-[11.5px]" data-testid="scene-story-live">
            <span className={`w-2 h-2 rounded-full ${item.state === 'live' && !item.measured ? 'animate-pulse' : ''}`} style={{ background: item.state === 'live' ? (item.color ?? '#3fa866') : '#a09e98' }} aria-hidden />
            {/* A measurement tells its own date, and it is not "live". */}
            {!item.measured && !saidByRule && <span className="text-[var(--text-faint)]">{item.state === 'live' ? freshness : t(`explorer.state.${item.state}`)}</span>}
            {item.value !== null && <span className="font-mono tabular-nums text-[var(--text)]">{item.value}</span>}
            {item.state === 'live' && item.ruleName && <span className="text-[var(--text-dim)] truncate max-w-[180px]">{saidByRule && item.value === null ? '' : '· '}{item.ruleName}</span>}
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-1.5 px-3 pb-3">
        <div className="flex items-center gap-1 mr-auto" aria-hidden>
          {steps.map((_, i) => <span key={i} className={`h-1.5 rounded-full transition-all ${i === index ? 'w-4 bg-[var(--accent)]' : 'w-1.5 bg-[color-mix(in_srgb,var(--text-primary)_20%,transparent)]'}`} />)}
        </div>
        {index > 0 && (
          <button type="button" onClick={() => void goTo(index - 1)} data-testid="scene-story-back"
            className="h-8 px-3 rounded-[8px] text-[12px] text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--bg-hover)]">{t('explorer.story.back')}</button>
        )}
        {index < steps.length - 1 ? (
          <button type="button" onClick={() => void goTo(index + 1)} data-testid="scene-story-next" autoFocus disabled={!settled}
            className="h-8 px-3.5 rounded-[8px] text-[12px] font-semibold text-white disabled:opacity-60 disabled:cursor-wait" style={{ background: 'var(--accent)' }}>
            {settled ? t('explorer.story.next') : t('common:status.loading')}
          </button>
        ) : cta ? (
          <>
            <button type="button" onClick={() => setOpen(false)} data-testid="scene-story-finish"
              className="h-8 px-3 whitespace-nowrap rounded-[8px] text-[12px] text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--bg-hover)]">{t('explorer.story.finish')}</button>
            <a href={cta.href} target="_top" data-testid="scene-story-cta"
              className="h-8 px-3.5 flex items-center justify-center whitespace-nowrap rounded-[8px] text-[12px] font-semibold text-white max-sm:order-last max-sm:w-full max-sm:h-10" style={{ background: 'var(--accent)' }}>{cta.label}</a>
          </>
        ) : (
          <button type="button" onClick={() => setOpen(false)} data-testid="scene-story-finish"
            className="h-8 px-3.5 rounded-[8px] text-[12px] font-semibold text-white" style={{ background: 'var(--accent)' }}>{t('explorer.story.finish')}</button>
        )}
      </div>
    </section>
  )
}
