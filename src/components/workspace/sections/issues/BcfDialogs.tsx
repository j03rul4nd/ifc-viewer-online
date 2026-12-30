// Issues out to and in from any BCF tool.

import { useEffect, useRef, useState, useMemo } from 'react'
import { tagOf } from '../../../../lib/workspace/share/number'
import { Banner, Choose, Dialog, Field, Fold, Primary, Quiet, Tabs, inputClass } from '../../ui'
import { useTeamTx } from '../team/i18n'
import { useJ } from '../projects/strings'
import { useA } from '../all-work/strings'
import { useExtras } from '../all-work/data'
import { useRoundOn } from '../round/on'
import { chainName } from '../projects/chain-name'
import { official } from '../../../../lib/workspace/projects/lines'
import { streamOf, type Delivery, type Project } from '../../../../lib/workspace/projects/model'
import { localDay, type Issue } from '../../../../lib/workspace/issues/model'
import { fileWord } from '../../../../lib/workspace/round-send/name'
import { trFor } from '../../../../lib/workspace/round-send/strings'
import { wsLocale } from '../../i18n'
import { NO_PROJECT } from '../../../../lib/workspace/work/extra'
import { issueCol, issueKeyOf } from '../../../../lib/workspace/work/work-all'
import { beforeWriting, papersInIt, readBcf, writeBcf, type Going } from '../../../../lib/workspace/issues/bcf-file'
import { askKey, bring, without, newsIn, plan, type Came, type Done, type Plan, type Returned } from '../../../../lib/workspace/bcf/bring'
import { asksOf } from '../../../../lib/workspace/bcf/back'
import type { Lost, Losses } from '../../../../lib/workspace/bcf/convert'
import type { Ver } from '../../../../lib/workspace/bcf/kept'
import { isSiteOn } from '../../../../lib/evidence/flag'
import { GONE } from '../../../../lib/workspace/bcf/bring'
import { keepTrace, undoImport, type Undone } from '../../../../lib/workspace/bcf/undo'
import { headerOf, projectsFor } from '../../../../lib/workspace/bcf/which-project'
import { Damaged, ComeIn, DeletedHere, Names } from './BcfCame'
import { UndoneText } from './UndoImport'
import { useIssues } from '../../../../lib/workspace/issues/store'
import { notBack } from '../../../../lib/workspace/bcf/last-sent'
import { paperKey, type Paper } from '../../../../lib/workspace/bcf/papers'
import { picturesToSee } from '../../../../lib/workspace/issues/given'
import { Choice, newsText } from './BcfChoice'
import Went, { listed } from './Went'
import type { CameWith, With } from '../../../../lib/workspace/issues/papers'
import { fmtBytes } from '../../../../lib/workspace/cde/model'
import { elementsIn, whereAre, type Where } from '../../../../lib/workspace/bcf/where'
import { piecesOf, sortOut, type Sorted } from '../../../../lib/workspace/bcf/models'
import { readPieces } from '../../../../lib/workspace/bcf/pieces'
import BcfModels from './BcfModels'
import { useB, type BcfWords } from './bcf-strings'
import { PersonField, saveBlob, useLacks, usePerson } from './shared'

const lostText = ({ many }: BcfWords, k: Lost, n: number): string => ({
  shape: () => many('how wide {{n}} view is for its height/how wide {{n}} views are for their height', n),
  square: () => many('{{n}} view does not say its proportions and BCF 3.0 asks for them: it goes as square./{{n}} views do not say their proportions and BCF 3.0 asks for them: they go as square.', n),
  camera: () => many('the elements that {{n}} view chooses, because it is not known where they are/the elements that {{n}} views choose, because it is not known where they are', n),
  server: () => many('the number another server gave to {{n}} issue/the number another server gave to {{n}} issues', n),
  state: () => many('the status written in {{n}} comment/the status written in {{n}} comments', n),
  reply: () => many('which comment {{n}} other answers/which comment {{n}} others answer', n),
  document: () => many('{{n}} document that the file names and does not have/{{n}} documents that the file names and does not have', n),
  due: () => many('the day {{n}} issue is due/the days {{n}} issues are due', n),
  project: () => many('the name of {{n}} project, because a BCF only says one/the names of {{n}} projects, because a BCF only says one', n),
  author: () => many('{{n}} issue does not say who wrote it and BCF asks for it: it goes as “-”./{{n}} issues do not say who wrote them and BCF asks for it: they go as “-”.', n),
  folder: () => many('{{n}} file that has the same name in two of the BCFs/{{n}} files that have the same name in two of the BCFs', n),
})[k]()

