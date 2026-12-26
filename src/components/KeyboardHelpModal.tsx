// ─── KeyboardHelpModal ────────────────────────────────────────────────────────
// Overlay showing all keyboard shortcuts. Toggle with `?` key (when no input
// is focused). Also opened via the `?` button in the Toolbar.

import React, { useEffect, useCallback, useState } from 'react'
import { Modal } from './Modal'
import { isAccountEnabled, openFeatureRequest } from '../stores/cloudAccountStore'
import { useTranslation } from 'react-i18next'
import { getNavStyle, NAV_RULES } from '../lib/nav-style'
import NavStyleSelect from './NavStyleSelect'

// ── Key chip ──────────────────────────────────────────────────────────────────

function Key({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="inline-flex items-center px-1.5 py-[3px] rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface-raised)] text-[11px] font-mono font-medium text-[var(--text)] leading-none min-w-[22px] justify-center">
      {children}
    </kbd>
  )
}

function KeyCombo({ keys }: { keys: string[] }) {
  return (
    <div className="flex items-center gap-1">
      {keys.map((k, i) => (
        <React.Fragment key={i}>
          {i > 0 && <span className="text-[9px] text-[var(--text-faint)]">+</span>}
          <Key>{k}</Key>
        </React.Fragment>
      ))}
    </div>
  )
}

// ── Shortcut row ──────────────────────────────────────────────────────────────

function Row({ label, keys }: { label: string; keys: string[] }) {
  return (
    <div className="flex items-center justify-between gap-4 py-1.5 border-b border-[var(--border-subtle)] last:border-0">
      <span className="text-[11px] text-[var(--text-dim)]">{label}</span>
      <KeyCombo keys={keys} />
    </div>
  )
}

// ── Section ───────────────────────────────────────────────────────────────────

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col">
      <span className="text-[9px] text-[var(--text-faint)] uppercase tracking-wider font-semibold pb-1.5 border-b border-[var(--border-subtle)]">
        {title}
      </span>
      <div className="flex flex-col">
        {children}
      </div>
    </div>
  )
}

// ── Modal ─────────────────────────────────────────────────────────────────────

interface KeyboardHelpModalProps {
  open:    boolean
  onClose: () => void
}

