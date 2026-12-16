// ─── One line: what was decided, or what somebody has to do ──────────────────
// Used in the player bar and in the presenter window. Enter saves, so writing a
// decision down costs one sentence and never stops the conversation.

import React, { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { MAX_ITEM_OWNER, MAX_ITEM_TEXT, type MeetingItemKind } from '../../lib/meeting/meeting'

export interface ItemDraft { kind: MeetingItemKind; text: string; owner?: string; due?: string }

const field = 'h-9 md:h-8 px-2.5 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-[16px] md:text-[12.5px] text-[var(--text)] placeholder-[var(--text-faint)] outline-none focus:border-[var(--accent)]'

export default function MeetingItemForm({ owners, onSave, onClose, autoFocus = true }: {
  /** Names already used in this presentation, offered as suggestions. */
  owners: string[]
  onSave: (draft: ItemDraft) => void
  onClose?: () => void
  autoFocus?: boolean
}) {
  const { t } = useTranslation('meeting')
  const [kind, setKind] = useState<MeetingItemKind>('action')
  const [text, setText] = useState('')
  const [owner, setOwner] = useState('')
  const [due, setDue] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const listId = React.useId()
  useEffect(() => { if (autoFocus) input.current?.focus() }, [autoFocus])

  const save = (e: React.FormEvent): void => {
    e.preventDefault()
    const clean = text.trim()
    if (!clean) return
    onSave({ kind, text: clean, ...(kind === 'action' ? { owner: owner.trim() || undefined, due: due || undefined } : {}) })
    // Owner and date stay: the next action is often for the same person.
    setText('')
    input.current?.focus()
  }

  return (
    <form
      onSubmit={save}
      onKeyDown={(e) => { if (e.key === 'Escape' && onClose) { e.preventDefault(); e.stopPropagation(); onClose() } }}
      className="flex flex-wrap items-center gap-1.5"
    >
      <div role="radiogroup" aria-label={t('item.kind')} className="flex rounded-lg border border-[var(--border)] p-0.5">
        {(['action', 'decision'] as const).map((k) => (
          <button
            key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)}
            className={`h-8 md:h-7 px-2.5 rounded-md text-[12px] font-medium transition-colors ${kind === k ? 'bg-[var(--accent)] text-[var(--accent-contrast)]' : 'text-[var(--text-dim)] hover:text-[var(--text)]'}`}
          >
            {t(`item.${k}`)}
          </button>
        ))}
      </div>
      <input
        ref={input} value={text} maxLength={MAX_ITEM_TEXT} onChange={(e) => setText(e.target.value)}
        placeholder={t(kind === 'action' ? 'item.actionPlaceholder' : 'item.decisionPlaceholder')}
        aria-label={t('item.text')} className={`${field} flex-1 min-w-[180px]`}
      />
      {kind === 'action' && (
        <>
          <input
            value={owner} maxLength={MAX_ITEM_OWNER} onChange={(e) => setOwner(e.target.value)} list={listId}
            placeholder={t('item.owner')} aria-label={t('item.owner')} className={`${field} w-[150px]`}
          />
          <datalist id={listId}>{owners.map((o) => <option key={o} value={o} />)}</datalist>
          <input type="date" value={due} onChange={(e) => setDue(e.target.value)} title={t('item.due')} aria-label={t('item.due')} className={`${field} w-[136px]`} />
        </>
      )}
      <button type="submit" disabled={!text.trim()} className="h-9 md:h-8 px-3 rounded-lg bg-[var(--accent)] text-[var(--accent-contrast)] text-[12px] font-semibold disabled:opacity-40">
        {t('item.save')}
      </button>
    </form>
  )
}
