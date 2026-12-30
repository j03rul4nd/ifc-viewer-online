// What to tell a client of some days: it is already written, and each sentence
// can be changed or taken off before it goes. Nothing is sent from here: it is
// printed, saved or copied (docs/SITE_EVIDENCE.md, "The week in one page").

import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { useBrandPaper } from '../../brand/useBrandPaper'
import { coversNow, toGive, useCovers } from '../../../../../lib/evidence/covered'
import type { Cover } from '../../../../../lib/evidence/share'
import { downloadFile } from '../../../../../lib/share-file'
import { draft, keepDraft, onDraft } from '../../../../../lib/workspace/keep/draft'
import { dayAfter, daysFrom } from '../../../../../lib/workspace/memory/data'
import type { Project } from '../../../../../lib/workspace/projects/model'
import { textOf } from '../../../../../lib/workspace/round-send/minutes'
import { movedOn, otherThings, weekBlocks, weekSaid, withEdits, type Edits, type Said } from '../../../../../lib/workspace/round-send/week'
import { printHtml } from '../../../../delivery/download'
import { loadPerson } from '../../../../../lib/workspace/projects/gate'
import { isLost } from '../../../focus'
import { Primary, Quiet, Skeleton, Toggle } from '../../../ui'
import { DayField } from '../../day/DayPage'
import { dateText } from '../../day/words'
import { replaceWorkspace } from '../../MyChecklist'
import CoverPhoto, { Covered } from '../../site/CoverPhoto'
import { LANGS } from '../../projects/strings'
import { listText } from '../clash/strings'
import { smallCopy } from '../../site/report-html'
import Failed from '../Failed'
import { paperHtml } from '../minutes'
import { lastSeven, reportPath } from './period'
import { useS } from './strings'
import { useWeek, type WeekRead } from './useWeek'
import { wordOf } from './word'

type Shot = Extract<Said, { is: 'shot' }>
/** What the person did with the paper of those days. In the language it was written in: a text of another one is not the same. */
interface Kept { edits: Edits; /** Of before what is covered was of the photo (lib/evidence/covered): it still counts. */ covers: Record<string, Cover[]>; first: string; /** The sentence that is being changed, letter by letter. */ typed?: { id: string; text: string } }
const NONE: Kept = { edits: {}, covers: {}, first: '' }
const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]', tap = '!h-[44px] sm:!h-[34px]'
const icon = `w-11 h-11 sm:w-9 sm:h-9 shrink-0 grid place-items-center rounded-[8px] border border-[var(--border)] hover:bg-[var(--surface-2)] disabled:opacity-40 ${ring}`
const link = `min-h-[44px] sm:min-h-[26px] text-left text-[13px] text-[var(--accent-text)] hover:underline rounded-[5px] ${ring}`

/** The days that were not asked for: the end was put before the beginning, and the same number of them is kept. */
let slid: { from: string; to: string } | null = null

