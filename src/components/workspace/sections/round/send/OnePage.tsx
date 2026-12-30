// One page for who does not know what a model is (docs/MEETING_AND_CLIENT.md, B).
// It is already written when it opens. Beside it, what the person who sends it can
// change; what is on the screen is the paper itself, and not something like it.

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { useBrandPaper } from '../../brand/useBrandPaper'
import { watch } from '../../../../../lib/covers/covers'
import { localDate } from '../../../../../lib/site/local-date'
import { useDecisions } from '../../../../../lib/workspace/decide/log'
import { issuesBlocked, useIssues } from '../../../../../lib/workspace/issues/store'
import { draft, keepDraft } from '../../../../../lib/workspace/keep/draft'
import { newest } from '../../../../../lib/workspace/projects/lines'
import type { Project } from '../../../../../lib/workspace/projects/model'
import { moneyText, roundCost } from '../../../../../lib/workspace/round/cost'
import { choicesSaid } from '../../../../../lib/workspace/round-send/options-said'
import { chosenOf, clientBlocks, howText, MOST, reasonText, seenOf, solvedOf, seenText, seenTitle, untold, type Ask, type CostSaid, type PartChanges, type Seen } from '../../../../../lib/workspace/round-send/client-page'
import { textOf } from '../../../../../lib/workspace/round-send/minutes'
import { day } from '../../../../../lib/workspace/round-send/strings'
import { howItGoes, noticed } from '../../../../../lib/workspace/round-send/one-page'
import { personKey } from '../../../../../lib/workspace/round-send/person'
import type { NowRead } from '../../../../../lib/workspace/round-send/project-minutes'
import { counts, isLate, isOpen } from '../../../../../lib/workspace/work/work-all'
import { Fold, inputClass, Quiet, Skeleton, Toggle } from '../../../ui'
import { useAll } from '../../all-work/data'
import Failed from '../Failed'
import { paperHtml } from '../minutes'
import { useR } from '../strings'
import { chainText } from '../words'
import ClientPhotos, { useSitePhotos } from './ClientPhotos'
import PageOut from './PageOut'
import { useS } from './strings'
import { readNow } from './ProjectMinutes'
import { wordOf } from './word'

/** What the person who sends it changed. In the language it was written in. */
interface Kept {
  own: string
  /** The versions there were when that sentence was written. */
  of: string
  /** Keys of the changes that go in it. Null: the first three. */
  seen: string[] | null
  /** Keys of what is asked of the client and does not go in it. */
  off: string[]
  asks: Ask[]
  /** Of what was closed, what they tell: nothing, until they say so. */
  solved: string[]
  /** Photos of the site, by their id. */
  photos: string[]
  next: Ask[]
  /** The day the job ends is said. A promise is only made by who sends it. */
  goal: boolean
  cost: boolean
}
const NONE: Kept = { own: '', of: '', seen: null, off: [], asks: [], solved: [], photos: [], next: [], goal: false, cost: false }
const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]', tap = '!h-[44px] sm:!h-[34px]'
const link = `min-h-[44px] sm:min-h-[26px] text-left text-[13px] text-[var(--accent-text)] hover:underline rounded-[5px] ${ring}`
/** A picture that takes longer than this does not keep the paper waiting. */
const PATIENCE = 45_000

const asUrl = (b: Blob): Promise<string> => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => no(r.error); r.readAsDataURL(b) })
/** The pictures of what was chosen, one time each. `null`: there is none. */
function usePictures(project: Project, chosen: readonly Seen[]): { pictures: Record<string, string>; making: boolean } {
  const [got, setGot] = useState<Readonly<Record<string, string | null>>>({}), asked = useRef(new Set<string>()), live = useRef(true)
  useEffect(() => { live.current = true; return () => { live.current = false } }, [])
  useEffect(() => {
    for (const x of chosen) {
      const d = project.deliveries.find((v) => v.id === x.part), line = d && project.deliveries.filter((v) => v.stream === d.stream), before = d && line![line!.indexOf(d) - 1]
      if (!d || asked.current.has(x.key)) continue
      asked.current.add(x.key)
      let over = false
      const end = (v: string | null): void => { if (over) return; over = true; clearTimeout(late); setTimeout(() => w.stop(), 0); if (live.current) setGot((g) => ({ ...g, [x.key]: v })) }
      const late = setTimeout(() => end(null), PATIENCE)
      const w = watch({ kind: 'element', project, delivery: d, guid: x.els[0].g, ...(before && x.what !== 'added' ? { before } : {}) }, 'light', (s) => { if (s.is === 'none') end(null); else if (s.is === 'here') void asUrl(s.picture.image).then(end, () => end(null)) }, true)
      w.ask()
    }
  }, [project, chosen])
  return { pictures: Object.fromEntries(chosen.flatMap((x) => (got[x.key] ? [[x.key, got[x.key]!]] : []))), making: chosen.some((x) => got[x.key] === undefined) }
}

