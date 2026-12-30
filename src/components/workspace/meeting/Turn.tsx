// One turn: what was finished, what is late, what is on and what waits, with
// large letters. Each thing can be given, moved to another day or finished from
// there with one press, and undone (docs/LINKS.md, M4 and M5).

import { useState, type ReactNode } from 'react'
import { waitOf, type Said, type Wait } from '../../../lib/workspace/meeting/meeting'
import { isLate, isOpen, type Entry } from '../../../lib/workspace/work/work-all'
import { dueText } from '../dates'
import type { All } from '../sections/all-work/data'
import { about, givable, oneOnly } from '../sections/all-work/List'
import { DayPick, Finish, KindIcon, movable, WhoPick } from '../sections/all-work/pick'
import Quick from '../sections/all-work/Quick'
import { useA } from '../sections/all-work/strings'
import { useR, type Rt } from '../sections/round/strings'
import { asideText } from '../sections/round/words'
import { OnlyOf, useMay } from '../together/may'
import { Quiet } from '../ui'
import { useM, type Mt } from './strings'

const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'
/** More than these at once nobody reads on a wall. */
const FIRST = 6

/** The option it is of, and that it does not count. '' when it is of the project. */
export const optionText = (r: Rt, all: Pick<All, 'projects'>, e: Entry): string => { const p = e.aside !== undefined && all.projects.find((x) => x.id === e.projectId); return p ? asideText(r, p, e.aside!) : '' }

export function waitText(m: Mt, w: Wait, name: (id: string) => string): string {
  const who = w.who.map(name).join(', ')
  if (w.how === 'after') return w.on.length === 1 ? (who ? m('First “{{what}}” has to end: {{who}}', { what: w.on[0].title, who }) : m('First “{{what}}” has to end, and nobody has it', { what: w.on[0].title })) : who ? m('{{n}} things have to end first: {{who}}', { n: w.on.length, who }) : m('{{n}} things have to end first, and nobody has them', { n: w.on.length })
  if (w.how === 'look') return who ? m('{{who}} has to look at it', { who }) : m('Somebody has to look at it')
  return who ? m('{{who}} has to answer', { who }) : m('Somebody has to answer')
}

export default function TurnView({ said, all, together, many, add, half, onMade, onOpen }: { said: Said; all: All; /** Of everybody. */ together: boolean; /** What is written small in each line: the rest is known. */ many: 'people' | 'projects' | 'none'; add: { projectId: string; who?: string }; /** Where what is half written in this turn is kept. */ half: string; onMade: (key: string) => void; onOpen: (key: string) => void }) {
  const m = useM(), a = useA(), waits = (e: Entry): string | undefined => { const w = waitOf(e, all.by); return w ? waitText(m, w, all.name) : undefined }, row = { all, many: together ? 'both' as const : many, onOpen }, none = !(together && said.made.length) && !said.ended.length && !said.back.length && !said.late.length && !said.doing.length && !said.waiting.length && !said.next.length && !said.aside.length, rest = together ? [] : said.rest, [all1, setAll1] = useState(false)
  return (
    <div className="mt-8 sm:mt-10 space-y-9">
      <Part title={m('Finished')} list={said.ended} row={(e) => <Row key={e.key} e={e} {...row} />} />
      <Part title={m('Called done, and the last version still has it')} bad list={said.back} row={(e) => <Row key={e.key} e={e} back {...row} />} />
      <Part title={m('Late')} bad list={said.late} row={(e) => <Row key={e.key} e={e} wait={waits(e)} {...row} />} />
      {together && <Part title={m('New problems')} list={said.made} row={(e) => <Row key={e.key} e={e} {...row} />} />}
      <Part title={m('Waiting for somebody')} list={said.waiting} row={(w) => <Row key={w.e.key} e={w.e} wait={waitText(m, w, all.name)} {...row} />} />
      {!together && <Part title={m('Doing now')} list={said.doing} row={(e) => <Row key={e.key} e={e} {...row} />} />}
      {!together && <Part title={m('What comes next')} list={said.next} row={(e) => <Row key={e.key} e={e} wait={waits(e)} {...row} />} />}
      {rest.length > 0 && (none || all1) ? <Part title={m('With no hurry')} list={rest} row={(e) => <Row key={e.key} e={e} {...row} />} />
        : rest.length > 0 && <button type="button" aria-expanded={false} onClick={() => setAll1(true)} className={`min-h-[44px] text-[16px] text-[var(--accent-text)] hover:underline underline-offset-4 rounded-[4px] ${ring}`}>{m('The rest, with no hurry')}</button>}
      <Part title={a('Of options that do not count')} list={said.aside} row={(e) => <Row key={e.key} e={e} wait={waits(e)} {...row} />} />
      {none && !rest.length && <p className="text-[20px] sm:text-[24px] text-[var(--text-dim)]">{together ? m('Nothing was finished, nothing is late and nobody is waiting.') : m('Nothing new to say.')}</p>}
      {/* In one line: whose and for when can be said in it, and if not, it is of whoever has the turn. */}
      <div className="max-w-[640px]"><Quick key={half} guest={half} all={all} seed={add} onMade={onMade} /></div>
    </div>
  )
}
function Part<T>({ title, list, row, bad }: { title: string; list: readonly T[]; row: (x: T) => ReactNode; bad?: boolean }) {
  const m = useM(), [more, setMore] = useState(false); if (!list.length) return null
  return (
    <section><h2 className={`text-[15px] sm:text-[17px] font-medium ${bad ? 'text-[var(--danger)]' : 'text-[var(--text-dim)]'}`}>{title}</h2>
      <ul className="mt-1.5">{(more ? list : list.slice(0, FIRST)).map(row)}</ul>
      {!more && list.length > FIRST && <Quiet className="mt-2 !h-[44px] !text-[15px]" onClick={() => setMore(true)}>{m('See {{n}} more', { n: list.length - FIRST })}</Quiet>}</section>
  )
}