export default function Week({ project, from, to }: { project: Project; from: string; to: string }) {
  const { s, lang } = useS(), now = useWeek(project, from, to), last = useRef<WeekRead | null>(null), read = now === 'loading' ? last.current ?? now : now, long = daysFrom(from, to) + 1, seven = lastSeven()
  const go = (a: string, b: string): void => replaceWorkspace(reportPath(project.id, a <= b ? { from: a, to: b } : { from: b, to: b }))
  // While something new is read the paper stays: covering a face took the names off and closed the photo.
  useEffect(() => { if (typeof now === 'object') last.current = now }, [now])
  const [moved] = useState(() => slid?.from === from && slid.to === to); useEffect(() => { slid = null }, [])
  return (
    <div data-testid="week-report" className="max-w-[820px]">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <button type="button" className={icon} aria-label={s('The days before')} onClick={() => go(dayAfter(from, -long), dayAfter(to, -long))}><ChevronLeft size={18} aria-hidden /></button>
        <DayField two day={from} today={to} label={s('From')} onDay={(d) => go(d, to)} /><span aria-hidden className="text-[var(--text-dim)]">–</span><DayField two day={to} today={seven.to} label={s('To')} onDay={(d) => { if (from <= d) { go(from, d); return } slid = { from: dayAfter(d, 1 - long), to: d }; go(slid.from, d) }} />
        <button type="button" className={icon} disabled={to >= seven.to} aria-label={s('The days after')} onClick={() => { const end = dayAfter(to, long) > seven.to ? seven.to : dayAfter(to, long); go(dayAfter(end, 1 - long), end) }}><ChevronRight size={18} aria-hidden /></button>
        {(from !== seven.from || to !== seven.to) && <button type="button" className={`px-1 ${link}`} onClick={() => go(seven.from, seven.to)}>{s('The last seven days')}</button>}
      </div>
      {moved && <p role="status" data-testid="week-slid" className="mb-3 text-[14px]">{s('It ended before it began, so it now begins on {{day}}.', { day: dateText(from, lang) })}</p>}
      {read === 'loading' ? <Skeleton rows={7} /> : read === 'failed' ? <Failed className="text-[14px]">{s('It could not be made. Close other tabs and open this page again.')}</Failed> : <Paper key={lang} project={project} from={from} to={to} read={read} />}
    </div>
  )
}

