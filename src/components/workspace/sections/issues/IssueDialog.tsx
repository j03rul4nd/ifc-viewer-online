// One issue: what it is, who has it, the views and elements it is about, what
// the newest delivery says, and the conversation.

import { Suspense, useEffect, useRef, useState } from 'react'
import { tagOf } from '../../../../lib/workspace/share/number'
import What from '../../what/What'
import { aboutCheck } from '../../../../lib/workspace/what/about'
import { thingOfIssue } from '../../../../lib/workspace/what/of-issue'
import { page } from '../../page'
import { Banner, Danger, Dialog, Dot, Field, Fold, Primary, Quiet, SectionLabel, inputClass } from '../../ui'
import { useTeamTx } from '../team/i18n'
import { FixSuggestion } from '../team/TeamIssues'
import { useJ } from '../projects/strings'
import { spoken } from '../../../../lib/workspace/threads/model'
import Cover from '../../../covers/Cover'
import { useRoundOn } from '../round/on'
import { isSiteOn } from '../../../../lib/evidence/flag'
import { openWorkspace } from '../MyChecklist'
import { useRuleTitle } from '../round/plain-rule'
import { useR } from '../round/strings'
import { asideOfIssue } from '../round/words'
import type { Project } from '../../../../lib/workspace/projects/model'
import { addComment, isOpen, isOverdue, localDay, patchIssue, putBack, removeView, wordOf, type Check, type Issue, type Patch, type Status } from '../../../../lib/workspace/issues/model'
import { useSharing } from '../../../../lib/workspace/share/live'
import TwiceLines from '../../together/TwiceLines'
import Happened from '../../together/Happened'
import { OnlyHere, stops } from '../../together/Moved'
import { useG } from '../../together/strings'
import YoursGone, { yoursGone } from '../../together/YoursGone'
import { once } from '../../../../lib/workspace/share/lost'
import { LookOnly, Only, useMay } from '../../together/may'
import { OnlyYours } from '../../together/OutLine'
import Body from '../all-work/Body'
import { moveDraft } from '../../../../lib/workspace/keep/draft'
import { everybody } from '../all-work/names'
import { picturesToSee } from '../../../../lib/workspace/issues/given'
import { issueDeleted } from '../../../../lib/workspace/projects/gate'
import { loadProjects } from '../../../../lib/workspace/projects/store'
import { dropRows } from '../../../../lib/workspace/bcf/store'
import { removeIssue } from '../../../../lib/workspace/issues/remove'
import { tellWork } from '../all-work/tell-work'
import { changeIssue, changeIssues } from '../../../../lib/workspace/issues/store'
import StatusSelect from './StatusSelect'
import { useB } from './bcf-strings'
import Addresses from './Addresses'
import OfModels from './OfModels'
import { eventWho, textChange, useE } from './event-strings'
import PutBack from './PutBack'
import CopyLink from '../../links/CopyLink'
import { linkedIssue } from './linked'
import { AssigneeField, dueLabel, CheckLine, PersonField, PrioritySelect, dayText, momentText, priorityText, statusText, usePerson } from './shared'

const SHOWN = 30
// Only with the round on.
const Measured = page(() => import('../../together/Measured'))
const UsualLine = page(() => import('../all-work/UsualLine'))
const Attached = page(() => import('../../attach/Attached')), LeftFiles = page(() => import('../../attach/LeftFiles')), Talk = page(() => import('../round/send/Talk')), ChangedBy = page(() => import('./ChangedBy')), Notes = page(() => import('../round/send/Talk').then((m) => ({ default: m.Notes })))

