// What the card says, in the order of docs/WHAT_IS_THIS.md: picture, one
// sentence, where it is, where it comes from, and at most two things to do.
// Another thing that is named in it opens in the same card, with the way back.

import { finder } from '../attach/find'
import { bare, numOf } from '../../../lib/workspace/share/number'
import { Suspense, useEffect, useState, type ReactNode } from 'react'
import { ChevronRight, ExternalLink } from 'lucide-react'
import { keyOf, type About } from '../../../lib/workspace/what/about'
import type { RuleRead } from '../../../lib/workspace/what/rule'
import { dataSentence, kindSentence } from '../../../lib/workspace/what/words'
import { filesNow, foldersOf, readData, readElement, whereIs, type DataRead, type Place, type ReadOf, type Value } from '../../../lib/workspace/what/read'
import { personOf } from '../work/roster'
import { children, fileType, fmtBytes, folderStats, type CdeNode, type CdeState } from '../../../lib/workspace/cde/model'
import { localCdeStore } from '../../../lib/workspace/cde/store'
import { useIssues } from '../../../lib/workspace/issues/store'
import { newest, official } from '../../../lib/workspace/projects/lines'
import { latestIn, streamOf, type Delivery, type Project } from '../../../lib/workspace/projects/model'
import { useProjects } from '../../../lib/workspace/projects/store'
import { isSiteOn } from '../../../lib/evidence/flag'
import { isOwnWorkspace } from '../../../lib/pricing/door'
import { togetherUrl } from '../../../lib/workspace/together-url'
import Cover from '../../covers/Cover'
import { shortDay } from '../dates'
import SideCard from '../help/SideCard'
import { wsLocale } from '../i18n'
import { openWorkspace } from '../sections/MyChecklist'
import { kindKey } from '../sections/round/viewer/clash-strings'
import { roundPath } from '../sections/round/view'
import { fmtInt, Quiet, Skeleton } from '../ui'
import { useRereads } from '../../../lib/workspace/round/reread'
import { page } from '../page'
import { useNames } from './names'
import { Actions, dim, Go, link, More, Part, Picture, Steps, told, useRead, type In } from './parts'
import { countedIn } from '../../../lib/workspace/issues/model'
import { useQ, type Qt } from './strings'
import CopyLink from '../links/CopyLink'
import { PieceSign } from '../signs/Sign'
import { ofClass } from '../signs/signs'

type Element = Extract<About, { kind: 'element' }>
const OfPerson = page(() => import('./Person'), true)
const OnSite = page(() => import('./OnSite'), true), Attached = page(() => import('../attach/Attached'), true), RowsOf = page(() => import('../attach/table/RowsOf'), true)
export interface WhatCardProps { of: About; anchor: React.RefObject<HTMLElement>; onClose: (back: boolean) => void; onSee: (of: Element) => void; onStory: (of: Element) => void }



