// What each person thinks: which one, and why, one line each. Nothing is counted
// and nobody wins: whoever decides reads the reasons. Asking somebody is a
// question of the one list of work, with the link of this page.

import { useState } from 'react'
import { Dialog, Field, Primary, Quiet, inputClass, Choose } from '../../../ui'
import { useTx } from '../../../i18n'
import { shortDay } from '../../../dates'
import type { Delivery, Project } from '../../../../../lib/workspace/projects/model'
import { opinionsOf, sayOpinion } from '../../../../../lib/workspace/round/opinions'
import { usePlaces } from '../../../../../lib/evidence/rows'
import { useAll } from '../../all-work/data'
import { make } from '../../all-work/make'
import { DayPick, WhoPick } from '../../all-work/pick'
import { draft, keepDraft } from '../../../../../lib/workspace/keep/draft'
import { loadPerson, savePerson } from '../../../../../lib/workspace/projects/gate'
import { personKey } from '../../../../../lib/workspace/round-send/person'
import { waitingOn } from '../../../../../lib/workspace/round/questions'
import { ME, type Entry } from '../../../../../lib/workspace/work/work-all'
import { useLinker } from '../../../links/useLink'
import Tell from '../../all-work/Tell'
import { Lacks, PersonField, useLacks } from '../../issues/shared'
import { spoke } from '../choosing'
import { useR } from '../strings'
import { big } from './Deciding'
import { useO } from './strings'
import { nameText } from './words'

export interface Solution { /** The option, or '' for the current version. */ pick: string; d: Delivery; name: string }

interface Half { who: string; pick: string; why: string }
/** What somebody told, by mail or aloud: whose it is, and which one they said. */
export interface Heard { who: string; pick: string }
/** It is signed by who thinks it, and it says who wrote it down when it was another: the computer is still of who it was. */
function SayDialog({ project, stream, all, heard, onClose }: { project: Project; stream: string; all: readonly Solution[]; heard?: Heard; onClose: () => void }) {
  const tx = useTx(), o = useO(), key = `opinion:${project.id}|${stream}|${heard ? `heard ${personKey(heard.who)}` : personKey(loadPerson())}`, [half, set] = useState<Half>(() => { const d = draft<Half>(key); return heard ? { who: heard.who || d?.who || '', pick: heard.pick || d?.pick || '', why: d?.why ?? '' } : d ?? { who: loadPerson(), pick: '', why: '' } }), { who, pick, why } = half
  const [mine] = useState(loadPerson), [me, setMe] = useState(mine), [failed, setFailed] = useState(false), [none, setNone] = useState(false)
  // Who answers "B" in a mail gave no reason: what they said is written, and nothing else is asked for.
  const { lacks, press } = useLacks(true, !who.trim(), !heard && !why.trim(), !!heard && !me.trim()), on = all.find((s) => s.d.id === pick)
  const write = (h: Partial<Half>): void => { const next = { ...half, ...h }; set(next); keepDraft(key, next.pick || next.why.trim() ? next : null) }, end = (): void => { keepDraft(key, null); onClose() }
  const go = async (): Promise<void> => {
    if (!on) { setNone(true); return }
    if (heard && !mine) savePerson(me.trim())
    if (!(await sayOpinion(project.id, { who, of: on.d.id, why, by: me }).catch(() => false))) { setFailed(true); return }
    spoke(project.id, stream, who, [on.name, why.trim()].filter(Boolean).join(': ')); end()
  }
  const name = <Field label={o('Who says it')} hint={lacks[0] && <Lacks>{o('Write who says it.')}</Lacks>}><input className={inputClass} value={who} maxLength={120} autoComplete={heard ? 'off' : 'name'} aria-invalid={lacks[0] || undefined} onChange={(e) => write({ who: e.target.value })} /></Field>
  return (
    <Dialog title={!heard ? o('What I think') : heard.who ? o('What {{who}} said', { who: heard.who }) : o('What somebody said')} onClose={onClose} footer={<><Quiet className={big} onClick={end}>{tx('Cancel')}</Quiet><Primary className={big} onClick={() => { setNone(!on); press(() => void go()) }}>{heard ? o('Write it down') : o('Say it')}</Primary></>}>
      <div className="space-y-4">
        {failed && <p role="alert" className="text-[13px] text-[var(--danger)]">{o('It could not be saved. Nothing changed.')}</p>}
        {heard && !heard.who && name}
        <div><Choose label={heard ? o('Which one they would keep') : o('Which one I would keep')} value={pick} onChange={(v) => { write({ pick: v }); setNone(false) }} options={all.map((s) => ({ id: s.d.id, label: s.name }))} />{none && !on && <p className="mt-1 text-[12px]"><Lacks>{o('Choose one of them.')}</Lacks></p>}</div>
        <Field label={heard ? o('Why, if they said it') : o('Why')} hint={lacks[1] && <Lacks>{o('Write why: it is what helps to decide.')}</Lacks>}><textarea rows={2} className={`${inputClass} !h-auto py-2`} value={why} maxLength={300} aria-invalid={lacks[1] || undefined} onChange={(e) => write({ why: e.target.value })} /></Field>
        {!heard && name}
        {heard && (mine ? <p className="text-[13px] text-[var(--text-dim)]">{o('It will say that {{who}} wrote it down.', { who: mine })}</p> : <PersonField me={me} setMe={setMe} lacks={lacks[2]} />)}
      </div>
    </Dialog>
  )
}

