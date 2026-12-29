// What a delivery says of itself: what changes and why, who looks at it, which
// problems it fixes, and what was answered. The first text comes from the
// comparison with the version before, and whoever delivers corrects it.

import { useEffect, useMemo, useRef, useState } from 'react'
import { tagOf } from '../../../../lib/workspace/share/number'
import { ArrowUpRight, Plus } from 'lucide-react'
import { untellRows } from '../../../../lib/evidence/rows'
import type { Issue } from '../../../../lib/workspace/issues/model'
import { previous, type Delivery, type Project } from '../../../../lib/workspace/projects/model'
import { draft, keepDraft } from '../../../../lib/workspace/keep/draft'
import { personKey } from '../../../../lib/workspace/round-send/person'
import type { Round, RoundChange } from '../../../../lib/workspace/round/types'
import { HANDOVER_KINDS, sayHandover, type Handover, type HandoverKind, type HandoverSaid, type HandoverState } from '../../../../lib/workspace/work/extra'
import { issueKeyOf, ME, type Entry } from '../../../../lib/workspace/work/work-all'
import { dueText as dayText } from '../../dates'
import { Pop } from '../../Pop'
import { Field, fmtInt, inputClass, Primary, Quiet } from '../../ui'
import HelpButton from '../../help/HelpButton'
import { CheckLine, useChecks } from '../issues/shared'
import { openWorkspace } from '../MyChecklist'
import { changeText } from '../round/Lists'
import { shortName } from '../round/review/say'
import { useR } from '../round/strings'
import { useRoundText } from '../round/useRoundText'
import { kindCounts, roundPath } from '../round/view'
import { closeFixed, fixedBy, isDone } from './accept'
import type { All } from './data'
import { ColIcon, DayPick, ring, WhoPick } from './pick'
import { Name } from './Sheet'
import What, { Told as Sentence } from '../../what/What'
import { useA, type At } from './strings'

export const typeText = (a: At, t: HandoverKind): string => (t === 'progress' ? a('Work so far') : t === 'fixes' ? a('Corrections') : t === 'opinion' ? a('To ask for an opinion') : a('Final'))
export const standText = (a: At, s: HandoverState): string => (s === 'draft' ? a('Draft') : s === 'ready' ? a('To review') : s === 'returned' ? a('Sent back') : s === 'accepted' ? a('Accepted') : a('Closed'))
const COLOR: Record<HandoverState, string> = { draft: 'var(--text-dim)', ready: 'var(--info)', returned: 'var(--danger)', accepted: 'var(--ok)', closed: 'var(--text-dim)' }