export default function WhatCard({ of, anchor, onClose, onSee, onStory }: WhatCardProps) {
  const [trail, setTrail] = useState<About[]>([of]), a = trail[trail.length - 1], { titleOf, kindName, dataName } = useNames(), [read, setRead] = useState<{ key: string; title: string; sub?: string } | null>(null), was = read?.key === keyOf(a) ? read : null
  // With a window open under it, another page would take away what is half done in it: it goes to another tab.
  const [away] = useState(() => !!anchor.current?.closest('[aria-modal="true"]'))
  const inside: In = { away, onSee, onStory, onMore: (x) => setTrail([...trail, x]), go: (path) => { if (away) window.open(newTab(path), '_blank', 'noopener'); else { onClose(false); openWorkspace(path) } } }
  const title = was?.title ?? (a.kind === 'node' || (a.kind === 'element' && !a.el.c) ? '…' : titleOf(a))
  const sub = was ? was.sub : a.kind === 'element' ? (a.el.n ? kindName(a.el.c) : undefined) : a.kind === 'data' ? [dataName(a.name) !== a.name && a.name, a.set].filter(Boolean).join(' · ') || undefined : a.kind === 'version' || a.kind === 'rule' ? a.project.name : a.kind === 'project' ? a.project.client || undefined : undefined
  return (
    <SideCard title={title} sub={sub} anchor={anchor} now={keyOf(a)} wide={360} under apart testid="what-card" tools={a.kind === 'version' ? <CopyLink key={keyOf(a)} of={{ kind: 'version', project: a.project.id, id: a.delivery.id }} name={title} facts={[shortDay(a.delivery.at)]} /> : a.kind === 'project' ? <CopyLink key={keyOf(a)} of={{ kind: 'project', project: a.project.id }} name={title} /> : undefined} onBack={trail.length > 1 ? () => setTrail(trail.slice(0, -1)) : undefined} onClose={onClose}>
      <div key={keyOf(a)} className="text-[14px] leading-[1.5] [overflow-wrap:anywhere]" data-kind={a.kind}>
        {a.kind === 'element' ? <OfElement a={a} i={inside} onTitle={(title, sub) => setRead({ key: keyOf(a), title, sub })} /> : a.kind === 'data' ? <OfData a={a} i={inside} /> : a.kind === 'rule' ? <OfRule a={a} i={inside} /> : a.kind === 'version' ? <OfVersion p={a.project} d={a.delivery} i={inside} /> : a.kind === 'project' ? <OfProject p={a.project} i={inside} /> : a.kind === 'person' ? <Suspense fallback={<Skeleton rows={3} />}><OfPerson who={a.who} i={inside} /></Suspense> : <OfNode id={a.id} i={inside} onTitle={(title) => setRead({ key: keyOf(a), title })} />}
      </div>
    </SideCard>
  )
}
/** What a tab opened once has on, another one does not. */
const newTab = (path: string): string => { const [at, s] = path.split('?'), p = new URLSearchParams(s); if (!isOwnWorkspace()) p.set('preview', 'pricing'); p.set('round', '1'); p.set('site', '1'); return `${import.meta.env.BASE_URL ?? '/'}workspace/${at}?${p}` }

// ── Pieces ────────────────────────────────────────────────────────────────────

const valueText = (q: Qt, v: Exclude<Value, null>): string => (typeof v === 'boolean' || /^\.?(T|F|TRUE|FALSE)\.?$/.test(String(v)) ? (v === true || /^\.?T/.test(String(v)) ? q('Yes') : q('No')) : typeof v === 'number' ? v.toLocaleString(wsLocale(), { maximumFractionDigits: 3 }) : v)
const metres = (m: number): string => (m >= 1 ? new Intl.NumberFormat(wsLocale(), { style: 'unit', unit: 'meter', maximumFractionDigits: 2 }) : new Intl.NumberFormat(wsLocale(), { style: 'unit', unit: 'centimeter', maximumFractionDigits: 1 })).format(m >= 1 ? m : m * 100)

/** The file it was read from, and who brought it. */
function From({ p, d, i, place }: { p: Project; d: Delivery; i: In; place: Place | null }) {
  const q = useQ(), f = place?.file, who = f?.addedBy?.trim() && personOf(f.addedBy.trim(), f.added).name
  return <>
    {f ? <More of={{ kind: 'node', id: f.id }} i={i}>{d.fileName}</More> : <span>{d.fileName}</span>}
    <span className={`block ${dim}`}>{told([who ? q('{{who}} brought it on {{day}}', { who, day: shortDay(d.at) }) : q('It arrived on {{day}}', { day: shortDay(d.at) }), latestIn(p, streamOf(d))?.id !== d.id && q('there is a newer version')].filter(Boolean).join(' · '), who || '', i)}</span>
    {place && !f && <span className={`block ${dim}`}>{q('The file itself is not in this browser.')}</span>}
  </>
}

// ── An element ────────────────────────────────────────────────────────────────

