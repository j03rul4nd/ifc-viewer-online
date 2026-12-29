// A thing of the work that somebody could do alone: what is missing for that,
// what the project already knows of it, how it stands, and what came back. In
// its sheet (sections/all-work/Sheet), closed until it is asked for.

import { ChevronRight } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { evidenceOf } from '../../../lib/evidence/store'
import { attachedTo } from '../../../lib/evidence/spots'
import { run } from '../../../lib/workspace/acts/run'
import { official } from '../../../lib/workspace/projects/lines'
import { holdOf, missing, NOTHING_OUT, proposals, standOf, STANDS, type Know, type Part, type Proposal, type Source, type Stand } from '../../../lib/workspace/work/given'
import { isOpen, issueIn, workIn, type Entry } from '../../../lib/workspace/work/work-all'
import { useAccess } from '../roles'
import { TextField } from '../kit/Fields'
import { Tick } from '../kit/Bits'
import type { All } from '../sections/all-work/data'
import Body from '../sections/all-work/Body'
import { useRuleTitle } from '../sections/round/plain-rule'
import { inputClass, Primary, Quiet } from '../ui'
import { deskOf, worldOf } from './desk'
import { whichDay } from './line'
import { useY, type Yt } from './strings'

export const partText = (y: Yt, p: Part): string => (p === 'now' ? y('What there is now') : p === 'should' ? y('What it should be') : p === 'known' ? y('How it will be known that it is done') : p === 'out' ? y('What is not included') : p === 'about' ? y('What it is about') : y('Its day'))
export const standText = (y: Yt, s: Stand): string => (s === 'ready' ? y('Ready to be given') : s === 'answer' ? y('Needs an answer') : s === 'person' ? y('Needs a person') : y('Will not be done'))
const from = (y: Yt, s: Source): string => (s === 'text' ? y('its description') : s === 'list' ? y('its list') : s === 'rule' ? y('the check that found it') : s === 'pieces' ? y('its pieces') : s === 'version' ? y('the last version') : s === 'link' ? y('what it is linked to') : s === 'paper' ? y('its papers') : y('the day the project ends'))
const whoText = (y: Yt, h: { by: string; agent?: string }): string => (h.agent ? y('{{agent}}, for {{who}}', { agent: h.agent, who: h.by }) : h.by)
/** The state in a few words: what is seen without opening it. */
export function shortly(y: Yt, e: Entry): string {
  const h = holdOf(e.given), s = standOf(e), n = missing(e).length
  if (h && isOpen(e)) return h.handed ? y('handed in, to be looked at') : y('{{who}} has it', { who: whoText(y, h) })
  return s === 'ready' ? y('ready to be given') : s === 'answer' ? y('needs an answer') : s === 'person' ? y('needs a person') : s === 'no' ? y('will not be done') : n ? y('{{n}} left to say', { n }) : y('all is said')
}
const lines = (s: string): string[] => s.split('\n').map((x) => x.replace(/^\s*[-*•]\s*/, '').trim()).filter(Boolean)
const box = 'block w-full rounded-[8px] border border-[var(--border-control)] bg-[var(--surface)] px-2.5 py-1.5 text-[13px] leading-[20px] resize-none [field-sizing:content] min-h-[44px] sm:min-h-[34px] focus:outline focus:outline-2 focus:outline-[var(--accent)] placeholder:text-[var(--hint,var(--text-faint))]'

/** What the project already has of it. Read when it is opened. */
function useKnow(e: Entry, all: All, open: boolean): Know {
  const i = issueIn(e), w = workIn(e), rule = useRuleTitle(), project = all.projects.find((p) => p.id === e.projectId), [papers, setPapers] = useState<Know['papers']>([])
  useEffect(() => { if (!open || !project) return; let live = true; void evidenceOf(project.id).then((x) => { if (live) setPapers(attachedTo([...x.papers], i ? 'issue' : 'task', i?.guid ?? w?.created ?? '').map((p) => ({ id: p.id, name: p.name }))) }).catch(() => undefined); return () => { live = false } }, [open, project, i?.guid, w?.created])
  return useMemo(() => {
    const l = project ? official(project) : [], last = l[l.length - 1], found = i?.origin && { id: i.origin.deliveryId, label: i.origin.label }
    return { text: i ? i.description : w?.body ?? '', list: w?.checklist.map((c) => c.text), links: w?.links, papers, ...(i?.origin ? { rule: rule(i.origin.rule) } : {}), ...(i?.elements.length ? { pieces: i.elements.length } : {}), ...(found ? { version: found } : last ? { version: { id: last.id, label: last.label } } : {}), goal: all.extras.goal.get(e.projectId) }
  }, [i, w, papers, project, rule, all.extras, e.projectId])
}

