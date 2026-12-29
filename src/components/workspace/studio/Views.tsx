// The saved views, as a strip of numbered sheets: what you click is what you
// get. Order is the order they are presented in.

import { useState } from 'react'
import { ArrowDown, ArrowUp, Camera, ListTodo, MessageSquareText, MoreHorizontal, Pencil, RefreshCw, Trash2 } from 'lucide-react'
import { useTx } from '../i18n'
import { inputClass, Primary, Quiet } from '../ui'
import { useRoundOn } from '../sections/round/on'
import { Pop, MenuItem } from '../Pop'
import { MAX_VIEWS, moveView, type SceneView } from '../../../lib/workspace/scenes/views'
import { ViewThumb } from './ViewThumb'

export function Views({ views, active, canSave, busy, onGo, onSave, onSuggest, onChange, onRemove, onRetake, onTask }: {
  views: SceneView[]; active: string | null; canSave: boolean; busy: string | null
  onGo: (v: SceneView) => void; onSave: () => void; onSuggest: () => void
  onChange: (views: SceneView[]) => void; onRemove: (v: SceneView) => void; onRetake: (v: SceneView) => void; onTask: (v: SceneView) => void
}) {
  const tx = useTx()
  const [editing, setEditing] = useState<string | null>(null)
  const [drag, setDrag] = useState<string | null>(null), round = useRoundOn()
  const patch = (id: string, p: Partial<SceneView>) => onChange(views.map((v) => (v.id === id ? { ...v, ...p } : v)))
  return (
    <aside aria-label={tx('Views')} className="shrink-0 flex sm:flex-col gap-2 border-[var(--border)] bg-[var(--bg)] max-sm:order-3 max-sm:border-t max-sm:p-2 max-sm:overflow-x-auto sm:w-[212px] sm:border-r sm:p-3 sm:overflow-y-auto" data-testid="studio-views">
      <button type="button" onClick={onSave} disabled={!canSave || views.length >= MAX_VIEWS || !!busy}
        className="shrink-0 max-sm:w-[104px] max-sm:flex-col max-sm:h-auto max-sm:aspect-[16/10] max-sm:text-[12px] h-[36px] inline-flex items-center justify-center gap-2 rounded-[8px] border border-[var(--border-control)] text-[13px] font-medium hover:bg-[var(--surface-2)] disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]">
        <Camera aria-hidden size={16} className="text-[var(--accent-text)]" />{tx('Save view')}
      </button>
      {views.length === 0 && (
        <div className="max-sm:flex-1 max-sm:min-w-[220px] sm:pt-2 text-[12.5px] text-[var(--text-dim)]">
          <p>{tx('Frame something and save it. Saved views are your presentation.')}</p>
          <Quiet onClick={onSuggest} disabled={!canSave || !!busy} className="mt-2 sm:mt-3 sm:w-full !whitespace-normal !h-auto py-1.5">{busy ?? tx('Make a first set')}</Quiet>
        </div>
      )}
      <ol className="flex sm:flex-col gap-2 sm:gap-3 sm:mt-1">
        {views.map((v, i) => {
          const on = v.id === active
          return (
            <li key={v.id} draggable={editing !== v.id} onDragStart={(e) => { setDrag(v.id); e.dataTransfer.effectAllowed = 'move' }} onDragEnd={() => setDrag(null)}
              onDragOver={(e) => { if (drag) e.preventDefault() }} onDrop={(e) => { if (round && !drag) return; e.preventDefault(); if (drag && drag !== v.id) onChange(moveView(views, drag, i)); setDrag(null) }}
              className={`group relative shrink-0 max-sm:w-[132px] ${drag === v.id ? 'opacity-50' : ''}`}>
              <button type="button" onClick={() => onGo(v)} aria-current={on ? 'true' : undefined}
                className={`block w-full text-left rounded-[8px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]`}>
                <ViewThumb view={v} className={`rounded-[7px] ring-1 ${on ? '!ring-2 ring-[var(--accent)]' : 'ring-[var(--border)]'}`} />
                <span className="mt-1 flex items-baseline gap-1.5 pr-7 text-[12.5px]">
                  <span className="tabular-nums text-[var(--text-dim)]">{i + 1}</span>
                  <span className={`min-w-0 truncate ${on ? 'font-medium' : ''}`} title={v.name}>{v.name}</span>
                  {v.note && <MessageSquareText aria-label={tx('Has a note')} size={12} className="shrink-0 self-center text-[var(--text-faint)]" />}
                </span>
              </button>
              <span className="absolute right-0 bottom-0">
                <Pop label={v.name} width={230} button={({ toggle, ref, open }) => (
                  <button ref={ref} type="button" onClick={toggle} aria-expanded={open} aria-label={tx('Options for {{name}}', { name: v.name })} className="w-[26px] h-[24px] grid place-items-center rounded-[6px] text-[var(--text-dim)] hover:bg-[var(--surface-2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]"><MoreHorizontal aria-hidden size={15} /></button>
                )}>
                  {(close) => (
                    <div className="py-1">
                      <MenuItem icon={<Pencil size={15} />} onClick={() => { close(); setEditing(v.id) }}>{tx('Name and note')}</MenuItem>
                      <MenuItem icon={<RefreshCw size={15} />} onClick={() => { close(); onRetake(v) }}>{tx('Replace with what is on screen')}</MenuItem>
                      <MenuItem icon={<ListTodo size={15} />} onClick={() => { close(); onTask(v) }}>{tx('New task about this view')}</MenuItem>
                      <MenuItem icon={<ArrowUp size={15} />} disabled={i === 0} onClick={() => { close(); onChange(moveView(views, v.id, i - 1)) }}>{tx('Earlier')}</MenuItem>
                      <MenuItem icon={<ArrowDown size={15} />} disabled={i === views.length - 1} onClick={() => { close(); onChange(moveView(views, v.id, i + 1)) }}>{tx('Later')}</MenuItem>
                      <MenuItem icon={<Trash2 size={15} />} danger onClick={() => { close(); onRemove(v) }}>{tx('Remove')}</MenuItem>
                    </div>
                  )}
                </Pop>
              </span>
              {editing === v.id && <EditView view={v} onClose={() => setEditing(null)} onSave={(p) => { patch(v.id, p); setEditing(null) }} />}
            </li>
          )
        })}
      </ol>
    </aside>
  )
}

function EditView({ view, onSave, onClose }: { view: SceneView; onSave: (p: Partial<SceneView>) => void; onClose: () => void }) {
  const tx = useTx()
  const [name, setName] = useState(view.name)
  const [note, setNote] = useState(view.note ?? '')
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (name.trim()) onSave({ name: name.trim(), note: note.trim() || undefined }) }} onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose() } }}
      className="mt-2 space-y-2 max-sm:fixed max-sm:inset-x-0 max-sm:bottom-0 max-sm:z-[60] max-sm:m-0 max-sm:rounded-t-[16px] max-sm:border-t max-sm:border-[var(--border)] max-sm:bg-[var(--surface)] max-sm:p-4">
      <input autoFocus value={name} onFocus={(e) => e.target.select()} onChange={(e) => setName(e.target.value)} aria-label={tx('Name')} className={inputClass} maxLength={80} />
      <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} aria-label={tx('Note')} placeholder={tx('What should people notice here?')} className={`${inputClass} !h-auto py-2`} maxLength={600} />
      <div className="flex gap-2"><Primary type="submit" disabled={!name.trim()}>{tx('Save')}</Primary><Quiet onClick={onClose}>{tx('Cancel')}</Quiet></div>
    </form>
  )
}
