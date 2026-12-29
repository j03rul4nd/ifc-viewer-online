// ─── What does your client ask for? ──────────────────────────────────────────
// Three ways in: the document they sent, a published set, or the things asked
// most often. All end in one list of plain sentences with a tick, tried on the
// person's own model, and saved as rules a project can use.

import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { FileUp, ChevronDown, Plus } from 'lucide-react'
import type { EirRule, RuleQuote } from '../../../../lib/eir/eir-types'
import { toldBy } from '../../../../lib/requirements/annex/text-rule'
import { emptyRow, type Form } from './rule-form'
import { specOf } from './whole-rule'
import type { IdsSpecification } from '../../../../lib/ids/ids-types'
import { sayer } from '../../../../lib/ids/ids-say'
import { ifcSchemaFamily } from '../../../../lib/ids/ids-engine'
import { ASKS, ASK_VERSIONS, askSpecs, DOCUMENTS_READ, missing, splitList, usual, type Ask, type AskAnswers, type AskField, type AskVersion } from '../../../../lib/requirements/asks/asks'
import { ready, SOURCES, type Source } from '../../../../lib/requirements/asks/sources'
import type { Annex, AnnexProblem, Found } from '../../../../lib/requirements/annex/open-annex'
import type { Level, Mention, Quote, Topic } from '../../../../lib/requirements/annex/mentions'
import { useW } from '../../clean/strings'
import { FunctionPicture } from '../../../covers/WhatItDoes'
import { useOwnProjects, changeProjects } from '../../../../lib/workspace/projects/store'
import { OtherRulesOf } from '../round/OtherRules'
import { updateProject } from '../../../../lib/workspace/projects/model'
import { ruleSetCheck } from '../../../../lib/workspace/rules/store'
import { localDate } from '../../../../lib/site/local-date'
import { Banner, Dialog, Field, inputClass, notifyNav, Panel, Primary, Quiet } from '../../ui'
import ExampleHere, { useNoExample } from '../../first/ExampleHere'
import { page } from '../../page'
import { BEYOND, TITLES } from './topic-names'
import { useR } from './rules-i18n'
import { exportSetIds, newId, newSet, ruleOfSpec, type RuleSet } from './rules-lib'
import { outcomeOf, useOutcomes, type Outcome } from './ask-results'
import type { ModelElements } from './model-elements'
import { dropReading, keepReading, readings, sameDocument, worth, type Reading } from './reading'
import Shelf from './Shelf'
import { useRoundOn } from '../round/on'
import Result from './Result'
import type { Deadline } from '../../../../lib/requirements/annex/deadlines'
import { seenIn } from '../../../../lib/requirements/annex/marks'

const RuleForm = page(() => import('./RuleForm'))
const DocText = page(() => import('./DocText'))
const SourcesDialog = page(() => import('./SourcesDialog'))

type R = ReturnType<typeof useR>
interface Row { key: string; title: string; who: string; must: string[]; tech: string; specs: IdsSpecification[]; ask?: Ask; quotes?: Quote[]; from?: string; /** Of a PDF. */ page?: number; marks?: string[]; needs?: AskField[]; unread?: boolean; /** Only then, in its own words. */ when?: string; /** What its sentences say: only what they demand is ticked. */ level?: Level
  /** Of each specification, the name it is corrected by, and the rule when somebody did. */ ids: string[]; own: Array<EirRule | undefined>; mine?: boolean; /** Found in the document and put right by somebody. */ put?: boolean }
type Bare = Omit<Row, 'ids' | 'own'>
interface Doc { name: string; annex: Annex; source?: Source }
/** As it is kept: the published set by its id. */
const plain = (d: Doc): NonNullable<Reading['doc']> => ({ name: d.name, annex: d.annex, ...(d.source ? { source: d.source.id } : {}) })

/** Over this a set does not fit well in what the browser keeps for a page. */
const MAX_KEPT = 600_000
/** Asked in its sentences, and with its name in one of its tables: that line is the one to tick. */
const NAMED: Partial<Record<string, RegExp>> = { certified: /certific|ejecut|execut/i, budget: /partida|presup|presap/i }
const FIRST = 40

const FIELDS: Record<string, string> = {
  system: 'Which classification', example: 'An example of a correct name', values: 'Values allowed (separated by commas)', set: 'Name of the group (property set)', property: 'Name of the data (property)', properties: 'Data it must have (separated by commas)',
}
const PROBLEM: Record<AnnexProblem, string> = {
  type: 'We can read PDF, Word (.docx), Excel (.xlsx), CSV and IDS.', big: 'That file is over 40 MB. Try only the BIM annex.', broken: 'This file does not open. It may be damaged or protected with a password.',
  nothing: 'We found nothing here that can be checked in a model. If the BIM requirements are in another annex, drop that one.', scan: 'This PDF is made of pictures, with no text to read. Ask for the original, or tick the usual things below.',
}
/** Nobody agreed a name until an example of it is written: then any name is enough. */
const titleOfAsk = (id: string, a: Record<string, string>): string => (id === 'storeys' && !splitList(a.example).length ? 'Storeys with a name' : TITLES[id])
export const ASK_TEXTS: string[] = ['Storeys with a name', ...Object.values(TITLES), ...Object.values(FIELDS), ...Object.values(BEYOND), ...Object.values(PROBLEM)]
const VERSION_NAME: Record<AskVersion, string> = { IFC4: 'IFC4', IFC4X3_ADD2: 'IFC4.3', IFC2X3: 'IFC2x3' }
const versionOf = (schema: string | undefined): AskVersion | undefined => (schema ? ASK_VERSIONS.find((v) => ifcSchemaFamily(v) === ifcSchemaFamily(schema)) : undefined)

/** Dropped on another part of Rules, and read already: coming back here does not read it again over what was done with it. */
let taken: File | null = null

