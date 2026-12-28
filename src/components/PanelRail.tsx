// ─── PanelRail ────────────────────────────────────────────────────────────────
// The minimised form of a floating panel. See docs/PANEL_RAIL.md for the study.
//
// Until now a panel was either open or it did not exist. Nine of them lived
// behind two toolbar menus — Vista > Escena, Herramientas > Medir — so nothing
// on screen said the panels existed, nothing said which one was open, switching
// between two of them took four clicks, and there was no way to park one.
//
// This is the pattern VS Code made universal and Onshape, Speckle, Spline and
// Autodesk's viewer all landed on: a permanent rail of icons on the edge, one
// per applicable tool. The panel opens in the lane beside it, and the rail is
// what it collapses back to. Same control both ways — the rule the docked
// columns already follow.
//
// Not draggable, deliberately. Free positioning is what the 3ds Max / Rhino
// generation offered and the reason that generation lost: a panel that can be
// anywhere is in the way somewhere. Content panels already take the whole lane:
// at 1440x900 with the validation drawer open a panel is 788px tall, running
// from the toolbar down over the drawer. There is nowhere better to drag it to.

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { railSlots } from '../lib/ui/panel-rail'

/**
 * One tool, in the form both surfaces read.
 *
 * The desktop rail draws this as a 32px icon; the mobile sheet draws the same
 * item as an icon with its label under it. Neither decides what is in the list.
 * See docs/MOBILE_TOOLS.md.
 */
export interface RailItem {
  id: string
  /** Tooltip and accessible name on the rail; the visible label on mobile. */
  label: string
  icon: React.ReactNode
  open: boolean
  onToggle: () => void
  /** A count worth surfacing — clip planes, loaded models. */
  badge?: number
  /** Something is active inside the tool, when a count would be misleading. */
  dot?: boolean
}

interface PanelRailProps {
  items: RailItem[]
}

/**
 * Below the top corner while there is room. A short viewer (a small embed) slides
 * the rail up instead, so that three tools and "More tools" (150px) stay on it.
 */
const TOP = 'clamp(0.5rem, calc(100% - var(--viewport-chrome-clearance) - 150px), 3.5rem)'

function Mark({ item }: { item: Pick<RailItem, 'badge' | 'dot'> }) {
  // State the rail could not show before: a tool that is doing something while
  // parked. Positioned over the icon because the rail has no room beside it.
  if (item.badge == null && !item.dot) return null
  return (
    <span
      aria-hidden
      className={[
        'absolute -top-0.5 -right-0.5 rounded-full text-[9px] font-semibold leading-none',
        'flex items-center justify-center',
        item.badge != null ? 'min-w-[14px] h-[14px] px-1' : 'w-[7px] h-[7px]',
        'bg-[var(--accent)] text-[var(--accent-contrast)]',
      ].join(' ')}
    >
      {item.badge != null ? item.badge : ''}
    </span>
  )
}

// The open panel is marked, so the rail also answers "which one am I in" — the
// question the closed toolbar menu could not.
const tone = (on: boolean): string => on
  ? 'bg-[var(--bg-surface-raised)] text-[var(--accent-text)] ring-1 ring-inset ring-[var(--border-subtle)]'
  : 'text-[var(--text-faint)] hover:text-[var(--text)] hover:bg-[var(--surface-2)]'

