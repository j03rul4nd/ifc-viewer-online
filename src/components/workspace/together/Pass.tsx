// Passing something to somebody of the company: one window from everywhere, and
// two presses. Whom it is probably for goes first, and says why.

import { useEffect, useMemo, useRef, useState } from 'react'
import { Send } from 'lucide-react'
import { fileOf } from '../../../lib/evidence/store'
import { useTogether } from '../../../lib/workspace/live/together'
import type { Thing } from '../../../lib/workspace/links/link'
import type { Reach } from '../../../lib/workspace/links/reach'
import { lastOnes, likely, passedTo, type Why } from '../../../lib/workspace/pass/likely'
import { pass } from '../../../lib/workspace/pass/outbox'
import { shareNow, useSharing } from '../../../lib/workspace/share/live'
import { outOf } from '../../../lib/workspace/share/confirmed'
import { mayText } from './may'
import { useLinker } from '../links/useLink'
import { Pop } from '../Pop'
import { ShareWindow } from '../sections/company/ShareLine'
import { inputClass, Primary, Quiet } from '../ui'
import Face from './Face'
import { BeforeOld, useVersionName, type Newer } from './Newer'
import { useG, type Gt } from './strings'

const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'
export interface Passable { of: Thing; name: string; /** Who has it, by name. */ has?: readonly string[]; wrote?: string }

const whyText = (g: Gt, w: Why): string => (w === 'has' ? g('Has it') : w === 'wrote' ? g('Wrote it') : w === 'here' ? g('Is in this project now') : w === 'last' ? g('You passed them something lately') : '')

/** Whether the others can open a thing by its address, or its file has to go, or neither. */
function wayOf(t: Thing, reach: Reach): 'link' | 'share' | 'file' | null {
  if (reach === 'example') return null
  if (reach === 'only-you' || reach === 'loose') return t.kind === 'document' || t.kind === 'photo' ? 'file' : reach === 'only-you' && t.project ? 'share' : null
  return 'link'
}
async function fileFor(x: Passable): Promise<File | null> {
  const b = x.of.id ? await fileOf(x.of.id, 'original') ?? await fileOf(x.of.id, 'work') : null
  return b && new File([b], /\.[a-z0-9]{2,5}$/i.test(x.name) ? x.name : `${x.name || 'photo'}.jpg`, { type: b.type })
}

export function PassButton({ list: asked, row, text }: { list: readonly Passable[]; /** One of many in a list. */ row?: boolean; /** Its word is always seen. */ text?: boolean }) {
  const g = useG(), { on, people } = useTogether(), { linkOf } = useLinker(), named = useVersionName(), { mine } = useSharing(), [last, setLast] = useState<Readonly<Record<string, Newer>>>({})
  const list = asked.map((x): Passable => { const n = last[x.of.id ?? '']; return n ? { ...x, of: n.thing, name: named(n.thing) || x.name.replace(n.label, n.last.label) } : x }), ways = list.map((x) => wayOf(x.of, linkOf(x.of).reach))
  if (!on || people.length < 2 || !list.length || ways.some((w) => !w)) return null
  const stays = list.filter((x, k) => ways[k] === 'link' && outOf(x.of, mine) === 'held')
  return (
    <Pop label={g('Pass on')} width={300} align="end" button={({ toggle, ref, open }) => (
      <button ref={ref} type="button" data-testid="pass" aria-expanded={open} aria-label={g('Pass on')} title={g('Pass it to somebody of your company')} onClick={toggle}
        className={`shrink-0 inline-flex items-center justify-center gap-1.5 h-[44px] min-w-[44px] sm:h-[34px] sm:min-w-[34px] rounded-[8px] text-[13px] text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] ${row ? '' : 'sm:px-2.5'} ${ring}`}>
        <Send aria-hidden size={16} />{!row && <span className={text ? '' : 'max-sm:hidden'}>{g('Pass on')}</span>}</button>)}>
      {(close) => stays.length ? <p role="status" data-testid="pass-held" className="p-3.5 text-[13px] [overflow-wrap:anywhere]">{g('“{{what}}” is only on this computer: nobody else could open it.', { what: stays[0].name })} {mayText(g, stays[0].of.project)}</p> : <Whom list={list} old={<BeforeOld list={list} onLast={(was, x) => setLast({ ...last, [was.id!]: x })} />} share={ways.includes('share') ? list.find((_, k) => ways[k] === 'share')!.of.project : ''} onDone={close} onPass={async (to, note) => {
        const files = (await Promise.all(list.map((x, k) => (ways[k] === 'file' ? fileFor(x) : null)))).flatMap((f) => f ?? []), things = list.filter((_, k) => ways[k] !== 'file').map((x) => ({ thing: x.of, title: x.name.slice(0, 200) })), project = list[0].of.project
        if (files.length && project) things.push({ thing: { kind: 'project', project }, title: '' })
        await pass({ to, note, things, files })
      }} />}
    </Pop>
  )
}