export default function AskTab({ model, bar, onModelFile, addSet, author, onLibrary, library, describe, onSet, given }: {
  /** Dropped on another part of Rules: read as soon as this opens. */ given?: File | null
  model: ModelElements | null; /** Where a model is opened to try them on. */ bar: ReactNode; onModelFile: (f: File) => void; addSet: (s: RuleSet) => boolean; author: () => string; onLibrary: () => void
  library: RuleSet[]; describe: (x: EirRule) => string; onSet: (id: string) => void
}) {
  const r = useR(), { i18n } = useTranslation(), lang = i18n.language
  const say = useMemo(() => sayer(lang), [lang])
  const [chosen, setChosen] = useState<AskVersion | null>(null)
  const version = chosen ?? versionOf(model?.schema) ?? 'IFC4'
  const [doc, setDoc] = useState<Doc | null>(null)
  const [answers, setAnswers] = useState<Record<string, AskAnswers>>({})
  // What the person changed by hand; the rest follows what was found.
  const [hand, setHand] = useState<Record<string, boolean>>({})
  // What somebody corrected, took out (null) or added goes over what was found, one by one.
  const [fixed, setFixed] = useState<Record<string, EirRule | null>>({}), [added, setAdded] = useState<EirRule[]>([])
  const [mark, setMark] = useState('')
  const [loose, setLoose] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [over, setOver] = useState(false)
  const [name, setName] = useState<string | null>(null)
  const [saved, setSaved] = useState<{ set: RuleSet; project?: string } | null>(null)
  const [asking, setAsking] = useState<'save' | 'sources' | null>(null)
  const [rest, setRest] = useState(false)
  // Without a document, the list of what is usually asked is there for who wants to tick: it does not go before the question.
  const [listed, setListed] = useState(false), w = useW(), round = useRoundOn()
  const projects = useOwnProjects().filter((p) => !p.archived), [into, setInto] = useState(() => { const id = new URLSearchParams(location.search).get('project'); if (projects.some((p) => p.id === id)) return id!; /* With one project, it is of that one; not over the rules that somebody gave it already. */ const [one] = projects; return projects.length === 1 && one.check.kind === 'profile' ? one.id : '' })
  const [note, setNote] = useState<string | null>(null)
  const opened = useRef(taken), input = useRef<HTMLInputElement>(null), top = useRef<HTMLDivElement>(null)

  // ── One document each ──────────────────────────────────────────────────────
  // Opening another leaves this one as it is, next to it, with what was done in it.
  const [id, setId] = useState<string | undefined>(newId), [shelf, setShelf] = useState<Reading[]>([]), [again, setAgain] = useState(false)
  // What there is at the moment of changing, and not when a long document began to be read.
  const held = useRef<{ now: Reading; keeps: boolean }>({ now: null as never, keeps: false }), beside = useRef(shelf), loaded = useRef<Promise<void>>(Promise.resolve())
  beside.current = shelf
  const leave = (): void => {
    const { now: x, keeps } = held.current
    if (!keeps) return
    const y = { ...x, left: true }
    void keepReading(y); setShelf((l) => [y, ...l.filter((z) => z.id !== y.id)])
  }
  const goTo = (x: Reading): void => { leave(); bring(x); setTimeout(() => top.current?.focus(), 0) }
  async function show(d: Doc, like: (x: Reading) => Reading['doc'] = () => plain(d)): Promise<void> {
    // The first look at what was kept begins in the same go as this.
    await Promise.resolve(); await loaded.current
    const here = held.current.now
    if (here.doc && sameDocument(here.doc, like(here))) { setAgain(true); return }
    const kept = beside.current.find((x) => sameDocument(x.doc, like(x)))
    // Read again, it may say more than the day it was kept: what was ticked in it is the same.
    if (kept) { goTo({ ...kept, doc: like(kept) }); setAgain(true) } else { leave(); start(d) }
  }

  const start = (d: Doc | null): void => { setId(newId()); setAgain(false); setDoc(d); setHand({}); setMark(''); setLoose(false); setName(null); setSaved(null); setNote(null); setProblem(null); setAnswers(d ? readAnswers(d.annex.said) : {}); setFixed({}); setAdded([]); if (d) setTimeout(() => top.current?.focus(), 0) }

  async function open(f: File | undefined, source?: Source): Promise<void> {
    if (!f) return
    if (/\.ifc(zip)?$/i.test(f.name)) { onModelFile(f); return }
    setBusy(f.name); setProblem(null)
    try {
      const { openAnnex } = await import('../../../../lib/requirements/annex/open-annex')
      const annex = await openAnnex(f)
      await show({ name: source ? `${source.publisher} · ${source.title}` : f.name, annex, ...(source ? { source } : {}) })
    } catch (e) { setProblem(r(PROBLEM[(e as { code?: AnnexProblem }).code ?? 'broken'] ?? PROBLEM.broken)) }
    finally { setBusy(null) }
  }
  useEffect(() => { if (given && given !== taken) { taken = given; void open(given) } }, [given]) // eslint-disable-line react-hooks/exhaustive-deps
  async function openSource(s: Source): Promise<void> {
    const { make } = s
    if (make) {
      const made = (v: AskVersion): Doc => ({ name: `${s.publisher} · ${s.title}`, source: s, annex: { kind: 'ids', title: s.title, found: make(v).map((spec) => ({ spec })), marks: [], loose: [], said: [], sets: [], unread: 0 } })
      await show(made(version), (x) => plain(made(x.version ?? version)))
      return
    }
    if (!s.file) return
    setBusy(s.title)
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}rules/${s.file}`)
      if (!res.ok) throw new Error(String(res.status))
      await open(new File([await res.blob()], s.file), s)
    } catch { setProblem(r('Could not open it. Check the connection and try again.')); setBusy(null) }
  }

  // From a suggestion: that one, or what is published there. Once: going back does not open it again.
  const [first] = useState(() => { const q = new URLSearchParams(location.search); return { source: q.get('source') ?? '', country: q.get('country') ?? '', q: q.get('find') ?? '' } })
  useEffect(() => {
    const s = SOURCES.find((x) => x.id === first.source && ready(x))
    if (s) void openSource(s); else if (first.country || first.q) setAsking('sources'); else return
    const u = new URL(location.href); for (const k of ['source', 'country', 'find']) u.searchParams.delete(k); history.replaceState(history.state, '', u)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // ── It is there when they come back ────────────────────────────────────────
  const [looked, setLooked] = useState(false), pending = useRef<(() => void) | null>(null)
  const now: Reading = { id, doc: doc && plain(doc), hand, mark, loose, name, version: chosen, answers, fixed, added }
  const bring = (x: Reading): void => {
    const source = x.doc?.source ? SOURCES.find((s) => s.id === x.doc!.source) : undefined
    setDoc(x.doc && { name: x.doc.name, annex: x.doc.annex, ...(source ? { source } : {}) }); setHand(x.hand); setMark(x.mark); setLoose(x.loose); setName(x.name); setChosen(x.version); setAnswers(x.answers); setFixed(x.fixed); setAdded(x.added)
    setListed(!x.doc); setSaved(null); setNote(null); setProblem(null); setAgain(false); setId(x.id); setShelf((l) => l.filter((y) => y.id !== x.id))
  }
  useEffect(() => {
    let alive = true
    loaded.current = readings().then((all) => {
      if (!alive) return
      const open = (given && given !== opened.current) || first.source || first.country || first.q ? undefined : all.find((x) => !x.left)
      setShelf(all)
      if (open) bring(open)
      setLooked(true)
    })
    return () => { alive = false; pending.current?.() }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!looked) return
    if (!doc && !listed) { pending.current = null; return }
    const kept = !saved && worth(now) ? { ...now, ticked: total } : null
    const write = (): void => { clearTimeout(t); pending.current = null; void (kept ? keepReading(kept) : dropReading(id)) }, t = setTimeout(write, 300)
    pending.current = write
    return () => clearTimeout(t)
  }, [looked, id, doc, listed, hand, mark, loose, name, chosen, answers, fixed, added, saved]) // eslint-disable-line react-hooks/exhaustive-deps

  // ── The list ───────────────────────────────────────────────────────────────
  const found = useMemo((): Array<Bare> => {
    const ofAsk = (ask: Ask, m?: Mention): Bare => {
      const a = answers[ask.id] ?? {}, title = r(titleOfAsk(ask.id, a)), specs = askSpecs(ask, version, a, title).map((x, _, all) => (all.length > 1 ? { ...x, name: `${title} · ${say(x).who}` } : x)), said = specs.map(say)
      return { key: ask.id, title, ask, specs, needs: missing(ask, a, version), who: [...new Set(said.map((s) => s.who))].join(' · '), must: [...new Set(said.flatMap((s) => s.must))], tech: said.slice(0, 3).map((s) => s.tech).join('\n'), ...(m ? { quotes: m.quotes, level: m.level } : {}) }
    }
    if (!doc) return ASKS.map((a) => ofAsk(a))
    const { annex } = doc
    const ofSpec = (f: Found, i: number, title?: string): Bare => {
      const s = say(f.spec), named = !/^(specification \d+|ifc\w+ · )/i.test(f.spec.name)
      return { key: `s${i}`, title: title ?? (f.set ? `${s.who} · ${f.set}` : named ? f.spec.name : s.must.join(' · ')), who: s.who, must: title || named || f.set ? s.must : [], tech: s.tech, specs: [f.spec], unread: !!f.spec.unread,
        ...(f.from ? { from: `${f.from.sheet} · ${f.from.row}` } : {}), ...(annex.kind === 'pdf' && Number(f.from?.sheet) ? { page: Number(f.from!.sheet) } : {}), ...(f.when ? { when: f.when } : {}), ...(f.marks ? { marks: f.marks.map((c) => `${f.from?.sheet}|${c}`) } : {}) }
    }
    const own = ASKS.find((a) => a.id === 'own')!
    const sets = annex.sets.flatMap((s, i) => askSpecs(own, version, { set: s.name, properties: s.properties.join(',') }, s.name).map((spec) => ({ ...ofSpec({ spec, from: { sheet: r('Page'), row: s.page }, ...(s.when ? { when: s.when } : {}) }, i, s.name), key: `own${i}`, from: undefined, page: s.page })))
    const order: Record<Level, number> = { asked: 0, named: 1, no: 2 }
    const said = [...annex.said].sort((a, b) => order[a.level] - order[b.level]).flatMap((m) => { const a = ASKS.find((x) => x.id === m.topic); return !a || (a.id === 'own' && sets.length) || (NAMED[a.id] && annex.sets.some((q) => q.properties.some((y) => NAMED[a.id]!.test(y)))) ? [] : [ofAsk(a, m)] })
    const bySet = new Map<string, string[]>()
    if (loose) for (const l of annex.loose) if (l.pset && l.property) bySet.set(l.pset, [...(bySet.get(l.pset) ?? []), l.property])
    const everywhere = [...bySet].flatMap(([set, p], i) => askSpecs(own, version, { set, properties: p.join(',') }, set).map((spec) => ({ ...ofSpec({ spec }, i, set), key: `loose${i}` })))
    // What it asks always goes before what it asks only in one phase.
    return [...sets.filter((x) => !x.when), ...said, ...everywhere, ...annex.found.map((f, i) => ofSpec(f, i)), ...sets.filter((x) => x.when)]
  }, [doc, answers, version, say, r, loose])
  const [form, setForm] = useState<{ id: string; rule: EirRule } | { start: Partial<Form> } | null>(null), [reading, setReading] = useState<number | null>(null)
  const quoteOf = useCallback((q: Quote): RuleQuote => ({ file: doc?.name ?? '', page: q.page, text: `${q.before}${q.hit}${q.after}`.slice(0, 600) }), [doc])
  const rows = useMemo((): Row[] => {
    const out = found.map((x): Row => {
      const ids = x.specs.map((_, i) => `${x.key}#${i}`)
      if (!ids.some((id) => id in fixed)) return { ...x, ids, own: [] }
      const left = ids.map((id, i) => ({ id, own: fixed[id] ?? undefined, spec: fixed[id] ? specOf(fixed[id]!) : id in fixed ? null : x.specs[i] })).filter((y): y is { id: string; own: EirRule | undefined; spec: IdsSpecification } => !!y.spec), said = left.map((y) => say(y.spec))
      return { ...x, mine: true, put: true, specs: left.map((y) => y.spec), ids: left.map((y) => y.id), own: left.map((y) => y.own), who: [...new Set(said.map((s) => s.who))].join(' · '), must: [...new Set(said.flatMap((s) => s.must))], tech: said.slice(0, 3).map((s) => s.tech).join('\n') }
    }).filter((x) => x.specs.length > 0 || !x.mine)
    const extra = added.flatMap((rule): Row[] => { const s = specOf(rule), t = s && say(s); return s && t ? [{ key: rule.id, title: (rule.message && !rule.message.includes('→') && rule.message.trim()) || t.must.join(' · ') || t.who, who: t.who, must: t.must, tech: t.tech, specs: [s], own: [rule], ids: [rule.id], mine: true }] : [] })
    return [...extra, ...out]
  }, [found, fixed, added, say])
  /** The rule of a line, as it would be kept. Made when it is needed: a document can have a thousand. */
  const ruleAt = (x: Row, i: number): EirRule => x.own[i] ?? { ...ruleOfSpec(x.specs[i]), ...(x.quotes?.[0] ? { quote: quoteOf(x.quotes[0]) } : x.page ? { quote: { file: doc?.name ?? '', page: x.page, text: [x.title, ...(x.must.length <= 12 ? x.must : [])].filter((t, k, l) => l.indexOf(t) === k).join(' · ').slice(0, 600) } } : {}) }
  const starts = useMemo(() => new Set(usual(version)), [version])
  const on = (x: Row): boolean => x.specs.length > 0 && (hand[x.key] ?? (x.mine || (doc ? (!x.level || x.level === 'asked') && !x.when && !(x.marks && !x.marks.length) : starts.has(x.key))))
  const shown = mark ? rows.filter((x) => !x.marks || x.marks.includes(mark)) : rows
  const picked = shown.filter(on)
  const specs = useMemo(() => shown.flatMap((x) => x.specs), [rows, mark]) // eslint-disable-line react-hooks/exhaustive-deps
  const { of, busy: checking } = useOutcomes(specs, model?.elements ?? null)
  const beyond = (doc?.annex.said ?? []).filter((m) => BEYOND[m.topic])

  // ── Keep it ────────────────────────────────────────────────────────────────
  const title = name ?? (doc ? doc.annex.title && !doc.source ? doc.annex.title : doc.name : r('What my client asks'))
  function build(): RuleSet {
    const rules: EirRule[] = picked.flatMap((x) => x.specs.map((_, i) => ({ ...ruleAt(x, i), id: newId() })))
    const s = newSet(title.trim() || r('What my client asks'), '', author(), localDate(), doc ? r('From {{name}}.', { name: doc.name }) : r('Ticked from the usual list.'), rules)
    // The client wrote them, not the person: there is nobody here to approve them.
    return { ...s, versions: s.versions.map((v) => ({ ...v, status: 'approved' as const })) }
  }
  /** Saved for later, or over the ones that a project had: one press more, and said. */
  async function useIn(s: RuleSet, to: string): Promise<boolean> {
    const p = projects.find((x) => x.id === to), check = p && await ruleSetCheck(s)
    return !!p && !!check && changeProjects((l) => updateProject(l, p.id, { check }))
  }
  async function save(): Promise<void> {
    const s = build()
    if (JSON.stringify(s).length > MAX_KEPT) { setNote(r('That is more than this browser can keep. Tick fewer, or save them as an IDS file and choose it in the project.')); return }
    if (!addSet(s)) { setNote(r('Not saved: this browser has no storage left.')); return }
    const used = await useIn(s, into)
    setNote(null); setAsking(null); void dropReading(id); setSaved({ set: s, ...(used ? { project: into } : {}) })
  }
  function download(): void {
    const s = build(), url = URL.createObjectURL(new Blob([exportSetIds(s, s.versions[0])], { type: 'application/xml' })), a = document.createElement('a')
    a.href = url; a.download = `${s.name.replace(/[\\/:*?"<>|]+/g, '-')}.ids`; a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const total = picked.length, made = picked.reduce((n, x) => n + x.specs.length, 0)
  held.current = { now: { ...now, ticked: total }, keeps: (!!doc || listed) && !saved && worth(now) }
  const outcomes = picked.map((x) => outcomeOf(x.specs, of))
  const short = outcomes.filter((o) => o && (o.missing > 0 || o.absent)).length, known = outcomes.filter(Boolean).length

  const full = useNoExample()
  if (!looked) return <div aria-busy="true" className="min-h-[240px]" />

  const drop = (
    <div
      onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); setOver(true) }} onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); e.stopPropagation(); setOver(false); void open(e.dataTransfer.files[0]) }}
      className={round ? `flex flex-wrap items-center gap-x-6 gap-y-3 rounded-[8px] ${doc ? 'px-4 py-3 bg-[var(--soft)]' : ''} ${over ? 'outline outline-2 outline-dashed outline-offset-8 outline-[var(--accent)]' : ''}` : `rounded-[12px] border border-dashed px-4 ${doc ? 'py-3' : 'py-6'} flex flex-wrap items-center gap-x-4 gap-y-3 transition-colors ${over ? 'border-[var(--text)] bg-[var(--surface-2)]' : 'border-[var(--border-strong,var(--border))]'}`}>
      {doc ? <FileUp size={18} aria-hidden className="shrink-0 text-[var(--text-dim)]" /> : full ? null : <span aria-hidden data-cover-card className="contents"><FunctionPicture id="rules" small className="w-full sm:w-[240px] shrink-0 rounded-[8px] border border-[var(--border-subtle)]" /></span>}
      <div className="min-w-0 flex-1 basis-[240px]">
        <p className={doc ? 'text-[15px] font-semibold' : 'text-[20px] sm:text-[20px] leading-[1.25] font-semibold tracking-[-0.01em]'}>{doc ? r('Another document?') : r('Drop here what your client sent')}</p>
        {!doc && <p className="mt-1.5 text-[15px] text-[var(--text-dim)]">{w('PDF, Word or Excel. We tick what it asks for, with its page.')}</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        {doc ? <Quiet disabled={!!busy} onClick={() => input.current?.click()}>{r('Choose a file')}</Quiet> : <Primary disabled={!!busy} onClick={() => input.current?.click()}>{r('Choose a file')}</Primary>}
        <Quiet disabled={!!busy} onClick={() => setAsking('sources')}>{r('Use a published one')}</Quiet>
      </div>
      <input ref={input} type="file" accept=".pdf,.docx,.xlsx,.xlsm,.csv,.ids,.xml" className="sr-only" tabIndex={-1} aria-label={r('Choose a file')} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; void open(f) }} />
      {busy && <p role="status" className="w-full text-[13px] text-[var(--text-dim)]">{r('Reading {{name}}…', { name: busy })}</p>}
      {problem && <p role="alert" className="w-full text-[13px] text-[var(--danger)]">{problem}</p>}
    </div>
  )

  const pick = (x: Row[], v: boolean): void => { setHand((h) => ({ ...h, ...Object.fromEntries(x.map((q) => [q.key, v])) })); setSaved(null) }
  const list = (l: Row[]): ReactNode => <List rows={l} on={on} set={pick} of={(x) => outcomeOf(x.specs, of)} say={say} fix={(x, i) => setForm({ id: x.ids[i], rule: ruleAt(x, i) })} read={doc?.annex.pages ? (n) => setReading(n) : undefined} model={model} answers={answers} answer={answer} r={r} />
  const others = doc ? [] : rows.filter((x) => !x.mine && !starts.has(x.key)), versions = !doc || doc.annex.said.length > 0 || !!doc.source?.make

  return (
    <div className="space-y-6">
      {!doc && !listed && drop}
      <Shelf list={shelf} onGo={goTo} onOut={(x) => { setShelf((l) => l.filter((y) => y.id !== x.id)); void dropReading(x.id) }} onBack={(x) => { setShelf((l) => [x, ...l]); void keepReading(x) }} />
      {!doc && !listed && <Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => { const kept = shelf.find((x) => !x.doc); if (kept) { goTo(kept); return } setListed(true); setTimeout(() => top.current?.focus(), 0) }}>{w('Tick them from a list')}</Quiet>}
      {!doc && !listed && full && <ExampleHere place="rules" />}

      {(doc || listed) && <><section aria-labelledby="ask-list">
        <div className="flex flex-wrap items-end gap-x-3 gap-y-2 mb-3">
          <div ref={top} tabIndex={-1} className="min-w-0 flex-1 basis-[260px] outline-none">
            <h2 id="ask-list" className="text-[15px] font-semibold [overflow-wrap:anywhere]">{doc ? doc.name : w('What they usually ask')}</h2>
            <p className="text-[13px] text-[var(--text-dim)]">
              {doc ? doc.annex.kind === 'ids' ? r('{{n}} checks. Untick the ones you do not want.', { n: rows.length }) : rows.length ? r('Read each sentence before you trust it: we may be wrong, and there may be more.') : r('It asks for nothing a rule can check, only what is listed below.')
                : r('Taken from {{n}} tenders, manuals and public rules.', { n: DOCUMENTS_READ })}
            </p>
            {again && <p role="status" className="text-[13px]">{r('You had been through this document already: it is as you left it.')}</p>}
            {doc && doc.annex.kind === 'pdf' && <p className="mt-0.5 text-[13px] tabular-nums">{countOf(doc.annex, rows.length, r)}</p>}
          </div>
          {doc && doc.annex.marks.length > 0 && (
            <Field label={r('Only what is asked for')}><select className={`${inputClass} !w-auto max-w-[260px]`} value={mark} onChange={(e) => { setMark(e.target.value); setSaved(null) }}>
              <option value="">{r('Everything')}</option>{doc.annex.marks.map((m) => <option key={`${m.sheet}|${m.col}`} value={`${m.sheet}|${m.col}`}>{m.label} · {m.sheet}</option>)}
            </select></Field>
          )}
          {doc?.annex.pages && <Quiet onClick={() => setReading(1)}>{r('Read it here')}</Quiet>}
          <Quiet onClick={() => setForm({ start: {} })}><Plus size={14} aria-hidden />{r('Add a rule')}</Quiet>
          <Quiet onClick={() => { leave(); setListed(false); start(null) }}>{r('Back to the start')}</Quiet>
        </div>
        {doc?.source && <Credit s={doc.source} />}
        {!!doc?.annex.elsewhere?.length && <Banner tone="warn" title={r('Its data are in another file')}>{r('It sends you to {{list}}, and we have not seen it here. What it asks there is not in this list: open that file too.', { list: doc.annex.elsewhere.map((x) => `${x.name} (${r('Page').toLowerCase()} ${x.page})`).join(', ') })}</Banner>}
        {!!doc?.annex.pictures?.length && <Banner tone="warn" title={r('Pages we could not read: {{n}}', { n: doc.annex.pictures.length })}>{r('They have almost no text: they may be pictures of tables. Look at them yourself: {{list}}.', { list: ranges(doc.annex.pictures) })}</Banner>}
        {!!doc?.annex.unnamed?.length && <Banner tone="warn" title={r('Fields still without a name: {{list}}', { list: doc.annex.unnamed.map((x) => `${x.name} (${r('page {{n}}', { n: x.page })})`).join(', ') })} action={doc.annex.pages ? <Quiet onClick={() => setReading(doc.annex.unnamed![0].page)}>{r('Read it here')}</Quiet> : undefined}>{r('The document leaves room for {{n}}, only numbered. They are not in this list: ask your client what goes in them.', { n: doc.annex.unnamed.reduce((k, x) => k + x.n, 0) })}</Banner>}
        {!!doc?.annex.tables?.length && <Banner tone="warn" title={r('Tables we could not understand: pages {{list}}', { list: ranges(doc.annex.tables) })} action={doc.annex.pages ? <Quiet onClick={() => setReading(doc.annex.tables![0])}>{r('Read it here')}</Quiet> : undefined}>{r('They speak of kinds of element. What they ask is not in this list.')}</Banner>}
        {!!doc?.annex.links?.length && <Banner tone="warn" title={r('Links to files that are not in the list: {{list}}', { list: doc.annex.links.map((x) => `${x.name} (${r('page {{n}}', { n: x.page })})`).join(', ') })} action={doc.annex.pages ? <Quiet onClick={() => setReading(doc.annex.links![0].page)}>{r('Read it here')}</Quiet> : undefined}>{r('The document asks for them numbered, without saying how many each element has, so no rule can check them.')}</Banner>}
        {!!doc?.annex.cutAt && <Banner tone="warn" title={r('We have read only the first {{a}} pages of {{b}}', { a: doc.annex.cutAt.read, b: doc.annex.cutAt.of })}>{r('What the rest asks is not in this list. Look at it yourself, or open it as another file.')}</Banner>}
        {!!doc?.annex.unread && <Banner tone="warn" title={r('Parts we cannot read: {{n}}', { n: doc.annex.unread })}>{r('Those checks are marked and never count as passed.')}</Banner>}
        {!!doc?.annex.loose.length && !loose && (
          <Banner tone="info" title={r('{{n}} data without saying for which elements', { n: doc.annex.loose.length })} action={doc.annex.loose.some((l) => l.pset && l.property) ? <Quiet onClick={() => setLoose(true)}>{r('Ask them of every element')}</Quiet> : undefined}>
            <span className="[overflow-wrap:anywhere]">{doc.annex.loose.slice(0, 4).map((l) => l.text).join(' · ')}{doc.annex.loose.length > 4 ? '…' : ''}</span>
          </Banner>
        )}

        {/* By when, before the names of the data: it is what everybody understands, and what is lost first. */}
        {doc && doc.annex.kind === 'pdf' && !!doc.annex.dates?.length && <Dates list={doc.annex.dates} read={doc.annex.pages ? (n) => setReading(n) : undefined} r={r} />}
        {doc && doc.annex.kind === 'pdf' && !!doc.annex.dates?.length && shown.length > 0 && <h3 className="mt-6 mb-2 text-[13px] font-semibold">{r('What the model must have')}</h3>}
        {list(doc ? shown : rows.filter((x) => x.mine || starts.has(x.key)))}
        {others.length > 0 && (
          <div className="mt-2">
            <button type="button" aria-expanded={rest} onClick={() => setRest(!rest)} className="ws-press flex min-h-[36px] items-center gap-1.5 text-[13px] text-[var(--text-dim)] hover:text-[var(--text)]"><ChevronDown size={15} aria-hidden className={`transition-transform ${rest ? '' : '-rotate-90'}`} />{r('Less common ({{n}})', { n: others.length })}</button>
            {rest && <div className="mt-1">{list(others)}</div>}
          </div>
        )}
        {doc && doc.annex.kind === 'pdf' && !doc.annex.dates?.length && <Dates list={[]} r={r} />}
        {beyond.length > 0 && <Beyond list={beyond} model={model} r={r} />}
        {/* On a phone the fixed bar is one line: trying a model goes with the list. */}
        <div className="mt-4 flex flex-wrap items-center gap-2 md:hidden">{bar}</div>
      </section>

      {/* Its versions were checked with the rules of before. */}
      {saved?.project && <div className="mt-4"><OtherRulesOf ids={[saved.project]} /></div>}
      <div className="sticky bottom-[calc(60px+var(--dock,0px)+env(safe-area-inset-bottom))] md:bottom-0 z-10 pb-2 pt-4 bg-[linear-gradient(to_top,var(--bg)_82%,transparent)]">
        <Panel className="px-4 py-3">
          {saved ? <Saved s={saved.set} project={projects.find((p) => p.id === saved.project)} others={round ? projects : []} onUse={(to) => void useIn(saved.set, to).then((ok) => { if (ok) setSaved({ set: saved.set, project: to }) })} onLibrary={onLibrary} r={r} /> : (
            <div className="flex items-center gap-x-3 gap-y-2 md:flex-wrap">
              <p aria-live="polite" className="min-w-0 flex-1 text-[13px] md:basis-[200px]">
                <span className="font-semibold">{r('{{n}} ticked', { n: total })}</span>{made > total && <span> · {r('they make {{n}} rules, each one checked apart', { n: made })}</span>}
                {model && known > 0 && <span className="text-[var(--text-dim)]"> · {checking ? r('Looking at the model…') : short ? r('{{a}} of {{b}} are not complete in {{name}}', { a: short, b: known, name: model.name }) : r('{{name}} has them all', { name: model.name })}</span>}
              </p>
              <div className="hidden items-center gap-2 md:flex">{bar}</div>
              <Primary disabled={!total} onClick={() => { setNote(null); setAsking('save') }}>{r('Save')}</Primary>
            </div>
          )}
        </Panel>
      </div></>}
      {doc && drop}

      {reading !== null && doc?.annex.pages && <Suspense fallback={null}><DocText name={doc.name} pages={doc.annex.pages} seen={seenIn(doc.annex)} at={reading} onClose={() => setReading(null)} onRule={(text, page) => { setReading(null); setForm({ start: startOf(text, { file: doc.name, page, text }) }) }} /></Suspense>}
      {form && <Suspense fallback={null}><RuleForm key={'id' in form ? form.id : 'new'} rule={'id' in form ? form.rule : undefined} start={'start' in form ? form.start : undefined} elements={model?.elements ?? null} model={model?.name} onClose={() => setForm(null)}
        onSave={(x) => {
          if (!('id' in form)) setAdded((l) => [x, ...l]); else if (added.some((y) => y.id === form.id)) setAdded((l) => l.map((y) => (y.id === form.id ? x : y))); else setFixed((f) => ({ ...f, [form.id]: x }))
          setForm(null); setSaved(null)
        }}
        onDelete={'id' in form ? () => { if (added.some((y) => y.id === form.id)) setAdded((l) => l.filter((y) => y.id !== form.id)); else setFixed((f) => ({ ...f, [form.id]: null })); setForm(null); setSaved(null) } : undefined} /></Suspense>}
      {asking === 'sources' && <Suspense fallback={null}><SourcesDialog first={first} busy={!!busy} library={library} describe={describe} onSet={(id) => { setAsking(null); onSet(id) }} onClose={() => setAsking(null)} onOpen={(s) => { setAsking(null); void openSource(s) }} /></Suspense>}
      {asking === 'save' && (
        <Dialog title={r('Save these rules')} onClose={() => setAsking(null)} footer={<><Quiet className={round ? 'sm:mr-auto' : ''} onClick={download}>{r('Save as IDS file')}</Quiet>{round && <Quiet onClick={() => setAsking(null)}>{r('Cancel')}</Quiet>}<Primary onClick={() => void save()}>{r('Save')}</Primary></>}>
          <div className="space-y-4">
            <Field label={r('Name')}><input className={inputClass} value={title} maxLength={120} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void save() }} /></Field>
            {projects.length > 0 && <Field label={r('Check this project with them')}><select className={inputClass} value={into} onChange={(e) => setInto(e.target.value)}><option value="">{r('None for now')}</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>}
            {versions && <Field label={r('IFC version')}><select className={inputClass} value={version} onChange={(e) => { const v = e.target.value as AskVersion; setChosen(v); setAdded((l) => l.map((x) => inVersion(x, v))); setFixed((f) => Object.fromEntries(Object.entries(f).map(([k, x]) => [k, x && inVersion(x, v)]))); if (doc?.source?.make) setDoc({ ...doc, annex: { ...doc.annex, found: doc.source.make(v).map((spec) => ({ spec })) } }) }}>{ASK_VERSIONS.map((v) => <option key={v} value={v}>{VERSION_NAME[v]}</option>)}</select></Field>}
            {note && <p role="alert" className="text-[13px] text-[var(--danger)]">{note}</p>}
          </div>
        </Dialog>
      )}
    </div>
  )

  function answer(id: string, field: string, v: string): void { setAnswers((a) => ({ ...a, [id]: { ...a[id], [field]: v } })); setFixed((f) => Object.fromEntries(Object.entries(f).filter(([k]) => !k.startsWith(`${id}#`)))); setSaved(null) }
}