function OfElement({ a: asked, i, onTitle }: { a: Element; i: In; onTitle: (title: string, sub?: string) => void }) {
  const q = useQ(), lang = wsLocale(), { versionName, kindName, elementName } = useNames(), { project: p, delivery: d } = asked, { ended: read } = useRereads(), got = useRead<ReadOf>(`${d.id}|${asked.el.g}|${read}`, () => readElement(d.id, asked.el.g)), place = useRead<Place>(`p${d.id}`, () => whereIs(d)), issues = useIssues()
  const here = got?.is === 'here' ? got : null, el = asked.el.c || !here ? asked.el : { ...asked.el, n: here.name ?? '', c: here.kind }, a: Element = { ...asked, el }
  // Asked for with its code alone: it is called as the file calls it.
  useEffect(() => { if (!asked.el.c && got) onTitle(here ? elementName(el) : q('Element'), here?.name ? kindName(el.c) : undefined) }, [got]) // eslint-disable-line react-hooks/exhaustive-deps
  const storey = here?.storey ?? el.storey, about = (issues ?? []).filter((x) => x.projectId === p.id && x.elements.some((e) => e.g === el.g)), key = kindKey(el.c)
  // "M_Floor Drain - Round:125 mm Strainer:730718": the title is only the type, and what it is may be in the part that was left out.
  const whole = (here?.name ?? '').replace(/\s*:\s*\d+$/, '').split(/\s*:\s*/).filter(Boolean).join(' : '), plain = (x: string): string => x.replace(/\s*:\s*/g, ':')
  const facts: Array<[string, string]> = !here ? [] : [
    ...(whole && plain(whole) !== plain(elementName(el)) ? [[q('Whole name'), whole] as [string, string]] : []),
    ...(here.type && here.type !== el.n && plain(here.type) !== plain(whole) && here.type !== elementName(el) ? [[q('Type'), here.type] as [string, string]] : []), ...(here.materials.length ? [[q('Material'), here.materials.slice(0, 3).join(', ')] as [string, string]] : []),
    ...(here.size ? [[q('Size'), here.size.plan ? q('{{a}} × {{b}}, and {{c}} high', { a: metres(here.size.plan.long), b: metres(here.size.plan.short), c: metres(here.size.tall) }) : q('{{c}} high', { c: metres(here.size.tall) })] as [string, string]] : []),
    ...(here.tag ? [[q('Number where it was modelled'), here.tag] as [string, string]] : []),
    [q('Code (GlobalId)'), el.g],
  ]
  return <>
    <Picture><Cover of={{ kind: 'element', project: p, delivery: d, guid: el.g }} size="md" asked says={got?.is === 'gone'} otherwise={(why, said) => (said && !['no-file', 'gone'].includes(why) ? <span className={`block text-[13px] ${dim}`}>{said}.</span> : null)} /></Picture>
    {el.c && <p className="flex items-start gap-2">{ofClass(el.c) && <PieceSign c={el.c} className="mt-px text-[var(--text-dim)]" />}<span>{kindSentence(lang, key) ?? q('The file says that it is of the kind {{c}}.', { c: el.c })}</span></p>}
    <Part title={q('Where it is')}><Steps>{[<More key="p" of={{ kind: 'project', project: p }} i={i}>{p.name}</More>, <More key="v" of={{ kind: 'version', project: p, delivery: d }} i={i}>{versionName(p, d)}</More>, storey ? <span key="s">{storey}</span> : null]}</Steps></Part>
    {got === null ? <div className="mt-3"><Skeleton rows={2} /></div> : got.is === 'gone' ? <p className="mt-3 text-[13.5px]">{q('It is not in that version: it was taken out, or it had another code.')}</p> : got.is === 'none' ? <p className={`mt-3 text-[13.5px] ${dim}`}>{q('This browser does not keep what the file says of it.')}</p> : <>
      {facts.length > 0 && <dl className="mt-3 text-[13.5px] grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">{facts.map(([k, v]) => <div key={k} className="contents"><dt className={dim}>{k}</dt><dd className={`m-0 min-w-0 ${v === el.g ? 'font-mono text-[12.5px] select-all [overflow-wrap:anywhere]' : ''}`}>{v}</dd></div>)}</dl>}
      {here!.twins > 0 && <p className="mt-2 text-[13.5px]">{q('Another {{n}} in the file have its same code: this may be the data of one of them.', { n: fmtInt(here!.twins) })}</p>}
      {here!.count > 0 && <All got={here!} a={a} i={i} />}
    </>}
    {isSiteOn() && got?.is !== 'gone' && <Suspense fallback={null}><OnSite p={p} d={d} g={el.g} storey={el.storey} i={i} /></Suspense>}
    {isSiteOn() && got?.is === 'here' && <div className="mt-3"><Suspense fallback={null}><Attached quiet projectId={p.id} spot={{ to: /* A room is the same one here and on the plan. */ /^IfcSpace$/i.test(here?.kind ?? '') ? 'zone' : 'element', id: el.g, name: here?.name ? elementName(el) : el.g, d: d.id }} onAll={(path) => i.go(path)} /></Suspense></div>}
    {isSiteOn() && got?.is === 'here' && <Suspense fallback={null}><RowsOf projectId={p.id} deliveryId={d.id} guid={el.g} /></Suspense>}
    <Part title={q('Where this comes from')}><From p={p} d={d} i={i} place={place} /></Part>
    {about.length > 0 && <Part title={q('It is spoken of in')}>{about.slice(0, 3).map((x) => <button key={x.guid} type="button" className={`${link} block`} onClick={() => i.go(`issues/${x.guid}`)}>{bare(q('Issue {{n}}', { n: numOf(x) }))}: {x.title}</button>)}{about.length > 3 && <span className={dim}>{q('and {{n}} more', { n: fmtInt(about.length - 3) })}</span>}</Part>}
    <Actions>{place?.file && got?.is !== 'gone' && <Quiet onClick={() => i.onSee(a)}>{q('See it in 3D')}</Quiet>}<Quiet onClick={() => i.onStory(a)}>{q('Its story')}</Quiet></Actions>
  </>
}
/** Everything the file has written of it, by the groups where it is written. */
function All({ got, a, i }: { got: Extract<ReadOf, { is: 'here' }>; a: Element; i: In }) {
  const q = useQ(), [open, setOpen] = useState(false), [s, setS] = useState(''), has = finder(s)
  const groups = got.groups.map((g) => ({ ...g, rows: g.rows.filter((r) => has(r.name, g.set, String(r.value ?? ''))) })).filter((g) => g.rows.length)
  return (
    <div className="mt-2">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={`${link} inline-flex items-center gap-1 !text-[var(--text-dim)] text-[13.5px]`}><ChevronRight aria-hidden size={14} className={open ? 'rotate-90' : ''} />{q('All that the file says of it: {{n}}', { n: fmtInt(got.count) })}</button>
      {open && <div className="mt-1">
        {got.count > 12 && <input value={s} onChange={(e) => setS(e.target.value)} placeholder={q('Search')} aria-label={q('Search')} className="w-full h-[44px] sm:h-[32px] px-2.5 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] text-[13.5px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]" />}
        {groups.map((g) => <section key={g.set} className="mt-2.5"><h4 className={`text-[12.5px] ${dim}`}>{g.set}</h4>
          <dl className="text-[13px]">{g.rows.map((r) => <div key={r.name} className="flex gap-3 py-1 border-t border-[var(--border-subtle)]"><dt className="w-1/2 min-w-0"><button type="button" className={`${link} !text-[var(--text)]`} onClick={() => i.onMore({ kind: 'data', name: r.name, set: g.set, on: a })}>{r.name}</button></dt><dd className="m-0 flex-1 min-w-0">{r.value === null ? <span className={dim}>{q('empty')}</span> : valueText(q, r.value)}</dd></div>)}</dl></section>)}
        {!groups.length && <p className={`mt-2 text-[13px] ${dim}`}>{q('Nothing with that.')}</p>}
      </div>}
    </div>
  )
}

