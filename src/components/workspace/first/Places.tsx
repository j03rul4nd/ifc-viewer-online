// The five places, full with the example. Only to be looked at: nobody reads it
// with a screen reader and nothing in it can be pressed. The whole is the button.

import type { CSSProperties, ReactNode } from 'react'
import { localDay } from '../../../lib/workspace/work/model'
import { wordIn } from '../../../lib/workspace/example/corner/words'
import { useMood } from '../../covers/useCoverOf'
import { dueText } from '../dates'
import { wsLocale } from '../i18n'
import { useR } from '../sections/round/strings'
import Face from '../together/Face'
import { useP } from './strings'
import { ASKED, pictureOf, THINGS, type Shown, type Thing } from './things'
import './places.css'

export type Place = 'today' | 'projects' | 'work' | 'rules' | 'team'
const dayIn = (n: number): Date => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return d }
const at = (i: number): CSSProperties => ({ '--i': i } as CSSProperties)

function Picture({ of, className = '' }: { of: Shown; className?: string }) {
  const theme = useMood()
  return <span className={`block shrink-0 overflow-hidden aspect-[8/5] bg-[var(--surface-2)] ${className}`}><img src={pictureOf(of, theme)} alt="" draggable={false} className="w-full h-full object-cover" /></span>
}
const Line = ({ i, children, className = '' }: { i: number; children: ReactNode; className?: string }) => <li style={at(i)} className={`f-line flex items-center gap-3 rounded-[8px] px-2 min-h-[52px] ${className}`}>{children}</li>
function Row({ x, i }: { x: Thing; i: number }) {
  const w = wordIn(wsLocale())
  return <Line i={i}>
    <span className="h-[14px] w-[14px] shrink-0 rounded-full border-[1.5px] border-[var(--border-control)]" />
    <span className="flex-1 min-w-0 truncate text-[15px]">{w(x.word)}</span>
    {x.picture ? <Picture of={x.picture} className="w-[56px] rounded-[6px]" /> : <span className="w-[56px] shrink-0 max-sm:hidden" />}
    <span className="w-[92px] shrink-0 text-right text-[13px] text-[var(--text-dim)] max-sm:hidden">{dueText(localDay(dayIn(x.in)))}</span>
    <Face name={x.who} size={24} />
  </Line>
}

function Today() {
  const w = wordIn(wsLocale()), [clash, ...rest] = [THINGS[1], THINGS[3], THINGS[0]]
  return <>
    <div className="f-line flex flex-col sm:flex-row gap-5 sm:gap-7 sm:items-center rounded-[12px]" style={at(0)}>
      <Picture of="clash" className="w-full sm:w-[42%] rounded-[12px]" />
      <div className="min-w-0"><p className="text-[20px] leading-[26px] font-semibold tracking-[-0.01em]">{w(clash.word)}</p><p className="mt-2 text-[15px] leading-[22px] text-[var(--text-dim)]">{w('issue.clash.text')}</p>
        <p className="mt-3 flex items-center gap-2 text-[13px] text-[var(--text-dim)]"><Face name={clash.who} size={24} />{clash.who} · {dueText(localDay(dayIn(clash.in)))}</p></div>
    </div>
    <ul className="mt-4 k-rows">{rest.map((x, i) => <Row key={x.word} x={x} i={i + 1} />)}</ul>
  </>
}
function Projects() {
  const r = useR(), w = wordIn(wsLocale()), models: Array<[Shown, string, string]> = [['walls', r('Architecture'), 'v2'], ['column', r('Structure'), 'v2'], ['duct', r('Air conditioning'), 'v1']]
  return <div className="grid sm:grid-cols-[1.7fr_1fr] gap-x-6 gap-y-4">
    <div className="f-line rounded-[12px]" style={at(0)}><Picture of="whole" className="rounded-[12px]" /><p className="mt-2.5 text-[15px] font-semibold">{w('name')}</p></div>
    <ul className="space-y-3">{models.map(([of, name, v], i) => <Line key={of} i={i + 1}><Picture of={of} className="w-[112px] rounded-[8px]" /><span className="min-w-0 text-[13px]"><span className="block font-medium truncate">{name}</span><span className="text-[var(--text-dim)]">{v}</span></span></Line>)}</ul>
  </div>
}
const Work = () => <ul className="k-rows">{THINGS.map((x, i) => <Row key={x.word} x={x} i={i} />)}</ul>
function Rules() {
  const p = useP(), w = wordIn(wsLocale())
  return <div className="grid sm:grid-cols-[1.15fr_1fr] gap-x-7 gap-y-4 items-start">
    <Picture of="door" className="rounded-[12px]" />
    <ul className="k-rows">{ASKED.map(([word, wrong], i) => <Line key={word} i={i}>
      <span className={`h-2 w-2 shrink-0 rounded-full ${wrong ? 'bg-[var(--danger)]' : 'bg-[var(--ok)]'}`} />
      <span className="flex-1 min-w-0 py-2 text-[15px] leading-[20px]">{w(word)}<span className={`block text-[13px] ${wrong ? 'text-[var(--danger)]' : 'text-[var(--text-dim)]'}`}>{wrong ? p('One does not meet it') : p('All meet it')}</span></span>
    </Line>)}</ul>
  </div>
}
function Team() {
  const w = wordIn(wsLocale()), days = [1, 2, 3, 4, 5, 6], letter = new Intl.DateTimeFormat(wsLocale(), { weekday: 'narrow' }), who = [...new Set(THINGS.map((x) => x.who))]
  return <ul className="k-rows">{who.map((name, i) => { const its = THINGS.filter((x) => x.who === name); return (
    <Line key={name} i={i} className="py-3 flex-wrap">
      <Face name={name} size={36} />
      <span className="flex-1 min-w-0"><span className="block text-[15px] font-medium">{name}</span>{its.map((x) => <span key={x.word} className="block truncate text-[13px] leading-[20px] text-[var(--text-dim)]">{w(x.word)}</span>)}</span>
      <span className="flex gap-1.5">{days.map((d) => <span key={d} className="grid justify-items-center gap-1.5 w-[18px]"><span className={`h-[18px] w-[18px] rounded-[6px] ${its.some((x) => x.in === d) ? 'bg-[var(--accent)]' : 'bg-[var(--soft)]'}`} /><span className="text-[12px] leading-none text-[var(--text-dim)]">{letter.format(dayIn(d))}</span></span>)}</span>
    </Line>) })}</ul>
}
const PLACES: Record<Place, () => JSX.Element> = { today: Today, projects: Projects, work: Work, rules: Rules, team: Team }
export default function Places({ place }: { place: Place }) { const P = PLACES[place]; return <div className="f-place" aria-hidden><P /></div> }
