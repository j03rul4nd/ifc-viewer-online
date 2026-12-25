// One issue: what it is, who has it, the views and elements it is about, what
// the newest delivery says, and the conversation.

import { Suspense, useEffect, useState } from 'react'
import { page } from '../../page'
import { Banner, Danger, Dialog, Dot, Field, Primary, Quiet, SectionLabel, inputClass } from '../../ui'
import { useTeamTx } from '../team/i18n'
import { FixSuggestion } from '../team/TeamIssues'
import { useJ } from '../projects/strings'
import { useRoundOn } from '../round/on'
import { isSiteOn } from '../../../../lib/evidence/flag'
import { openWorkspace } from '../MyChecklist'
import { useRuleTitle } from '../round/plain-rule'
import type { Project } from '../../../../lib/workspace/projects/model'
import { addComment, isOpen, isOverdue, localDay, patchIssue, people, removeView, STATUSES, type Check, type Issue, type Patch, type Status } from '../../../../lib/workspace/issues/model'
import { changeIssue, changeIssues, getPictures } from '../../../../lib/workspace/issues/store'
import { AssigneeField, CheckLine, PersonField, PrioritySelect, dayText, momentText, priorityText, statusText, usePerson } from './shared'

const SHOWN = 30
// Only with the round on.
const StoryOfIssue = page(() => import('../round/history/StoryLink').then((m) => ({ default: m.StoryOfIssue })))
const Talk = page(() => import('../round/send/Talk')), Notes = page(() => import('../round/send/Talk').then((m) => ({ default: m.Notes })))

