// The line under what was pressed: what it is, in one press, and one line. The
// day, the piece, its task and what is being seen go with it by themselves.

import { useMemo, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { addDays, isOpen, type Entry } from '../../../../../lib/workspace/work/work-all'
import { readOnDay } from '../../../../../lib/workspace/build-people/said-day'
import { draft, keepDraft } from '../../../../../lib/workspace/keep/draft'
import { piecesOf, type Moved } from '../../../../../lib/workspace/build-people/bar'
import type { All } from '../../all-work/data'
import Quick from '../../all-work/Quick'
import { pill } from '../../all-work/Hint'
import type { Here, Pressed } from '../lanes'
import { Row } from './Rows'
import { kindOf, put, type What } from './put'
import { dayText, useP, type P } from './strings'

export const whatText = (p: P, w: What): string => ({ task: p.t('Task'), review: p.t('A review'), ask: p.t('To find out'), note: p.t('Note'), issue: p.t('Issue'), stage: p.t('Stage') })[w]
const PIECE: readonly What[] = ['task', 'review', 'ask', 'note', 'issue'], BAR: readonly What[] = ['task', 'review', 'ask', 'note', 'issue', 'stage']

export interface WriteProps { all: All; here: Here; at: Pressed; begins: string; stage?: Entry; entries?: readonly Entry[]; onOpen?: (key: string) => void; moved?: ReadonlyMap<string, Moved> }
export default function Write({ all, here, at: given, begins, stage, entries, onOpen, moved }: WriteProps) {
  const p = useP(), { t, lang } = p, key = `bar-what:${here.projectId}`, [chosen, choose] = useState<What>(() => draft<What>(key) ?? 'task'), [files, setFiles] = useState<readonly File[]>([]), [over, setOver] = useState(false), [near, setNear] = useState(false), pick = useRef<HTMLInputElement>(null)
  const setWhat = (w: What): void => { choose(w); keepDraft(key, w === 'task' ? null : w) }
  const piece = given.pieces[0], what = chosen === 'stage' && (piece || stage) ? 'task' : chosen, day = given.to && here.day >= given.day && here.day <= given.to ? here.day : given.day
  // A stage takes the week that was pressed; the rest, the day.
  const at: Pressed = what === 'stage' ? { ...given, to: given.to ?? addDays(given.day, 6) } : { ...given, day, to: undefined }
  const seed = useMemo(() => ({ projectId: here.projectId, kind: kindOf(what), ...(what !== 'note' && what !== 'stage' && day >= all.today ? { day } : {}) }), [here.projectId, what, day, all.today])
  const on = useMemo(() => (piece && entries ? entries.filter((e) => (isOpen(e) || e.as === 'note') && piecesOf(e).some((x) => x.g === piece.guid)) : []), [entries, piece])
  const read = useMemo(() => (day > all.today ? (f: Parameters<typeof readOnDay>[0]) => readOnDay(f, day) : undefined), [day, all.today])
  const own = { read, label: t('Write what has to be done here'), hint: what === 'note' ? t('A note on {{day}}', { day: dayText(day, lang) }) : what === 'stage' ? t('Name of the stage') : what === 'ask' ? t('What has to be found out?') : t('What has to be looked at?'),
    make: async (a: Parameters<typeof put>[0], d: Parameters<typeof put>[1]) => { const m = await put(a, d, { projectId: here.projectId, at, what, begins, files, /* Of a day alone there is nothing to look at. */ picture: piece ? here.picture() : Promise.resolve(null), ...(stage ? { stage: stage.key } : {}) }); if (m) { setFiles([]); setWhat('task') } return m } }
  const take = (l: FileList | null | undefined): void => { if (l?.length) setFiles((x) => [...x, ...l]) }
  return (
    <div data-testid="bar-write" onFocus={() => setNear(true)} className={over ? 'outline outline-2 outline-offset-4 outline-[var(--accent)] rounded-[8px]' : ''}
      onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); e.stopPropagation(); setOver(true) } }} onDragLeave={() => setOver(false)} onDrop={(e) => { if (!e.dataTransfer.files.length) return; e.preventDefault(); e.stopPropagation(); setOver(false); setNear(true); take(e.dataTransfer.files) }}>
      {on.length > 0 && <ul className="k-rows -mx-4 mb-2 max-h-[98px] overflow-y-auto">{on.slice(0, 12).map((e) => <Row key={e.key} e={e} all={all} moved={moved?.get(e.key)} onOpen={() => onOpen?.(e.key)} />)}</ul>}
      {near && <div role="radiogroup" aria-label={t('What it is')} className="mb-2 flex flex-wrap gap-1">{(piece || stage ? PIECE : BAR).map((w) => <button key={w} type="button" role="radio" aria-checked={what === w} onClick={() => setWhat(w)} className={`${pill} px-2.5 ${what === w ? 'bg-[var(--chosen)] font-medium' : 'text-[var(--text-dim)] hover:bg-[var(--soft)]'}`}>{whatText(p, w)}</button>)}</div>}
      <Quick all={all} seed={seed} guest={`bar:${here.projectId}${stage ? `:${stage.key}` : ''}`} own={own} />
      {near && <div className="mt-1.5 flex flex-wrap items-center gap-1">
        {files.map((f, i) => <span key={`${f.name}${i}`} className={`${pill} pl-2.5 pr-1 bg-[var(--soft)] max-w-full`}><span className="truncate">{f.name}</span><button type="button" aria-label={t('Without {{name}}', { name: f.name })} onClick={() => setFiles(files.filter((_, k) => k !== i))} className="grid place-items-center w-6 h-6 rounded-full"><X aria-hidden size={13} /></button></span>)}
        <button type="button" onClick={() => pick.current?.click()} className={`${pill} px-2 text-[var(--text-dim)] hover:text-[var(--text)]`}>{t('Attach a file')}</button>
        <input ref={pick} type="file" multiple hidden onChange={(e) => { take(e.target.files); e.target.value = '' }} />
      </div>}
    </div>
  )
}