export default function OnePage({ project }: { project: Project }) {
  const { s, tr, lang } = useS(), r = useR(), issues = useIssues(), log = useDecisions(project.id), blind = !!issues && issuesBlocked(), all = useAll(), { entries, extras, today } = all, word = useMemo(() => wordOf(lang), [lang])
  const [now, setNow] = useState<ReadonlyMap<string, NowRead> | null>(null), [broken, setBroken] = useState(false), box = `client|${project.id}|${lang}`, [kept, setKept] = useState<Kept>(() => ({ ...NONE, ...draft<Partial<Kept>>(box) })), [others, setOthers] = useState(false), [writing, setWriting] = useState(false)
  const set = (c: Partial<Kept>): void => { setKept((k) => { const v = { ...k, ...c }; keepDraft(box, v); return v }) }
  useEffect(() => {
    if (!issues || log === 'loading') return
    let live = true
    setBroken(false)
    void readNow(project, blind ? null : issues).then((d) => { if (live) setNow(d.now) }, () => { if (live) setBroken(true) })
    return () => { live = false }
  }, [project, issues, blind, log])

  const last = useMemo(() => newest(project), [project]), versions = last.map((d) => d.id).join()
  const parts = useMemo((): PartChanges[] => (now ? last.map((d) => {
    const round = now.get(d.id)?.round ?? null, from = round?.fromId ? project.deliveries.find((x) => x.id === round.fromId) : undefined, n = round && from ? noticed(round) : null
    return { id: d.id, name: last.length > 1 ? chainText(r, project, d) || d.label : '', from: from?.at ?? '', to: d.at, noticed: n, ...(round ? (round.model.failure === 'first' || !round.fromId ? { first: true } : {}) : {}) }
  }) : []), [now, last, project, r])
  const seen = useMemo(() => seenOf(parts), [parts]), chosen = useMemo(() => chosenOf(seen, kept.seen), [seen, kept.seen]), { pictures, making } = usePictures(project, chosen)

  // Of an option that nobody has chosen the client is not told, nor asked.
  const open = useMemo(() => entries.filter((e) => e.projectId === project.id && isOpen(e) && counts(e)), [entries, project.id]), client = personKey(project.client)
  const given = useMemo(() => (client ? open.filter((e) => e.who.some((w) => personKey(all.name(w)) === client)) : []), [open, client, all.name]) // eslint-disable-line react-hooks/exhaustive-deps
  const asks: Ask[] = [...given.filter((e) => !kept.off.includes(e.key)).map((e) => ({ text: e.title, due: e.due })), ...kept.asks]
  const goal = extras.goal.get(project.id) ?? '', ends = goal && goal >= today ? goal : '', photos = useSitePhotos(project.id, kept.photos)
  const how = howItGoes({
    today, goal, open: open.length, seriousLate: open.filter((e) => e.high && isLate(e, today)).length, late: open.filter((e) => isLate(e, today)).length, asked: asks.length,
    undecided: new Set([...(now?.values() ?? [])].flatMap((x) => x.undecided ?? [])).size, ...(last.length ? {} : { bare: { work: entries.some((e) => e.projectId === project.id && counts(e)) } }), unread: blind || last.some((d) => { const x = now?.get(d.id); return !x || !x.found || !x.undecided }),
  })
  const solved = useMemo(() => solvedOf(issues ?? [], project.id, Date.now()), [issues, project.id]), told = solved.filter((x) => kept.solved.includes(x.key)).map((x) => tr('“{{what}}”: solved on {{day}}.', { what: x.title, day: day(x.at, lang) }))
  const choices = useMemo(() => choicesSaid(project, tr, lang), [project, tr, lang]), decided = choices.filter((x) => kept.solved.includes(x.key)).map((x) => x.text)
  const priced = !!project.prices, cost = useMemo((): CostSaid | null => {
    if (!kept.cost || !project.prices || !now) return null
    const done = parts.filter((p) => !p.first).map((p) => { const round = now.get(p.id)?.round; return round ? roundCost(round, project.prices).cost : null }), known = done.flatMap((c) => (c && c.total !== null ? [c] : [])), total = known.reduce((n, c) => n + c.total!, 0)
    const amount = known.length ? moneyText(total, known[0].currency, lang) : null
    return { amount: amount && (total ? tr('about {{amount}}', { amount }) : amount), part: done.some((c) => !c || c.left > 0 || c.total === null) }
  }, [kept.cost, project.prices, now, parts, lang, tr])

  const look = useBrandPaper({ doc: 'client', project, names: false })
  const paper = useMemo(() => {
    if (!now) return null
    const blocks = clientBlocks({ project: project.name, client: project.client, today: localDate(), how, own: kept.own, parts, seen, chosen, pictures, asks, choices: decided, solved: told, photos: photos.ready, next: kept.next, goal: kept.goal ? ends : '', cost }, tr, lang, word)
    return { html: paperHtml(blocks, project.name, look.brand, lang), text: textOf(blocks, lang) }
  }, [now, project, JSON.stringify([how, asks, told, decided, kept.next, kept.goal && ends, photos.ready.length, kept.photos, Object.keys(pictures)]), kept.own, parts, seen, chosen, cost, tr, lang, word, look.brand]) // eslint-disable-line react-hooks/exhaustive-deps
  const old = !!kept.own.trim() && !!now && kept.of !== versions, rule = howText(how, tr)
  const put = (key: string, on: boolean): void => { const l = chosen.map((x) => x.key); set({ seen: on ? [...l, key].slice(-MOST) : l.filter((k) => k !== key) }) }
  const row = (x: Seen): ReactNode => { const on = chosen.some((c) => c.key === x.key); return <li key={x.key}><label className="flex items-start gap-2.5 min-h-[44px] sm:min-h-0 py-1.5 cursor-pointer text-[13.5px]"><input type="checkbox" checked={on} disabled={!on && chosen.length >= MOST} onChange={(e) => put(x.key, e.target.checked)} className="mt-0.5 w-4 h-4 shrink-0 accent-[var(--accent)]" /><span className="min-w-0 [overflow-wrap:anywhere]">{seenTitle(x, tr, lang, word)}<span className="block text-[12.5px] text-[var(--text-dim)]">{seenText(x, tr, lang)}</span></span></label></li> }
  const quiet = untold({ parts, seen, chosen }, tr, lang), more = seen.filter((x) => !chosen.some((c) => c.key === x.key))

  return (
    <div data-testid="client-page">
      <PageOut name={project.name} paper={paper} making={making || photos.making} />
      {look.line}
      {broken && <Failed className="mb-3 text-[13px]">{s('It could not be made. Close other tabs and open this page again.')}</Failed>}
      {!paper ? !broken && <Skeleton rows={6} /> : (
        <div className="grid gap-x-8 gap-y-6 lg:grid-cols-[minmax(0,1fr)_300px] items-start">
          {/* A new frame for each change: a frame that loads again adds a step to the browser's way back. */}
          {/* theme-allow-color: a printed report is always on white paper */}
          <iframe key={paper.html} title={s('In one page')} sandbox="" srcDoc={paper.html} className="block w-full h-[70dvh] min-h-[480px] rounded-[10px] border border-[var(--border)] bg-white" />
          <div className="grid gap-6">
            <Part title={s('How it is')}>
              {writing || kept.own ? <>
                <textarea autoFocus={writing} rows={3} maxLength={400} aria-label={s('How it is')} value={kept.own} onChange={(e) => set({ own: e.target.value, of: versions })} onBlur={() => setWriting(false)} className={`${inputClass} !h-auto py-2`} />
                {old && <p className="mt-1 text-[13px] text-[var(--danger)]">{s('You wrote this before the last version came. Read it again.')}</p>}
                <p className="mt-1.5 text-[13px] text-[var(--text-dim)]">{s('With what is known, it would say: {{text}}', { text: rule })} <button type="button" className={link} onMouseDown={(e) => e.preventDefault()} onClick={() => { setWriting(false); set({ own: '', of: '' }) }}>{s('Use that')}</button></p>
              </> : <p className="text-[14px]">{rule} <button type="button" className={link} onClick={() => { setWriting(true); set({ own: '', of: versions }) }}>{s('Write it yourself')}</button></p>}
              <Fold label={s('Why it says this')}><ul className="grid gap-1 text-[13px] text-[var(--text-dim)]">{how.because.map((x) => <li key={x.is}>{reasonText(x, tr, lang)}</li>)}</ul></Fold>
            </Part>
            {photos.list.length > 0 && <Part title={s('Photos of the site')}><ClientPhotos photos={photos} chosen={kept.photos} onChange={(l) => set({ photos: l })} /></Part>}
            {(seen.length > 0 || quiet.length > 0) && <Part title={s('What they would notice')}>
              <ul>{chosen.map(row)}</ul>
              {more.length > 0 && (others ? <><p className="mt-2 text-[12.5px] text-[var(--text-dim)]">{s('Three at the most. Take one off to put another.')}</p><ul className="max-h-[260px] overflow-y-auto">{more.slice(0, 40).map(row)}</ul></> : <button type="button" className={link} onClick={() => setOthers(true)}>{s('Choose others')}</button>)}
              {quiet.length > 0 && <div className="mt-2 text-[13px] text-[var(--text-dim)]"><p>{s('The page does not say it: only you see it here.')}</p><ul className="mt-1 grid gap-1 list-disc pl-4">{quiet.map((x) => <li key={x}>{x}</li>)}</ul></div>}
            </Part>}
            <Part title={s('What you need from them')}>
              {!project.client && <p className="text-[13px] text-[var(--text-dim)]">{s('This project has no client written yet. What you give to them would be here.')}</p>}
              <ul>{given.map((e) => <li key={e.key}><label className="flex items-start gap-2.5 min-h-[44px] sm:min-h-0 py-1.5 cursor-pointer text-[13.5px]"><input type="checkbox" checked={!kept.off.includes(e.key)} onChange={(x) => set({ off: x.target.checked ? kept.off.filter((k) => k !== e.key) : [...kept.off, e.key] })} className="mt-0.5 w-4 h-4 shrink-0 accent-[var(--accent)]" /><span className="min-w-0 [overflow-wrap:anywhere]">{e.title}</span></label></li>)}
                {kept.asks.map((a, k) => <Line key={`${k}|${a.text}`} text={a.due ? `${a.text} · ${day(a.due, lang)}` : a.text} onOff={() => set({ asks: kept.asks.filter((_, n) => n !== k) })} />)}</ul>
              <AddAsk key={kept.asks.length} box={`${box}|ask`} label={s('What you need from them')} hint={s('Choose the colour of the façade')} by={s('Before')} onAdd={(a) => set({ asks: [...kept.asks, a] })} />
            </Part>
            <Part title={s('What comes next')}>
              {ends && <label className="flex items-start gap-2.5 min-h-[44px] sm:min-h-0 py-1.5 cursor-pointer text-[13px]"><input type="checkbox" checked={kept.goal} onChange={(e) => set({ goal: e.target.checked })} className="mt-0.5 w-4 h-4 shrink-0 accent-[var(--accent)]" /><span className="min-w-0">{s('Say the day it ends: {{day}}', { day: day(ends, lang) })}</span></label>}
              <ul>{kept.next.map((a, k) => <Line key={`${k}|${a.text}`} text={a.due ? `${day(a.due, lang)}: ${a.text}` : a.text} onOff={() => set({ next: kept.next.filter((_, n) => n !== k) })} />)}</ul>
              <AddAsk key={kept.next.length} box={`${box}|next`} label={s('What comes next')} hint={s('The windows go in')} by={s('Day')} onAdd={(a) => set({ next: [...kept.next, a] })} />
            </Part>
            {choices.length > 0 && <Part title={s('What has been decided')}>
              <p className="text-[13px] text-[var(--text-dim)]">{s('Only what you tick goes in the page.')}</p>
              <ul className="max-h-[260px] overflow-y-auto">{choices.map((x) => <li key={x.key}><label className="flex items-start gap-2.5 min-h-[44px] sm:min-h-0 py-1.5 cursor-pointer text-[13px]"><input type="checkbox" checked={kept.solved.includes(x.key)} onChange={(e) => set({ solved: e.target.checked ? [...kept.solved, x.key] : kept.solved.filter((k) => k !== x.key) })} className="mt-0.5 w-4 h-4 shrink-0 accent-[var(--accent)]" /><span className="min-w-0 [overflow-wrap:anywhere]">{x.text}</span></label></li>)}</ul>
            </Part>}
            {solved.length > 0 && <Part title={s('What has been solved')}>
              <p className="text-[13px] text-[var(--text-dim)]">{s('Only what you tick goes in the page.')}</p>
              <ul className="max-h-[260px] overflow-y-auto">{solved.map((x) => <li key={x.key}><label className="flex items-start gap-2.5 min-h-[44px] sm:min-h-0 py-1.5 cursor-pointer text-[13px]"><input type="checkbox" checked={kept.solved.includes(x.key)} onChange={(e) => set({ solved: e.target.checked ? [...kept.solved, x.key] : kept.solved.filter((k) => k !== x.key) })} className="mt-0.5 w-4 h-4 shrink-0 accent-[var(--accent)]" /><span className="min-w-0 [overflow-wrap:anywhere]">{x.title}</span></label></li>)}</ul>
            </Part>}
            <Part title={s('What the change costs')}>
              {priced ? <label className="flex items-center gap-3 py-[11px] sm:py-1 cursor-pointer"><Toggle checked={kept.cost} onChange={(v) => set({ cost: v })} label={s('Put the estimate in it')} /><span aria-hidden className="text-[13.5px]">{s('Put the estimate in it')}</span></label> : <p className="text-[13px] text-[var(--text-dim)]">{s('It needs the prices of the project: they are written in the page of a version.')}</p>}
            </Part>
          </div>
        </div>)}
    </div>
  )
}