export default function KeyboardHelpModal({ open, onClose }: KeyboardHelpModalProps) {
  const { t: tRaw } = useTranslation('common')
  // Template-literal keys are valid at runtime but the typed union rejects them.
  // Narrow to a plain string→string helper here.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const t = tRaw as (key: string) => string
  const { t: tMeasureRaw } = useTranslation('measurement')
  const { t: tPro } = useTranslation('pro')
  const tm = tMeasureRaw as (key: string) => string

  const [style, setStyle] = useState(getNavStyle)
  useEffect(() => { if (open) setStyle(getNavStyle()) }, [open])

  // '?' also closes — the same key that opens it. Escape, focus and the rest
  // belong to Modal.
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (e.key === '?') { e.preventDefault(); onClose() }
  }, [onClose])

  useEffect(() => {
    if (!open) return
    // From the next press on: the one that opened it is still on its way up to
    // the window, and closed it again before it was ever drawn.
    const timer = setTimeout(() => window.addEventListener('keydown', handleKeyDown), 0)
    return () => { clearTimeout(timer); window.removeEventListener('keydown', handleKeyDown) }
  }, [open, handleKeyDown])

  const g = (key: string) => t(`shortcuts.groups.${key}`)
  const k = (key: string) => t(`shortcuts.keys.${key}`)

  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/.test(navigator.platform)
  const Mod   = isMac ? '⌘' : 'Ctrl'

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('shortcuts.title')}
      size="md"
      footer={isAccountEnabled() ? (
        <button
          onClick={() => { onClose(); openFeatureRequest('help') }}
          className="mr-auto min-h-[32px] px-3 rounded-[8px] border border-[var(--border)] text-[12px] text-[var(--text)] hover:border-[var(--accent)] transition-colors cursor-pointer"
        >
          {tPro('requests.entryTitle')}
        </button>
      ) : undefined}
    >

        {/* Content — 2-column grid on sm+ */}
        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4 overflow-y-auto">

          {/* Mouse, which is where the actual navigation lives and where none of
              it was written down. Panning in particular is unguessable: the
              usual right-drag is taken by the context menu here. */}
          <Section title={g('mouse')}>
            <div className="py-1.5 border-b border-[var(--border-subtle)]"><NavStyleSelect onChange={setStyle} /></div>
            <Row label={k('orbit')}        keys={['Drag']} />
            {/* The eye stays and the head turns: the one people miss when the
                only drag they find goes around the model. */}
            <Row label={k('lookHere')}     keys={[Mod, 'Drag']} />
            <Row label={k('lookMode')}     keys={['L']} />
            <Row label={k('lookBehind')}   keys={['B']} />
            {NAV_RULES[style].map((r) => (
              <Row key={r.job}
                label={k(r.job === 'look' ? 'lookHere' : r.job)}
                keys={[...r.mods.map((m) => (m === 'Ctrl' ? Mod : m)), r.button === 'middle' ? 'Middle drag' : 'Right drag']} />
            ))}
            {/* Right-drag is the pan people reach for and it now works, so it
                is listed first. The other two still pan. */}
            {!NAV_RULES[style].some((r) => r.button === 'right') && <Row label={k('pan')} keys={['Right drag']} />}
            {!NAV_RULES[style].some((r) => r.button === 'middle') && <Row label={k('panMiddle')} keys={['Middle drag']} />}
            <Row label={k('panShift')}     keys={['Shift', 'Drag']} />
            <Row label={k('zoom')}         keys={['Wheel']} />
            <Row label={k('recentre')}     keys={['Double-click']} />
            <Row label={k('contextMenu')}  keys={['Right-click']} />
          </Section>

          {/* Walk mode. Orbiting is the default and the presets above jump
              around the outside; this is the only way to get inside a corridor,
              and none of its keys are guessable from the button that starts it. */}
          <Section title={g('walk')}>
            {/* First, because it is the one that needs no mode and the one
                everybody tries: the keys drive the camera whether or not walk
                mode is on. */}
            <Row label={k('moveAlways')}       keys={['W', 'A', 'S', 'D']} />
            <Row label={k('moveAlwaysHeight')} keys={['Q', 'E']} />
            <Row label={k('moveArrows')}      keys={['←', '↑', '↓', '→']} />
            <Row label={k('mapTurn')}         keys={['Shift', '← ↑ ↓ →']} />
            <Row label={k('inspectMap')}      keys={['O']} />
            <Row label={k('walkToggle')}  keys={['G']} />
            <Row label={k('walkLook')}    keys={['Drag']} />
            <Row label={k('walkRun')}     keys={['Shift', 'Alt']} />
            <Row label={k('walkSpeed')}   keys={['Wheel']} />
            <Row label={k('walkGo')}      keys={['Double-click']} />
            <Row label={k('walkExit')}    keys={['Esc']} />
          </Section>

          <Section title={g('validation')}>
            <Row label={k('search')}    keys={[Mod, 'K']} />
            <Row label={k('validate')}  keys={[Mod, 'Shift', 'V']} />
          </Section>

          <Section title={g('element')}>
            <Row label={k('frameElement')}    keys={['F']} />
            <Row label={k('frameElement')}    keys={['Num .']} />
            <Row label={k('isolateElement')}  keys={['I']} />
            <Row label={k('hideElement')}     keys={['H']} />
            <Row label={k('showAllHidden')}   keys={['Shift', 'H']} />
          </Section>

          <Section title={g('editing')}>
            <Row label={k('undo')}  keys={[Mod, 'Z']} />
            <Row label={k('redo')}  keys={[Mod, 'Shift', 'Z']} />
          </Section>

          <Section title={g('measurement')}>
            <Row label={k('openMeasure')}            keys={['M']} />
            {/* The tool names come from the Measure panel itself, so the two
                can never disagree about what 1–5 are. */}
            <Row label={(['distance', 'path', 'area', 'angle', 'point'] as const).map((id) => tm(`tools.${id}`)).join(' · ')} keys={['1', '…', '5']} />
            <Row label={k('axisLock')}               keys={['Shift']} />
            <Row label={k('finishMeasure')}          keys={['Enter']} />
            <Row label={k('undoPoint')}              keys={['⌫']} />
            <Row label={k('cancelMeasure')}          keys={['Esc']} />
            <Row label={k('deleteSelectedMeasure')}  keys={['Del']} />
          </Section>

          <Section title={g('sections')}>
            <Row label={k('cancelSection')}      keys={['Esc']} />
            <Row label={k('deleteSelectedCut')}  keys={['Del']} />
          </Section>

          <Section title={g('camera')}>
            <Row label={k('isoView')}    keys={['Num5']} />
            <Row label={k('topView')}    keys={['Num7']} />
            <Row label={k('frontView')}  keys={['Num1']} />
            <Row label={k('rightView')}  keys={['Num3']} />
            <Row label={k('oppositeView')} keys={['Num9']} />
            <Row label={k('orbitSteps')}   keys={['Num4 6 8 2']} />
            <Row label={k('frameAll')}     keys={['Home']} />
            <Row label={k('frameAll')}     keys={['Shift', 'Z']} />
          </Section>

          <Section title={g('navigation')}>
            <Row label={k('showShortcuts')}  keys={['?']} />
          </Section>

        </div>
    </Modal>
  )
}