/** Up to these, each piece goes by its name; more, and they are counted. The ones that only have other data never hide the ones that came, went or moved. */
const NAMED = 5, BUILT = ['added', 'removed', 'moved', 'reshaped'], DATA = ['type_changed', 'properties_changed', 'relations_changed']
/** What the comparison says, in words that anybody can correct. '' when there is nothing to compare with. `name`: one change, in words. */
export function draftText(a: At, r: Pick<Round, 'model' | 'counts' | 'fromId'>, before: string, name?: (c: RoundChange) => string): string {
  const n = Object.fromEntries(kindCounts(r).map((k) => [k.kind, k.n])) as Partial<Record<string, number>>, sum = (...k: string[]): number => k.reduce((s, x) => s + (n[x] ?? 0), 0)
  if (r.fromId === null || r.model.failure === 'first') return a('First version.')
  if (r.model.failure) return ''
  const w = (k: number, f: (v: { n: string }) => string): string[] => (k ? [f({ n: fmtInt(k) })] : [])
  // Only when the comparison lists every one of them: half a list would pass for the whole.
  const named = (...k: string[]): string[] => { const l = name ? r.model.changes.filter((c) => k.includes(c.kind)) : []; return l.length === sum(...k) ? l.map((c) => `- ${name!(c)}`) : [] }
  const few = sum(...BUILT) <= NAMED ? named(...BUILT) : [], rest = few.length + sum(...DATA) <= NAMED && few.length === sum(...BUILT) ? named(...DATA) : []
  const line = [...(few.length ? [] : [...w(sum('added'), (v) => a('New pieces: {{n}}', v)), ...w(sum('removed'), (v) => a('Pieces taken out: {{n}}', v)), ...w(sum('moved'), (v) => a('Moved: {{n}}', v)), ...w(sum('reshaped'), (v) => a('With another shape or size: {{n}}', v))]), ...(rest.length ? [] : w(sum(...DATA), (v) => a('With other data: {{n}}', v)))].join(' · ')
  const each = [...few, ...rest]
  return [a('Compared with {{label}}:', { label: before }), ...each, ...(line ? [line] : each.length ? [] : [a('No piece changes.')]), ...(r.counts.fixed ? [a('Problems that are gone: {{n}}', { n: fmtInt(r.counts.fixed) })] : []), ...(r.counts.new ? [a('New problems: {{n}}', { n: fmtInt(r.counts.new) })] : [])].join('\n')
}
/** Undefined while it is read, null when this version was not compared in this browser. */
function useRoundOf(p: Project, id: string): Round | null | undefined {
  const [r, setR] = useState<Round | null>()
  useEffect(() => { let live = true; void import('../../../../lib/workspace/decide/open').then((m) => m.roundNow(p, id)).catch(() => null).then((x) => { if (live) setR(x) }); return () => { live = false } }, [id, p.updated]) // eslint-disable-line react-hooks/exhaustive-deps
  return r
}

export default function HandoverBlock({ e, all, d, project, h, by }: { e: Entry; all: All; d: Delivery; project: Project; h: Handover | null; /** The later one that is accepted. */ by?: Delivery }) {
  const [edit, setEdit] = useState(() => !!h && h.state !== 'draft' && !!draft(`handover:${d.id}`)), form = !h || h.state === 'draft' || edit
  const a = useA(), last = by && <p className="mt-3 text-[13.5px]">{a('{{label}} came later and is accepted. There is nothing left to do with this one.', { label: by.label })}</p>
  return <>{last}{form ? <Form key={`${d.id}${edit}`} e={e} all={all} d={d} project={project} h={h} done={() => setEdit(false)} /> : <Told e={e} all={all} d={d} project={project} h={h} onEdit={() => setEdit(true)} />}</>
}

const useSay = (all: All, project: Project, d: Delivery): ((set: Partial<HandoverSaid>, text?: string) => Promise<boolean>) => {
  const a = useA()
  return async (set, text) => {
    const id = await sayHandover(project.id, all.me, d.id, set)
    if (id === null) { all.say(a('It was not saved: this browser has no room left.'), null, true); return false }
    if (text) all.say(text, () => untellRows(project.id, id))
    return true
  }
}