// ── A piece of data ───────────────────────────────────────────────────────────

function OfData({ a, i }: { a: Extract<About, { kind: 'data' }>; i: In }) {
  const q = useQ(), lang = wsLocale(), { elementName } = useNames(), on = a.on, { ended: read } = useRereads(), got = useRead<DataRead | { is: 'none' } | { is: 'gone' } | null>(`${keyOf(a)}|${read}`, () => (on ? readData(on.delivery.id, on.el.g, a.name, a.set) : Promise.resolve(null))), place = useRead<Place | null>(`p${on?.delivery.id}`, () => (on ? whereIs(on.delivery) : Promise.resolve(null)))
  const here = got?.is === 'here' ? got : null, set = (here && here.here.state !== 'missing' && here.here.set) || a.set, o = here?.others
  return <>
    <p>{dataSentence(lang, a.name) ?? q('We have no explanation written for this one. It is a piece of data that the file carries with that name.')}</p>
    {on && <Part title={q('In {{name}}', { name: elementName(on.el) })}>
      {!got ? <Skeleton rows={1} /> : got.is === 'none' ? <p className={dim}>{q('This browser does not keep what the file says of it.')}</p> : got.is === 'gone' ? <p>{q('It is not in that version: it was taken out, or it had another code.')}</p>
        : got.here.state === 'value' ? <p className="font-medium">{valueText(q, got.here.value)}</p> : <p>{got.here.state === 'empty' ? q('It is there, with nothing written.') : q('The file does not have it for this piece.')}</p>}
    </Part>}
    {o && o.n > 0 && <Part title={q('In the other {{n}} of its kind', { n: fmtInt(o.n) })}>
      <ul>{o.top.slice(0, 3).map((x) => <li key={String(x.value)} className="flex gap-3"><span className="flex-1 min-w-0">{valueText(q, x.value)}</span><span className={`tabular-nums ${dim}`}>{fmtInt(x.n)}</span></li>)}
        {o.top.length > 3 && <li className={dim}>{q('and {{n}} more', { n: fmtInt(o.top.length - 3) })}</li>}
        {o.without > 0 && <li className="flex gap-3"><span className="flex-1 min-w-0">{q('Not written')}</span><span className={`tabular-nums ${dim}`}>{fmtInt(o.without)}</span></li>}</ul>
    </Part>}
    {(set || on) && <Part title={q('Where this comes from')}>
      {set && <p>{q('It is written in the group {{set}}.', { set })}</p>}
      {on && <><From p={on.project} d={on.delivery} i={i} place={place} /><p className={`mt-1 ${dim}`}>{q('Here it is only read. It is put right in the program where it was modelled, and the file is brought again.')}</p></>}
    </Part>}
    {on && <Actions><Quiet onClick={() => i.onMore({ kind: 'element', ...on })}>{q('See the piece')}</Quiet></Actions>}
  </>
}

