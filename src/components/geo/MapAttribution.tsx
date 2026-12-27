// ─── MapAttribution ───────────────────────────────────────────────────────────
// The map's credits, as the OSMF attribution guidelines allow them to be shown.
//
// The full line sat in the bottom-right corner for as long as the map was on,
// over the controls the viewer puts there. The guidelines do not ask for that:
// the credit may collapse after five seconds or on interaction with the map, as
// long as the user can still find it, here through the "© OpenStreetMap" chip
// that stays in the corner and opens the full list with the licence link.
// The same list is also in the map panel (MapPrivacy), so it is never only a tap away.

import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

/** How long the full credits stay open when the map appears, ms (OSMF: five seconds). */
export const ATTRIBUTION_OPEN_MS = 5000

const OSM_COPYRIGHT = 'https://www.openstreetmap.org/copyright'

/** The bits of a credit line ("© A, © B" or "A · B"), normalised for comparison. */
const creditParts = (line: string): string[] =>
  line.split(/\s*(?:·|,|;)\s*/).map((p) => p.replace(/\(.*?\)/g, '').trim().toLowerCase()).filter(Boolean)

/**
 * The credits, plus one per provenance source actually present in the scene
 * (T-359, D-353): no dataset is drawn without its credit. A source whose
 * credit is already in the list (every part of it named somewhere) adds
 * nothing, and the viewer's own source (empty attribution) never appears. Pure.
 */
export function withSourceCredits(
  list: readonly string[],
  sources: ReadonlyArray<{ attribution: string }>,
): string[] {
  // The base list itself can name a dataset twice (the basemap's own credit
  // and the buildings' one, T-354h c1): a line every part of which is already
  // credited adds nothing, wherever it comes from.
  const out: string[] = []
  const add = (line: string): void => {
    const credit = line.trim()
    if (!credit) return
    const have = out.join(' · ').replace(/\(.*?\)/g, '').toLowerCase()
    const parts = creditParts(credit)
    if (parts.length > 0 && parts.every((p) => have.includes(p))) return
    out.push(credit)
  }
  for (const line of list) add(line)
  for (const src of sources) add(src.attribution)
  return out
}

const AGENCIES = /Geobasis NRW|GeoBasis-DE|basemap\.(?:de|at)|swisstopo|Kartverket|PDOK|Kadaster|ICGC|Institut Cartogràfic|USGS|国土地理院|地理院タイル|Geospatial Information Authority|\bIGN\b|Instituto Geográfico Nacional|Stadt Aachen/i

/**
 * Collapsed chip text. CC BY sources drawn over the map (ESA WorldCover land
 * cover, EOX Sentinel-2 imagery) must stay credited while collapsed, so their
 * short names join OpenStreetMap's; the chip expands to the full lines.
 */
export function collapsedCredit(attributions: readonly string[]): string {
  const parts = ['© OSM']
  if (attributions.some((a) => /WorldCover/i.test(a))) parts.push('ESA')
  if (attributions.some((a) => /\bEOX\b/.test(a))) parts.push('EOX')
  // An official map (national-providers.ts) is what fills the screen: its agency is named too.
  for (const a of attributions) {
    const name = a.match(AGENCIES)?.[0]
    if (name && !parts.includes(name)) parts.push(name)
  }
  // Spain's cadastre: most houses of an estate, its plots and its pools.
  if (attributions.some((a) => /General del Catastro/i.test(a))) parts.push('Catastro')
  return parts.length > 1 ? parts.join(' · ') : '© OpenStreetMap'
}

export function MapAttribution({ attributions }: { attributions: readonly string[] }) {
  const { t } = useTranslation('geo')
  const [open, setOpen] = useState(true)

  useEffect(() => {
    if (!open) return
    const timer = setTimeout(() => setOpen(false), ATTRIBUTION_OPEN_MS)
    // Collapse on the first interaction with the map, not with the chip itself.
    const onPointer = (e: PointerEvent) => {
      if ((e.target as Element | null)?.closest?.('[data-testid="geo-attribution"]')) return
      if ((e.target as Element | null)?.tagName === 'CANVAS') setOpen(false)
    }
    window.addEventListener('pointerdown', onPointer, true)
    return () => { clearTimeout(timer); window.removeEventListener('pointerdown', onPointer, true) }
  }, [open])

  // The camera buttons of that corner stand over the credit, not under it (index.css).
  const credited = attributions.length > 0
  useEffect(() => {
    if (!credited) return
    document.documentElement.dataset.mapCredit = ''
    return () => { delete document.documentElement.dataset.mapCredit }
  }, [credited])

  if (!credited) return null
  return (
    <div
      className="absolute bottom-2 right-2 z-20 pointer-events-auto flex items-end justify-end max-w-[60%]"
      data-testid="geo-attribution"
    >
      {open ? (
        <div className="px-2 py-1 rounded-[6px] text-[9.5px] leading-tight text-[var(--text-dim)] bg-[color-mix(in_srgb,var(--bg-surface)_92%,transparent)] border border-[var(--border)]">
          <a href={OSM_COPYRIGHT} target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:underline">
            {t('attribution.licence')}
          </a>
          {' · '}{attributions.join(' · ')}
          <button
            type="button"
            className="ml-1.5 text-[var(--text-faint)] hover:text-[var(--text)]"
            aria-label={t('attribution.hide')}
            onClick={() => setOpen(false)}
          >
            ×
          </button>
        </div>
      ) : (
        <button
          type="button"
          className="px-1.5 py-0.5 rounded-full text-[9.5px] leading-tight text-[var(--text-dim)] bg-[color-mix(in_srgb,var(--bg-surface)_92%,transparent)] border border-[var(--border)] hover:text-[var(--text)]"
          aria-label={t('attribution.show')}
          title={t('attribution.show')}
          onClick={() => setOpen(true)}
        >
          ⓘ {collapsedCredit(attributions)}
        </button>
      )}
    </div>
  )
}

/** The same credits, always open, for the map panel. */
export function MapCreditsList({ attributions }: { attributions: readonly string[] }) {
  const { t } = useTranslation('geo')
  if (attributions.length === 0) return null
  return (
    <div className="text-[11px] leading-relaxed text-[var(--text-dim)]">
      <a href={OSM_COPYRIGHT} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
        {t('attribution.licence')}
      </a>
      <ul className="mt-1 list-none">
        {attributions.map((a) => <li key={a}>{a}</li>)}
      </ul>
    </div>
  )
}