export default function IssueDialog({ issue: i, issues, projects, check, can3d, astray, onView, onClose }: {
  issue: Issue; issues: readonly Issue[]; projects: readonly Project[]; check?: Check; can3d: boolean; /** Its elements are in no model of its project. */ astray?: boolean; onView: (viewpoint?: string) => void; onClose: () => void
}) {
  const g = useG(), tt = useTeamTx(), j = useJ(), { b } = useB(), said = useE(), ruleTitle = useRuleTitle(), round = useRoundOn()
  const [me, setMe] = usePerson()
  const [asked] = useState(!me)
  // Only what is being typed here, and null while nobody types: what another tab, or a copy, writes meanwhile is seen, and closing does not put the old one back.
  const [title, setTitle] = useState<string | null>(null), [description, setDescription] = useState<string | null>(null), [assignee, setAssignee] = useState<string | null>(null)
  const [text, setText] = useState(''), before = useRef<string | null>(null)
  // What was half written before 28 December had a box of its own here: it is the one of the list now.
  useState(() => moveDraft(`text:issue:${i.guid}`, `text:i-${i.guid}`))
  const [pictures, setPictures] = useState<Record<string, string>>({})
  const [sure, setSure] = useState(false), [failed, setFailed] = useState(false)
  const kept = i.viewpoints.map((v) => v.guid).join()
  useEffect(() => { let live = true; void picturesToSee([i]).then((x) => { if (live) setPictures(x) }); return () => { live = false } }, [kept]) // eslint-disable-line react-hooks/exhaustive-deps -- only its views

  const { change: may } = useMay(i.projectId), shared = useSharing().mine[i.projectId ?? ''], other = shared && !shared.byMe ? shared.by?.trim().split(/\s+/)[0] : undefined
  const save = (f: (x: Issue) => Issue): Promise<boolean> => changeIssue(i.guid, f).then((ok) => { setFailed(!ok); return ok })
  /** A title that another window has just put does not go away without a line in the history. */
  const over = (x: Issue, p: Patch): Patch => (p.title !== undefined && before.current !== null && ![before.current, p.title].includes(x.title) ? { ...p, over: ' ' } : p)
  const patch = (p: Patch): void => void save((x) => patchIssue(x, over(x, p), me))
  // Typed text is saved on leaving the field, and again on closing: a dialog can close with the cursor inside.
  const typed = (): Patch => ({ ...(title !== null && title !== i.title ? { title } : {}), ...(description !== null && description !== i.description ? { description } : {}), ...(assignee !== null && assignee !== i.assignee ? { assignee } : {}) })
  const left = (p: Patch, clear: () => void): void => { void save((x) => patchIssue(x, over(x, p), me)).then((ok) => { if (ok) clear() }) }
  const close = (): void => { const t = typed(); if (Object.keys(t).length) patch(t); onClose() }
  const say = (): void => { if (text.trim()) void save((x) => addComment(x, text, me)).then((ok) => { if (ok) setText('') }) }
  const remove = (): void => {
    if (round) { void removeIssue(i, me).then((back) => { if (!back) { setFailed(true); return } tellWork(i.title, back); onClose() }); return }
    if (!sure) { setSure(true); return }
    void changeIssues((l) => ({ issues: l.filter((x) => x.guid !== i.guid) })).then((ok) => { if (ok) { issueDeleted(i, i.projectId ? loadProjects().find((p) => p.id === i.projectId)?.name : undefined, me); void dropRows([i.guid]); onClose() } else setFailed(true) })
  }
  const what = (e: Issue['events'][number]): string => e.what === 'created' ? tt('created the issue')
    : e.what === 'imported' ? `${tt('Imported BCF')}${e.to ? `: ${e.to}` : ''}`
      : e.what === 'status' ? tt('moved it to {{status}}', { status: statusText(tt, e.to as Status) })
        : e.what === 'priority' ? tt('set priority to {{p}}', { p: priorityText(tt, e.to as Issue['priority']) })
          : e.what === 'assignee' ? tt('assigned it to {{name}}', { name: e.to || '—' }) : textChange(said, e) ?? tt('changed the due date to {{d}}', { d: e.to ? dayText(e.to) : '—' })
  const project = projects.find((p) => p.id === i.projectId), r = useR()
  // While there is a conversation, its next step is the main button.
  const View = round && isOpen(i) && (i.said?.some((x) => x.what !== 'done') || i.comments.some((c) => c.re)) ? Quiet : Primary

  // The same pieces, in two orders: with the round on, what is decided every day goes first and what is asked rarely stays closed.
  const alert = failed && <p role="alert" className="text-[13px] text-[var(--danger)]">{j('Not saved: this browser has no storage left. Delete an old project or free some space.')}</p>
  const aside = asideOfIssue(r, project, i)
  const newest = <>
    {round && <Suspense fallback={null}><Measured i={i} p={project} /></Suspense>}
    {aside && <p data-testid="issue-aside" className="text-[13px]">{aside}</p>}
    {check?.state === 'fixed' && isOpen(i) && <Banner tone="ok" title={j('Fixed in {{label}}', { label: check.label })} action={<Quiet onClick={() => void save((x) => addComment(patchIssue(x, { status: 'resolved' }, me), j('Checked in {{label}}: none of its elements fails this rule any more.', { label: check.label }), me))}>{j('Mark as resolved')}</Quiet>}>{j('None of its elements fails this rule any more.')}</Banner>}
    {check?.state === 'still' && !isOpen(i) && <Banner tone="warn" title={j('Still failing in {{label}}: {{left}} of {{of}}', { label: check.label, left: check.left, of: check.of })} action={<Quiet onClick={() => patch({ status: 'open' })}>{j('Open again')}</Quiet>} />}
    {check && !(check.state === 'fixed' && isOpen(i)) && !(check.state === 'still' && !isOpen(i)) && <p className="text-[13px]"><CheckLine c={check} i={i} p={project} /></p>}
  </>
  const status = <Field label={tt('Status')} hint={wordOf(i, 'status') && <span data-testid="their-status">{said('in the file: {{word}}', { word: wordOf(i, 'status') })}</span>} className={round ? 'col-span-2 sm:col-span-1' : ''}><StatusSelect issue={i} me={me} onSaved={(ok) => setFailed(!ok)} /></Field>
  const who = <AssigneeField value={assignee ?? i.assignee} people={everybody(issues, me)} onChange={setAssignee} commit={() => { if (assignee !== null) left({ assignee }, () => setAssignee(null)) }} tt={tt} />
  const due = (
    <Field label={dueLabel(tt)} hint={isOverdue(i, localDay()) ? <span className="text-[var(--danger)]">{tt('Past its due date')}</span> : undefined}>
      <input type="date" className={inputClass} value={i.due ?? ''} onChange={(e) => patch({ due: e.target.value || null })} />
    </Field>
  )
  const priority = <PrioritySelect value={i.priority} onChange={(p) => patch({ priority: p })} tt={tt} hint={wordOf(i, 'priority') && said('in the file: {{word}}', { word: wordOf(i, 'priority') })} />
  const name = <Field label={tt('Title')}><input className={inputClass} value={title ?? i.title} maxLength={200} onChange={(e) => { if (title === null) before.current = i.title; setTitle(e.target.value) }} onBlur={() => { if (title !== null) left({ title }, () => setTitle(null)) }} /></Field>
  const place = projects.length > 0 && (
    <Field label={j('Project')} hint={!can3d && (project ? j('No file of this project is kept on this device, so it cannot open in 3D.') : j('Choose its project to open it in 3D.'))}>
      <select className={inputClass} value={i.projectId ?? ''} onChange={(e) => patch({ projectId: e.target.value })}>
        <option value="">{j('No project')}{stops(g, i, null, '')}</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}{stops(g, i, null, p.id)}</option>)}
      </select>
    </Field>
  )
  const views = i.viewpoints.length === 1 && i.viewpoints[0].guid === i.site?.view ? [] : i.viewpoints
  const photo = i.site && (() => {
    const at = i.site, url = at.view && pictures[at.view], there = !!i.projectId && isSiteOn()
    return (url || there) && <section data-testid="issue-site">
      {url && <img src={url} alt={i.title} className="block w-full max-h-[52dvh] object-contain rounded-[8px] bg-[var(--surface-2)]" />}
      {there && <Quiet className={`${round && !url ? '' : 'mt-2 '}!h-[44px] sm:!h-[34px]`} onClick={() => { patch(typed()); openWorkspace(`projects/${i.projectId}/site?${new URLSearchParams(at.walk ? { walk: at.walk, at: at.proof, ...(at.to === undefined ? {} : { to: String(at.to) }) } : { photo: at.proof })}`) }}>{j('See where the photo was taken')}</Quiet>}
    </section>
  })()
  const shot = (v: Issue['viewpoints'][number], k: number, box: string, fit: string) => (
    <button type="button" disabled={!can3d || !v.cameraPosition} onClick={() => onView(v.guid)} className={`block w-full ${box} rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)] overflow-hidden focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]`}>
      {pictures[v.guid] ? <img src={pictures[v.guid]} alt={j('View {{n}}', { n: k + 1 })} className={`w-full h-full ${fit}`} /> : <span className="text-[13px] text-[var(--text-dim)]">{j('View {{n}}', { n: k + 1 })}</span>}
    </button>
  )
  const takeOff = (v: Issue['viewpoints'][number], k: number) => may && <button type="button" onClick={() => void save((x) => removeView(x, v.guid))} className={`mt-1 ${round ? 'min-h-[44px] sm:min-h-[28px]' : 'min-h-[34px] sm:min-h-0'} text-[12px] text-[var(--text-dim)] hover:text-[var(--text)]`}>{j('Remove view {{n}}', { n: k + 1 })}</button>
  const files = round && isSiteOn() && <Suspense fallback={null}>{i.projectId && <Attached projectId={i.projectId} spot={{ to: 'issue', id: i.guid, name: i.title }} onAll={(path) => { patch(typed()); openWorkspace(path) }} />}<LeftFiles to="issue" id={i.guid} name={i.title} projectId={i.projectId ?? ''} projects={projects} /></Suspense>
  const origin = i.origin && <>
    <p className="text-[13px] text-[var(--text-dim)]">{j('From {{label}}: {{rule}}', { label: i.origin.label, rule: ruleTitle(i.origin.rule) })}{project && <What of={round ? aboutCheck(i.origin.rule, project, project.deliveries.find((x) => x.id === i.origin!.deliveryId)) : null} mark={ruleTitle(i.origin.rule)} className="ml-1.5" />}</p>
    <FixSuggestion rule={i.origin.rule} tt={tt} />
  </>
  const history = <ul className="mt-2 mb-0 p-0 list-none flex flex-col gap-1 text-[13px] text-[var(--text-dim)]">{once(i.events).map((e, k) => <li key={k}><Dot color="var(--border)" /> {momentText(e.at)} · {eventWho(said, e) || '—'} {what(e)} <PutBack issue={i} event={e} onPress={() => void save((x) => putBack(x, e, me))} /></li>)}</ul>
  const rest = i.elements.length > SHOWN && <li className="py-1.5 text-[12px] text-[var(--text-dim)]">{j('and {{n}} more', { n: i.elements.length - SHOWN })}</li>

  const savedViews = views.length > 0 && <section aria-label={j('Saved views')}>
      {views.length === 1 ? <>{shot(views[0], 0, 'aspect-[8/5] sm:aspect-[2/1]', 'object-contain')}{takeOff(views[0], 0)}</>
        : <ul className="m-0 p-0 list-none grid grid-cols-2 sm:grid-cols-3 gap-3">{views.map((v, k) => <li key={v.guid} className="min-w-0">{shot(v, k, 'aspect-[16/10]', 'object-cover')}{takeOff(v, k)}</li>)}</ul>}
    </section>
  const fromCrossing = !!i.clash && views.length === 1
  const roundBody = () => (
    <div className="flex flex-col gap-4" data-testid="issue">
      {alert}
      {i.projectId && <LookOnly project={i.projectId} thing={`i|${i.guid}`} />}
      {i.projectId && <OnlyYours project={i.projectId} />}
      <Happened thing={`i|${i.guid}`} but={yoursGone(i, null, me).map((x) => x.field)} />
      {i.projectId && <YoursGone issue={i} project={i.projectId} />}
      <OnlyHere thing={`i|${i.guid}`} project={i.projectId ?? ''} />
      {i.projectId && <div className="empty:hidden [&>*]:mt-0"><TwiceLines project={i.projectId} thing={`i|${i.guid}`} /></div>}
      {check && <Only may={may}><div className="[&>*]:mb-0">{newest}</div></Only>}
      {astray && <div className="[&>*]:mb-0" data-testid="issue-astray"><Banner tone="warn" title={b('None of its elements is in the models of this project')}>{b('It may be of another project, or of a file that was not brought here. Opened in 3D, you see the building without them.')}</Banner></div>}
      {asked && <PersonField me={me} setMe={setMe} />}
      <div className="flex flex-col gap-2">
        <Only may={may}><div className="grid grid-cols-2 sm:grid-cols-3 gap-4">{status}{who}{due}</div></Only>
        {may && isOpen(i) && <Suspense fallback={null}><UsualLine not={i.guid} like={{ projectId: i.projectId, title: i.title, labels: i.labels }} who={assignee ?? i.assignee} day={i.due ?? ''} me={me} onWho={(w) => left({ assignee: w }, () => setAssignee(null))} onDay={(d) => patch({ due: d })} /></Suspense>}
      </div>
      {!!i.said?.length && <Suspense fallback={null}><Talk issue={i} issues={issues} project={project} me={me} onReply={(t, re) => save((x) => addComment(x, t, me, undefined, undefined, re))} onGive={(w) => left({ assignee: w }, () => setAssignee(null))} /></Suspense>}
      {photo}
      {/* Drawn from its elements while no person has kept a view of it. The view that a crossing brings by itself is seen
          through the walls: the drawn one goes first, and that one under it, or in its place when it cannot be drawn. */}
      {project && !i.site && (!i.viewpoints.length || fromCrossing) && <div data-cover-card data-plays className="empty:hidden"><Cover of={{ kind: 'issue', project, issue: i }} className="sm:!aspect-[2/1]" otherwise={fromCrossing ? savedViews : null} below={fromCrossing ? () => <div className="mt-2"><Fold label={j('Saved views')} testid="issue-views">{savedViews}</Fold></div> : undefined} /></div>}
      {!(project && !i.site && fromCrossing) && savedViews}
      <Only may={may}><div><p className="mb-1 text-[12px] text-[var(--text-dim)]">{tt('Description')}</p><Body key={i.guid} id={`i-${i.guid}`} label={tt('Description')} text={i.description} className={`${inputClass} !h-auto py-2 min-h-[58px] max-h-[240px] [field-sizing:content]`} other={other} thing={`i|${i.guid}`} onSave={async (t, over, base) => { let late = false; const ok = await save((x) => { late = base !== undefined && ![base.trim(), t].includes(x.description.trim()); return late ? x : patchIssue(x, { description: t, ...(over ? { over } : {}) }, me) }); return ok && !late }} /></div></Only>
      {origin}
      {files}
      <Suspense fallback={null}><Notes issue={i} me={me} onSay={(t) => save((x) => addComment(x, t, me))} /></Suspense>
      <div className="flex flex-col gap-1">
        {project && <div className="mb-1 empty:hidden"><OfModels issue={i} project={project} /></div>}
        {round && <Addresses guid={i.guid} />}
        {i.elements.length > 0 && <Fold label={j('Elements ({{n}})', { n: i.elements.length })}>
          <ul className="m-0 mb-2 p-0 list-none text-[13px]">
            {i.elements.slice(0, SHOWN).map((e) => { const thing = thingOfIssue(project, i, e)
              // The code of each one is in its card; without a card, here.
              return <li key={e.g} className="py-1 border-b border-[var(--border)] last:border-b-0 [overflow-wrap:anywhere] [&_button]:min-h-[var(--tap,24px)] sm:[&_button]:min-h-[24px]">{(e.n || e.c) && <What of={thing}>{e.n ?? e.c}</What>}{!thing && <span className="block font-mono text-[12px] text-[var(--text-dim)]">{[e.c, e.g].filter(Boolean).join(' · ')}</span>}</li> })}
            {rest}
          </ul>
        </Fold>}
        {/* It opens by itself when something in it is not as usual, or is missing. */}
        <Fold label={j('More options')} open={i.priority !== 'normal' || !!wordOf(i, 'priority') || (projects.length > 0 && !project)} testid="issue-more"><Only may={may}><div className="flex flex-col gap-4 pb-2">{name}<div className="grid gap-4 sm:grid-cols-2">{priority}{place}</div></div></Only></Fold>
        <Fold label={`${tt('History')} (${i.events.length})`}>{history}</Fold>
      </div>
    </div>
  )
  const body = () => (
    <div className="flex flex-col gap-4" data-testid="issue">
      {alert}
      {newest}
      {asked && <PersonField me={me} setMe={setMe} />}
      <div className="grid gap-4 sm:grid-cols-2">{status}{who}{due}{priority}</div>
      {name}
      <Field label={tt('Description')}><textarea className={`${inputClass} !h-auto py-2`} rows={3} maxLength={5000} value={description ?? i.description} onChange={(e) => setDescription(e.target.value)} onBlur={() => { if (description !== null) left({ description }, () => setDescription(null)) }} /></Field>
      {place}
      {photo}
      {views.length > 0 && (
        <section><SectionLabel>{j('Saved views')}</SectionLabel>
          <ul className="m-0 p-0 list-none grid grid-cols-2 sm:grid-cols-3 gap-3">{views.map((v, k) => <li key={v.guid} className="min-w-0">{shot(v, k, 'aspect-[16/10]', 'object-cover')}{takeOff(v, k)}</li>)}</ul>
        </section>
      )}
      {i.elements.length > 0 && (
        <details>
          <summary className="cursor-pointer text-[13px] font-medium">{j('Elements ({{n}})', { n: i.elements.length })}</summary>
          <ul className="mt-2 mb-0 p-0 list-none max-h-[240px] overflow-y-auto text-[13px]">
            {i.elements.slice(0, SHOWN).map((e) => <li key={e.g} className="py-1.5 border-b border-[var(--border)] last:border-b-0 [overflow-wrap:anywhere]">{(e.n || e.c) && <span className="font-medium">{e.n ?? e.c}</span>}<span className="block font-mono text-[12px] text-[var(--text-dim)]">{[e.c, e.g].filter(Boolean).join(' · ')}</span></li>)}
            {rest}
          </ul>
        </details>
      )}
      {origin}
      <section>
        <SectionLabel>{tt('Comments')}</SectionLabel>
        {i.comments.length === 0 && <p className="text-[13px] text-[var(--text-dim)] mb-2">{tt('No comments yet.')}</p>}
        <ul className="m-0 mb-3 p-0 list-none flex flex-col gap-3">
          {spoken(i.comments).map((c) => <li key={c.guid} className="min-w-0"><p className="text-[12px] text-[var(--text-dim)]">{c.by || '—'} · {momentText(c.at)}</p><p className="text-[13px] whitespace-pre-line [overflow-wrap:anywhere]">{c.text}</p>{(c.changed || c.editedBy) && <Suspense fallback={null}><ChangedBy c={c} /></Suspense>}</li>)}
        </ul>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); say() }}>
          <input className={inputClass} aria-label={tt('Write a comment')} placeholder={tt('Write a comment')} value={text} maxLength={5000} onChange={(e) => setText(e.target.value)} />
          <Quiet type="submit" disabled={!text.trim() || !me.trim()}>{tt('Send')}</Quiet>
        </form>
      </section>
      <details>
        <summary className="cursor-pointer text-[13px] text-[var(--text-dim)]">{tt('History')} ({i.events.length})</summary>
        {history}
      </details>
    </div>
  )

  return (
    <Dialog title={`${tagOf(i, ' · ')}${i.title}`} size="lg" onClose={close}
      footer={<>
        {may && <Danger onClick={remove}>{sure ? j('Press again to delete') : j('Delete')}</Danger>}
        <CopyLink wide {...linkedIssue(tt, i)} />
        <Quiet onClick={close}>{tt('Close')}</Quiet>
        {can3d && <View onClick={() => { patch(typed()); onView() }}>{j('Open in 3D')}</View>}
      </>}>
      {round ? roundBody() : body()}
    </Dialog>
  )
}