interface Half { what: string | null; why: string; type: HandoverKind; who: string[]; due: string; picked: string[] | null }
function Form({ e, all, d, project, h, done }: { e: Entry; all: All; d: Delivery; project: Project; h: Handover | null; done: () => void }) {
  const a = useA(), r = useR(), words = useRoundText(), say = useSay(all, project, d), round = useRoundOf(project, d.id), prev = previous(project, d.id), last = prev ? all.extras.handover.get(prev.id) : undefined
  const mine = (w: string): string => (all.me && personKey(w) === personKey(all.me) ? ME : w), names = (ids: readonly string[]): string[] => ids.map((w) => (w === ME ? all.me : w))
  // Who looked at the version before is asked again, unless somebody says otherwise.
  const half = `handover:${d.id}`, [was] = useState(() => draft<Half>(half))
  const [what, setWhat] = useState<string | null>(was?.what ?? (h?.what || null)), [why, setWhy] = useState(was?.why ?? h?.why ?? ''), [type, setType] = useState<HandoverKind>(was?.type ?? h?.type ?? last?.type ?? 'progress'), [who, setWho] = useState<string[]>(() => was?.who ?? (h?.who ?? last?.who ?? []).map(mine).filter((w) => w !== ME)), [due, setDue] = useState(was?.due ?? h?.due ?? ''), [picked, setPicked] = useState<string[] | null>(was ? was.picked : h && h.fixes.length ? h.fixes : null), [busy, setBusy] = useState(false)
  const nameOf = (c: RoundChange): string => `${shortName(c.el.n) || `${words.className(c.el.c)} …${c.el.g.slice(-6)}`}: ${c.kind === 'added' || c.kind === 'removed' ? (words.t as unknown as (key: string) => string)(`rc.kind.${c.kind}`) : changeText(r, words, c)}`
  const fromRound = round ? draftText(a, round, prev?.label ?? '', nameOf) : '', text = what ?? fromRound
  const open = useMemo(() => all.issues.filter((i) => i.projectId === project.id && !isDone(i)), [all.issues, project.id]), checks = useChecks(open, all.projects), solved = useMemo(() => fixedBy(open, project, d, checks).map((i) => i.guid), [open, project, d, checks]), fixes = picked ?? solved
  const said = (): Partial<HandoverSaid> => ({ what: text.trim(), why: why.trim(), type, who: names(who), due, fixes, ...(h?.by ? {} : { by: all.me }) })
  // What was written is not lost by closing: it stays as a draft.
  const dirty = useRef(!!was), keep = useRef(() => {}), mark = <T,>(f: (v: T) => void) => (v: T): void => { dirty.current = true; f(v) }
  keep.current = () => { if (dirty.current && all.me && (!h || h.state === 'draft')) void say({ ...said(), state: 'draft' }, a('Kept as a draft.')).then((ok) => { if (ok) keepDraft(half, null) }) }
  useEffect(() => () => keep.current(), [])
  // And a reload does not close anything: it is here from the first letter.
  useEffect(() => { if (dirty.current) keepDraft(half, { what, why, type, who, due, picked } satisfies Half) }, [half, what, why, type, who, due, picked])
  const save = async (set: Partial<HandoverSaid>, words: string): Promise<void> => { setBusy(true); dirty.current = false; const ok = await say({ ...said(), ...set }, words); setBusy(false); if (ok) { keepDraft(half, null); done() } else dirty.current = true }
  const alone = who.length === 0, whom = who.map(all.name).join(', ')
  if (!all.me) return <div className="mt-4"><Name all={all} /></div>
  return (
    <form data-testid="handover-form" className="mt-4 space-y-4" onSubmit={(x) => x.preventDefault()}>
      <Field label={a('What changes')}><textarea value={text} rows={4} maxLength={4000} onChange={(x) => mark(setWhat)(x.target.value)} className={`${inputClass} !h-auto py-2 leading-relaxed [field-sizing:content] min-h-[92px]`} /></Field>
      {what === null && <p className="!mt-1.5 text-[12.5px] text-[var(--text-dim)]">{round === undefined ? a('Reading the comparison…') : fromRound ? a('A draft made from the comparison. Correct it before you send it.') : a('This version has not been compared here: write it yourself.')}</p>}
      <Field label={a('Why')}><textarea value={why} rows={2} maxLength={2000} onChange={(x) => mark(setWhy)(x.target.value)} className={`${inputClass} !h-auto py-2 [field-sizing:content]`} /></Field>
      <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
        <div data-help-host className="min-w-0"><div className="mb-1 flex items-center gap-1 text-[12px] text-[var(--text-dim)]">{a('Who looks at it')}<HelpButton id="delivery-who" name={a('Who looks at it')} /></div><WhoPick wide value={who} exclude={[ME]} all={all} label={a('Who looks at it')} onChange={mark(setWho)} /></div>
        <div className="min-w-0"><p className="mb-1 text-[12px] text-[var(--text-dim)]">{a('For when')}</p><DayPick wide value={due} all={all} label={a('For when')} onChange={mark(setDue)} /></div>
        <Field help="delivery-kind" label={a('Kind of delivery')} className="col-span-2"><select value={type} onChange={(x) => mark(setType)(x.target.value as HandoverKind)} className={inputClass}>{HANDOVER_KINDS.map((t) => <option key={t} value={t}>{typeText(a, t)}</option>)}</select></Field>
      </div>
      {open.length > 0 && <Fixes open={open} value={fixes} checks={checks} onChange={mark(setPicked)} />}
      <div className="flex flex-wrap gap-2">
        {h && h.state !== 'draft' ? <><Primary disabled={busy || !text.trim()} onClick={() => void save({ state: 'ready' }, a('“{{name}}” was sent again.', { name: e.title }))}>{a('Send again')}</Primary><Quiet onClick={() => { dirty.current = false; keepDraft(half, null); done() }}>{a('Cancel')}</Quiet></> : <>
          <Primary disabled={busy || !text.trim()} onClick={() => void save({ state: 'ready' }, alone ? a('“{{name}}” is told.', { name: e.title }) : a('{{who}} has to look at “{{name}}”.', { who: whom, name: e.title }))}>{alone ? a('Deliver') : a('Ask for a look')}</Primary>
          <Quiet disabled={busy} onClick={() => void save({ state: 'draft' }, a('Kept as a draft.'))}>{a('Leave as a draft')}</Quiet></>}
      </div>
      <SeeChanges project={project} d={d} />
    </form>
  )
}