// ── A rule ────────────────────────────────────────────────────────────────────

function OfRule({ a, i }: { a: Extract<About, { kind: 'rule' }>; i: In }) {
  const q = useQ(), lang = wsLocale(), { versionName, dataName } = useNames(), d = a.delivery
  const got = useRead<{ r: RuleRead | null }>(keyOf(a), async () => ({ r: (await import('../../../lib/workspace/what/rule')).readRule(a.project, d, a.id, lang) })), r = got?.r
  if (!got) return <Skeleton rows={3} />
  return <>
    <p>{q('A rule: something that the models of this project have to meet.')}</p>
    {r?.said ? <Part title={q('What it asks for')}><p className="font-medium">{r.said.who}</p><ul className="list-disc pl-4">{r.said.must.slice(0, 6).map((x) => <li key={x}>{x}</li>)}</ul>{r.said.must.length > 6 && <span className={dim}>{q('and {{n}} more', { n: fmtInt(r.said.must.length - 6) })}</span>}</Part>
      : <p className="mt-2">{r ? q('This project is checked with other rules now, and this one is not among them.') : q('Its rules could not be read.')}</p>}
    {!!r?.data.length && <Part title={q('The data it needs')}><span className="flex flex-wrap gap-x-3">{r.data.slice(0, 6).map((x) => <More key={`${x.set}|${x.name}`} of={{ kind: 'data', ...x }} i={i}>{dataName(x.name)}</More>)}</span></Part>}
    {d && r?.fails !== null && r?.fails !== undefined && <Part title={versionName(a.project, d)}>{r.fails ? q('Not met: {{n}}', { n: fmtInt(r.fails) }) : q('It is met.')}</Part>}
    {r?.said && <Part title={q('Where this comes from')}>
      {r.quote && <blockquote dir="auto" className="my-1 border-s-2 border-[var(--border)] ps-3">“{r.quote.text}”<span className={`block ${dim}`}>{r.quote.file}{r.quote.page ? ` · ${q('Page {{n}}', { n: fmtInt(r.quote.page) })}` : ''}</span></blockquote>}
      {r.note && <p>{r.note}</p>}
      <p>{q('It is in the rules “{{name}}”.', { name: r.rules })}</p>
      {!r.quote && <p className={dim}>{q('No document is written down for it.')}</p>}
    </Part>}
    {r?.set && <Actions><Go i={i} path={`rules/library?set=${encodeURIComponent(r.set.id)}`}>{q('See the rules')}</Go></Actions>}
  </>
}