/** What the version asks for and nobody knows: it is put in, and it is said. */
const PUT: readonly Lost[] = ['square', 'author']

/** Loaded only when a BCF comes or goes. */
const papers = (): Promise<typeof import('../../../../lib/workspace/issues/papers')> => import('../../../../lib/workspace/issues/papers')

export function ExportBcf({ shown, all, narrow = true, tell, onClose }: { shown: readonly Issue[]; all: readonly Issue[]; /** Somebody filtered the list or ticked some: they go, and otherwise all of them. */ narrow?: boolean; /** As they are told to somebody else. */ tell: (l: readonly Issue[]) => Promise<readonly Issue[]>; onClose: () => void }) {
  const tt = useTeamTx(), j = useJ(), w = useB(), a = useA(), round = useRoundOn(), title = round ? a('Take the issues to another program (BCF)') : tt('Export BCF')
  const [picked, setPicked] = useState<Ver | null>(null)
  const [scope, setScope] = useState<'shown' | 'all'>(shown.length && narrow ? 'shown' : 'all')
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle')
  const [known, setKnown] = useState<{ of: readonly Issue[]; going: Going } | null>(null), [lost, setLost] = useState<{ v: Ver; l: Losses } | null>(null), [views, setViews] = useState<{ of: readonly Issue[]; v: Ver; cameras: number; bare: number } | null>(null)
  const [files, setFiles] = useState<{ of: readonly Issue[]; w: With } | null>(null), [withFiles, setWithFiles] = useState<boolean | null>(null), [missing, setMissing] = useState<string[] | null>(null), [counted, setCounted] = useState<{ of: readonly Issue[]; v: Ver; n: number; bytes: number } | null>(null)
  const list = scope === 'shown' ? shown : all, its = files?.of === list ? files.w : null, easy = !!its && its.bytes <= 100 * 1024 * 1024, take = withFiles ?? (its ? easy : undefined), going = known?.of === list ? known.going : null
  useEffect(() => { let on = true; void beforeWriting(list).then((g) => { if (on) setKnown({ of: list, going: g }) }); return () => { on = false } }, [list])
  useEffect(() => { if (!isSiteOn()) return; let on = true; void papers().then((m) => m.papersWith(list)).then((x) => { if (on) setFiles({ of: list, w: x }) }).catch(() => undefined); return () => { on = false } }, [list])
  // Here it can be "to review", and no BCF has a word for it.
  const extras = useExtras(round && list.length ? [...new Set(list.map((i) => i.projectId || NO_PROJECT))].join('|') : null), review = round && extras ? list.filter((i) => i.status === 'in_progress' && issueCol(i, extras.work.get(issueKeyOf(i))?.look) === 'review').length : 0
  const ver = picked === '2.0' && !going?.two ? '2.1' : picked ?? going?.best ?? '2.1'
  useEffect(() => { let on = true; setLost(null); void going?.lostIn(ver).then((l) => { if (on) setLost({ v: ver, l }) }).catch(() => undefined); return () => { on = false } }, [going, ver])
  useEffect(() => { let on = true; void going?.views(ver).then((x) => { if (on) setViews({ of: list, v: ver, ...x }) }).catch(() => undefined); return () => { on = false } }, [going, ver]) // eslint-disable-line react-hooks/exhaustive-deps -- `going` is of this list
  // The number that is said is the one of the file: it is made and counted. Too big to make it twice, it is worked out, and it says so.
  const some = !!its && its.files + its.photos > 0, inIt = counted?.of === list && counted.v === ver ? counted : null
  useEffect(() => { if (!some || !easy) return; let on = true; void papersInIt(list, ver).then((x) => { if (on) setCounted({ of: list, v: ver, ...x }) }).catch(() => undefined); return () => { on = false } }, [list, ver, some, easy])
  const go = async (): Promise<void> => {
    setState('busy')
    try { const made = await writeBcf(await tell(list), ver, take); saveBlob(`${fileWord(trFor(wsLocale())('Issues'))}-${localDay()}.bcfzip`, made.blob); await made.given(); if (made.missing.length) { setMissing(made.missing); setState('idle') } else onClose() } catch { setState('failed') }
  }
  const out = lost?.v === ver ? (Object.entries(lost.l) as Array<[Lost, number]>).filter(([k]) => !PUT.includes(k)) : [], put = lost?.v === ver ? PUT.filter((k) => lost.l[k]) : []
  const versions = [...(going?.two ? [{ id: '2.0' as const, label: 'BCF 2.0' }] : []), { id: '2.1' as const, label: 'BCF 2.1' }, { id: '3.0' as const, label: 'BCF 3.0' }]
  if (missing) return <Dialog title={title} onClose={onClose} footer={<Primary onClick={onClose}>{tt('Close')}</Primary>}><Went missing={missing} /></Dialog>
  return (
    <Dialog title={title} onClose={onClose}
      footer={<><Quiet onClick={onClose}>{tt('Cancel')}</Quiet><Primary disabled={state === 'busy' || !list.length || !going} onClick={() => void go()}>{w.many('Export {{n}} issue/Export {{n}} issues', list.length)}</Primary></>}>
      <div className="flex flex-col gap-4">
        {!round && <Field label={tt('BCF version')}><Tabs tabs={versions} value={ver} onChange={setPicked} label={tt('BCF version')} /></Field>}
        {shown.length > 0 && shown.length < all.length && <Field label={tt('Which issues')}>
          <select className={inputClass} value={scope} onChange={(e) => { setPicked(ver); setScope(e.target.value as 'shown' | 'all') }}>
            <option value="shown">{w.b('The ones in the list: {{n}}', { n: shown.length })}</option>
            <option value="all">{w.b('All of them: {{n}}', { n: all.length })}</option>
          </select>
        </Field>}
        <div className="flex flex-col gap-1 text-[13px] text-[var(--text-dim)]">
          <p>{w.b('With the comments, the status and the due dates, in BCF, the open format that BIM programs use to pass issues on.')}</p>
          <div role="status" data-testid="bcf-views" className="empty:hidden flex flex-col gap-1">{views?.v === ver && views.of === list && <>
            {list.length > 0 && <p>{w.b('With a camera that shows where: {{n}} of {{of}}', { n: views.cameras, of: list.length })}</p>}
            {views.bare > 0 && <p>{w.many('{{n}} issue goes without a picture./{{n}} issues go without a picture.', views.bare)}</p>}
          </>}</div>
        </div>
        {its && its.files + its.photos + its.stay.length > 0 && (
          <div data-testid="bcf-files" className="flex flex-col gap-1 text-[13px]">
            {its.files + its.photos > 0 && <label className="flex min-h-[44px] sm:min-h-[34px] items-center gap-2 cursor-pointer"><input type="checkbox" className="h-[18px] w-[18px] accent-[var(--accent)]" checked={take} onChange={(e) => setWithFiles(e.target.checked)} />{w.b('With their attached files: {{n}}', { n: inIt ? inIt.n : easy ? '…' : `≈ ${its.files + its.photos}` })}{(inIt ?? (easy ? null : its))?.bytes ? ` · ${fmtBytes((inIt ?? its).bytes, w.lang)}` : ''}</label>}
            {take && its.photos > 0 && <p className="text-[var(--text-dim)]">{w.b('Photos go as a copy: without where they were taken, and with what is covered painted over.')}</p>}
            {take && its.whole.length > 0 && <p data-testid="bcf-whole" className="[overflow-wrap:anywhere]">{w.b('These go whole, as they are, and can say where they were recorded: {{files}}', { files: listed(its.whole, w.lang) })}</p>}
            {take && its.marked.length > 0 && <p className="text-[var(--text-dim)] [overflow-wrap:anywhere]">{w.b('The page and the point marked in these files do not go: {{files}}', { files: listed(its.marked, w.lang) })}</p>}
            {its.stay.length > 0 && <p className="text-[var(--text-dim)] [overflow-wrap:anywhere]">{w.b('These stay out: {{files}}', { files: listed(its.stay, w.lang) })}</p>}
          </div>
        )}
        {/* The one that suits is chosen already. */}
        {round && <Fold label={`${tt('BCF version')}: ${ver}`}><Choose label={tt('BCF version')} options={versions} value={ver} onChange={setPicked} /></Fold>}
        <div role="status" className="empty:hidden flex flex-col gap-3 text-[13px]">
          {!!going?.kept && <p>{w.many('{{n}} came in a BCF and goes out as it came, with what changed here./{{n}} came in a BCF and go out as they came, with what changed here.', going.kept)}</p>}
          {review > 0 && <p data-testid="bcf-review" className="text-[var(--text-dim)]">{w.many('{{n}} is to be reviewed. BCF has no word for that: it goes as “In Progress”./{{n}} are to be reviewed. BCF has no word for that: they go as “In Progress”.', review)}</p>}
          {out.length > 0 && <div data-testid="bcf-lost"><p>{w.b('BCF {{v}} has no place for this, and it stays out:', { v: ver })}</p><ul className="mt-1 list-disc pl-5 text-[var(--text-dim)]">{out.map(([k, n]) => <li key={k}>{lostText(w, k, n)}</li>)}</ul></div>}
          {put.map((k) => <p key={k} data-testid={`bcf-${k}`} className="text-[var(--text-dim)]">{lostText(w, k, lost!.l[k]!)}</p>)}
        </div>
        {state === 'failed' && <p role="alert" className="text-[12.5px] text-[var(--danger)]">{j('The file could not be made. Try with fewer issues.')}</p>}
      </div>
    </Dialog>
  )
}