function Paper({ project, from, to, read }: { project: Project; from: string; to: string; read: WeekRead }) {
  const { s, tr, lang } = useS(), key = `week:${project.id}|${from}|${to}|${lang}`
  const [kept, set] = useState<Kept>(() => ({ ...NONE, ...draft<Kept>(key) })), [people, setPeople] = useState(false), [writing, setWriting] = useState(kept.typed?.id ?? ''), [covering, setCovering] = useState(''), [busy, setBusy] = useState(false), [told, setTold] = useState(''), [wrong, setWrong] = useState('')
  /** The same days, written over in another language: who changes the language would send a paper without it. */
  const [elsewhere] = useState(() => ['en', ...LANGS].filter((l) => { const k = l === lang ? null : draft<Kept>(`week:${project.id}|${from}|${to}|${l}`); return !!k && (Object.keys(k.edits ?? {}).length > 0 || !!k.first?.trim()) }))
  const keep = (f: (k: Kept) => Kept): void => { const next = f({ ...NONE, ...(draft<Kept>(key) ?? kept) }); set(next); setTold(''); keepDraft(key, Object.keys(next.edits).length || Object.values(next.covers).some((c) => c.length) || next.first.trim() || next.typed ? next : null) }
  useEffect(() => onDraft(key, () => set({ ...NONE, ...draft<Kept>(key) })), [key])
  // What was changed is compared with the text without names: turning them on is not something new.
  const w = useMemo(() => ({ ...read.w, cls: wordOf(lang) }), [read, lang]), bare = useMemo(() => weekSaid(w, tr, lang), [w, tr, lang]), all = useMemo(() => (people ? weekSaid(w, tr, lang, true) : bare), [people, w, tr, lang, bare])
  // What is only there with the names can be changed too.
  const named = useMemo(() => { const has = new Set(bare.map((x) => x.id)); return weekSaid(w, tr, lang, true).filter((x) => !has.has(x.id)) }, [w, tr, lang, bare]), base = [...bare, ...named]
  const said = withEdits(all, kept.edits), was = new Map(base.map((x) => [x.id, x])), more = new Map(movedOn(base, kept.edits).map((x) => [x.id, x])), out = base.filter((x) => kept.edits[x.id]?.now === null), ids = new Set(base.map((x) => x.id)), orphans = Object.entries(kept.edits).filter(([id, e]) => e.now && !ids.has(id)), cov = useCovers(project.id), covers = (id: string): readonly Cover[] => (cov.has(id) ? cov.of(id) : kept.covers[id] ?? [])
  const edit = (l: ReadonlyArray<readonly [string, string | null]>): void => keep((k) => ({ ...k, edits: { ...k.edits, ...Object.fromEntries(l.map(([id, now]) => [id, { was: was.get(id)?.text ?? '', now, ...(was.get(id)?.on ? { on: was.get(id)!.on } : {}) }])) } }))
  const back = (ids: readonly string[]): void => keep((k) => ({ ...k, edits: Object.fromEntries(Object.entries(k.edits).filter(([id]) => !ids.includes(id))) }))
  const type = (id = '', text = ''): void => keep(({ typed: _, ...k }) => (id ? { ...k, typed: { id, text } } : k))
  /** It is said, and the keyboard goes on from the next one. */
  const off = (e: React.MouseEvent<HTMLElement>, id: string): void => {
    const l = [...document.querySelectorAll<HTMLElement>('[data-testid=week-line]')], at = l.indexOf(e.currentTarget.closest<HTMLElement>('[data-testid=week-line]')!), next = l[at + 1] ?? l[at - 1], n = out.length + 1
    edit([[id, null]]); setTold(n === 1 ? s('1 thing is taken off') : s('{{n}} things are taken off', { n })); requestAnimationFrame(() => { if (isLost()) next?.querySelector<HTMLElement>('button')?.focus() })
  }
  /** A title goes with everything under it, until the next one like it. */
  const part = (id: string): string[] => { const i = said.findIndex((x) => x.id === id), end = said.findIndex((x, k) => k > i && (x.is === 'head' || (said[i].is === 'small-head' && x.is !== 'item'))); return said.slice(i, end < 0 ? undefined : end).map((x) => x.id) }
  const shots = said.filter((x): x is Shot => x.is === 'shot'), nothing = !said.length && !kept.first.trim()

  const look = useBrandPaper({ doc: 'client', project, names: people })
  const make = async (pictures: boolean): Promise<ReturnType<typeof weekBlocks>> => {
    const src = new Map<string, string>(), hidden = pictures ? new Map([...Object.entries(kept.covers), ...await coversNow(project.id)]) : new Map<string, Cover[]>()
    if (pictures) for (const { shot } of shots) for (const id of [shot.before?.id, shot.id]) {
      if (!id || src.has(id)) continue
      // One that has to be covered and could not be: nothing goes without it.
      src.set(id, await smallCopy(await toGive(id, hidden)))
    }
    return weekBlocks({ project: project.name, client: project.client, from, to, first: kept.first }, said, tr, lang, src)
  }
  const take = async (how: 'print' | 'file' | 'text'): Promise<void> => {
    if (busy) return
    setBusy(true); setTold(''); setWrong('')
    try {
      if (how === 'text') { try { await navigator.clipboard.writeText(textOf(await make(false), lang)); setTold(shots.length ? s('Copied, without the photos') : s('Copied')) } catch { setWrong(s('It could not be copied. Save it as a file.')) } return }
      const html = paperHtml(await make(true), project.name, look.brand, lang)
      if (how === 'print') printHtml(html)
      else { downloadFile(new Blob([html], { type: 'text/html' }), `${project.name.replace(/[\\/:*?"<>|]+/g, ' ').trim()} ${from}_${to}.html`); setTold(s('Saved: one file with its photos inside, that opens on any phone.')) }
    } catch { setWrong(s('It could not be made. Try again.')) } finally { setBusy(false) }
  }

  const row = (x: Said): React.ReactNode => {
    const text = x.text, size = x.is === 'note' ? 'text-[13.5px] text-[var(--text-dim)]' : 'text-[15px] leading-relaxed', list = x.is === 'item'
    if (writing === x.id) return <Writing key={x.id} text={text} typed={kept.typed?.id === x.id ? kept.typed.text : undefined} onType={(t) => type(x.id, t)} label={s('This sentence')} onDone={(v) => { setWriting(''); type(); if (v !== null && v !== text) edit([[x.id, v || null]]) }} />
    return (
      <div key={x.id} data-testid="week-line" data-id={x.id} className="group">
        <div className="flex items-start gap-1">
          {list && <span aria-hidden className="mt-[10px] sm:mt-[4px] shrink-0 px-1 text-[var(--text-dim)]">•</span>}
          <button type="button" onClick={() => setWriting(x.id)} title={s('Change it')} className={`flex-1 min-w-0 min-h-[44px] sm:min-h-[30px] py-1 px-1 -mx-1 text-left rounded-[6px] hover:bg-[var(--surface-2)] [overflow-wrap:anywhere] ${size} ${ring}`}>{text}</button>
          <Off label={s('Take off: {{text}}', { text })} onClick={(e) => off(e, x.id)} />
        </div>
        {more.has(x.id) && <p role="status" data-testid="week-more" className="mb-1 pl-1 text-[13px]">{otherThings(more.get(x.id)!, kept.edits) ? s('It is not about the same things any more. It would say now: “{{text}}”', { text: more.get(x.id)!.text }) : s('There is something new. It would say now: “{{text}}”', { text: more.get(x.id)!.text })} <button type="button" className={link} onClick={() => back([x.id])}>{s('Use that one')}</button></p>}
      </div>
    )
  }
  return <>
    <p className="mb-1 max-w-[64ch] text-[14px] leading-relaxed text-[var(--text-dim)]">{s('It is written for you. Press a sentence to change it. Nothing goes out by itself.')}</p>
    <label className="flex w-fit items-center gap-3 py-[11px] sm:py-2 cursor-pointer"><Toggle checked={people} onChange={(v) => { setPeople(v); setTold('') }} label={s('Include people’s names')} /><span aria-hidden className="text-[13.5px]">{s('Include people’s names')}</span></label>
    <div className="mt-1 mb-4 flex flex-wrap items-center gap-2">
      <Primary className={tap} disabled={busy || nothing} onClick={() => void take('print')}>{s('Print or save as PDF')}</Primary>
      <Quiet className={tap} disabled={busy || nothing} onClick={() => void take('file')}>{s('Save as a file')}</Quiet>
      <Quiet className={tap} disabled={busy || nothing} onClick={() => void take('text')}>{s('Copy text')}</Quiet>
      <span role="status" className="text-[13px] text-[var(--text-dim)]">{told}</span>
    </div>
    {look.line}
    {more.size > 0 && <p role="status" data-testid="week-stale" className="mb-3 text-[14px]"><button type="button" className={link} onClick={() => { const el = document.querySelector<HTMLElement>('[data-testid=week-more]'); el?.scrollIntoView({ block: 'center' }); el?.querySelector('button')?.focus() }}>{more.size === 1 ? s('1 sentence that you changed may not be true any more. Look at it.') : s('{{n}} sentences that you changed may not be true any more. Look at them.', { n: more.size })}</button></p>}
    {elsewhere.length > 0 && <p data-testid="week-elsewhere" className="mb-3 max-w-[64ch] text-[14px]">{s('What you changed when it was in another language is not here: {{langs}}. Each language keeps its own.', { langs: listText(lang, elsewhere.map((l) => new Intl.DisplayNames([lang], { type: 'language' }).of(l) ?? l)) })}</p>}
    {wrong && <Failed className="mb-3 text-[13px]">{wrong}</Failed>}
    <article data-testid="week-paper" className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] px-4 sm:px-7 py-5 sm:py-6">
      <h2 className="text-[20px] font-semibold tracking-[-0.01em] [overflow-wrap:anywhere]">{tr('Report of {{project}}', { project: project.name })}</h2>
      <p className="mt-0.5 mb-3 text-[13.5px] text-[var(--text-dim)]">{[project.client, from === to ? dateText(to, lang) : tr('From {{a}} to {{b}}', { a: dateText(from, lang), b: dateText(to, lang) })].filter(Boolean).join(' · ')}</p>
      <textarea value={kept.first} onChange={(e) => { const v = e.target.value; keep((k) => ({ ...k, first: v })) }} rows={kept.first ? 3 : 1} maxLength={3000} aria-label={s('Something of yours to begin with')} placeholder={s('Something of yours to begin with')} className={`w-full rounded-[8px] border border-[var(--border-control)] bg-transparent px-3 py-2.5 text-[15px] leading-relaxed placeholder:text-[var(--text-dim)] ${ring}`} />
      {said.map((x, i) => {
        if (x.is === 'head' || x.is === 'small-head') {
          const rest = said[i + 1]; if (!rest || rest.is === 'head' || (x.is === 'small-head' && rest.is !== 'item')) return null
          const H = x.is === 'head' ? 'h3' : 'h4'
          return <div key={x.id} className={`flex items-center gap-1 ${x.is === 'head' ? 'mt-6 mb-1' : 'mt-2'}`}><H className={`flex-1 min-w-0 ${x.is === 'head' ? 'text-[16.5px]' : 'text-[14px]'} font-semibold [overflow-wrap:anywhere]`}>{x.text}</H><Off label={s('Take off this part: {{text}}', { text: x.text })} onClick={() => edit(part(x.id).map((id) => [id, null]))} /></div>
        }
        if (x.is !== 'shot') return row(x)
        // All the photos together, at the place of the first one.
        return x.id !== shots[0].id ? null : <div key="shots" className="my-3">
          <p className="mb-2 max-w-[64ch] text-[13.5px] text-[var(--text-dim)]">{s('Look at the photos before you send them: people can be recognised. Press one to cover a face or a number plate.')}</p>
          <ul className="grid gap-4 sm:grid-cols-2">{shots.map((p) => <li key={p.id} data-testid="week-shot" className={`min-w-0 ${p.shot.before ? 'sm:col-span-2' : ''}`}>
            <div className="flex gap-2">{[p.shot.before, p.shot].map((o) => o && <figure key={o.id} className="flex-1 min-w-0"><button type="button" onClick={() => setCovering(o.id)} aria-label={s('Cover something in the photo of {{day}}', { day: dateText(o.day, lang) })} className={`relative block w-full aspect-[4/3] overflow-hidden rounded-[8px] ${ring}`}><Covered id={o.id} covers={covers(o.id)} /></button><figcaption className="mt-1 text-[12.5px] text-[var(--text-dim)]">{dateText(o.day, lang)}</figcaption></figure>)}</div>
            {writing === p.id ? <Writing text={p.text} typed={kept.typed?.id === p.id ? kept.typed.text : undefined} onType={(t) => type(p.id, t)} label={s('What the photo shows')} onDone={(v) => { setWriting(''); type(); if (v !== null && v !== p.text) edit([[p.id, v]]) }} /> : <div className="flex items-start gap-1"><button type="button" onClick={() => setWriting(p.id)} title={s('Change it')} className={`flex-1 min-w-0 min-h-[44px] sm:min-h-[30px] py-1 text-left text-[14px] rounded-[6px] hover:bg-[var(--surface-2)] [overflow-wrap:anywhere] ${p.text ? '' : 'text-[var(--text-dim)]'} ${ring}`}>{p.text || s('Say what it shows')}</button><Off label={s('Take off this photo')} onClick={() => edit([[p.id, null]])} /></div>}
          </li>)}</ul>
          {read.far > 0 && <p data-testid="week-far" className="mt-2 text-[13px] text-[var(--text-dim)]">{read.far === 1 ? s('1 photo is not here: its phone says that it was taken far from this building.') : s('{{n}} photos are not here: their phones say that they were taken far from this building.', { n: read.far })}</p>}
          {read.rest > 0 && <p className="mt-2 text-[13px] text-[var(--text-dim)]">{read.rest === 1 ? s('1 more photo of these days is not here.') : s('{{n}} more photos of these days are not here.', { n: read.rest })}</p>}
        </div>
      })}
    </article>
    {orphans.length > 0 && <div role="status" data-testid="week-orphans" className="mt-4 text-[14px]"><p className="font-medium">{s('What you wrote about something that is not in these days any more:')}</p><ul className="mt-1 space-y-1">{orphans.map(([id, e]) => <li key={id} className="flex flex-wrap items-baseline gap-x-3"><span className="min-w-0 [overflow-wrap:anywhere]">“{e.now}”</span><button type="button" className={link} onClick={() => keep((k) => { const { [id]: _, ...edits } = k.edits; return { ...k, edits, first: [k.first.trimEnd(), e.now].filter(Boolean).join('\n') } })}>{s('Put it at the beginning')}</button><button type="button" className={link} onClick={() => back([id])}>{s('Leave it out')}</button></li>)}</ul></div>}
    {out.length > 0 && <details data-testid="week-out" className="mt-3"><summary className={`w-fit min-h-[44px] sm:min-h-[30px] py-2 sm:py-1 cursor-pointer text-[14px] rounded-[5px] ${ring}`}>{out.length === 1 ? s('1 thing is taken off') : s('{{n}} things are taken off', { n: out.length })}</summary>
      <button type="button" className={link} onClick={() => back(out.map((x) => x.id))}>{s('Put all of them back')}</button>
      <ul className="mt-1 space-y-1">{out.map((x) => <li key={x.id} className="flex flex-wrap items-baseline gap-x-3 text-[14px]"><span className="min-w-0 text-[var(--text-dim)] [overflow-wrap:anywhere]">{x.is === 'shot' ? [s('Photo of {{day}}', { day: dateText(x.shot.day, lang) }), x.text].filter(Boolean).join(' · ') : x.text}</span><button type="button" className={link} aria-label={s('Put back: {{text}}', { text: x.text })} onClick={() => back([x.id])}>{s('Put it back')}</button></li>)}</ul>
    </details>}
    {read.strange > 0 && <p className="mt-3 text-[13.5px] text-[var(--text-dim)]">{s('This version of the app does not understand some of the records of this project, so they are not here.')}</p>}
    {covering && <CoverPhoto id={covering} covers={covers(covering)} onClose={() => setCovering('')} onCovers={(l) => cov.put(covering, loadPerson(), l)} />}
  </>
}