// ── A version, a project ──────────────────────────────────────────────────────

function OfVersion({ p, d, i }: { p: Project; d: Delivery; i: In }) {
  const q = useQ(), { versionName } = useNames(), place = useRead<Place>(`p${d.id}`, () => whereIs(d)), last = latestIn(p, streamOf(d))
  return <>
    <Picture><Cover of={{ kind: 'version', project: p, delivery: d }} size="md" asked otherwise={null} /></Picture>
    <p>{q('A version is one of the times that a model was handed in: how it was that day.')} {last?.id === d.id && q('This is the last one.')}</p>
    {last && last.id !== d.id && <p className="mt-1"><More of={{ kind: 'version', project: p, delivery: last }} i={i}>{q('There is a newer one: {{name}}', { name: versionName(p, last) })}</More></p>}
    <Part title={q('Where it is')}><More of={{ kind: 'project', project: p }} i={i}>{p.name}</More></Part>
    <Part title={q('Where this comes from')}><From p={p} d={d} i={i} place={place} /><span className={dim}>{fmtBytes(d.size, wsLocale())}</span></Part>
    <Actions><Go i={i} path={roundPath(p.id, d.id)}>{q('Open the version')}</Go>{place?.file && <Quiet onClick={() => window.open(togetherUrl(p.id, [`@${d.id}`], undefined, wsLocale()), '_blank', 'noopener')}>{q('See it in 3D')}<ExternalLink aria-hidden size={13} /></Quiet>}</Actions>
  </>
}
function OfProject({ p, i }: { p: Project; i: In }) {
  const q = useQ(), { versionName } = useNames(), models = newest(p), open = countedIn((useIssues() ?? []).filter((x) => x.projectId === p.id && (x.status === 'open' || x.status === 'in_progress')), [p]).ours.length
  return <>
    {models.length > 0 && <Picture><Cover of={{ kind: 'project', project: p }} size="md" asked otherwise={null} /></Picture>}
    <p>{q('A project keeps together the models of one job, all their versions and what is said about them.')}</p>
    {models.length > 0 ? <Part title={q('Its last models')}><ul>{models.slice(0, 5).map((d) => <li key={d.id} className="flex gap-3"><span className="flex-1 min-w-0"><More of={{ kind: 'version', project: p, delivery: d }} i={i}>{versionName(p, d)}</More></span><span className={`shrink-0 ${dim}`}>{shortDay(d.at)}</span></li>)}</ul>{models.length > 5 && <span className={dim}>{q('and {{n}} more', { n: fmtInt(models.length - 5) })}</span>}</Part> : <p className={`mt-3 text-[13.5px] ${dim}`}>{q('It has no models yet.')}</p>}
    {open > 0 && <p className="mt-3 text-[13.5px]">{q('Open issues: {{n}}', { n: fmtInt(open) })}</p>}
    <Actions><Go i={i} path={`projects/${p.id}`}>{q('Open the project')}</Go></Actions>
  </>
}

