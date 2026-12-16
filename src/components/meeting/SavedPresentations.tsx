// ─── Presentations saved in this browser ─────────────────────────────────────
// The weekly meeting starts from last week's: same stops, open actions on top.

import React, { useState } from 'react'
import { useTranslation } from 'react-i18next'
import * as Icons from '../Icons'
import { useMeetingStore } from '../../stores/meetingStore'
import { usePresentationStore } from '../../stores/presentationStore'
import { useSceneStore } from '../../stores/sceneStore'
import { deletePresentation, loadPresentations, sortForModels } from '../../lib/meeting/storage'

export default function SavedPresentations() {
  const { t, i18n } = useTranslation('meeting')
  const currentId = usePresentationStore((s) => s.tour?.id)
  const models = useSceneStore((s) => s.models)
  const open = useMeetingStore((s) => s.open)
  const [list, setList] = useState(loadPresentations)
  const [shown, setShown] = useState(false)
  // Deleting cannot be undone, so it takes a second press on the same row.
  const [armed, setArmed] = useState<string | null>(null)
  const others = sortForModels(list.filter((p) => p.id !== currentId), models.map((m) => m.fileName))
  if (others.length === 0) return null

  const date = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium' })
  return (
    <div className="px-3 py-2 border-b border-[var(--border)]">
      <button onClick={() => { setList(loadPresentations()); setShown((v) => !v) }} aria-expanded={shown}
        className="flex w-full items-center gap-2 h-8 max-md:h-11 text-left text-[12px] font-medium text-[var(--text-dim)] hover:text-[var(--text)]">
        <Icons.Folder size={13} />
        <span className="flex-1">{t('saved.title', { count: others.length })}</span>
        <Icons.Chevron size={11} className={shown ? 'rotate-90' : ''} />
      </button>
      {shown && (
        <ul className="m-0 p-0 list-none max-h-[180px] overflow-y-auto">
          {others.map((p) => {
            const pending = p.items.filter((i) => i.kind === 'action' && !i.done).length
            return (
              <li key={p.id} className="flex items-center gap-1 rounded-lg hover:bg-[var(--surface-2)]">
                <button onClick={() => { open(p); setShown(false) }} className="flex-1 min-w-0 px-2 py-1.5 text-left">
                  <span className="block text-[12px] text-[var(--text)] truncate">{p.tour.title || p.models[0] || t('saved.untitled')}</span>
                  <span className="block text-[11px] text-[var(--text-faint)] truncate">
                    {[p.updatedAt && date.format(new Date(p.updatedAt)), t('saved.stops', { count: p.tour.steps.length }), pending ? t('saved.pending', { count: pending }) : ''].filter(Boolean).join(' · ')}
                  </span>
                </button>
                <button onBlur={() => setArmed(null)}
                  onClick={() => {
                    if (armed !== p.id) { setArmed(p.id); return }
                    deletePresentation(p.id); setArmed(null); setList(loadPresentations())
                  }}
                  title={t(armed === p.id ? 'saved.confirmDelete' : 'saved.delete')} aria-label={t(armed === p.id ? 'saved.confirmDelete' : 'saved.delete')}
                  className={`h-8 max-md:h-11 shrink-0 flex items-center justify-center rounded-lg hover:text-[var(--danger)] ${armed === p.id ? 'px-2 text-[11px] font-medium text-[var(--danger)]' : 'w-8 max-md:w-11 text-[var(--text-faint)]'}`}>
                  {armed === p.id ? t('saved.confirmDelete') : <Icons.Trash size={12} />}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