/** The window: a line if one wants, and the faces. Pressing one passes it. */
export function Whom({ list, share, onPass, onDone, old, children }: { /** What goes is not the last one of its line. */ old?: React.ReactNode; list: readonly Passable[]; /** A project that has to be shared first. */ share?: string; onPass: (to: string[], note: string) => Promise<void> | void; onDone: () => void; /** What goes, when it is not said by the page. */ children?: React.ReactNode }) {
  const g = useG(), { people, me, who } = useTogether(), [note, setNote] = useState(''), [many, setMany] = useState<string[] | null>(null), [find, setFind] = useState(''), [asking, setAsking] = useState(false), [first, setFirst] = useState(share ?? '')
  const all = useMemo(() => likely(people, me, { has: list.flatMap((x) => x.has ?? []), wrote: list[0]?.wrote, project: list[0]?.of.project, who, last: lastOnes() }), [people, me, who, list]), shown = all.filter((p) => p.name.toLocaleLowerCase().includes(find.trim().toLocaleLowerCase())), here = new Set(who.map((w) => w.u))
  // On the face, and not on the line: on a phone the line would bring up the letters over the faces.
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => { const t = setTimeout(() => box.current?.querySelector<HTMLElement>('[data-to]')?.focus({ preventScroll: true }), 0); return () => clearTimeout(t) }, [first])
  const go = (to: string[]): void => { passedTo(to); onDone(); void onPass(to, note) }
  const how = useSharing().how[first], [doing, setDoing] = useState(false), [bad, setBad] = useState(false)
  if (first) return (
    <div className="p-3.5 text-[13px]">
      <p>{g('To open it, they need the project. Share it with your company first.')}</p>
      <div className="mt-3"><Primary disabled={doing} onClick={() => setAsking(true)}>{doing ? g('Sharing it: {{pct}} %', { pct: how?.pct ?? 0 }) : g('Share the project')}</Primary></div>
      {bad && <p role="alert" className="mt-2 text-[13px] text-[var(--danger)]">{g('It was not shared. Try again.')}</p>}
      {asking && <ShareWindow onClose={() => setAsking(false)} onShare={(files) => { setAsking(false); setBad(false); setDoing(true); void shareNow(first, files).then((r) => { setDoing(false); if (r === 'fine') setFirst(''); else setBad(true) }) }} />}
    </div>)
  return (
    <div ref={box} data-testid="whom">
      <div className="p-3 border-b border-[var(--border)] space-y-2 empty:hidden">{children}{old}
        <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} aria-label={g('A line, if you want')} placeholder={g('A line, if you want')} className={inputClass} />
        {all.length > 8 && <input value={find} onChange={(e) => setFind(e.target.value)} aria-label={g('Search for a person')} placeholder={g('Search for a person')} className={inputClass} />}</div>
      <ul className="py-1 max-h-[330px] overflow-y-auto">{shown.map((p) => {
        const why = whyText(g, p.why), inside = <><Face name={p.name} on={here.has(p.id)} /><span className="min-w-0 flex-1"><span className="block truncate text-[15px]">{p.name}</span>{why && <span className="block truncate text-[12px] text-[var(--text-dim)]">{why}</span>}</span></>, line = `w-full flex items-center gap-3 px-3 min-h-[50px] text-left hover:bg-[var(--surface-2)] ${ring}`
        return <li key={p.id}>{many ? <label className={`${line} cursor-pointer`}>{inside}<input type="checkbox" checked={many.includes(p.id)} onChange={(e) => setMany(e.target.checked ? [...many, p.id] : many.filter((x) => x !== p.id))} className="h-4 w-4 accent-[var(--accent)]" /></label>
          : <button type="button" data-to={p.id} onClick={() => go([p.id])} className={line}>{inside}</button>}</li>
      })}{!shown.length && <li className="px-3 py-2.5 text-[13px] text-[var(--text-dim)]">{g('Nobody of your company is called that.')}</li>}</ul>
      {all.length > 1 && <div className="p-2 border-t border-[var(--border)] flex items-center justify-between gap-2">{many ? <><Quiet onClick={() => setMany(null)}>{g('Only to one')}</Quiet><Primary disabled={!many.length} onClick={() => go(many)}>{many.length ? g('Pass it to {{n}}', { n: many.length }) : g('Choose who')}</Primary></> : <Quiet className="!border-0" onClick={() => setMany([])}>{g('To several people')}</Quiet>}</div>}
    </div>
  )
}