export default function IssueDialog({ issue: i, issues, projects, check, can3d, onView, onClose }: {
  issue: Issue; issues: readonly Issue[]; projects: readonly Project[]; check?: Check; can3d: boolean; onView: (viewpoint?: string) => void; onClose: () => void
}) {
  const tt = useTeamTx(), j = useJ(), ruleTitle = useRuleTitle(), round = useRoundOn()
  const [me, setMe] = usePerson()
  const [asked] = useState(!me)
  const [title, setTitle] = useState(i.title), [description, setDescription] = useState(i.description), [assignee, setAssignee] = useState(i.assignee)
  const [text, setText] = useState('')
  const [pictures, setPictures] = useState<Record<string, string>>({})
  const [sure, setSure] = useState(false), [failed, setFailed] = useState(false)
  const views = i.viewpoints.map((v) => v.guid).join()
  useEffect(() => { let live = true; void getPictures(views.split(',').filter(Boolean)).then((x) => { if (live) setPictures(x) }); return () => { live = false } }, [views])

  const save = (f: (x: Issue) => Issue): Promise<boolean> => changeIssue(i.guid, f).then((ok) => { setFailed(!ok); return ok })
  const patch = (p: Patch): void => void save((x) => patchIssue(x, p, me))
  // Typed text is saved on leaving the field, and again on closing: a dialog can close with the cursor inside.
  const typed = (): Patch => ({ title, description, assignee })
  const close = (): void => { if (title !== i.title || description !== i.description || assignee !== i.assignee) patch(typed()); onClose() }
  const say = (): void => { if (text.trim()) { void save((x) => addComment(x, text, me)); setText('') } }
  const remove = (): void => {
    if (!sure) { setSure(true); return }
    void changeIssues((l) => ({ issues: l.filter((x) => x.guid !== i.guid) })).then((ok) => { if (ok) onClose(); else setFailed(true) })
  }
  const what = (e: Issue['events'][number]): string => e.what === 'created' ? tt('created the issue')
    : e.what === 'imported' ? tt('Imported BCF')
      : e.what === 'status' ? tt('moved it to {{status}}', { status: statusText(tt, e.to as Status) })
        : e.what === 'priority' ? tt('set priority to {{p}}', { p: priorityText(tt, e.to as Issue['priority']) })
          : e.what === 'assignee' ? tt('assigned it to {{name}}', { name: e.to || '—' }) : tt('changed the due date to {{d}}', { d: e.to ? dayText(e.to) : '—' })
  const project = projects.find((p) => p.id === i.projectId)
  // While there is a conversation, its next step is the main button.
  const View = round && isOpen(i) && (i.said?.some((x) => x.what !== 'done') || i.comments.some((c) => c.re)) ? Quiet : Primary

  return (
    <Dialog title={`#${i.n} · ${i.title}`} size="lg" onClose={close}
      footer={<>
        <Danger onClick={remove}>{sure ? j('Press again to delete') : j('Delete')}</Danger>
        <Quiet onClick={close}>{tt('Close')}</Quiet>
        {can3d && <View onClick={() => { patch(typed()); onView() }}>{j('Open in 3D')}</View>}
      </>}>
      <div className="flex flex-col gap-4" data-testid="issue">
        {failed && <p role="alert" className="text-[12.5px] text-[var(--danger)]">{j('Not saved: this browser has no storage left. Delete an old project or free some space.')}</p>}
        {check?.state === 'fixed' && isOpen(i) && <Banner tone="ok" title={j('Fixed in {{label}}', { label: check.label })} action={<Quiet onClick={() => void save((x) => addComment(patchIssue(x, { status: 'resolved' }, me), j('Checked in {{label}}: none of its elements fails this rule any more.', { label: check.label }), me))}>{j('Mark as resolved')}</Quiet>}>{j('None of its elements fails this rule any more.')}</Banner>}
        {check?.state === 'still' && !isOpen(i) && <Banner tone="warn" title={j('Still failing in {{label}}: {{left}} of {{of}}', { label: check.label, left: check.left, of: check.of })} action={<Quiet onClick={() => patch({ status: 'open' })}>{j('Open again')}</Quiet>} />}
        {check && !(check.state === 'fixed' && isOpen(i)) && !(check.state === 'still' && !isOpen(i)) && <p className="text-[12.5px]"><CheckLine c={check} /></p>}
        {asked && <PersonField me={me} setMe={setMe} />}
        {round && !!i.said?.length && <Suspense fallback={null}><Talk issue={i} issues={issues} project={project} me={me} onReply={(t, re) => save((x) => addComment(x, t, me, undefined, undefined, re))} onGive={(who) => { setAssignee(who); patch({ assignee: who }) }} /></Suspense>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={tt('Status')}>
            <select className={inputClass} value={i.status} onChange={(e) => patch({ status: e.target.value as Status })}>{STATUSES.map((s) => <option key={s} value={s}>{statusText(tt, s)}</option>)}</select>
          </Field>
          <AssigneeField value={assignee} people={people(issues, me)} onChange={setAssignee} commit={() => patch({ assignee })} tt={tt} />
          <Field label={tt('Due')} hint={isOverdue(i, localDay()) ? <span className="text-[var(--danger)]">{tt('Past its due date')}</span> : undefined}>
            <input type="date" className={inputClass} value={i.due ?? ''} onChange={(e) => patch({ due: e.target.value || null })} />
          </Field>
          <PrioritySelect value={i.priority} onChange={(priority) => patch({ priority })} tt={tt} />
        </div>
        <Field label={tt('Title')}><input className={inputClass} value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} onBlur={() => patch({ title })} /></Field>
        <Field label={tt('Description')}><textarea className={`${inputClass} !h-auto py-2`} rows={3} maxLength={5000} value={description} onChange={(e) => setDescription(e.target.value)} onBlur={() => patch({ description })} /></Field>
        {projects.length > 0 && (
          <Field label={j('Project')} hint={!can3d && (project ? j('No file of this project is kept on this device, so it cannot open in 3D.') : j('Choose its project to open it in 3D.'))}>
            <select className={inputClass} value={i.projectId ?? ''} onChange={(e) => patch({ projectId: e.target.value })}>
              <option value="">{j('No project')}</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </Field>
        )}

        {i.site && (() => {
          const at = i.site, url = at.view && pictures[at.view], there = !!i.projectId && isSiteOn()
          return (url || there) && <section data-testid="issue-site">
            {url && <img src={url} alt={i.title} className="block w-full max-h-[52dvh] object-contain rounded-[8px] bg-[var(--surface-2)]" />}
            {there && <Quiet className="mt-2 !h-[44px] sm:!h-[34px]" onClick={() => { patch(typed()); openWorkspace(`projects/${i.projectId}/site?${new URLSearchParams(at.walk ? { walk: at.walk, at: at.proof, ...(at.to === undefined ? {} : { to: String(at.to) }) } : { photo: at.proof })}`) }}>{j('See where the photo was taken')}</Quiet>}
          </section>
        })()}
        {i.viewpoints.length > 0 && !(i.viewpoints.length === 1 && i.viewpoints[0].guid === i.site?.view) && (
          <section><SectionLabel>{j('Saved views')}</SectionLabel>
            <ul className="m-0 p-0 list-none grid grid-cols-2 sm:grid-cols-3 gap-3">
              {i.viewpoints.map((v, k) => (
                <li key={v.guid} className="min-w-0">
                  <button type="button" disabled={!can3d || !v.cameraPosition} onClick={() => onView(v.guid)} className="block w-full aspect-[16/10] rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)] overflow-hidden focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]">
                    {pictures[v.guid] ? <img src={pictures[v.guid]} alt={j('View {{n}}', { n: k + 1 })} className="w-full h-full object-cover" /> : <span className="text-[12.5px] text-[var(--text-dim)]">{j('View {{n}}', { n: k + 1 })}</span>}
                  </button>
                  <button type="button" onClick={() => void save((x) => removeView(x, v.guid))} className="mt-1 min-h-[32px] sm:min-h-0 text-[12px] text-[var(--text-dim)] hover:text-[var(--text)]">{j('Remove view {{n}}', { n: k + 1 })}</button>
                </li>
              ))}
            </ul>
          </section>
        )}
        {i.elements.length > 0 && (
          <details>
            <summary className="cursor-pointer text-[13px] font-medium">{j('Elements ({{n}})', { n: i.elements.length })}</summary>
            <ul className="mt-2 mb-0 p-0 list-none max-h-[240px] overflow-y-auto text-[12.5px]">
              {i.elements.slice(0, SHOWN).map((e) => <li key={e.g} className="py-1.5 border-b border-[var(--border)] last:border-b-0 [overflow-wrap:anywhere]">{(e.n || e.c) && <span className="font-medium">{e.n ?? e.c}</span>}<span className="block font-mono text-[12px] text-[var(--text-dim)]">{[e.c, e.g].filter(Boolean).join(' · ')}</span>{round && project && <Suspense fallback={null}><StoryOfIssue project={project} issue={i} g={e.g} /></Suspense>}</li>)}
              {i.elements.length > SHOWN && <li className="py-1.5 text-[12px] text-[var(--text-dim)]">{j('and {{n}} more', { n: i.elements.length - SHOWN })}</li>}
            </ul>
          </details>
        )}
        {i.origin && <>
          <p className="text-[12.5px] text-[var(--text-dim)]">{j('From {{label}}: {{rule}}', { label: i.origin.label, rule: ruleTitle(i.origin.rule) })}</p>
          <FixSuggestion rule={i.origin.rule} tt={tt} />
        </>}

        {round ? <Suspense fallback={null}><Notes issue={i} me={me} onSay={(t) => save((x) => addComment(x, t, me))} /></Suspense> : <section>
          <SectionLabel>{tt('Comments')}</SectionLabel>
          {i.comments.length === 0 && <p className="text-[12.5px] text-[var(--text-dim)] mb-2">{tt('No comments yet.')}</p>}
          <ul className="m-0 mb-3 p-0 list-none flex flex-col gap-3">
            {i.comments.map((c) => <li key={c.guid} className="min-w-0"><p className="text-[12px] text-[var(--text-dim)]">{c.by || '—'} · {momentText(c.at)}</p><p className="text-[13px] whitespace-pre-line [overflow-wrap:anywhere]">{c.text}</p></li>)}
          </ul>
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); say() }}>
            <input className={inputClass} aria-label={tt('Write a comment')} placeholder={tt('Write a comment')} value={text} maxLength={5000} onChange={(e) => setText(e.target.value)} />
            <Quiet type="submit" disabled={!text.trim() || !me.trim()}>{tt('Send')}</Quiet>
          </form>
        </section>}
        <details>
          <summary className="cursor-pointer text-[12.5px] text-[var(--text-dim)]">{tt('History')} ({i.events.length})</summary>
          <ul className="mt-2 mb-0 p-0 list-none flex flex-col gap-1 text-[12.5px] text-[var(--text-dim)]">{i.events.map((e, k) => <li key={k}><Dot color="var(--border)" /> {momentText(e.at)} · {e.by || '—'} {what(e)}</li>)}</ul>
        </details>
      </div>
    </Dialog>
  )
}
