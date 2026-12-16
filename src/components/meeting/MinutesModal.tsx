// ─── The minutes ─────────────────────────────────────────────────────────────
// What the meeting leaves behind: decisions, actions with owner and date, and
// what was still open from before. Out as formatted text, a spreadsheet, or
// issues (this app's Issues panel, or a BCF file for Revit, Navisworks, Solibri…).

import React, { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import * as Icons from '../Icons'
import { Modal } from '../Modal'
import { useMeetingStore } from '../../stores/meetingStore'
import { usePresentationStore } from '../../stores/presentationStore'
import { useSceneStore } from '../../stores/sceneStore'
import { useBcfStore } from '../../stores/bcfStore'
import { toast } from '../../stores/toastStore'
import { bcfSync, groupMinutes, isOverdue, localDay, type MeetingItem } from '../../lib/meeting/meeting'
import { minutesCsv, minutesHtml, minutesText, type MinutesStrings } from '../../lib/meeting/minutes'
import { downloadBcfBlob } from '../../lib/bcf'
import { downloadBlob } from '../../lib/diffStore'
import { trackFeatureUsed } from '../../lib/analytics'

const author = (): string => {
  try { return localStorage.getItem('bcf-author')?.trim() || 'IFC Viewer' } catch { return 'IFC Viewer' }
}

export default function MinutesModal({ onFinish }: {
  /** Present while playing: the button that leaves the presentation. */
  onFinish?: () => void
}) {
  const { t, i18n } = useTranslation('meeting')
  const items = useMeetingStore((s) => s.items)
  const startedAt = useMeetingStore((s) => s.startedAt)
  const saveFailed = useMeetingStore((s) => s.saveFailed)
  const setOpen = useMeetingStore((s) => s.setMinutesOpen)
  const title = usePresentationStore((s) => s.tour?.title ?? '')
  const models = useSceneStore((s) => s.models)

  const groups = useMemo(() => groupMinutes(items, startedAt), [items, startedAt])
  const empty = groups.decisions.length + groups.actions.length + groups.carried.length === 0

  const strings: MinutesStrings = {
    minutes: t('minutes.title'), models: t('minutes.models'), decisions: t('minutes.decisions'), actions: t('minutes.actions'),
    carried: t('minutes.carried'), action: t('item.action'), decision: t('item.decision'), owner: t('item.owner'), due: t('item.due'),
    view: t('minutes.view'), status: t('minutes.status'), open: t('minutes.open'), done: t('minutes.done'), type: t('item.kind'),
    nothing: t('minutes.empty'),
  }
  const input = {
    title, items, startedAt, strings,
    date: new Intl.DateTimeFormat(i18n.language, { dateStyle: 'long' }).format(startedAt ? new Date(startedAt) : new Date()),
    models: models.map((m) => m.fileName),
  }
  const fileStem = `${(title || t('minutes.title')).replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 60)} ${localDay()}`

  const copy = async (): Promise<void> => {
    const text = minutesText(input)
    try {
      if (typeof ClipboardItem !== 'undefined' && navigator.clipboard.write) {
        await navigator.clipboard.write([new ClipboardItem({
          'text/html': new Blob([minutesHtml(input)], { type: 'text/html' }),
          'text/plain': new Blob([text], { type: 'text/plain' }),
        })])
      } else {
        await navigator.clipboard.writeText(text)
      }
      trackFeatureUsed({ feature: 'meeting_minutes' })
      toast(t('minutes.copied'), 'success')
    } catch {
      toast(t('minutes.copyFailed'), 'error')
    }
  }

  const csv = (): void => {
    void downloadBlob(new Blob([minutesCsv(input)], { type: 'text/csv;charset=utf-8' }), `${fileStem}.csv`)
    trackFeatureUsed({ feature: 'meeting_minutes' })
  }

  /** Put the items in the issue list. Returns the guids they ended up in. */
  const sync = (): { guids: Set<string>; changed: number } => {
    const bcf = useBcfStore.getState()
    const { create, update } = bcfSync(items, bcf.topics, author())
    if (create.length) bcf.addTopics(create)
    for (const u of update) bcf.updateTopic(u.guid, u.patch)
    return {
      guids: new Set(items.map((i) => i.topicGuid ?? i.id)),
      changed: create.length + update.length,
    }
  }
  const toIssues = (): void => {
    const { changed } = sync()
    toast(changed ? t('minutes.issuesAdded', { count: changed }) : t('minutes.issuesNone'), changed ? 'success' : 'info')
  }
  const toBcf = (): void => {
    const { guids } = sync()
    const { topics, exportVersion } = useBcfStore.getState()
    const mine = topics.filter((x) => guids.has(x.guid))
    if (mine.length === 0) { toast(t('minutes.issuesNone'), 'info'); return }
    downloadBcfBlob(mine, `${fileStem}.bcfzip`, exportVersion)
  }

  const btn = 'h-9 px-3 rounded-lg border border-[var(--border-strong)] text-[12.5px] font-medium text-[var(--text)] hover:bg-[var(--surface-2)] disabled:opacity-40'
  return (
    <Modal
      open onClose={() => setOpen(false)} title={t('minutes.title')} description={title || undefined} size="lg"
      footer={(
        <div className="flex flex-wrap items-center gap-2 w-full">
          <button className={`${btn} !bg-[var(--accent)] !text-[var(--accent-contrast)] !border-transparent`} disabled={empty} onClick={() => void copy()}>{t('minutes.copy')}</button>
          <button className={btn} disabled={items.length === 0} onClick={csv}>{t('minutes.csv')}</button>
          <button className={btn} disabled={items.length === 0} onClick={toIssues}>{t('minutes.toIssues')}</button>
          <button className={btn} disabled={items.length === 0} onClick={toBcf}>{t('minutes.bcf')}</button>
          <div className="flex-1" />
          {onFinish && <button className={btn} onClick={onFinish}>{t('minutes.finish')}</button>}
        </div>
      )}
    >
      <div className="overflow-y-auto flex-1 px-4 py-4 flex flex-col gap-5" data-testid="meeting-minutes">
        {saveFailed && (
          <p role="alert" className="m-0 px-3 py-2 rounded-lg border border-[var(--warning)] text-[12.5px] text-[var(--text)]">{t('minutes.notSaved')}</p>
        )}
        {empty && <p className="m-0 text-[13px] text-[var(--text-dim)]">{t('minutes.empty')}</p>}
        <Group title={t('minutes.decisions')} items={groups.decisions} />
        <Group title={t('minutes.actions')} items={groups.actions} />
        <Group title={t('minutes.carried')} items={groups.carried} />
      </div>
    </Modal>
  )
}

function Group({ title, items }: { title: string; items: MeetingItem[] }) {
  const { t } = useTranslation('meeting')
  const update = useMeetingStore((s) => s.updateItem)
  const remove = useMeetingStore((s) => s.removeItem)
  if (items.length === 0) return null
  const field = 'h-9 md:h-8 px-2 rounded-lg bg-transparent border border-transparent hover:border-[var(--border)] focus:border-[var(--accent)] text-[16px] md:text-[12.5px] text-[var(--text)] placeholder-[var(--text-faint)] outline-none'
  return (
    <section>
      <h3 className="m-0 mb-1.5 text-[12px] font-semibold text-[var(--text-dim)]">{title} ({items.length})</h3>
      <ul className="m-0 p-0 list-none flex flex-col divide-y divide-[var(--border)] border-y border-[var(--border)]">
        {items.map((i) => (
          <li key={i.id} className="flex flex-wrap items-center gap-x-1.5 py-1">
            {i.kind === 'action' && (
              <input type="checkbox" checked={i.done} onChange={(e) => update(i.id, { done: e.target.checked })} aria-label={t('minutes.markDone')} className="w-4 h-4 accent-[var(--accent)]" />
            )}
            <div className="flex-1 min-w-[220px]">
              <input value={i.text} onChange={(e) => update(i.id, { text: e.target.value })} aria-label={t('item.text')}
                className={`${field} w-full ${i.done ? 'line-through opacity-60' : ''}`} />
              {i.stepTitle && <div className="px-2 pb-0.5 text-[11.5px] text-[var(--text-faint)] truncate">{i.stepTitle}</div>}
            </div>
            {i.kind === 'action' && (
              <>
                <input value={i.owner ?? ''} onChange={(e) => update(i.id, { owner: e.target.value || undefined })} placeholder={t('item.owner')} aria-label={t('item.owner')} className={`${field} w-[130px]`} />
                <input type="date" value={i.due ?? ''} onChange={(e) => update(i.id, { due: e.target.value || undefined })} aria-label={t('item.due')}
                  title={isOverdue(i) ? t('minutes.overdue') : t('item.due')} className={`${field} w-[136px]`} style={isOverdue(i) ? { color: 'var(--danger)' } : undefined} />
              </>
            )}
            <button onClick={() => remove(i.id)} title={t('minutes.remove')} aria-label={t('minutes.remove')} className="w-9 h-9 md:w-8 md:h-8 flex items-center justify-center rounded-lg text-[var(--text-faint)] hover:text-[var(--danger)] hover:bg-[var(--surface-2)]">
              <Icons.Trash size={13} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
