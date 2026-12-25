// ─── UndrawnNotice ────────────────────────────────────────────────────────────
// One quiet line under a loaded file: how many of its elements have a shape in
// the file and are not in the 3D, and why. Opening it lists them; picking one
// selects it in the model tree, where its properties are. Nothing is shown when
// everything was drawn, and elements without a shape in the file are not counted
// (the RULE_NO_GEOMETRY check reports those).

import { createContext, useContext, useMemo, useState } from 'react'
import type { SpatialElement, SpatialNode, UndrawnElements } from '../../types'
import { appBus } from '../../lib/event-bus'
import { useLoadingT } from '../../i18n/hooks/namespaces'
import { useValidationStore } from '../../stores/validationStore'
import { ChevronIcon } from './glyphs'
import { undrawnLine } from './undrawn-line'

/** Whether this surface may carry the line: the full viewer, not an embed or client mode. */
export const UndrawnNoticeAllowed = createContext(false)

/** Rows shown per reason; a file with thousands must not build thousands of buttons. */
const MAX_ROWS = 50

/** Class and name of the wanted elements, from the model's tree. */
export function namesInTree(tree: readonly SpatialNode[], wanted: ReadonlySet<number>): Map<number, { ifcClass: string; name: string }> {
  const out = new Map<number, { ifcClass: string; name: string }>()
  const visit = (e: SpatialElement): void => {
    if (wanted.has(e.expressId)) out.set(e.expressId, { ifcClass: e.ifcClass, name: e.name })
    e.parts?.forEach(visit)
  }
  const stack = [...tree]
  for (let node = stack.pop(); node; node = stack.pop()) {
    if (wanted.has(node.expressId)) out.set(node.expressId, { ifcClass: node.ifcClass, name: node.name })
    node.containedElements.forEach(visit)
    stack.push(...node.children)
  }
  return out
}

function UndrawnList({ modelId, undrawn }: { modelId: string; undrawn: UndrawnElements }) {
  const { t } = useLoadingT()
  const tree = useValidationStore((s) => s.spatialTrees[modelId])
  const names = useMemo(
    () => namesInTree(tree ?? [], new Set([...undrawn.unsupported, ...undrawn.misplaced])),
    [tree, undrawn],
  )
  const groups = [
    { key: 'unsupported', title: t('undrawn.unsupportedTitle'), ids: undrawn.unsupported },
    { key: 'misplaced', title: t('undrawn.misplacedTitle'), ids: undrawn.misplaced },
  ].filter((g) => g.ids.length > 0)
  return (
    <div className="mt-1 max-h-[180px] overflow-y-auto overscroll-contain">
      {groups.map((g) => (
        <div key={g.key} className="mb-1.5">
          <p className="text-[10.5px] leading-snug text-[var(--text-faint)]">{g.title}</p>
          <ul>
            {g.ids.slice(0, MAX_ROWS).map((id) => {
              const known = names.get(id)
              return (
                <li key={id}>
                  <button
                    type="button"
                    onClick={() => appBus.emit('element:reveal', { modelId, expressId: id })}
                    title={t('undrawn.reveal')}
                    className="w-full min-h-[24px] truncate rounded-[4px] px-1 text-left text-[10.5px] text-[var(--text-dim)] hover:bg-[var(--surface-2)] hover:text-[var(--text)] focus-visible:outline focus-visible:outline-1 focus-visible:outline-[var(--accent)]"
                  >
                    {known ? `${known.ifcClass} · ${known.name}` : `#${id}`}
                  </button>
                </li>
              )
            })}
          </ul>
          {g.ids.length > MAX_ROWS && (
            <p className="px-1 text-[10.5px] text-[var(--text-faint)]">{t('undrawn.more', { count: g.ids.length - MAX_ROWS })}</p>
          )}
        </div>
      ))}
    </div>
  )
}

export function UndrawnNotice({ modelId, undrawn, startOpen = false }: { modelId: string; undrawn: UndrawnElements; startOpen?: boolean }) {
  const { t } = useLoadingT()
  // Follows the row until the user opens or closes the list by hand.
  const [byHand, setByHand] = useState<boolean | null>(null)
  const open = byHand ?? startOpen
  const allowed = useContext(UndrawnNoticeAllowed)
  const line = undrawnLine(undrawn, t)
  if (!line || !allowed) return null
  return (
    <div className="mt-1">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setByHand(!open)}
        className="flex w-full items-start gap-1 rounded-[3px] text-left text-[10.5px] leading-[15px] text-[var(--text-dim)] hover:text-[var(--text)] focus-visible:outline focus-visible:outline-1 focus-visible:outline-[var(--accent)]"
      >
        <ChevronIcon size={10} className={`mt-[2.5px] shrink-0 transition-transform duration-150 ${open ? 'rotate-90' : ''}`} />
        <span>{line}</span>
      </button>
      {open && <UndrawnList modelId={modelId} undrawn={undrawn} />}
    </div>
  )
}
