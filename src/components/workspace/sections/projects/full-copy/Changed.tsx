// After a copy came in: what was here and is not as it was. One line for each
// thing that changed, with what it was, and a button that puts it back.

import { useState } from 'react'
import { loadPerson } from '../../../../../lib/workspace/projects/gate'
import { loadProjects } from '../../../../../lib/workspace/projects/store'
import { ME, type Entry } from '../../../../../lib/workspace/work/work-all'
import { dueText, namedDay } from '../../../dates'
import { hoursText } from '../../../hours/data'
import { useH } from '../../../hours/strings'
import { Dialog, Primary, Quiet } from '../../../ui'
import { personOf } from '../../../work/roster'
import { stepText } from '../../../theirs/use'
import { useA } from '../../all-work/strings'
import { NOTHING, type Aside } from '../../../../../lib/workspace/projects/unkept'
import { byWhom, putBack, putHours, putText, textOf, type Changed as One, type HoursChanged, type What } from './changed-parts'
import Apart from './Apart'
import { useC } from './strings'

export default function Changed({ list, hours = [], aside = NOTHING, onClose }: { list: readonly One[]; hours?: readonly HoursChanged[]; aside?: Aside; onClose: () => void }) {
  const c = useC(), a = useA(), h = useH(), [back, setBack] = useState<ReadonlySet<string>>(new Set()), [bad, setBad] = useState(''), [busy, setBusy] = useState('')
  const me = loadPerson(), projects = loadProjects(), name = (id: string): string => (id === ME ? me || a('Me') : personOf(id).name)
  const LABEL: Record<What, string> = { title: a('Title'), col: a('Status'), due: a('Day'), who: a('Who'), projectId: a('Project'), high: a('Urgent'), labels: a('Labels'), text: a('What it is about') }
  const value = (e: Entry, k: What): string => (k === 'col' ? stepText(a, e) : k === 'due' ? (e.due ? dueText(e.due) : a('No day')) : k === 'who' ? e.who.map(name).join(', ') || a('Nobody') : k === 'projectId' ? projects.find((p) => p.id === e.projectId)?.name ?? a('No project') : k === 'high' ? (e.high ? c('Yes') : c('No')) : k === 'labels' ? e.labels.join(', ') || '–' : (k === 'title' ? e.title : textOf(e)) || '–')
  const keep = async (x: One): Promise<void> => { setBusy(x.now.key); setBad(''); const ok = await putBack(x); setBusy(''); if (ok) setBack((l) => new Set([...l, x.now.key])); else setBad(x.now.key) }
  return (
    <Dialog title={c('What changed of what you had')} onClose={onClose} footer={<Primary onClick={onClose}>{c('Close')}</Primary>}>
      {aside.apart?.map((x) => <Apart key={`${x.projectId}|${x.stream}|${x.other.at}|${x.other.by}`} of={x} />)}
      {list.length > 0 && <p className="text-[14px] leading-relaxed">{c('Of each thing the last change stays, whoever made it. Where yours was right, press “Keep mine”.')}</p>}
      {list.length > 0 && <ul className="mt-3 border-t border-[var(--border)]">
        {list.map((x) => {
          const done = back.has(x.now.key), who = byWhom(x, me)
          return (
            <li key={x.now.key} data-testid="copy-changed" className="py-3 border-b border-[var(--border)] flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <h3 className="text-[14px] font-medium [overflow-wrap:anywhere]">{x.was.title}</h3>
                {done ? <p role="status" className="text-[13px] text-[var(--text-dim)]">{c('It is as you had it.')}</p>
                  : x.what.map((k) => <p key={k} className="text-[13px] whitespace-pre-wrap [overflow-wrap:anywhere]"><span className="text-[var(--text-dim)]">{LABEL[k]}: </span><span className="text-[var(--text-dim)]">{value(x.was, k)}</span> → {value(x.now, k)}</p>)}
                {!done && who && <p className="text-[12.5px] text-[var(--text-dim)]">{c('Changed by {{name}}', { name: name(who) })}</p>}
                {bad === x.now.key && <p role="alert" className="text-[13px] text-[var(--danger)]">{a('It was not saved: this browser has no room left.')}</p>}
              </div>
              {!done && <Quiet disabled={busy === x.now.key} aria-label={`${c('Keep mine')}: ${x.was.title}`} onClick={() => void keep(x)}>{c('Keep mine')}</Quiet>}
            </li>
          )
        })}
      </ul>}
      {hours.length > 0 && <section className={list.length ? 'mt-6' : ''} data-testid="copy-hours">
        <h3 className="text-[15px] font-medium">{c('Hours that say another number')}</h3>
        <ul className="mt-2 border-t border-[var(--border)]">{hours.map((x) => { const id = `h|${x.was.who}|${x.was.day}|${x.was.home}|${x.was.thing}`, what = [x.was.title, projects.find((p) => p.id === x.was.home)?.name].filter(Boolean).join(' · ') || a('No project'); return (
          <li key={id} className="py-3 border-b border-[var(--border)] flex items-start gap-3">
            <div className="min-w-0 flex-1"><h4 className="text-[14px] font-medium [overflow-wrap:anywhere]">{x.was.who} · {namedDay(x.was.day)}</h4>
              {back.has(id) ? <p role="status" className="text-[13px] text-[var(--text-dim)]">{c('It is as you had it.')}</p> : <p className="text-[13px] [overflow-wrap:anywhere]"><span className="text-[var(--text-dim)]">{what}: {hoursText(h, x.was.hours)}</span> → {hoursText(h, x.now)}</p>}
              {bad === id && <p role="alert" className="text-[13px] text-[var(--danger)]">{a('It was not saved: this browser has no room left.')}</p>}</div>
            {!back.has(id) && <Quiet disabled={busy === id} aria-label={`${c('Keep mine')}: ${x.was.who}, ${namedDay(x.was.day)}, ${what}`} onClick={() => { setBusy(id); setBad(''); void putHours(x).then((ok) => { setBusy(''); if (ok) setBack((l) => new Set([...l, id])); else setBad(id) }) }}>{c('Keep mine')}</Quiet>}
          </li>) })}</ul>
      </section>}
      {aside.unkept.length > 0 && <section className={list.length || hours.length ? 'mt-6' : ''} data-testid="copy-unkept">
        <h3 className="text-[15px] font-medium">{c('Texts of the copy that did not stay')}</h3>
        <p className="mt-1 text-[13.5px] text-[var(--text-dim)]">{c('Yours was written later. Here is the other one, in case it says something more.')}</p>
        <ul className="mt-2 border-t border-[var(--border)]">{aside.unkept.map((x) => { const id = `${x.key}|${x.what}`; return (
          <li key={id} className="py-3 border-b border-[var(--border)] flex items-start gap-3">
            <div className="min-w-0 flex-1"><h4 className="text-[14px] font-medium [overflow-wrap:anywhere]">{x.title}</h4>
              {back.has(id) ? <p role="status" className="text-[13px] text-[var(--text-dim)]">{c('It has the text of the copy now.')}</p> : <p className="text-[13px] whitespace-pre-wrap [overflow-wrap:anywhere]"><span className="text-[var(--text-dim)]">{LABEL[x.what]}: </span>{x.text}</p>}
              {bad === id && <p role="alert" className="text-[13px] text-[var(--danger)]">{a('It was not saved: this browser has no room left.')}</p>}</div>
            {!back.has(id) && <Quiet disabled={busy === id} aria-label={`${c('Put this one')}: ${x.title}`} onClick={() => { setBusy(id); setBad(''); void putText(x).then((ok) => { setBusy(''); if (ok) setBack((l) => new Set([...l, id])); else setBad(id) }) }}>{c('Put this one')}</Quiet>}
          </li>) })}</ul>
      </section>}
      {aside.renumbered.length > 0 && <section className={list.length || hours.length || aside.unkept.length ? 'mt-6' : ''} data-testid="copy-renumbered">
        <h3 className="text-[15px] font-medium">{c('With another number here')}</h3>
        <ul className="mt-1 text-[13.5px]">{aside.renumbered.slice(0, 30).map((x) => <li key={`${x.now}|${x.title}`} className="py-1 [overflow-wrap:anywhere]"><span className="tabular-nums">#{x.was} → #{x.now}</span> · {x.title}</li>)}</ul>
        {aside.renumbered.length > 30 && <p className="text-[13px] text-[var(--text-dim)]">+{aside.renumbered.length - 30}</p>}
      </section>}
      <p className="mt-5 text-[13px] text-[var(--text-dim)]">{c('A copy only adds: what was deleted on the other computer is still here.')}</p>
    </Dialog>
  )
}