/** Those the file already says are fixed come chosen; the rest, one tap away. */
function Fixes({ open, value, checks, onChange }: { open: readonly Issue[]; value: readonly string[]; checks: ReturnType<typeof useChecks>; onChange: (l: string[]) => void }) {
  const a = useA(), [q, setQ] = useState(''), set = new Set(value), shown = open.filter((i) => set.has(i.guid)), s = q.trim().toLowerCase(), rest = open.filter((i) => !set.has(i.guid) && (!s || `${tagOf(i)}${i.title}`.toLowerCase().includes(s))).slice(0, 40)
  return (
    <fieldset className="min-w-0"><legend className="mb-1 text-[12px] text-[var(--text-dim)]">{a('Problems it fixes')}</legend>
      <ul>{shown.slice(0, 30).map((i) => { const c = checks.get(i.guid); return (
        <li key={i.guid}><label className="flex items-start gap-2.5 min-h-[var(--tap,36px)] sm:min-h-[30px] py-1 text-[13px]"><input type="checkbox" checked onChange={() => onChange(value.filter((g) => g !== i.guid))} className="mt-0.5 w-4 h-4 shrink-0 accent-[var(--accent)]" /><span className="min-w-0 [overflow-wrap:anywhere]">{i.title}{c && <span className="block text-[12.5px]"><CheckLine c={c} /></span>}</span></label></li>) })}</ul>
      {shown.length > 30 && <p className="text-[12.5px] text-[var(--text-dim)]">{a('and {{n}} more', { n: fmtInt(shown.length - 30) })}</p>}
      <Pop label={a('Problems it fixes')} width={330} button={({ toggle, ref, open: o }) => <button ref={ref} type="button" aria-expanded={o} onClick={toggle} className={`mt-1 h-[var(--tap,38px)] sm:h-[32px] px-3 inline-flex items-center gap-1.5 rounded-[8px] border border-[var(--border)] text-[13px] text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] ${ring}`}><Plus aria-hidden size={14} />{a('Add a problem')}</button>}>
        {() => <div><div className="p-2 border-b border-[var(--border)]"><input data-autofocus value={q} onChange={(x) => setQ(x.target.value)} placeholder={a('Search')} aria-label={a('Search')} className={inputClass} /></div>
          <ul className="py-1">{rest.map((i) => <li key={i.guid}><button type="button" onClick={() => onChange([...value, i.guid])} className={`w-full min-h-[var(--tap,36px)] sm:min-h-[32px] px-3 text-left text-[13px] hover:bg-[var(--surface-2)] ${ring} focus-visible:-outline-offset-2`}><span className="line-clamp-2">{i.title}</span></button></li>)}{!rest.length && <li className="px-3 py-2 text-[12.5px] text-[var(--text-dim)]">{a('Nothing else is open.')}</li>}</ul></div>}
      </Pop>
    </fieldset>
  )
}