/** What was written by hand follows the version that is chosen when it is saved. */
function inVersion(x: EirRule, v: AskVersion): EirRule {
  const w = x as unknown as { spec?: IdsSpecification }
  return w.spec?.ifcVersions ? { ...x, spec: { ...w.spec, ifcVersions: [v] } } as unknown as EirRule : x
}

/** How much was found, and in how much of the document: a page kept as a picture, or a table that was not understood, is not read. */
function countOf(a: Annex, rules: number, r: R): string {
  const n = a.pages?.length ?? 0, missed = new Set([...(a.pictures ?? []), ...(a.tables ?? [])]).size
  return [r('For the model: {{n}}', { n: rules }), r('Dates: {{n}}', { n: a.dates?.length ?? 0 }), n > 1 && r('Pages read: {{a}} of {{b}}', { a: n - missed, b: a.cutAt?.of ?? n })].filter(Boolean).join(' · ')
}

/** 20, 21, 22, 40: "20–22, 40". */
const ranges = (l: number[]): string => l.reduce<Array<[number, number]>>((o, n) => { const last = o[o.length - 1]; if (last && last[1] === n - 1) last[1] = n; else o.push([n, n]); return o }, []).map(([a, b]) => (a === b ? `${a}` : `${a}–${b}`)).join(', ')

