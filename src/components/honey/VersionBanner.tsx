// ─── "Another version of {project}?" banner (50-honey-funnel §15, Momento 2) ──
// When a second IFC opened in the session looks like a revision of one already
// loaded, offer the free 3D diff in one click. Inline, dismissible, never modal.
// The decision is the pure `findVersionMatch`; this is wiring.

import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSceneStore } from '../../stores/sceneStore'
import { useValidationStore } from '../../stores/validationStore'
import { modelRegistry } from '../../lib/model-registry'
import { identityFromTree } from '../../lib/model-grouping'
import { findVersionMatch, sampleGuids, type VersionCandidate, type VersionMatch } from '../../lib/honey/version-match'
import { canShowOffer, type OfferSurface } from '../../lib/honey/offer-gate'
import { trackHoney } from '../../lib/honey/events'
import { wasAsked } from '../../lib/compare/any/asked-files'
import { useRevisionStore, runRevision } from '../compare/revisionStore'

const SEEN_KEY = 'ifc.honey.versionBanner'

function seenPairs(): string[] {
  try { return JSON.parse(sessionStorage.getItem(SEEN_KEY) ?? '[]') as string[] } catch { return [] }
}
function noteSeen(key: string): void {
  try { sessionStorage.setItem(SEEN_KEY, JSON.stringify([...new Set([...seenPairs(), key])])) } catch { /* storage blocked */ }
}

export default function VersionBanner({ surface, enabled, onOpenCompare, onCompare }: {
  surface: OfferSurface
  /** The revision comparator is available (feature flag). */
  enabled: boolean
  onOpenCompare: () => void
  /** Compares the two without touching the scene. False: it cannot, and the comparator opens. */
  onCompare?: (baseId: string, headId: string) => boolean
}) {
  const { t } = useTranslation('honey-compare')
  const models = useSceneStore((s) => s.models)
  const trees = useValidationStore((s) => s.spatialTrees)
  const rcPhase = useRevisionStore((s) => s.phase)
  const [match, setMatch] = useState<VersionMatch | null>(null)

  const allowed = enabled && canShowOffer(surface)
  const newest = models.length >= 2 ? models[models.length - 1] : null

  const candidate = useMemo<VersionMatch | null>(() => {
    if (!allowed || !newest || rcPhase !== 'idle') return null
    const desc = (m: { id: string; fileName: string }): VersionCandidate => ({
      id: m.id, fileName: m.fileName,
      projectName: identityFromTree(trees[m.id]).projectName,
      guids: sampleGuids(trees[m.id]),
    })
    return findVersionMatch(models.slice(0, -1).map(desc), desc(newest))
  }, [allowed, newest, models, trees, rcPhase])

  useEffect(() => {
    if (!candidate || match) return
    const key = `${candidate.baseId}>${candidate.headId}`
    // They said "add it" a moment ago.
    if (newest && wasAsked(newest.fileName)) return
    if (seenPairs().includes(key)) return
    noteSeen(key)
    setMatch(candidate)
    trackHoney('version_banner_shown', { reason: candidate.reason })
  }, [candidate, match, newest])

  // The models of the pair went away: the banner goes with them.
  useEffect(() => {
    if (match && !models.some((m) => m.id === match.headId) ) setMatch(null)
  }, [models, match])

  if (!match || !allowed) return null

  const accept = (): void => {
    const m = match
    setMatch(null)
    trackHoney('version_banner_accepted', { reason: m.reason })
    if (onCompare?.(m.baseId, m.headId)) return
    const file = (id: string): File | null => {
      const model = models.find((x) => x.id === id)
      const buf = modelRegistry.getBuffer(id)
      return model && buf && buf.byteLength ? new File([buf], model.fileName) : null
    }
    const a = file(m.baseId), b = file(m.headId)
    if (!a || !b) { onOpenCompare(); return }
    const rs = useRevisionStore.getState()
    rs.setSource('own')
    rs.setSide('a', { files: [a] })
    rs.setSide('b', { files: [b] })
    // Both models are already in the scene: map them instead of loading again.
    void runRevision(async (_files, side) => (side === 'a' ? { [a.name]: m.baseId } : { [b.name]: m.headId }))
    onOpenCompare()
  }
  const dismiss = (): void => {
    setMatch(null)
    trackHoney('version_banner_dismissed')
  }

  return (
    <div
      role="status" data-testid="honey-version-banner"
      className="pointer-events-auto fixed left-1/2 -translate-x-1/2 bottom-[calc(env(safe-area-inset-bottom)+76px)] sm:bottom-6 z-40 w-[min(560px,calc(100vw-24px))] flex flex-wrap items-center gap-2 px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-lg text-[12.5px] text-[var(--text)]"
    >
      <span className="flex-1 min-w-[200px]">{t('banner.text', { project: match.project })}</span>
      <button type="button" onClick={accept} className="h-8 px-3 rounded-lg bg-[var(--accent)] text-[var(--accent-contrast)] text-[12px] font-medium">
        {t('banner.accept')}
      </button>
      <button type="button" onClick={dismiss} aria-label={t('banner.dismiss')} title={t('banner.dismiss')} className="h-8 w-8 rounded-lg text-[var(--text-faint)] hover:text-[var(--text)]">✕</button>
    </div>
  )
}