/** "Structure, v3" */
const modelName = (j: (t: string) => string, p: Project, d: Delivery): string => [chainName(j, p, streamOf(d)), d.label].filter(Boolean).join(' ')
function WhereText({ p, w: x }: { p: Project; w: Where }) {
  const j = useJ(), { b, many, lang } = useB(), name = (d: Delivery): string => modelName(j, p, d)
  return (
    <div data-testid="bcf-where" className="flex flex-col gap-1 text-[13px] text-[var(--text-dim)]">
      {!x.now.length && !x.before.length && !x.unread.length ? <p className="text-[var(--text)]">{b('None of the elements in the file is in this project. It may be of another one.')}</p> : <>
        {x.now.map((n) => <p key={n.delivery.id}>{many('{{n}} of the {{of}} elements is in {{model}}./{{n}} of the {{of}} elements are in {{model}}.', n.n, { of: x.of, model: name(n.delivery) })}</p>)}
        {x.before.map((n) => <p key={n.delivery.id}>{many('{{n}} was in {{model}}, and is not in the newest version./{{n}} were in {{model}}, and are not in the newest version.', n.n, { model: name(n.delivery) })}</p>)}
        {x.none > 0 && !x.unread.length && <p>{many('{{n}} is in no version of this project./{{n}} are in no version of this project.', x.none)}</p>}
        {x.none > 0 && x.unread.length > 0 && <p>{b('Not looked in: {{models}}. Its elements are not kept in this browser.', { models: listed(x.unread.map(name), lang) })}</p>}
      </>}
    </div>
  )
}