export default function Given({ e, all, asked: first = false }: { e: Entry; all: All; /** Somebody asked for it just now. */ asked?: boolean }) {
  const y = useY(), h = holdOf(e.given), handed = isOpen(e) ? h?.handed ?? null : null, [asked, setOpen] = useState(first), open = asked || !!handed || (!!h?.back && isOpen(e))
  return <section className="mt-3" data-testid="given">
    <button type="button" aria-expanded={open} onClick={() => setOpen(!asked)} className="w-full min-h-[44px] sm:min-h-[28px] flex items-center gap-1.5 text-left text-[13px] text-[var(--text-dim)] hover:text-[var(--text)] rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]"><ChevronRight aria-hidden size={14} className={`shrink-0 ${open ? 'rotate-90' : ''}`} /><span className="min-w-0 [overflow-wrap:anywhere]">{y('To give it to somebody')} · {shortly(y, e)}</span></button>
    {open && <Inside e={e} all={all} />}
  </section>
}
function Inside({ e, all }: { e: Entry; all: All }) {
  const y = useY(), { can } = useAccess(), know = useKnow(e, all, true), g = e.given, miss = missing(e), h = isOpen(e) ? holdOf(g) : null, may = can('issue.edit'), edits = may && !h // While somebody does it, what was asked stays as it was.
  // One of its list was taken: the others are still offered.
  const [first] = useState(() => new Set(miss)), offer = proposals(g ? { due: e.due, given: { ...g, known: first.has('known') ? [] : g.known, about: first.has('about') ? [] : g.about } } : e, know)
  /** The same acts as the search and as an agent. */
  const act = async (name: string, input: Record<string, unknown>, said: string): Promise<boolean> => {
    const now = all.now.current ?? all, did = await run(name, { thing: e.key, ...input }, deskOf(now, can), worldOf(now))
    if (did.ok) { all.say(y('“{{name}}”: {{what}}', { name: e.title, what: said }), did.undo); return true }
    if (did.why === 'already') return true
    all.say(did.why === 'taken' ? y('Somebody took it a moment ago.') : did.why === 'missing' ? y('To be ready it needs: {{parts}}.', { parts: (did.could ?? []).map((p) => partText(y, p as Part)).join(' · ') }) : did.why === 'needs' && did.field === 'me' ? y('To write in a conversation, first say who you are.') : did.why === 'may' ? y('You can look at this, but not change it.') : y('It was not saved: this browser has no room left. Nothing changed.'), null, true)
    return false
  }
  const say = (x: Record<string, unknown>): Promise<boolean> => act('describe', x, y('it is written'))
  const texts: Record<'now' | 'should' | 'known' | 'about' | 'out', string> = { now: g?.now ?? '', should: g?.should ?? '', known: (g?.known ?? []).join('\n'), about: (g?.about ?? []).map((a) => a.label).join('\n'), out: g?.out === NOTHING_OUT ? '' : g?.out ?? '' }
  const use = (p: Proposal): { label: string; had: boolean; run: () => void } => {
    const text = p.part === 'about' ? (p.from === 'pieces' ? y('Pieces: {{n}}', { n: p.about.label }) : p.about.label) : 'rule' in p ? y('The check “{{rule}}” finds nothing', { rule: p.rule }) : p.part === 'until' ? whichDay(p.text) : p.text
    return { label: y('Use “{{text}}”, from {{where}}', { text: text.length > 90 ? `${text.slice(0, 88)}…` : text, where: from(y, p.from) }), had: (p.part === 'known' ? g?.known ?? [] : p.part === 'about' ? (g?.about ?? []).map((a) => a.label) : []).includes(text), run: () => { if (p.part === 'until') void act('set_day', { things: [e.key], thing: undefined, day: p.text }, y('for {{day}}', { day: whichDay(p.text) })); else if (p.part === 'now') void say({ now: text }); else void say({ [p.part]: [...(p.part === 'known' ? g?.known ?? [] : (g?.about ?? []).map((a) => a.label)), text] }) } }
  }
  const proposed = (part: Part): JSX.Element | null => { const l = edits ? offer.filter((p) => p.part === part).map(use).filter((x) => !x.had) : []; return l.length ? <div className="mt-1.5 flex flex-col items-start gap-1">{l.slice(0, 4).map((x) => <button key={x.label} type="button" onClick={x.run} className="min-h-[44px] sm:min-h-[28px] text-left text-[13px] text-[var(--accent-text)] hover:underline underline-offset-2 rounded-[6px] [overflow-wrap:anywhere] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]">{x.label}</button>)}</div> : null }
  const part = (p: 'now' | 'should' | 'known' | 'about', hint?: string): JSX.Element => <div key={p}><p className="mb-1 text-[13px]">{partText(y, p)}{miss.includes(p) && <span className="text-[var(--text-faint)]"> · {y('not said')}</span>}</p>
    {edits ? <Body hint="" key={`${p}${e.key}`} id={`given-${p}:${e.key}`} label={partText(y, p)} text={texts[p]} onSave={(v) => say({ [p]: p === 'known' || p === 'about' ? lines(v) : v })} className={box} /> : <p className="whitespace-pre-wrap text-[13px] text-[var(--text-dim)]">{texts[p] || '—'}</p>}
    {hint && miss.includes(p) && edits && <p className="mt-1 text-[12px] text-[var(--text-dim)]">{hint}</p>}{proposed(p)}</div>
  return <div className="mt-1 mb-2 space-y-4">
    {h && <Turns e={e} act={act} may={may} />}
    {part('now')}{part('should')}{part('known', y('One thing per line, that can be checked.'))}
    <div><p className="mb-1 text-[13px]">{partText(y, 'out')}{miss.includes('out') && <span className="text-[var(--text-faint)]"> · {y('not said')}</span>}</p>
      {g?.out !== NOTHING_OUT && (edits ? <Body hint="" key={`out${e.key}`} id={`given-out:${e.key}`} label={partText(y, 'out')} text={texts.out} onSave={(v) => say({ out: v })} className={box} /> : <p className="whitespace-pre-wrap text-[13px] text-[var(--text-dim)]">{texts.out || '—'}</p>)}
      {h && g?.out === NOTHING_OUT && <p className="text-[13px] text-[var(--text-dim)]">{y('Nothing is left out')}</p>}
      {edits && !texts.out && <Tick checked={g?.out === NOTHING_OUT} onChange={(on) => void say({ out: on ? NOTHING_OUT : '' })}>{y('Nothing is left out')}</Tick>}</div>
    {part('about', y('Versions, pieces, papers or rules, one per line.'))}
    {miss.includes('until') && <div><p className="text-[13px]">{partText(y, 'until')}<span className="text-[var(--text-faint)]"> · {y('not said')}</span></p>{proposed('until')}</div>}
    {edits && <Stands key={`${e.key}${g?.sort?.as ?? ''}`} e={e} miss={miss} act={act} me={all.me} people={all.people.map((p) => p.name)} />}
  </div>
}

