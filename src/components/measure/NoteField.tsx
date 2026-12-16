// A note on a measurement. It grows with the text, saves when you leave it, and
// keeps what was typed even if the row closes or another one is picked first.

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { NOTE_MAX } from '../../lib/measure/measure-file'

export function NoteField({ value, onSave, onDone, touch, autoFocus }: {
  value: string | null
  onSave(note: string | null): void
  onDone?(): void
  touch?: boolean
  autoFocus?: boolean
}) {
  const { t } = useTranslation('measurement')
  const [text, setText] = useState(value ?? '')
  const area = useRef<HTMLTextAreaElement>(null)
  const live = useRef({ text, value, onSave })
  live.current = { text, value, onSave }
  useEffect(() => { setText(value ?? '') }, [value])

  const save = (): void => {
    const { text: now, value: was, onSave: put } = live.current
    const clean = now.trim() || null
    if (clean !== (was ?? null)) put(clean)
  }
  useEffect(() => save, []) // eslint-disable-line react-hooks/exhaustive-deps -- on the way out, whatever is typed

  useLayoutEffect(() => {
    const el = area.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`
  }, [text])

  return (
    <textarea ref={area} rows={1} value={text} maxLength={NOTE_MAX} autoFocus={autoFocus} placeholder={t('rules.notePlaceholder')} aria-label={t('rules.note')}
      enterKeyHint="done"
      onChange={(e) => setText(e.target.value)}
      onBlur={save}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        e.stopPropagation()
        // Enter is done, Shift+Enter is a new line: a note is usually one.
        if ((e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) || e.key === 'Escape') { e.preventDefault(); save(); e.currentTarget.blur(); onDone?.() }
      }}
      className={['block w-full resize-none outline-none border border-[var(--border)] focus:border-[var(--accent)] bg-[var(--surface)] text-[var(--text)] placeholder:text-[var(--text-faint)]',
        // 16 px on a phone, or iOS zooms the page when the field takes focus.
        touch ? 'rounded-[11px] px-3 py-2.5 text-[16px] leading-snug' : 'rounded-[6px] px-2 py-1.5 text-[11px] leading-snug'].join(' ')} />
  )
}