export function PanelRail({ items }: PanelRailProps) {
  const { t } = useTranslation('toolbar')
  const lane = useRef<HTMLDivElement>(null)
  const more = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const [height, setHeight] = useState<number | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const hasItems = items.length > 0

  // The rail used to scroll, without a scrollbar, once it held more icons than
  // fit: over the map in a small embed that hid half the tools from a mouse.
  // It draws what fits and lists the rest under "More tools".
  useLayoutEffect(() => {
    const el = lane.current
    if (!el) return
    const measure = (): void => setHeight(el.clientHeight)
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [hasItems])

  const slots = height === null ? items.length : railSlots(height, items.length)
  const shown = items.slice(0, slots)
  const rest = items.slice(slots)
  const listing = menuOpen && rest.length > 0

  const close = useCallback((): void => setMenuOpen(false), [])
  useEffect(() => {
    if (!listing) return
    const onDown = (e: PointerEvent): void => {
      const at = e.target as Node
      if (!menu.current?.contains(at) && !more.current?.contains(at)) close()
    }
    // Before the panels' own Escape: one press closes the list, not the panel too.
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape') return
      e.stopImmediatePropagation()
      close()
      more.current?.focus()
    }
    window.addEventListener('pointerdown', onDown, true)
    window.addEventListener('keydown', onKey, true)
    return () => {
      window.removeEventListener('pointerdown', onDown, true)
      window.removeEventListener('keydown', onKey, true)
    }
  }, [listing, close])

  // Nothing applicable means no rail at all, rather than an empty strip that
  // costs width and says nothing.
  if (!hasItems) return null

  return (
    <>
      {/* The room the rail has: down to the buttons that stand under it
          (--viewport-chrome-clearance, see useRailReserve). Only measured. */}
      <div ref={lane} aria-hidden className="absolute right-3 w-px invisible pointer-events-none"
        style={{ top: TOP, bottom: 'var(--viewport-chrome-clearance)' }} />
      <div
        role="toolbar"
        aria-orientation="vertical"
        data-testid="panel-rail"
        style={{ top: TOP }}
        className="absolute right-3 z-[19] flex flex-col gap-1 p-1 rounded-xl glass-md border border-[var(--border)] pointer-events-auto select-none"
      >
        {shown.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={item.onToggle}
            title={item.label}
            aria-label={item.label}
            // `aria-pressed` rather than `aria-expanded`: the rail button is a
            // toggle for a region that lives beside it, not a disclosure for
            // content inside the button.
            aria-pressed={item.open}
            className={`relative w-8 h-8 shrink-0 rounded-lg flex items-center justify-center transition-colors ${tone(item.open)}`}
          >
            {item.icon}
            <Mark item={item} />
          </button>
        ))}
        {rest.length > 0 && (
          <button
            ref={more}
            type="button"
            onClick={() => setMenuOpen(!listing)}
            title={t('moreTools')}
            aria-label={t('moreTools')}
            aria-expanded={listing}
            data-testid="panel-rail-more"
            className={`relative w-8 h-8 shrink-0 rounded-lg flex items-center justify-center transition-colors ${tone(listing || rest.some((item) => item.open))}`}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden>
              <circle cx="3" cy="8" r="1.4" /><circle cx="8" cy="8" r="1.4" /><circle cx="13" cy="8" r="1.4" />
            </svg>
            <Mark item={{ dot: rest.some((item) => item.badge != null || item.dot) }} />
          </button>
        )}
      </div>
      {listing && (
        // Beside the rail and over any open panel. It is not inside the rail: the
        // rail's z-index would keep it under the panels. Like them, it may run down over
        // the results drawer (lib/ui/lane.ts).
        <div
          ref={menu}
          role="group"
          aria-label={t('moreTools')}
          data-testid="panel-rail-menu"
          style={{ top: TOP, right: 'var(--panel-rail-clearance)', maxHeight: `calc(100% + var(--lane-drawer-h, 0px) - ${TOP} - 12px)` }}
          className="absolute z-[22] w-[210px] flex flex-col gap-0.5 p-1 rounded-xl glass-md border border-[var(--border)] shadow-2xl pointer-events-auto select-none overflow-y-auto"
        >
          {rest.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => { item.onToggle(); close() }}
              aria-pressed={item.open}
              className={`w-full min-h-8 shrink-0 px-2 py-1 rounded-lg flex items-center gap-2.5 text-left text-[12px] transition-colors ${item.open ? tone(true) : 'text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)]'}`}
            >
              <span className="relative w-5 h-5 shrink-0 flex items-center justify-center">
                {item.icon}
                <Mark item={item} />
              </span>
              <span className="min-w-0">{item.label}</span>
            </button>
          ))}
        </div>
      )}
    </>
  )
}
