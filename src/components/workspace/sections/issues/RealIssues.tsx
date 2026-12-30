// The user's own issues: the list, with what is late first and what the newest
// delivery has already fixed on top. Kept in this browser (lib/workspace/issues).

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { bare, inCompany, isIt, numOf, tagOf } from '../../../../lib/workspace/share/number'
import { page } from '../../page'
import { Banner, DataList, Empty, Head, NAV_EVENT, Panel, Primary, Quiet, Tabs, inputClass } from '../../ui'
import { useR } from '../round/strings'
import { asideOfIssue } from '../round/words'
import { useTeamTx } from '../team/i18n'
import { useJ } from '../projects/strings'
import { useRoundOn } from '../round/on'
import Cover from '../../../covers/Cover'
import WhatItDoes from '../../../covers/WhatItDoes'
import { csvCell } from '../../../../lib/meeting/minutes'
import { loadPerson } from '../../../../lib/workspace/projects/gate'
import type { CdeFile } from '../../../../lib/workspace/cde/model'
import { isOption } from '../../../../lib/workspace/projects/lines'
import { streamOf, type Project } from '../../../../lib/workspace/projects/model'
import { keptFile } from '../../../../lib/workspace/projects/store'
import { addComment, byUrgency, countedIn, inTab, isOpen, localDay, matches, originStream, patchIssue, wordOf, type Issue, type Tab } from '../../../../lib/workspace/issues/model'
import { picturesToGive } from '../../../../lib/workspace/issues/given'
import { changeIssues, issuesBlocked } from '../../../../lib/workspace/issues/store'
import { homeOf, keepIds } from '../../../../lib/workspace/bcf/home'
import { ExportBcf, ImportBcf } from './BcfDialogs'
import { useE, withWord } from './event-strings'
import BulkBar from './BulkBar'
import IssueDialog from './IssueDialog'
import IssueView from './IssueView'
import NewIssue from './NewIssue'
import { filesOf } from './report-files'
import { issuesReportHtml } from './report'
import { openPrintable } from '../pro/pro-reports'
import { useBrandPaper } from '../brand/useBrandPaper'
import { wsLocale } from '../../i18n'
import CopyLink from '../../links/CopyLink'
import { linkedIssue } from './linked'
import { CheckLine, DueText, StatusChip, goToIssue, issueUrl, issueInUrl, SEE, priorityText, saveBlob, statusText, useChecks } from './shared'

// Only with the round on.
const ClashIssueView = page(() => import('../round/ClashIssueView'))
const SaidLine = page(() => import('../round/send/Talk').then((m) => ({ default: m.SaidLine })))

/** Where its elements are. With the round on, an issue of the structure is not looked for in the façade that came after. */
const place = (i: Issue, projects: readonly Project[], round: boolean): string => (round && i.origin && i.projectId ? `${i.projectId}/${originStream(i.origin, projects.find((p) => p.id === i.projectId))}` : i.projectId ?? '')

/** The newest file of each project that is still on this device; with the round on, of each of its disciplines that has issues. */
function useFiles(issues: readonly Issue[], projects: readonly Project[], round: boolean): Record<string, CdeFile> {
  const [files, setFiles] = useState<Record<string, CdeFile>>({})
  const key = projects.filter((p) => issues.some((i) => i.projectId === p.id)).flatMap((p) => {
    const places = new Set(issues.filter((i) => i.projectId === p.id).map((i) => place(i, projects, round)))
    return [p.id, ...places].filter((x, n, l) => l.indexOf(x) === n).map((x) => `${x}=${p.deliveries.filter((d) => (x === p.id && !isOption(streamOf(d))) || x === `${p.id}/${streamOf(d)}`).flatMap((d) => d.fileId ?? []).reverse().join('+')}`)
  }).join()
  useEffect(() => {
    let live = true
    void (async () => {
      const out: Record<string, CdeFile> = {}
      for (const part of key.split(',').filter(Boolean)) {
        const [id, ids] = part.split('=')
        for (const f of ids.split('+').filter(Boolean)) { const kept = await keptFile(f); if (kept) { out[id] = kept; break } }
      }
      if (live) setFiles(out)
    })()
    return () => { live = false }
  }, [key])
  return files
}