function Row({ e, wait, back, all, many, onOpen }: { e: Entry; wait?: string; /** Called done, and still there. */ back?: boolean; all: All; many: 'people' | 'projects' | 'none' | 'both'; onOpen: (key: string) => void }) {
  const a = useA(), r = useR(), { change: may } = useMay(e.projectId), late = isLate(e, all.today), open = isOpen(e)
  const small = [(many === 'people' || many === 'both') && e.who.map(all.name).join(', '), (many === 'projects' || many === 'both') && all.projects.length > 1 && e.project, optionText(r, all, e), wait].filter(Boolean).join(' · ')
  return (
    <li data-row={e.key} className="flex flex-wrap sm:flex-nowrap items-center gap-x-3 py-2 sm:-ml-1.5">
      {movable(e) ? <Finish e={e} all={all} size={24} onOpen={() => onOpen(e.key)} /> : <span className="shrink-0 grid place-items-center w-[var(--tap,36px)] h-[var(--tap,36px)]"><KindIcon kind={e.kind} size={20} /></span>}
      <button type="button" onClick={() => onOpen(e.key)} className={`flex-1 basis-[200px] min-w-0 min-h-[44px] py-1 text-left rounded-[6px] hover:underline underline-offset-4 decoration-[var(--border-control)] ${ring}`}>
        <span className="block text-[19px] sm:text-[23px] leading-snug tracking-[-0.01em] [overflow-wrap:anywhere]">{e.title}</span>
        {small && <span className="block text-[15px] sm:text-[16px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{small}</span>}
      </button>
      {open && <span className="shrink-0 flex items-center gap-1"><OnlyOf project={e.projectId}>
        {givable(e) && <WhoPick value={e.who} all={all} about={about(e)} single={oneOnly(e)} hand label={a('Who')} onChange={(who) => void all.act([[e, { who }]], who.length ? a('{{who}} has “{{name}}” now.', { who: who.map(all.name).join(', '), name: e.title }) : a('Nobody has “{{name}}” now.', { name: e.title }))} />}
        <DayPick value={e.due} all={all} late={late} label={a('Day')} onChange={(due) => void all.act([[e, { due }]], due ? `“${e.title}”: ${dueText(due).replace(/\.$/, '')}.` : `“${e.title}”: ${a('No day')}.`)} />
      </OnlyOf></span>}
      {back && may && <Quiet className="!h-[var(--tap,36px)] shrink-0" aria-label={a('Open “{{name}}” again', { name: e.title })} onClick={() => void all.act([[e, { col: 'todo' }]], a('“{{name}}” is open again.', { name: e.title }))}>{a('Open again')}</Quiet>}
    </li>
  )
}