/** The sentence somebody marked, with what can be told from it already filled in. */
function startOf(text: string, quote: RuleQuote): Partial<Form> {
  const t = toldBy(text)
  return { quote, classes: t.classes, need: (t.needs.length ? t.needs : [{ set: '', name: '', values: [] }]).map((n) => ({ ...emptyRow(), how: 'required' as const, set: n.set, name: n.name, test: n.values.length ? 'is' as const : 'filled' as const, values: n.values })) }
}

/** What the document says next to a request fills its blanks. */
function readAnswers(said: readonly Mention[]): Record<string, AskAnswers> {
  const code = said.find((m) => m.topic === 'code')
  // Two or three systems named are a list of examples, not the one they want.
  return code?.values?.length === 1 ? { code: { system: code.values[0] } } : {}
}

// ── One check: tick, sentence, result, and what is behind it ─────────────────

interface Acts { say: ReturnType<typeof sayer>; fix: (x: Row, i: number) => void; read?: (page: number) => void }
function List({ rows, on, set, of, model, answers, answer, r, ...acts }: Acts & {
  rows: Row[]; on: (x: Row) => boolean; set: (x: Row[], v: boolean) => void; of: (x: Row) => Outcome | undefined; model: ModelElements | null
  answers: Record<string, AskAnswers>; answer: (id: string, field: string, v: string) => void; r: R
}) {
  const [n, setN] = useState(FIRST)
  if (!rows.length) return null
  const all = rows.filter((x) => x.specs.length), every = all.length > 0 && all.every(on)
  return (
    <>
      {rows.length > 8 && <label className="mb-1.5 inline-flex items-center gap-2 text-[13px] text-[var(--text-dim)] cursor-pointer"><input type="checkbox" className="accent-[var(--accent)]" checked={every} ref={(e) => { if (e) e.indeterminate = !every && all.some(on) }} onChange={() => set(all, !every)} />{r('All of them')}</label>}
      <ul className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)] divide-y divide-[var(--border)]">
        {rows.slice(0, n).map((x) => <Item key={x.key} model={model} x={x} on={on(x)} set={(v) => set([x], v)} o={model ? of(x) : undefined} {...acts} a={answers[x.key] ?? {}} answer={(f, v) => { answer(x.key, f, v); if (v) set([x], true) }} r={r} />)}
      </ul>
      {rows.length > n && <div className="mt-2"><Quiet onClick={() => setN(n + 100)}>{r('Show more ({{n}} left)', { n: rows.length - n })}</Quiet></div>}
    </>
  )
}