/** The link of this page opens for others: when it does not, it is said before anything is copied. */
function useOpens(project: Project, all: readonly Solution[]): boolean { const { linkOf } = useLinker(); return ['company', 'soon'].includes(linkOf({ kind: 'options', project: project.id, id: all[all.length - 1].d.id }).reach) }

/** Who was asked and has not answered: the message for each one, and their answer written down in two presses when it came by mail or aloud. */
function Waiting({ project, stream, all, onHeard }: { project: Project; stream: string; all: readonly Solution[]; onHeard: (h: Heard) => void }) {
  const o = useO(), work = useAll(), [said, setSaid] = useState(''), opens = useOpens(project, all), list = waitingOn(work.work.items, project, stream).filter((x) => x.who !== ME)
  const entry = (n: number): Entry[] => work.entries.filter((e) => 'work' in e.of && e.of.work.n === n)
  if (!list.length) return null
  return (
    <section className="mt-5" data-testid="opinions-waiting">
      <h3 className="text-[14px] font-medium">{o('Waiting for an answer')}</h3>
      {!opens && <p className="mt-1 text-[13px] text-[var(--text-dim)]">{o('Whoever gets it can only open the link if they have the project in their browser, so the message says all that is needed to answer.')}</p>}
      <ul className="mt-1">{list.map(({ who, item }) => { const name = work.name(who); return (
        <li key={who} className="py-3 border-b border-[var(--border)] last:border-b-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2"><span className="min-w-0 flex-1 text-[14px] font-medium [overflow-wrap:anywhere]">{name}</span><Tell who={who} list={entry(item.n)} all={{ ...work, say: (t) => setSaid(t) }} main className="!h-[44px] sm:!h-[34px]" /></div>
          <div role="group" aria-label={o('What {{who}} said', { who: name })} className="mt-2 flex flex-wrap items-center gap-2"><span className="text-[13px] text-[var(--text-dim)]">{o('They already answered:')}</span>{all.map((s) => <Quiet key={s.d.id} className="!h-[44px] sm:!h-[34px]" onClick={() => onHeard({ who: name, pick: s.d.id })}>{s.name}</Quiet>)}</div>
        </li>
      ) })}</ul>
      <p role="status" className="empty:hidden mt-1 text-[13px]">{said}</p>
    </section>
  )
}