// ── A file or a folder ────────────────────────────────────────────────────────

const KIND: Record<string, string> = {
  ifc: /* q */ 'A 3D model of the building, in the format that different programs can read (IFC).', pdf: /* q */ 'A document or a plan, as it is printed (PDF).', sheet: /* q */ 'A table with rows and columns, as in Excel.', drawing: /* q */ 'A drawing made with a CAD program.',
  image: /* q */ 'A photo or a picture.', doc: /* q */ 'A written document.', archive: /* q */ 'Several files packed in one.',
}
function OfNode({ id, i, onTitle }: { id: string; i: In; onTitle: (title: string) => void }) {
  const q = useQ(), { versionName } = useNames(), projects = useProjects(), got = useRead(id, async () => { const s = await filesNow(), n = s?.nodes[id]; return { s, n: n ?? null, folders: s && n ? await foldersOf(s, n.parent) : [] } })
  useEffect(() => { if (got) onTitle(got.n?.name ?? q('It is not here any more')) }, [got]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!got) return <Skeleton rows={3} />
  const { s, n } = got
  if (!s || !n) return <p>{q('It was deleted, or it is in the browser of somebody else.')}</p>
  const where = <Part title={q('Where it is')}><Steps>{[<span key="f">{q('Files')}</span>, ...got.folders.map((f) => <More key={f.id} of={{ kind: 'node', id: f.id }} i={i}>{f.name}</More>)]}</Steps></Part>
  if (n.kind === 'folder') return <Folder s={s} n={n} i={i} where={where} />
  const of = projects.flatMap((p) => [...official(p), ...p.deliveries].filter((d) => d.fileId === n.id).map((d) => ({ p, d })))[0], who = n.addedBy?.trim() && personOf(n.addedBy.trim(), n.added).name
  return <>
    <Picture><Cover of={{ kind: 'file', store: localCdeStore, file: n }} size="md" asked otherwise={null} /></Picture>
    <p>{q(KIND[fileType(n.name)] ?? /* q */ 'A file.')}</p>
    {of && <p className="mt-1"><More of={{ kind: 'version', project: of.p, delivery: of.d }} i={i}>{q('It is the version {{name}} of {{project}}', { name: versionName(of.p, of.d), project: of.p.name })}</More></p>}
    {where}
    <Part title={q('Where this comes from')}>{who ? told(q('{{who}} brought it on {{day}}', { who, day: shortDay(n.added) }), who, i) : q('It arrived on {{day}}', { day: shortDay(n.added) })}<span className={`block ${dim}`}>{fmtBytes(n.size, wsLocale())}</span></Part>
    <Actions><Go i={i} path={`files/${encodeURIComponent(n.id)}`}>{q('See it in Files')}</Go></Actions>
  </>
}
function Folder({ s, n, i, where }: { s: CdeState; n: CdeNode; i: In; where: ReactNode }) {
  const q = useQ(), all = folderStats(s, n.id), inside = children(s, n.id)
  return <>
    <p>{all.files ? q('A folder. Files in it: {{n}}, {{size}}.', { n: fmtInt(all.files), size: fmtBytes(all.bytes, wsLocale()) }) : q('An empty folder.')}</p>
    {where}
    {inside.length > 0 && <Part title={q('What is in it')}><ul>{inside.slice(0, 5).map((x) => <li key={x.id}><More of={{ kind: 'node', id: x.id }} i={i}>{x.name}</More></li>)}</ul>{inside.length > 5 && <span className={dim}>{q('and {{n}} more', { n: fmtInt(inside.length - 5) })}</span>}</Part>}
    <Actions><Go i={i} path={`files/${encodeURIComponent(n.id)}`}>{q('Open the folder')}</Go></Actions>
  </>
}