function Item({ model, x, on, set, o, a, answer, r, say, fix, read }: Acts & { x: Row; on: boolean; set: (v: boolean) => void; o: Outcome | undefined; a: AskAnswers; answer: (f: string, v: string) => void; r: R; model: ModelElements | null }) {
  const [open, setOpen] = useState(false)
  const waits = !x.specs.length, more = open || (waits && !!x.quotes)
  const id = `ask-${x.key}`
  // A model without any fails too: said with what is asked, and not only when it happens.
  const one = x.specs.map((y) => say(y).least).find(Boolean), least = one ? ` · ${one}` : ''
  return (
    <li className="px-3 py-2.5">
      <div className="flex items-start gap-3">
        <input id={id} type="checkbox" className="mt-[3px] shrink-0 accent-[var(--accent)]" checked={on} onChange={(e) => { if (waits) { setOpen(true); setTimeout(() => document.getElementById(`${id}-0`)?.focus(), 0) } else set(e.target.checked) }} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
            <label htmlFor={id} className="text-[13px] font-medium cursor-pointer [overflow-wrap:anywhere]">{x.title}</label>
            {!x.mine && x.level && x.level !== 'asked' && <span className="text-[12px] text-[var(--text-dim)]">{x.level === 'no' ? r('It says it is not needed') : r('It is only mentioned')}</span>}
            {x.when && <span className="text-[12px] text-[var(--text-dim)]">«{x.when}»</span>}
            {x.mine && <span className="text-[12px] text-[var(--text-faint)]">{x.put ? r('Corrected by you') : r('Written by you')}</span>}
            {o && <Result o={o} r={r} specs={x.specs} model={model} title={x.title} />}
          </div>
          {!waits && !x.ask && <p className="mt-0.5 text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{x.who}{x.must.length > 0 && x.must.join(' · ') !== x.title ? ` → ${x.must.join(' · ')}` : ''}{least}</p>}
          {waits && <p className="mt-0.5 text-[13px] text-[var(--text-dim)]">{r('It needs the name your client uses.')}</p>}
          {x.quotes?.[0] ? <Said q={x.quotes[0]} r={r} read={read} /> : x.page && read ? <button type="button" onClick={() => read(x.page!)} className="mt-0.5 text-[13px] text-[var(--text-dim)] underline underline-offset-2">{r('page {{n}}', { n: x.page })}</button> : null}
        </div>
        {x.specs.length === 1 && !x.unread && <button type="button" onClick={() => fix(x, 0)} className="ws-press -my-1 min-h-[34px] shrink-0 rounded-[8px] px-2 text-[13px] text-[var(--text-dim)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]" aria-label={r('Change the rule: {{name}}', { name: x.title })}>{r('Change the rule')}</button>}
        {(x.ask || x.tech) && <button type="button" aria-expanded={more} aria-label={r('Details of {{name}}', { name: x.title })} onClick={() => setOpen(!open)} className="ws-press shrink-0 -my-1 grid h-8 w-8 place-items-center rounded-[8px] text-[var(--text-dim)] hover:bg-[var(--surface-2)]"><ChevronDown size={16} aria-hidden className={`transition-transform ${more ? 'rotate-180' : ''}`} /></button>}
      </div>
      {more && (
        <div className="mt-2 ml-[26px] space-y-2.5">
          {x.ask?.fields && <div className="grid sm:grid-cols-2 gap-3 max-w-[640px]">{x.ask.fields.map((f, i) => (
            <Field key={f.id} label={r(FIELDS[f.id])}>
              <input id={`${id}-${i}`} className={inputClass} list={f.kind === 'text' && f.options ? `${id}-l` : undefined} value={a[f.id] ?? ''} maxLength={2000} placeholder={f.kind === 'text' ? '' : f.hint} onChange={(e) => answer(f.id, e.target.value)} />
              {f.kind === 'text' && f.options && <datalist id={`${id}-l`}>{f.options.map((s) => <option key={s} value={s} />)}</datalist>}
              {f.kind === 'example' && splitList(a[f.id]).length > 0 && <span className="mt-1 block text-[12px] text-[var(--text-dim)]">{r('The names must have this same form.')}</span>}
            </Field>
          ))}</div>}
          {open && x.quotes?.slice(1).map((q, i) => <Said key={i} q={q} r={r} read={read} />)}
          {open && x.specs.length > 1 && <ul className="space-y-0.5">{x.specs.map((y, i) => ({ i, t: say(y) })).map(({ i, t }) => <li key={x.ids[i]}><button type="button" onClick={() => fix(x, i)} className="min-h-[28px] text-left text-[13px] underline decoration-[var(--border-strong,var(--border))] underline-offset-2 hover:decoration-current [overflow-wrap:anywhere]">{t.who} → {t.must.join(' · ')}</button></li>)}</ul>}
          {!waits && x.ask && !(open && x.specs.length > 1) && <p className="text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{x.who} → {x.must.join(' · ')}{least}</p>}
          {open && <p className="text-[12px] text-[var(--text-faint)]">{[x.ask && r('Asked in {{a}} of the {{b}} documents we read', { a: x.ask.seen, b: DOCUMENTS_READ }), x.from].filter(Boolean).join(' · ')}</p>}
          {x.tech && <p className="font-mono text-[12px] text-[var(--text-faint)] whitespace-pre-line [overflow-wrap:anywhere]">{x.tech}</p>}
        </div>
      )}
    </li>
  )
}

function Said({ q, r, read }: { q: Quote; r: R; read?: (page: number) => void }) {
  return <p dir="auto" className="mt-1 border-s-2 border-[var(--border)] ps-2.5 text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{q.before}<mark className="bg-transparent font-medium text-[var(--text)]">{q.hit}</mark>{q.after} {read ? <button type="button" onClick={() => read(q.page)} className="whitespace-nowrap underline underline-offset-2 [unicode-bidi:isolate]">{r('page {{n}}', { n: q.page })}</button> : <span className="whitespace-nowrap text-[var(--text-faint)] [unicode-bidi:isolate]">{r('page {{n}}', { n: q.page })}</span>}</p>
}

/** Its times, as it writes them. No date is worked out: "one month after signing" depends on a day nobody has said here. */
function Dates({ list, read, r }: { list: readonly Deadline[]; read?: (page: number) => void; r: R }) {
  const model = list.filter((d) => !d.of), contract = list.filter((d) => d.of)
  return (
    <>
      {model.length > 0 ? <DateList title={r('When to deliver')} sub={r('What it says about dates. There may be more.')} list={model} read={read} r={r} />
        : <p className="mt-5 text-[13px] text-[var(--text-dim)]">{contract.length ? r('We have not seen when a model has to be delivered. Look for it yourself.') : r('We have not seen any delivery date in it. Look for them yourself.')}</p>}
      {contract.length > 0 && <DateList title={r('Dates of the contract, not of the model')} sub={r('How long it lasts, or when what is bought has to arrive.')} list={contract} read={read} r={r} />}
    </>
  )
}

function DateList({ title, sub, list, read, r }: { title: string; sub: string; list: readonly Deadline[]; read?: (page: number) => void; r: R }) {
  const [n, setN] = useState(4)
  return (
    <div className="mt-5" data-testid="dates">
      <h3 className="text-[13px] font-semibold">{title}</h3>
      <p className="mb-2 text-[13px] text-[var(--text-dim)]">{sub}</p>
      <ul className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)] divide-y divide-[var(--border)]">
        {list.slice(0, n).map((d, i) => <li key={i} className="px-3 pb-2.5 pt-1.5"><Said q={{ ...d, level: 'asked' }} r={r} read={read} /></li>)}
      </ul>
      {list.length > n && <div className="mt-2"><Quiet onClick={() => setN(list.length)}>{r('Show more ({{n}} left)', { n: list.length - n })}</Quiet></div>}
    </div>
  )
}