export function ImportBcf({ projects, start, onClose, onDone }: { projects: readonly Project[]; /** Chosen already. */ start?: File; onClose: () => void; onDone: () => void }) {
  const tt = useTeamTx(), j = useJ(), w = useB(), { b, many } = w, a = useA(), round = useRoundOn(), title = round ? a('Bring issues from another program (BCF)') : tt('Import BCF')
  const active = projects.filter((p) => !p.archived)
  const [file, setFile] = useState<{ came: Came; plan: Plan; next: ReadonlyMap<string, Partial<Issue>>; papers: ReadonlyMap<string, readonly Paper[]>; /** As they are seen here: with what is covered painted. */ seen: Readonly<Record<string, string>> } | null>(null)
  const [state, setState] = useState<'idle' | 'busy' | 'bad' | 'empty' | 'full' | 'blocked'>('idle')
  const [projectId, setProjectId] = useState(active.length === 1 ? active[0].id : ''), [where, setWhere] = useState<{ of: Came; p: Project; w: Where | null; s: Sorted | null } | null>(null), [answers, setAnswers] = useState<ReadonlyMap<string, string>>(new Map())
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set()), [off, setOff] = useState<ReadonlySet<string>>(new Set())
  const [done, setDone] = useState<(Done & { ok: true }) | null>(null), [undone, setUndone] = useState<Undone | null>(null), [later, setLater] = useState(false), [broken, setBroken] = useState<readonly string[]>([]), [tie, setTie] = useState<readonly string[]>([])
  const [over, setOver] = useState(false), [cameWith, setWith] = useState<CameWith | null>(null)
  const [me, setMe] = usePerson()
  const [asked] = useState(!me), need = useLacks(round, !me.trim())
  const input = useRef<HTMLInputElement>(null), touched = useRef(false), latest = useRef(active)
  latest.current = active

  const read = async (f: File | undefined): Promise<void> => {
    if (!f) return
    setState('busy'); setFile(null); setChosen(new Set()); setOff(new Set()); setBroken([]); setTie([]); if (!touched.current && active.length > 1) setProjectId('')
    let came: Came
    try { came = await readBcf(f) } catch { setState('bad'); return }
    setBroken(came.broken ?? []); if (!came.topics.length) { setState('empty'); return }
    const p = await plan(came).catch(() => null); if (!p) { setState('blocked'); return }
    const { fromTopic } = await import('../../../../lib/workspace/issues/model')
    const its = isSiteOn() ? await papers().then((m) => m.newPapers(came, new Map([...p.rows, ...p.gone.flatMap((r) => (r.row ? [[r.issue.guid, r.row] as const] : []))]), p.wholes)).catch(() => null) : null
    const seen = await picturesToSee(p.returned.flatMap((r) => (r.back.pictures.length ? [r.issue] : []))).catch(() => ({}))
    setFile({ came, plan: p, papers: its ?? new Map(), seen, next: new Map([...p.returned, ...p.gone].map((r) => [r.issue.guid, fromTopic(r.topic, r.issue.n, '')])) }); setState('idle')
  }
  useEffect(() => { void read(start) }, [start]) // eslint-disable-line react-hooks/exhaustive-deps
  const came = file?.came ?? null
  // Without a project chosen, the one it is of is proposed; when several fit the same, it is asked.
  useEffect(() => {
    if (!came) return
    let on = true; const wanted = elementsIn(came.topics)
    void (async () => {
      const one = latest.current.find((p) => p.id === projectId); if (one) { const x = await whereAre(one, wanted), s = round ? await sortOut(one, came.topics, came.kept, readPieces).catch(() => null) : null; if (on) { setAnswers(new Map()); setWhere({ of: came, p: one, w: x, s }) } return }
      if (touched.current) return
      const fit = await projectsFor(headerOf(came.kept), latest.current.slice(0, 30), async (p) => { const x = on ? await whereAre({ ...p, deliveries: official(p).slice(-6) }, wanted) : null; return x ? x.of - x.none : 0 }); if (!on || touched.current) return
      if (fit.length === 1) setProjectId(fit[0].id); else setTie(fit.map((p) => p.name))
    })().catch(() => undefined)
    return () => { on = false }
  }, [came, projectId])

  const p = file?.plan, enter = (p?.fresh.length ?? 0) - off.size, fresh = new Set(p?.fresh.map((t) => t.guid)), revived = p?.gone.filter((r) => chosen.has(askKey(r.issue.guid, GONE))) ?? [], out = new Set([...off, ...(p?.gone.filter((r) => !revived.includes(r)).map((r) => r.issue.guid) ?? [])]), ofIssue = new Map([...(p?.returned ?? []).map((r) => [r.issue.guid, r.issue.projectId] as const), ...revived.map((r) => [r.issue.guid, projects.some((x) => x.id === r.issue.projectId) ? r.issue.projectId : undefined] as const)]), hasPlace = (g: string): boolean => (fresh.has(g) ? !!projectId : !!ofIssue.get(g))
  const news = p ? newsIn(p) : [], other = (r: Returned): Paper[] => (hasPlace(r.issue.guid) ? (file?.papers.get(r.issue.guid) ?? []).filter((x) => x.instead) : []), keysOf = (r: Returned): string[] => [...asksOf(r.back), ...other(r).map((x) => paperKey(x.id))]
  const asking = [...(p?.returned ?? []), ...revived].filter((r) => keysOf(r).length), asks = asking.reduce((n, r) => n + keysOf(r).length, 0), old = p?.returned.filter((r) => r.back.old).length ?? 0
  const count = (yes: boolean): number => [...(file?.papers ?? [])].reduce((n, [g, l]) => n + (!out.has(g) && hasPlace(g) === yes ? l.filter((x) => !yes || !x.instead).length : 0), 0), attach = count(true), loose = count(false)
  const every = useIssues(), absent = useMemo(() => { const l = new Set(came ? notBack([...came.topics.map((t) => t.guid), ...(came.broken ?? [])]) : []); return l.size && every ? every.filter((i) => l.has(i.guid)) : [] }, [came, every])
  const quiet = p ? p.returned.filter((r) => !news.includes(r) && !asking.includes(r)).length : 0, any = !!p && enter + news.length + asks + attach + revived.length > 0
  const sorted = came && where?.of === came && where.p.id === projectId ? where.s : null
  const add = async (): Promise<void> => {
    if (!file) return
    setState('busy')
    const its = without(file.came, file.plan, off), files = new Map([...file.papers].filter(([g]) => !off.has(g)))
    const r = await bring(its.came, its.plan, chosen, me, projectId || undefined, undefined, sorted ? piecesOf(sorted, answers) : undefined).catch(() => ({ ok: false as const }))
    if (!r.ok) { setState('full'); return }
    const w = files.size ? await papers().then((m) => m.attachCame(files, me, chosen)).catch(() => ({ did: [], until: '', files: 0, noRoom: [...files.values()].flat().map((x) => x.name), undo: async () => true })) : null, trace = { ...r.trace, ...(w ? { papers: w.did, until: w.until || r.trace.until } : {}) }
    // Its page is of the round: without it nobody would find it.
    setLater(round && r.fresh + r.back + r.changed + (w?.files ?? 0) > 0 && await keepTrace(trace).catch(() => false)); setWith(w); setDone({ ...r, trace }); setState('idle')
  }
  const undo = async (): Promise<void> => { setState('busy'); setUndone(await undoImport(done!.trace).catch(() => ({ ok: false as const }))); setState('idle') }
  const all = (theirs: boolean): void => setChosen(new Set([...revived.map((r) => askKey(r.issue.guid, GONE)), ...(theirs ? asking.flatMap((r) => keysOf(r).map((k) => askKey(r.issue.guid, k))) : [])]))

  if (done) {
    const taken = !!undone?.ok, what = [done.fresh && many('{{n}} new/{{n}} new', done.fresh), done.back && many('{{n}} that was deleted/{{n}} that were deleted', done.back), done.changed && many('{{n}} that was here, with news/{{n}} that were here, with news', done.changed), !!cameWith?.files && many('{{n}} attached file/{{n}} attached files', cameWith.files)].filter((x): x is string => !!x)
    return (
      <Dialog title={title} onClose={onDone} footer={<>{!taken && what.length > 0 && <Quiet disabled={state === 'busy'} onClick={() => void undo()}>{b('Undo')}</Quiet>}<Primary onClick={onDone}>{tt('Close')}</Primary></>}>
        {undone ? <UndoneText u={undone} file={done.trace.file} /> : <Banner tone="ok" title={what.length ? b('Brought in: {{what}}', { what: listed(what, w.lang) }) : b('There was nothing new, and nothing changed.')} />}
        {!taken && <Damaged folders={broken} />}
        {!taken && later && <p className="mt-2 text-[13px] text-[var(--text-dim)]">{b('You can still undo it later: in Work, under More.')}</p>}
        {!!cameWith?.noRoom.length && !taken && <p className="text-[13px] [overflow-wrap:anywhere]">{b('These files could not be attached, because there is no room left: {{files}}', { files: listed(cameWith.noRoom, w.lang) })}</p>}
        {done.bare && !taken && <p className="text-[13px] text-[var(--text-dim)]">{b('The file itself could not be kept in this browser. If you export these issues, they go out with only what this app understands.')}</p>}
      </Dialog>
    )
  }
  return (
    <Dialog title={title} onClose={onClose}
      footer={file && !any ? <Primary onClick={onClose}>{tt('Close')}</Primary> : <><Quiet onClick={onClose}>{tt('Cancel')}</Quiet>{file && <Primary disabled={state === 'busy' || need.off} onClick={() => need.press(() => void add())}>{b('Bring in')}</Primary>}</>}>
      <div className="flex flex-col gap-4">
        {!file && <p className="text-[13px] text-[var(--text-dim)]">{b('The issues of another program, in a .bcf or .bcfzip file. What is new comes in, and nothing that is here is lost.')}</p>}
        <button type="button" onClick={() => input.current?.click()} onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); void read(e.dataTransfer.files[0]) }}
          className={`w-full ${file ? 'min-h-[52px] py-2' : 'min-h-[84px]'} px-4 rounded-[10px] border border-dashed text-[13px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)] ${over ? 'border-[var(--accent)] bg-[var(--surface-2)]' : 'border-[var(--border-control)] hover:bg-[var(--surface-2)]'}`}>
          {state === 'busy' && !file ? j('Reading…') : came ? <><span className="font-medium [overflow-wrap:anywhere]">{came.name}</span><span className="block text-[12.5px] text-[var(--text-dim)]">BCF {came.version}</span></> : j('Drop the BCF here or choose it')}
        </button>
        <input ref={input} id="bcf-file" type="file" accept=".bcf,.bcfzip,.zip" className="hidden" onChange={(e) => { void read(e.target.files?.[0]); e.target.value = '' }} />
        {state === 'bad' && <p role="alert" className="text-[13px] text-[var(--danger)]">{j('This is not a BCF file we can read. Nothing was imported.')}</p>}
        {(file || state === 'empty') && <Damaged folders={broken} />}
        {state === 'empty' && !broken.length && <p role="alert" className="text-[13px] text-[var(--danger)]">{j('This BCF has no issues inside.')}</p>}
        {state === 'full' && <p role="alert" className="text-[13px] text-[var(--danger)]">{j('Not saved: this browser has no storage left. Delete an old project or free some space.')}</p>}
        {state === 'blocked' && <p role="alert" className="text-[13px] text-[var(--danger)]">{b('What this browser keeps could not be read, so nothing was brought in. Reload the page and try again.')}</p>}
        {file && p && came && <>
          <div role="status" data-testid="bcf-came">
            {any || p.gone.length ? <p className="text-[15px] font-medium">{[enter && many('{{n}} new/{{n}} new', enter), news.length && many('{{n}} that was here, with news/{{n}} that were here, with news', news.length), asks && many('{{n}} thing to choose/{{n}} things to choose', asks), attach && many('{{n}} attached file/{{n}} attached files', attach), p.gone.length && many('{{n}} deleted here/{{n}} deleted here', p.gone.length), quiet && many('{{n}} with nothing new/{{n}} with nothing new', quiet)].filter(Boolean).join(' · ')}</p> : <p className="text-[15px] font-medium">{b('There was nothing new, and nothing changed.')}</p>}
            {absent.length > 0 && <div data-testid="bcf-absent" className="mt-1"><p className="text-[13px]">{many('{{n}} issue went with these in your last BCF, and is not in this one. Here it stays as it was:/{{n}} issues went with these in your last BCF, and are not in this one. Here they stay as they were:', absent.length)}</p><Names list={absent.map((i) => `${tagOf(i)}${i.title}`)} /></div>}
            {old > 0 && <p className="mt-1 text-[13px] text-[var(--text-dim)]">{many('{{n}} comes from an older file: only what was missing is added./{{n}} come from an older file: only what was missing is added.', old)}</p>}
          </div>
          {p.fresh.length > 1 && <ComeIn list={p.fresh} off={off} set={setOff} />}
          <DeletedHere list={p.gone} me={me} taken={new Set(every?.map((i) => i.n))} chosen={chosen} set={(k, yes) => setChosen((c) => { const n = new Set(c); if (yes) n.add(k); else n.delete(k); return n })} />
          {asks > 0 && (
            <section className="flex flex-col gap-3 rounded-[10px] border border-[var(--border)] p-3" aria-label={b('Different here and in the file')}>
              <div><h3 className="text-[14px] font-medium">{b('Different here and in the file')}</h3><p className="text-[13px] text-[var(--text-dim)]">{b('What is here stays, unless you choose the other.')}</p></div>
              {asks > 1 && <div className="flex flex-wrap gap-2"><Quiet onClick={() => all(false)}>{b('All as it is here')}</Quiet><Quiet onClick={() => all(true)}>{b('All as in the file')}</Quiet></div>}
              <ul className="flex flex-col gap-4">{asking.map((r) => <Choice key={r.issue.guid} r={r} seen={file.seen} papers={other(r)} chosen={chosen} set={(k, theirs) => setChosen((c) => { const n = new Set(c); if (theirs) n.add(k); else n.delete(k); return n })} />)}</ul>
            </section>
          )}
          {news.length > 0 && <details><summary className="cursor-pointer min-h-[44px] sm:min-h-0 flex items-center text-[13.5px] text-[var(--accent-text)] rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]">{b('See the news')}</summary>
            <ul className="mt-2 flex flex-col gap-2">{news.map((r) => <li key={r.issue.guid} className="text-[13px] [overflow-wrap:anywhere]"><span className="font-medium">{tagOf(r.issue, ' · ')}{r.issue.title}</span><span className="block text-[var(--text-dim)]">{newsText(tt, w, r, file.next.get(r.issue.guid) ?? {})}</span></li>)}</ul>
          </details>}
          {active.length > 0 && p.fresh.length > 0 && (
            <Field label={j('Project')} hint={!projectId && tie.length > 1 ? <span data-testid="bcf-tie" className="text-[var(--text)]">{b('Several projects fit this file the same: {{names}}. Choose one.', { names: listed(tie, w.lang) })}</span> : j('So they open in 3D over its newest file.')}>
              <select className={inputClass} value={projectId} onChange={(e) => { touched.current = true; setProjectId(e.target.value) }}><option value="">{j('No project')}</option>{active.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
            </Field>
          )}
          {where?.of === came && where.p.id === projectId && where.w && <WhereText p={where.p} w={where.w} />}
          {sorted && <BcfModels project={where!.p} s={sorted} answers={answers} set={(k, v) => setAnswers((m) => { const n = new Map(m); if (v === null) n.delete(k); else n.set(k, v); return n })} />}
          {loose > 0 && <p className="text-[13px] text-[var(--text-dim)]">{many('{{n}} file stays inside its issue and is not seen here, because it has no project. If you export the issue, it goes with it./{{n}} files stay inside their issues and are not seen here, because they have no project. If you export the issues, they go with them.', loose)}</p>}
          {came.left.length > 0 && <p className="text-[13px] [overflow-wrap:anywhere]">{b('Too big to keep, so they do not come in: {{files}}', { files: listed(came.left.map((f) => f.p.slice(f.p.lastIndexOf('/') + 1)), w.lang) })}</p>}
          {!!came.nobody?.length && <p data-testid="bcf-nobody" className="text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{b('No issue in the file names these, so they do not come in: {{files}}', { files: listed(came.nobody, w.lang) })}</p>}
          {asked && any && <PersonField me={me} setMe={setMe} lacks={need.lacks[0]} />}
        </>}
      </div>
    </Dialog>
  )
}