const Off = ({ label, onClick }: { label: string; onClick: (e: React.MouseEvent<HTMLElement>) => void }): JSX.Element => <button type="button" aria-label={label} title={label} onClick={onClick} className={`w-11 h-11 sm:w-[30px] sm:h-[30px] shrink-0 grid place-items-center rounded-[6px] text-[var(--text-dim)] hover:bg-[var(--surface-2)] hover:text-[var(--text)] ${ring}`}><X size={15} aria-hidden /></button>

/** Leaving it keeps it, and Escape leaves it as it was. */
function Writing({ text, typed, label, onType, onDone }: { text: string; /** What was being written when the page closed. */ typed?: string; label: string; onType: (text: string) => void; onDone: (text: string | null) => void }) {
  const done = useRef(false), end = (v: string | null): void => { if (done.current) return; done.current = true; onDone(v) }
  return <textarea autoFocus defaultValue={typed ?? text} onChange={(e) => onType(e.target.value)} rows={Math.min(6, Math.ceil((text.length + 1) / 70) + 1)} maxLength={2000} aria-label={label} onFocus={(e) => e.target.setSelectionRange(text.length, text.length)} onBlur={(e) => end(e.target.value.trim())}
    onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); end(null) } else if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); end(e.currentTarget.value.trim()) } }}
    className={`my-1 w-full rounded-[8px] border border-[var(--accent)] bg-[var(--surface)] px-2.5 py-2 text-[15px] leading-relaxed ${ring}`} />
}