const Part = ({ title, children }: { title: string; children: ReactNode }) => <section><h2 className="mb-1.5 text-[14px] font-semibold">{title}</h2>{children}</section>

/** What was written by hand, with its way out. */
function Line({ text, onOff }: { text: string; onOff: () => void }) {
  const { s } = useS()
  return <li className="flex items-start gap-1 py-1 text-[13px]"><span className="flex-1 min-w-0 [overflow-wrap:anywhere]">{text}</span><button type="button" aria-label={s('Take off “{{text}}”', { text })} onClick={onOff} className={`w-11 h-11 -my-2.5 sm:w-7 sm:h-7 sm:my-0 shrink-0 grid place-items-center rounded-[6px] text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] ${ring}`}><X aria-hidden size={15} /></button></li>
}

/** One line more, with its day if it has one. */
function AddAsk({ box, label, hint, by, onAdd }: { box: string; label: string; hint: string; /** What its day means. */ by: string; onAdd: (a: Ask) => void }) {
  const { s } = useS(), [text, setText] = useState(() => draft<string>(box) ?? ''), [due, setDue] = useState('')
  return (
    <form className="mt-1 grid gap-2" onSubmit={(e) => { e.preventDefault(); const t = text.trim(); if (!t) return; keepDraft(box, null); onAdd({ text: t, due }) }}>
      <input value={text} maxLength={300} aria-label={label} placeholder={hint} onChange={(e) => { setText(e.target.value); keepDraft(box, e.target.value) }} className={inputClass} />
      {text.trim() && <div className="flex items-end gap-2"><label className="flex-1 min-w-0 text-[12.5px] text-[var(--text-dim)]">{by}<input type="date" value={due} onChange={(e) => setDue(e.target.value)} className={`${inputClass} mt-1`} /></label><Quiet type="submit" className={tap}>{s('Add')}</Quiet></div>}
    </form>
  )
}