function AskDialog({ project, all, title, tell, onClose }: { project: Project; all: readonly Solution[]; title: string; tell: () => string; onClose: () => void }) {
  const tx = useTx(), o = useO(), work = useAll(), [who, setWho] = useState<string[]>([]), [due, setDue] = useState(''), [failed, setFailed] = useState(false), { lacks, press } = useLacks(true, !who.length), opens = useOpens(project, all)
  const go = async (): Promise<void> => {
    const made = await make(work, { kind: 'question', title, text: tell(), who, due, projectId: project.id, more: { links: [{ type: 'options', id: all[all.length - 1].d.id, parent: project.id, label: o('See them side by side') }] } }).catch(() => null)
    if (made) onClose(); else setFailed(true)
  }
  return (
    <Dialog title={o('Ask somebody what they think')} onClose={onClose} footer={<><Quiet className={big} onClick={onClose}>{tx('Cancel')}</Quiet><Primary className={big} onClick={() => press(() => void go())}>{o('Ask')}</Primary></>}>
      <div className="space-y-4">
        {failed && <p role="alert" className="text-[13px] text-[var(--danger)]">{o('It could not be saved. Nothing changed.')}</p>}
        <p className="text-[14px]">{title}</p>
        <div><p className="mb-1 text-[12px] text-[var(--text-dim)]">{o('Who')}</p><WhoPick wide label={o('Who')} value={who} onChange={setWho} all={work} />{lacks[0] && <p className="mt-1 text-[12px]"><Lacks>{o('Choose who you ask.')}</Lacks></p>}</div>
        <div><p className="mb-1 text-[12px] text-[var(--text-dim)]">{o('For when (optional)')}</p><DayPick wide label={o('For when (optional)')} value={due} onChange={setDue} all={work} /></div>
        <p className="text-[13px] text-[var(--text-dim)]">{o('No message is sent: afterwards you copy it and send it yourself.')}{!opens && ` ${o('Whoever gets it can only open the link if they have the project in their browser, so the message says all that is needed to answer.')}`}</p>
      </div>
    </Dialog>
  )
}

export default function Opinions({ project, stream, all, title, tell }: { project: Project; stream: string; all: readonly Solution[]; title: string; /** All that is needed to answer, in words. */ tell: () => string }) {
  const o = useO(), r = useR(), places = usePlaces(project.id), [open, setOpen] = useState<'say' | 'ask' | Heard | null>(null), list = places === 'loading' ? [] : opinionsOf(project, stream, places.rows)
  return (
    <section className="mt-10 max-w-[760px]" data-testid="opinions">
      <h2 className="text-[16px] font-semibold">{o('What each one thinks')}</h2>
      {places !== 'loading' && !places.ok ? <p className="mt-1 text-[14px]">{o('It could not be read in this browser.')}</p>
        : !list.length ? <p className="mt-1 text-[14px] text-[var(--text-dim)]">{o('Nobody has said anything yet.')}</p>
          : <ul className="mt-2">{list.map((x) => { const now = all.find((s) => s.pick === x.pick)?.d.label; return <li key={x.id} className="py-2.5 border-b border-[var(--border)] last:border-b-0 text-[14px] [overflow-wrap:anywhere]"><p><span className="font-medium">{x.who}</span>{x.by && <span className="text-[var(--text-dim)]"> ({o('{{who}} wrote it down', { who: x.by })})</span>} · {x.pick ? nameText(r, project, x.pick) : x.label} · <span className="text-[var(--text-dim)]">{shortDay(x.at)}</span></p>{x.why && <p className="mt-0.5">«{x.why}»</p>}{x.old && <p className="mt-0.5 text-[13px] text-[var(--text-dim)]">{now ? o('It was said of {{label}}, and {{now}} came later.', { label: x.label, now }) : o('It was said of {{label}}, and there is a newer one.', { label: x.label })}</p>}</li> })}</ul>}
      <Waiting project={project} stream={stream} all={all} onHeard={setOpen} />
      <div className="mt-3 flex flex-wrap items-center gap-2"><Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => setOpen('say')}>{o('Say what I think')}</Quiet><Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => setOpen('ask')}>{o('Ask somebody')}</Quiet><Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => setOpen({ who: '', pick: '' })}>{o('Write down what somebody said')}</Quiet></div>
      {open && open !== 'ask' && <SayDialog project={project} stream={stream} all={all} heard={open === 'say' ? undefined : open} onClose={() => setOpen(null)} />}
      {open === 'ask' && <AskDialog project={project} all={all} title={title} tell={tell} onClose={() => setOpen(null)} />}
    </section>
  )
}