export default function RealIssues({ issues, projects, alone }: { issues: readonly Issue[]; projects: readonly Project[]; /** Only the one of the address: the list is Work. */ alone?: boolean }) {
  const tt = useTeamTx(), j = useJ(), r = useR(), round = useRoundOn(), e = useE()
  const today = localDay(), me = loadPerson()
  // ?tab=overdue: the overview's late line opens that list.
  const [tab, setTab] = useState<Tab>(() => { const t = new URLSearchParams(location.search).get('tab'); return t === 'mine' || t === 'overdue' || t === 'done' ? t : 'open' })
  // The tab stays in the address, so a reload or a shared link opens the same list.
  const pickTab = (t: Tab): void => {
    setTab(t)
    const u = new URL(location.href)
    if (t === 'open') u.searchParams.delete('tab'); else u.searchParams.set('tab', t)
    history.replaceState(history.state, '', u.pathname + u.search + u.hash)
  }
  const [q, setQ] = useState(''), [proj, setProj] = useState(() => { const id = new URLSearchParams(location.search).get('project') ?? ''; return issues.some((i) => i.projectId === id) ? id : '' })
  // ?these=<their names, or their numbers in an address of before>: Today speaks of those and of no other ones.
  const [these, setThese] = useState<ReadonlySet<string> | null>(() => { const l = (new URLSearchParams(location.search).get('these') ?? '').split(',').filter(Boolean); return l.length ? new Set(l) : null })
  const everyOne = (): void => { setThese(null); const u = new URL(location.href); u.searchParams.delete('these'); history.replaceState(history.state, '', u.pathname + u.search + u.hash) }
  const [openN, setOpenN] = useState(issueInUrl)
  const [dialog, setDialog] = useState<'new' | 'import' | 'export' | null>(null)
  // The order is fixed when the 3D view opens: closing an issue there must not shuffle the ones left.
  const [view, setView] = useState<{ order: string[]; start: string; viewpoint?: string } | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const sync = (): void => setOpenN(issueInUrl())
    addEventListener('popstate', sync); addEventListener(NAV_EVENT, sync)
    return () => { removeEventListener('popstate', sync); removeEventListener(NAV_EVENT, sync) }
  }, [])

  const checks = useChecks(issues, projects), files = useFiles(issues, projects, round)
  const fileOf = (i: Issue): CdeFile | undefined => files[place(i, projects, round)] ?? (i.projectId ? files[i.projectId] : undefined)
  // Two models at once with their crossing in the middle, unless somebody kept a view of it: that one is what they want seen.
  const crossed = (i: Issue): boolean => round && !!i.clash && !i.origin && !i.viewpoints.some((v) => v.cameraPosition)
  const nameOf = useCallback((id?: string): string => projects.find((p) => p.id === id)?.name ?? '', [projects])
  const inProject = useMemo(() => issues.filter((i) => !proj || (proj === '-' ? !nameOf(i.projectId) : i.projectId === proj)), [issues, proj, nameOf])
  const rows = useMemo(() => inProject.filter((i) => (!these || (these.has(i.guid) || these.has(String(i.n)))) && inTab(i, tab, me, today) && matches(i, q, nameOf(i.projectId))).sort(byUrgency(today)), [inProject, these, tab, me, today, q, nameOf])
  const counted = countedIn(inProject, projects).ours, count = (t: Tab): number => counted.filter((i) => inTab(i, t, me, today)).length
  const fixed = inProject.filter((i) => isOpen(i) && checks.get(i.guid)?.state === 'fixed')
  const back = inProject.filter((i) => !isOpen(i) && checks.get(i.guid)?.state === 'still')
  const current = issues.find((i) => isIt(i, openN))
  // By a number of before: from here on its address is the one that opens it in anybody's computer.
  useEffect(() => { if (current && openN && openN !== current.guid) { history.replaceState(history.state, '', issueUrl(current.guid) + (new URLSearchParams(location.search).has(SEE) ? `${location.search.replace(new RegExp(`[?&]${SEE}=1`), '') ? '&' : '?'}${SEE}=1` : '')); setOpenN(current.guid) } }, [current, openN])
  // Only what is on screen counts: nothing hidden by a filter is changed.
  const [sel, setSel] = useState<ReadonlySet<string>>(new Set())
  const picked = rows.filter((i) => sel.has(i.guid))
  const toggle = (guid: string): void => setSel((s) => { const n = new Set(s); if (!n.delete(guid)) n.add(guid); return n })

  // Its elements are in none of the models of here: it is said before opening one, and not on top of a building that has nothing to do with it.
  const [ids] = useState(() => keepIds()), [astray, setAstray] = useState<ReadonlyMap<string, boolean>>(new Map())
  const isAstray = useCallback(async (i: Issue): Promise<boolean> => { const p = round ? projects.find((x) => x.id === i.projectId) : undefined, no = !!p && !!(await homeOf(i, p, ids).catch(() => null))?.none; setAstray((m) => (m.get(i.guid) === no ? m : new Map(m).set(i.guid, no))); return no }, [round, projects, ids])
  useEffect(() => { if (current) void isAstray(current) }, [current, isAstray])
  const openView = (i: Issue, viewpoint?: string): void => {
    // The ones on screen about the same model, or with the round on about the same project; the one asked for, always.
    const same = rows.filter((x) => x.projectId === i.projectId && crossed(x) === crossed(i) && (round ? !!fileOf(x) : fileOf(x)?.id === fileOf(i)?.id))
    setView({ order: (same.some((x) => x.guid === i.guid) ? same : [i]).map((x) => x.guid), start: i.guid, viewpoint })
  }
  // Asked for from another page: the model first, and closing it goes back there. Without its file, its page.
  const straight = useRef(false), ready = !!current && !!fileOf(current)
  useEffect(() => { if (!ready || !new URLSearchParams(location.search).has(SEE)) return; history.replaceState(history.state, '', issueUrl(current!.guid)); void isAstray(current!).then((no) => { if (!no) { straight.current = true; openView(current!) } }) }, [ready, openN]) // eslint-disable-line react-hooks/exhaustive-deps
  const settle = (list: Issue[], status: 'resolved' | 'open'): void => {
    const ids = new Set(list.map((i) => i.guid))
    void changeIssues((l) => ({ issues: l.map((i) => {
      const c = checks.get(i.guid)
      if (!ids.has(i.guid) || !c) return i
      const note = status === 'resolved' ? j('Checked in {{label}}: none of its elements fails this rule any more.', { label: c.label }) : 'left' in c ? j('Still failing in {{label}}: {{left}} of {{of}}', { label: c.label, left: c.left, of: c.of }) : ''
      return addComment(patchIssue(i, { status }, me), note, me)
    }) })).then((ok) => setFailed(!ok))
  }
  // What leaves says how many are left now, as the messages of the round do.
  const told = useCallback(async (l: readonly Issue[]): Promise<readonly Issue[]> => (round ? (await import('../round/send/out')).tellAll(l, projects, checks, wsLocale()) : l), [round, checks, projects])
  const optionIn = (i: Issue): string => asideOfIssue(r, projects.find((p) => p.id === i.projectId), i)
  const csv = async (): Promise<void> => {
    const out = await told(rows), some = out.some((i) => optionIn(i))
    const head = ['#', tt('Title'), tt('Status'), tt('Priority'), tt('Assignee'), tt('Due'), j('Project'), tt('Description'), 'GlobalId', ...(some ? [j('Of options that do not count')] : [])]
    const lines = [head, ...out.map((i) => [String(inCompany(i.projectId) ? '' : i.n), i.title, withWord(e, statusText(tt, i.status), i, 'status'), withWord(e, priorityText(tt, i.priority), i, 'priority'), i.assignee, i.due ?? '', nameOf(i.projectId), i.description, i.elements.map((e) => e.g).join(' '), ...(some ? [optionIn(i)] : [])])]
    saveBlob(`issues-${today}.csv`, new Blob([`\uFEFF${lines.map((r) => r.map(csvCell).join(',')).join('\r\n')}\r\n`], { type: 'text/csv' }))
  }
  const look = useBrandPaper({ doc: 'issues', project: projects.find((p) => p.id === proj) })
  const report = async (): Promise<void> => {
    const list = await told(picked.length ? picked : rows)
    const pictures = await picturesToGive(list, true)
    openPrintable(issuesReportHtml({ issues: list, aside: optionIn, pictures, projectName: nameOf, scope: nameOf(proj) || undefined, today, brand: look.brand, ...(round ? { files: await filesOf(list) } : {}) }, j, tt, wsLocale()), `issues-${today}.html`)
  }
  const tabs = [{ id: 'open' as const, label: tt('Open'), count: count('open') }, ...(me ? [{ id: 'mine' as const, label: tt('Assigned to me'), count: count('mine') }] : []), { id: 'overdue' as const, label: tt('Overdue'), count: count('overdue') }, { id: 'done' as const, label: tt('Done'), count: count('done') }]
  const used = projects.filter((p) => issues.some((i) => i.projectId === p.id)), loose = issues.some((i) => !nameOf(i.projectId))

  return (
    <div data-testid="real-issues">
      {alone ? <Head title={current?.title ?? tt('Issues')} action={current && <CopyLink {...linkedIssue(tt, current)} />} /> : <>
      <Head title={tt('Issues')} help="issues" sub={j('What is wrong, who has it and until when. The next delivery says which ones are fixed.')}
        action={round && !issues.length ? undefined : <><Quiet onClick={() => setDialog('import')}>{tt('Import BCF')}</Quiet>{issues.length > 0 && <Quiet onClick={() => setDialog('export')}>{tt('Export BCF')}</Quiet>}<Primary onClick={() => setDialog('new')}>{tt('New issue')}</Primary></>} />
      {issuesBlocked() && <Banner tone="warn" title={j('This browser does not let us keep issues. Nothing you write here would be saved.')} />}
      {failed && <p role="alert" className="mb-3 text-[12.5px] text-[var(--danger)]">{j('Not saved: this browser has no storage left. Delete an old project or free some space.')}</p>}
      {fixed.length > 0 && <Banner tone="ok" title={j('Open issues already fixed in the newest delivery: {{n}}', { n: fixed.length })} action={<Quiet onClick={() => settle(fixed, 'resolved')}>{j('Mark as resolved')}</Quiet>}>{fixed.slice(0, 5).map((i) => tagOf(i, '') || i.title).join(', ')}{fixed.length > 5 ? '…' : ''}</Banner>}
      {back.length > 0 && <Banner tone="warn" title={j('Marked as done but still failing in the newest delivery: {{n}}', { n: back.length })} action={<Quiet onClick={() => settle(back, 'open')}>{j('Open again')}</Quiet>}>{back.slice(0, 5).map((i) => tagOf(i, '') || i.title).join(', ')}{back.length > 5 ? '…' : ''}</Banner>}

      {issues.length === 0 ? (
        <Empty picture={round && <WhatItDoes id="issues" />} title={tt('No issues yet')} body={j('Write one, make it from a rule that fails in a delivery, or bring the BCF you already have.')} action={<><Primary onClick={() => setDialog('new')}>{tt('New issue')}</Primary><Quiet onClick={() => setDialog('import')}>{tt('Import BCF')}</Quiet></>} />
      ) : <>
        <Tabs tabs={tabs} value={tab} onChange={pickTab} label={tt('Issues')} />
        <div className="flex flex-col sm:flex-row gap-2 mb-3">
          <input type="search" aria-label={tt('Search issues')} placeholder={j('Search title, person, # or GlobalId')} value={q} onChange={(e) => setQ(e.target.value)} className={`${inputClass} sm:max-w-[320px]`} />
          {(used.length > 1 || (used.length > 0 && loose)) && (
            <select aria-label={j('Project')} value={proj} onChange={(e) => setProj(e.target.value)} className={`${inputClass} sm:!w-auto`}>
              <option value="">{j('All projects')}</option>{used.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}{loose && <option value="-">{j('No project')}</option>}
            </select>
          )}
          {these && <Quiet onClick={everyOne}>{j('Show all ({{n}})', { n: count(tab) })}</Quiet>}
          {rows.length > 0 && <div className="sm:ml-auto flex flex-wrap gap-2"><Quiet onClick={() => void report()}>{j('Report (PDF)')}</Quiet><Quiet onClick={() => void csv()}>{j('Download list (CSV)')}</Quiet></div>}
        </div>
        {picked.length > 0 && <BulkBar picked={picked} issues={issues} me={me} onClear={() => setSel(new Set())} onFailed={setFailed} />}
        {rows.length > 1 && <label className="mb-2 inline-flex items-center gap-2 min-h-[32px] text-[12.5px] text-[var(--text-dim)]"><input type="checkbox" checked={picked.length === rows.length} ref={(el) => { if (el) el.indeterminate = picked.length > 0 && picked.length < rows.length }} onChange={() => setSel(picked.length === rows.length ? new Set() : new Set(rows.map((i) => i.guid)))} />{j('Select all')}</label>}
        {rows.length === 0 ? <Panel className="p-5"><p className="text-[13px] text-[var(--text-dim)]">{tab === 'overdue' && !q ? tt('No issue is past its due date. Well done.') : tt('No issue matches these filters.')}</p></Panel> : (
          <DataList rows={rows} rowKey={(i) => i.guid} primaryHeader={tt('Issue')}
            primary={(i) => { const c = checks.get(i.guid), of = projects.find((p) => p.id === i.projectId); return <div className="flex items-start gap-2.5">
              {rows.length > 1 && <input type="checkbox" className="mt-1 shrink-0" checked={sel.has(i.guid)} aria-label={bare(j('Select #{{n}}', { n: numOf(i) }))} onChange={() => toggle(i.guid)} />}
              {round && of && !!(i.elements.length || i.clash) && <Cover of={{ kind: 'issue', project: of, issue: i }} size="sm" />}
              <div className="min-w-0"><button type="button" onClick={() => goToIssue(i.guid)} className="font-medium text-left hover:underline [overflow-wrap:anywhere]">{i.title}</button>
              <span className="block text-[12px] text-[var(--text-dim)]">{[tagOf(i, ''), nameOf(i.projectId), optionIn(i)].filter(Boolean).join(' · ')}{c && c.state !== 'other-check' && c.state !== 'unknown' && <> · <CheckLine c={c} /></>}</span>{round && !!i.said?.length && <Suspense fallback={null}><SaidLine issue={i} now={c?.state === 'still' ? c.label : undefined} /></Suspense>}</div>
            </div> }}
            columns={[
              { key: 'status', header: tt('Status'), cell: (i) => <><StatusChip s={i.status} tt={tt} />{wordOf(i, 'status') && <span className="block text-[12px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{e('in the file: {{word}}', { word: wordOf(i, 'status') })}</span>}</> },
              { key: 'assignee', header: tt('Assignee'), cell: (i) => <span className="text-[12.5px] [overflow-wrap:anywhere]">{i.assignee || <span className="text-[var(--text-faint)]">{tt('Unassigned')}</span>}</span> },
              { key: 'due', header: tt('Due'), cell: (i) => <DueText i={i} tt={tt} /> },
              { key: 'priority', header: tt('Priority'), hideOnPhone: true, cell: (i) => <span className={`text-[12.5px] ${i.priority === 'critical' ? 'text-[var(--danger)] font-medium' : i.priority === 'low' ? 'text-[var(--text-dim)]' : ''}`}>{withWord(e, priorityText(tt, i.priority), i, 'priority')}</span> },
            ]}
            actions={(i) => (fileOf(i) ? <Quiet onClick={() => void isAstray(i).then((no) => { if (no) goToIssue(i.guid); else openView(i) })}>{j('Open in 3D')}</Quiet> : null)} />
        )}
        <p className="mt-4 text-[12.5px] text-[var(--text-dim)]">{j('These issues are only in this browser. Send them to your team as BCF; when it comes back, the same issue is updated, not repeated.')}</p>
      </>}
      </>}

      {current && !view && <IssueDialog key={current.guid} issue={current} issues={issues} projects={projects} check={checks.get(current.guid)} can3d={!!fileOf(current)} astray={astray.get(current.guid)} onView={(v) => openView(current, v)} onClose={() => goToIssue(null)} />}
      {view && (() => {
        const list = view.order.flatMap((g) => issues.find((i) => i.guid === g) ?? []), first = list.find((i) => i.guid === view.start), file = first && fileOf(first), project = projects.find((p) => p.id === first?.projectId), end = (g: string): void => { setView(null); if (straight.current) { straight.current = false; history.back(); return } if (openN) goToIssue(g ?? null) }
        if (first && project && crossed(first)) return <Suspense fallback={null}><ClashIssueView issues={list} start={view.start} project={project} me={me} onClose={end} /></Suspense>
        return file && <IssueView issues={list} start={view.start} viewpoint={view.viewpoint} file={file} project={project} me={me} onClose={end} />
      })()}
      {dialog === 'new' && <NewIssue projects={projects} issues={issues} onClose={() => setDialog(null)} onCreated={(n) => { setDialog(null); setTab('open'); goToIssue(String(n)) }} />}
      {dialog === 'import' && <ImportBcf projects={projects} onClose={() => setDialog(null)} onDone={() => { setDialog(null); setQ(''); setProj('') }} />}
      {dialog === 'export' && <ExportBcf shown={picked.length ? picked : rows} all={issues} narrow={picked.length > 0 || !!q || !!proj || tab !== 'open'} tell={told} onClose={() => setDialog(null)} />}
    </div>
  )
}