const SeeChanges = ({ project, d }: { project: Project; d: Delivery }) => { const a = useA(); return <button type="button" onClick={() => openWorkspace(roundPath(project.id, d.id))} className={`inline-flex items-center gap-1.5 min-h-[var(--tap,36px)] sm:min-h-[28px] text-[13px] text-[var(--accent-text)] hover:underline rounded-[4px] ${ring}`}>{a('See the changes in the model')}<ArrowUpRight aria-hidden size={14} /></button> }

/** Told already: what it says, what was answered and what can be done now. */
function Told({ e, all, d, project, h, onEdit }: { e: Entry; all: All; d: Delivery; project: Project; h: Handover; onEdit: () => void }) {
  const a = useA(), r = useR(), say = useSay(all, project, d), [back, setBack] = useState(() => !!draft(`back:${d.id}`)), [why, set] = useState(() => draft<string>(`back:${d.id}`) ?? ''), setWhy = (s: string): void => { set(s); keepDraft(`back:${d.id}`, s) }, [busy, setBusy] = useState(false)
  const is = (w: string): boolean => !!all.me && personKey(w) === personKey(all.me), author = is(h.by), asked = h.who.some(is), mayAnswer = h.state === 'ready' && (asked || (author && !h.who.length)) && !h.answers.some((x) => is(x.who))
  const issues = useMemo(() => all.issues.filter((i) => h.fixes.includes(i.guid)), [all.issues, h.fixes]), checks = useChecks(issues, all.projects)
  const accept = async (): Promise<void> => {
    setBusy(true)
    const last = h.who.filter((w) => !is(w)).every((w) => h.answers.some((x) => x.ok && personKey(x.who) === personKey(w)))
    if (await say({ answer: { who: all.me, ok: true, why: '' } })) {
      const closed = last ? await closeFixed(h.fixes, project, d, r, (l) => all.act(l.flatMap((i) => { const x = all.by.get(issueKeyOf(i)); return x ? [[x, { col: 'done' as const }] as const] : [] }))) : [], left = issues.filter((i) => !isDone(i) && !closed?.includes(i.guid)).length
      all.say([last ? a('“{{name}}” is accepted.', { name: e.title }) : a('Your yes is kept. {{who}} still has to say.', { who: h.who.filter((w) => !is(w) && !h.answers.some((x) => x.ok && personKey(x.who) === personKey(w))).join(', ') }), closed?.length ? a('Problems closed: {{n}}.', { n: closed.length }) : '', closed === null ? a('Its problems could not be closed. Close them in the list.') : last && left ? a('Still open, because the new file does not say they are fixed: {{n}}.', { n: left }) : ''].filter(Boolean).join(' '), null, closed === null)
    }
    setBusy(false)
  }
  const wait = h.who.filter((w) => !h.answers.some((x) => personKey(x.who) === personKey(w)))
  return (
    <div data-testid="handover" className="mt-3 text-[13.5px]">
      <p className="text-[13px]"><span className="font-medium" style={{ color: COLOR[h.state] }}>{standText(a, h.state)}</span><span className="text-[var(--text-dim)]"> · {typeText(a, h.type)}{h.due && h.state === 'ready' ? ` · ${dayText(h.due)}` : ''}{h.state === 'ready' && wait.length ? <> · <Sentence text={a('waiting for {{who}}', { who: wait.map((w) => (is(w) ? all.name(ME) : w)).join(', ') })} things={wait.map((w) => [is(w) ? all.name(ME) : w, { kind: 'person', who: is(w) ? all.name(ME) : w }] as const)} /></> : ''}</span></p>
      {h.answers.map((x) => <p key={x.who} className="mt-1.5 [overflow-wrap:anywhere]"><span className="font-medium"><What of={{ kind: 'person', who: x.who }}>{x.who}</What></span> {x.ok ? a('says it is right') : a('sent it back')}{x.why && `: ${x.why}`} <span className="text-[12.5px] text-[var(--text-dim)]">{dayText(x.at)}</span></p>)}
      {h.what && <p className="mt-3 whitespace-pre-wrap leading-relaxed [overflow-wrap:anywhere]">{h.what}</p>}
      {h.why && <p className="mt-2 whitespace-pre-wrap leading-relaxed [overflow-wrap:anywhere]"><span className="block text-[12px] text-[var(--text-dim)]">{a('Why')}</span>{h.why}</p>}
      {issues.length > 0 && <div className="mt-3"><p className="text-[12px] text-[var(--text-dim)]">{a('Problems it fixes')}</p>
        <ul className="mt-0.5">{issues.map((i) => { const c = checks.get(i.guid); return <li key={i.guid}><button type="button" onClick={() => openWorkspace(`issues/${i.guid}`)} className={`w-full min-h-[var(--tap,36px)] sm:min-h-[30px] py-1 flex items-start gap-2 text-left text-[13px] rounded-[6px] hover:bg-[var(--surface-2)] ${ring}`}><span className="mt-0.5"><ColIcon col={isDone(i) ? 'done' : 'todo'} size={14} /></span><span className="min-w-0 [overflow-wrap:anywhere]">{i.title}{!isDone(i) && <span className="block text-[12.5px]">{c ? <CheckLine c={c} /> : <span className="text-[var(--text-dim)]">{a('The file cannot say it: close it yourself when it is right.')}</span>}</span>}</span></button></li> })}</ul></div>}
      <div className="mt-2"><SeeChanges project={project} d={d} /></div>
      {!all.me ? <div className="mt-4"><Name all={all} /></div> : <>
        {mayAnswer && !back && <div className="mt-3 flex flex-wrap gap-2"><Primary disabled={busy} onClick={() => void accept()}>{a('Accept it')}</Primary>{asked && <Quiet onClick={() => setBack(true)}>{a('Send it back')}</Quiet>}</div>}
        {mayAnswer && !h.who.length && <p className="mt-1.5 text-[12.5px] text-[var(--text-dim)]">{a('Nobody was asked to look: you decide it alone.')}</p>}
        {back && h.state === 'ready' && <form className="mt-3 space-y-2" onSubmit={(x) => { x.preventDefault(); if (why.trim()) void say({ answer: { who: all.me, ok: false, why: why.trim() } }, a('“{{name}}” went back to {{who}}.', { name: e.title, who: h.by })).then((ok) => { if (ok) { setBack(false); setWhy('') } }) }}>
          <Field label={a('What is missing')}><textarea autoFocus value={why} rows={3} maxLength={2000} onChange={(x) => setWhy(x.target.value)} className={`${inputClass} !h-auto py-2`} /></Field>
          <div className="flex flex-wrap gap-2"><Primary type="submit" disabled={!why.trim()}>{a('Send it back')}</Primary><Quiet onClick={() => { setBack(false); setWhy('') }}>{a('Cancel')}</Quiet></div></form>}
        {!back && <div className="mt-3 flex flex-wrap gap-2">
          {h.state === 'returned' && author && <Primary onClick={() => void say({ state: 'ready' }, a('“{{name}}” was sent again.', { name: e.title }))}>{a('Send again')}</Primary>}
          {h.state === 'ready' && !asked && !author && <Quiet onClick={() => void say({ who: [...h.who, all.me] })}>{a('I look at it')}</Quiet>}
          {(h.state === 'ready' || h.state === 'returned') && author && <Quiet onClick={onEdit}>{a('Change what it says')}</Quiet>}
          {h.state === 'accepted' || h.state === 'closed' ? <Quiet onClick={() => void say({ state: 'ready' }, a('“{{name}}” is open again.', { name: e.title }))}>{a('Open it again')}</Quiet> : author && <Quiet onClick={() => void say({ state: 'closed' }, a('“{{name}}” is closed.', { name: e.title }))}>{a('Close it')}</Quiet>}
        </div>}
      </>}
    </div>
  )
}