// ── What a rule file cannot say ──────────────────────────────────────────────

function Beyond({ list, model, r }: { list: Mention[]; model: ModelElements | null; r: R }) {
  const live = (m: Mention): [boolean, string] | null => {
    if (!model || m.values?.length !== 1) return null
    if (m.topic === 'schema' && model.schema) { const ok = ifcSchemaFamily(m.values[0]) === ifcSchemaFamily(model.schema); return [ok, r('Your model is {{v}}', { v: VERSION_NAME[versionOf(model.schema) ?? 'IFC4'] ?? model.schema })] }
    if (m.topic === 'size') { const mb = model.bytes / 1e6; return [mb <= Number(m.values[0]), r('Your model is {{n}} MB', { n: mb < 10 ? mb.toFixed(1) : Math.round(mb) })] }
    return null
  }
  return (
    <div className="mt-5">
      <h3 className="text-[13px] font-semibold">{r('It also asks for this')}</h3>
      <p className="mb-2 text-[13px] text-[var(--text-dim)]">{r('A rule file cannot say it. Keep it in mind before you deliver.')}</p>
      <ul className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)] divide-y divide-[var(--border)]">
        {list.map((m) => { const l = live(m); return (
          <li key={m.topic} className="px-3 py-2.5">
            <p className="flex flex-wrap items-baseline gap-x-3 text-[13px] font-medium">{r(BEYOND[m.topic]!)}
              {m.values && <span className="font-normal text-[var(--text-dim)]">{m.values.slice(0, 4).map((v) => m.topic === 'size' ? `${v} MB` : m.topic === 'position' ? `EPSG:${v}` : VERSION_NAME[v as AskVersion] ?? v).join(' · ')}</span>}
              {l && <span className="text-[13px] font-normal" style={{ color: l[0] ? 'var(--ok)' : 'var(--danger)' }}>{l[1]}</span>}
            </p>
            {m.quotes[0] && <Said q={m.quotes[0]} r={r} />}
          </li>
        ) })}
      </ul>
    </div>
  )
}