type Do = (name: string, input: Record<string, unknown>, said: string) => Promise<boolean>
/** Who has it, what came back, and the two answers of a person. */
function Turns({ e, act, may }: { e: Entry; act: Do; may: boolean }) {
  const y = useY(), h = holdOf(e.given)!, t = h.handed, [back, setBack] = useState<string | null>(null), day = (at: string): string => whichDay(at.slice(0, 10))
  return <div className="space-y-3 text-[13px]" data-testid="turns">
    <p>{y('{{who}} has it since {{day}}. Nobody else takes it.', { who: whoText(y, h), day: day(h.since) })}</p>
    {h.back && <p className="[overflow-wrap:anywhere]">{y('Sent back by {{who}}: “{{why}}”', { who: h.back.by, why: h.back.why })}</p>}
    {t && <>
      <div><p className="font-medium">{y('What was done')}</p><p className="mt-1 whitespace-pre-wrap [overflow-wrap:anywhere]">{t.did}</p></div>
      <ul className="m-0 p-0 list-none space-y-2">{t.points?.map((p) => <li key={p.text} className="[overflow-wrap:anywhere]"><span>{p.text}</span><span className="block text-[12px] text-[var(--text-dim)]"><span className={p.ok ? 'text-[var(--ok-text,var(--ok))]' : 'text-[var(--warn-text,var(--warn))]'}>{p.ok ? y('checked') : y('could not be checked')}</span> · {p.proof}</span></li>)}</ul>
      {!!t.not?.length && <p className="text-[var(--text-dim)] [overflow-wrap:anywhere]">{y('Not looked at: {{what}}', { what: t.not.join(' · ') })}</p>}
      {may && (back === null ? <div className="flex flex-wrap gap-2"><Primary onClick={() => void act('finish', { things: [e.key], thing: undefined }, y('accepted and done'))}>{y('Accept it')}</Primary><Quiet onClick={() => setBack('')}>{y('Send it back')}</Quiet></div>
        : <form className="space-y-2" onSubmit={(x) => { x.preventDefault(); if (back.trim()) void act('send_back', { why: back }, y('sent back')).then((ok) => { if (ok) setBack(null) }) }}><TextField label={y('What is missing, in one line')} value={back} onChange={setBack} autoFocus maxLength={300} /><Quiet type="submit" disabled={!back.trim()}>{y('Send it back')}</Quiet></form>)}
    </>}
    {may && !t && <Quiet onClick={() => void act('leave', {}, y('it is free again'))}>{y('Leave it free')}</Quiet>}
  </div>
}
/** What a thing that came in waits for. Each one with what it needs to be true. */
function Stands({ e, miss, act, me, people }: { e: Entry; miss: Part[]; act: Do; me: string; people: string[] }) {
  const y = useY(), s = e.given?.sort, now = standOf(e), [as, setAs] = useState<Stand | ''>(now ?? ''), [why, setWhy] = useState(s?.why ?? ''), [ask, setAsk] = useState((s?.ask ?? []).join('\n')), [to, setTo] = useState(s?.to ?? '')
  const same = as === (now ?? '') && why === (s?.why ?? '') && ask === (s?.ask ?? []).join('\n') && to === (s?.to ?? ''), full = as === 'ready' ? !miss.length : as === 'answer' ? !!lines(ask).length : as ? !!why.trim() : false
  const go = (): void => { if (as) void act('sort', { as, ...(as === 'answer' ? { ask: lines(ask), ...(to ? { to } : {}) } : as === 'ready' ? {} : { why }) }, standText(y, as)) }
  return <div className="space-y-2">
    <label className="block"><span className="block mb-1 text-[13px]">{y('How it stands')}</span><select value={as} onChange={(x) => setAs(x.target.value as Stand | '')} className={inputClass}><option value="" disabled>{y('Not said yet')}</option>{STANDS.map((x) => <option key={x} value={x}>{standText(y, x)}</option>)}</select></label>
    {as === 'ready' && miss.length > 0 && <p className="text-[13px] text-[var(--text-dim)]">{y('To be ready it needs: {{parts}}.', { parts: miss.map((p) => partText(y, p)).join(' · ') })}</p>}
    {as === 'answer' && <><label className="block"><span className="block mb-1 text-[13px]">{y('The questions, one per line')}</span><textarea value={ask} onChange={(x) => setAsk(x.target.value)} rows={2} maxLength={2000} className={box} /></label>
      <label className="block"><span className="block mb-1 text-[13px]">{y('Who has to answer')}</span><select value={to} onChange={(x) => setTo(x.target.value)} className={inputClass}><option value="">—</option>{[...new Set([...people, ...(to ? [to] : [])])].map((p) => <option key={p}>{p}</option>)}</select></label></>}
    {as === 'person' && <TextField label={y('Why it needs a person')} hint={y('A decision, a visit, something that only a person can open.')} value={why} onChange={setWhy} maxLength={300} />}
    {as === 'no' && <TextField label={y('Why it will not be done')} hint={y('It is closed, with this written. It can be opened again.')} value={why} onChange={setWhy} maxLength={300} />}
    <div className="flex flex-wrap gap-2">{as && !same && <Quiet onClick={go} disabled={!full}>{y('Say it')}</Quiet>}{now === 'ready' && same && isOpen(e) && <Quiet onClick={() => void act('take', {}, y('{{who}} has it', { who: me }))}>{y('I take it')}</Quiet>}</div>
  </div>
}
