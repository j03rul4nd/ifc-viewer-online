// Several things at once: a meeting settles a dozen of them together. Each
// change is made at once, said, and undone with one tap, as with one alone.

import { useEffect, useMemo, useRef, useState } from 'react'
import { isOpen, issueIn, type Entry } from '../../../../lib/workspace/work/work-all'
import type { Change } from '../../../../lib/workspace/work/write'
import { dueText as dayText } from '../../dates'
import { wsLocale } from '../../i18n'
import { MenuItem, Pop } from '../../Pop'
import { inputClass, Primary, Quiet } from '../../ui'
import { many } from '../round/strings'
import type { All } from './data'
import { givable } from './List'
import { ColIcon, DayPick, field, movable, WhoPick } from './pick'
import { linkedEntry } from '../../links/entry'
import { PassButton } from '../../together/Pass'
import { useA } from './strings'
import type { Lane } from '../../../../lib/workspace/theirs/steps'
import { laneText, useLanes } from '../../theirs/use'

export default function Several({ picked, of, all, onAll, onEnd }: { picked: readonly Entry[]; /** How many there are to choose from. */ of: number; all: All; onAll: (on: boolean) => void; onEnd: () => void }) {
  const a = useA(), first = useRef<HTMLInputElement>(null), end = useRef(onEnd), n = (s: string, k: number, v?: Record<string, unknown>): string => many(s, k, wsLocale(), v); end.current = onEnd
  useEffect(() => { first.current?.focus({ preventScroll: true }); const on = (e: KeyboardEvent): void => { if (e.key === 'Escape' && !e.defaultPrevented) end.current() }; addEventListener('keydown', on); return () => removeEventListener('keydown', on) }, [])
  /** A delivery is answered in its sheet: it stays as it is, and it is said. */
  const go = (l: readonly Entry[], c: Change, said: string): void => {
    const left = picked.length - l.length, rest = left ? ` ${n(a('{{n}} stays as it is: a delivery is answered in its own page./{{n}} stay as they are: a delivery is answered in its own page.'), left)}` : ''
    if (!l.length) all.say(rest.trim()); else void all.act(l.map((e) => [e, c] as const), said + rest)
  }
  const lanes = useLanes(picked.length && picked.every((e) => e.projectId === picked[0]!.projectId) ? picked[0]!.projectId : undefined)
  const move = (to: Lane): void => { const l = picked.filter(movable); go(l, { col: to.col, step: to.name ? to.id : '' }, n(a('{{n}} is now in {{where}}./{{n}} are now in {{where}}.'), l.length, { where: laneText(a, to) })) }
  const give = (who: string[]): void => { const l = picked.filter(givable); go(l, { who }, who.length ? n(a('{{who}} has {{n}} more now./{{who}} has {{n}} more now.'), l.length, { who: who.map(all.name).join(', ') }) : n(a('Nobody has {{n}} of them now./Nobody has {{n}} of them now.'), l.length)) }
  const when = (due: string): void => { const l = picked.filter((e) => movable(e) || isOpen(e)); go(l, { due }, due ? n(a('{{n}} is for {{day}}./{{n}} are for {{day}}.'), l.length, { day: dayText(due) }) : n(a('{{n}} has no day now./{{n}} have no day now.'), l.length)) }
  // What was found in a version belongs to its project.
  const take = (projectId: string, where: string): void => {
    const l = picked.filter((e) => movable(e) && !issueIn(e)?.origin), kept = picked.filter((e) => issueIn(e)?.origin).length, said = l.length ? n(a('{{n}} is now in {{where}}./{{n}} are now in {{where}}.'), l.length, { where }) : ''
    const stay = kept ? n(a('{{n}} stays in its project: it was found in one of its versions./{{n}} stay in their project: they were found in one of its versions.'), kept) : ''
    if (l.length) void all.act(l.map((e) => [e, { projectId }] as const), [said, stay].filter(Boolean).join(' ')); else all.say(stay || n(a('{{n}} stays as it is: a delivery is answered in its own page./{{n}} stay as they are: a delivery is answered in its own page.'), picked.length))
  }
  const tag = (label: string): void => { const l = picked.filter(movable), of = l.filter((e) => !e.labels.includes(label)); if (!l.length) go(l, {}, ''); else void all.act(of.map((e) => [e, { labels: [...e.labels, label] }] as const), n(a('{{n}} has the label “{{label}}” now./{{n}} have the label “{{label}}” now.'), l.length, { label })) }
  return (
    <div role="group" aria-label={a('Choose several')} data-testid="several" className="sticky top-[57px] z-[6] mb-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[8px] border border-[var(--border-control)] bg-[var(--surface)] px-3 py-2 shadow-sm">
      <label className="inline-flex items-center gap-2.5 min-h-[var(--tap,40px)] sm:min-h-[34px] text-[13px]"><input ref={first} type="checkbox" checked={of > 0 && picked.length === of} onChange={(e) => onAll(e.target.checked)} className="w-4 h-4 accent-[var(--accent)]" />{a('All of this list')}</label>
      <p role="status" className="text-[13px] font-medium tabular-nums">{picked.length ? n(a('{{n}} chosen/{{n}} chosen'), picked.length) : <span className="font-normal text-[var(--text-dim)]">{a('Tap the ones you want to change.')}</span>}</p>
      {picked.length > 0 && <div className="grid grid-cols-2 gap-2 w-full sm:w-auto sm:flex">
        <Pop label={a('Status')} width={200} button={({ toggle, ref, open }) => <button ref={ref} type="button" onClick={toggle} aria-expanded={open} className={`${field} sm:!w-auto`}>{a('Status')}</button>}>
          {(close) => <div className="py-1">{lanes.map((l) => <MenuItem key={l.id} icon={<ColIcon col={l.col} />} onClick={() => { close(); move(l) }}>{laneText(a, l)}</MenuItem>)}</div>}
        </Pop>
        <span className="sm:w-[120px]"><WhoPick wide single value={[]} all={all} label={a('Who')} empty={a('Who')} onChange={give} /></span>
        <span className="sm:w-[120px]"><DayPick wide value="" all={all} label={a('Day')} empty={a('Day')} onChange={when} /></span>
        {all.projects.length > 0 && <Pop label={a('Project')} width={260} button={({ toggle, ref, open }) => <button ref={ref} type="button" onClick={toggle} aria-expanded={open} className={`${field} sm:!w-auto`}>{a('Project')}</button>}>
          {(close) => <div className="py-1 max-h-[320px] overflow-y-auto">{all.projects.filter((p) => !p.archived).map((p) => <MenuItem key={p.id} onClick={() => { close(); take(p.id, p.name) }}>{p.name}</MenuItem>)}<MenuItem onClick={() => { close(); take('', a('No project')) }}>{a('No project')}</MenuItem></div>}
        </Pop>}
        <Pop label={a('Label')} width={260} button={({ toggle, ref, open }) => <button ref={ref} type="button" onClick={toggle} aria-expanded={open} className={`${field} sm:!w-auto`}>{a('Label')}</button>}>
          {(close) => <Tag all={all} put={(l) => { close(); tag(l) }} />}
        </Pop>
        <span className={`${field} sm:!w-auto !p-0 grid place-items-center empty:hidden [&>button]:w-full`}><PassButton text list={picked.map((e) => { const x = linkedEntry(a, e); return { of: x.of, name: x.name, has: x.has, wrote: x.wrote } })} /></span>
        <button type="button" onClick={() => void all.erase(picked)} className={`${field} sm:!w-auto !text-[var(--danger)]`}>{a('Delete')}</button>
      </div>}
      <Quiet className="ml-auto" onClick={onEnd}>{a('Finish choosing')}</Quiet>
    </div>
  )
}

/** One that is in use already, or a new one. */
function Tag({ all, put }: { all: All; put: (label: string) => void }) {
  const a = useA(), [text, setText] = useState(''), clean = text.trim().replace(/^#/, '').slice(0, 40), known = useMemo(() => [...new Set(all.entries.flatMap((e) => e.labels))].sort(), [all.entries]).filter((l) => l.toLowerCase().includes(clean.toLowerCase()))
  return <>
    <form className="flex gap-2 p-2" onSubmit={(e) => { e.preventDefault(); /* As the tasks keep them: with a capital it would be another label. */ if (clean) put(known.find((l) => l.toLowerCase() === clean.toLowerCase()) ?? clean.toLowerCase()) }}><input data-autofocus value={text} maxLength={41} onChange={(e) => setText(e.target.value)} aria-label={a('Label')} placeholder={a('Label')} className={inputClass} /><Primary type="submit" disabled={!clean}>{a('Put it')}</Primary></form>
    {known.length > 0 && <div className="py-1 max-h-[240px] overflow-y-auto border-t border-[var(--border)]">{known.slice(0, 30).map((l) => <MenuItem key={l} onClick={() => put(l)}>{l}</MenuItem>)}</div>}
  </>
}