function Credit({ s }: { s: Source }) {
  const r = useR()
  return (
    <p className="mb-2 text-[13px] text-[var(--text-dim)]">
      {s.note === 'ours' ? r('Written by us from the public document of {{who}} ({{date}}).', { who: s.publisher, date: s.date }) : r('By {{who}}, {{date}}.', { who: s.publisher, date: s.date })}
      {s.note === 'changed' && ` ${r('We corrected two checks that could never be met.')}`}{s.licence && ` ${s.licence}.`}
      {s.id === 'es-junta' && ' Información obtenida del Portal de la Junta de Andalucía.'} {r('They have not reviewed it: compare it with your contract.')}{' '}
      <a href={s.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">{r('See the original')}</a>
    </p>
  )
}

// ── Saved: straight to a project ─────────────────────────────────────────────

function Saved({ s, project, others, onUse, onLibrary, r }: { s: RuleSet; project?: { id: string; name: string }; /** Where they could be used. */ others: ReadonlyArray<{ id: string; name: string }>; onUse: (id: string) => void; onLibrary: () => void; r: R }) {
  const go = (path: string): void => { history.pushState(null, '', `${import.meta.env.BASE_URL}workspace/${path}`); notifyNav() }
  return (
    <div className="flex flex-wrap items-center gap-3" role="status">
      <p className="basis-[220px] flex-1 text-[13px] font-semibold">{project ? r('{{project}} is now checked against “{{name}}”', { project: project.name, name: s.name }) : r('Saved: “{{name}}”', { name: s.name })}{!project && others.length > 0 && <span className="block font-normal text-[var(--text-dim)]">{others.length === 1 ? r('{{name}} goes on with the rules it had.', { name: others[0].name }) : r('No project has changed its rules.')}</span>}</p>
      <Quiet onClick={onLibrary}>{r('See my rules')}</Quiet>
      {!project && others.length === 1 && <Primary onClick={() => onUse(others[0].id)}>{r('Check {{name}} with them', { name: others[0].name })}</Primary>}
      {!project && others.length > 1 && <select aria-label={r('Check this project with them')} className={`${inputClass} !w-auto max-w-[260px]`} value="" onChange={(e) => onUse(e.target.value)}><option value="" disabled>{r('Check this project with them')}</option>{others.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>}
      {project && <Primary onClick={() => go(`projects/${project.id}`)}>{r('Open the project')}</Primary>}
    </div>
  )
}
