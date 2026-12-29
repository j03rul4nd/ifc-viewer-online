// What is known of the paper that is open, beside it: what it says and where it
// says it, what it is on, which version counts, its labels and what is said of it.

import { Suspense, useEffect, useState } from 'react'
import { MapPin, Pencil, TriangleAlert } from 'lucide-react'
import { fmtBytes } from '../../../lib/workspace/cde/model'
import { newestOf, olderSaid } from '../../../lib/evidence/spots'
import type { Proof } from '../../../lib/evidence/types'
import type { Datum } from '../../../lib/workspace/papers/items'
import type { Found } from '../../../lib/workspace/papers/note'
import { sayLabel, sayMessage, sayPaper, type NoteSaid, type Tint } from '../../../lib/workspace/papers/order'
import { nameOf, useTogether } from '../../../lib/workspace/live/together'
import { loadPerson } from '../../../lib/workspace/projects/gate'
import type { Project } from '../../../lib/workspace/projects/model'
import type { Message } from '../../../lib/workspace/threads/model'
import Places from '../attach/Places'
import { CameBack } from '../together/TookBack'
import SameAsk from '../attach/SameAsk'
import { page } from '../page'
import { folderOf } from '../attach/find'
import { longDay, shortDay } from '../dates'
import { wsLocale } from '../i18n'
import { DayField, TextField } from '../kit/Fields'
import { Pop } from '../Pop'
import { Threads } from '../Threads'
import { Fold, Primary, Quiet } from '../ui'
import type { Acts } from './acts'
import { sizeText } from './Face'
import { LabelMark, LabelPick } from './Marks'
import type { Model, Paper } from './model'
import { useY } from './strings'
import { draft, keepDraft } from '../../../lib/workspace/keep/draft'
import Named from './Named'
import { kindOfPaper, money } from './words'
import { paperThing } from '../../../lib/workspace/theirs/fields'
import { isRoundOn } from '../../../lib/workspace/round/flag'
import { page } from '../page'

const PickPaper = page(() => import('../attach/PickPaper'))

const OwnBlock = page(() => import('../theirs/OwnBlock'))
const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]', link = `text-left text-[var(--accent-text)] hover:underline underline-offset-2 rounded-[6px] [overflow-wrap:anywhere] min-h-[44px] sm:min-h-[28px] ${ring}`
const num = (s: string): number | null => { const t = s.trim().replace(/\s/g, ''), a = /[.,]\d{1,2}$/.exec(t), n = Number(a ? `${t.slice(0, a.index).replace(/[.,]/g, '')}.${t.slice(a.index + 1)}` : t.replace(/[.,](?=\d{3}(\D|$))/g, '')); return t && Number.isFinite(n) ? n : null }

/** What each box said when it was opened, and what it says now. */
type Boxes = Record<'supplier' | 'number' | 'day' | 'total' | 'bare' | 'cur', string>
interface Half { was: Boxes; now: Boxes }
const halfKey = (project: string, id: string): string => `note|${project}|${id}`
const same = (a: Boxes, b: Boxes): boolean => (Object.keys(a) as Array<keyof Boxes>).every((k) => a[k].trim() === b[k].trim())

export function Write({ x, half, onSay, onEnd }: { x: Paper; half: string; onSay: (set: Partial<NoteSaid>) => Promise<boolean>; onEnd: () => void }) {
  // What it said when it was opened stays: another tab may write another box meanwhile, and what is compared with that would erase it.
  const y = useY(), d = x.i.data, [{ was, now }, setAll] = useState<Half>(() => { const plain = (n?: number): string => (n === undefined ? '' : new Intl.NumberFormat(wsLocale(), { useGrouping: false, minimumFractionDigits: 2 }).format(n)), w: Boxes = { supplier: d.supplier?.v ?? '', number: d.number?.v ?? '', day: d.day?.v ?? '', total: plain(d.total?.v), bare: plain(d.net?.v), cur: d.money || 'EUR' }; const h = draft<Half>(half); return { was: { ...w, ...h?.was }, now: { ...w, ...h?.now } } })
  const put = (k: keyof Boxes, v: string): void => { const next = { was, now: { ...now, [k]: v } }; keepDraft(half, same(was, next.now) ? null : next); setAll(next) }, { supplier, number, day, total, bare, cur } = now, end = (): void => { keepDraft(half, null); onEnd() }
  const keep = (): void => {
    const set: Partial<NoteSaid> = {}, other = (k: keyof Boxes): boolean => now[k].trim() !== was[k].trim()
    // Only what was changed is said: the rest goes on being what the paper says, or what somebody else wrote.
    if (other('supplier')) set.supplier = supplier.trim(); if (other('number')) set.number = number.trim(); if (other('day')) set.day = day
    if (other('total')) set.total = total.trim() ? num(total) : null; if (other('bare')) set.net = bare.trim() ? num(bare) : null
    if ((total.trim() || bare.trim()) && (other('cur') || ((other('total') || other('bare')) && cur !== d.money))) set.money = cur
    if (!Object.keys(set).length) { end(); return } void onSay(set).then((ok) => { if (ok) end() })
  }
  return (
    <form className="space-y-3" data-testid="note-write" onSubmit={(e) => { e.preventDefault(); if ([total, bare].every((v) => !v.trim() || num(v) !== null)) keep() }}>
      <TextField label={y('Supplier')} value={supplier} onChange={(v) => put('supplier', v)} autoFocus maxLength={120} /><TextField label={y('Number')} value={number} onChange={(v) => put('number', v)} maxLength={60} /><DayField label={y('Date')} value={day} onChange={(v) => put('day', v)} />
      <div className="flex gap-2"><TextField label={y('Total, with its taxes')} value={total} onChange={(v) => put('total', v)} inputMode="decimal" check={(v) => (v.trim() && num(v) === null ? y('Write only the number, like 1250.50') : '')} /><TextField label={y('Currency')} value={cur} onChange={(v) => put('cur', v.toUpperCase().slice(0, 4))} className="w-[84px]" /></div>
      <TextField label={y('Amount without taxes')} value={bare} onChange={(v) => put('bare', v)} inputMode="decimal" check={(v) => (v.trim() && num(v) === null ? y('Write only the number, like 1250.50') : '')} />
      <div className="flex gap-2"><Primary type="submit">{y('Keep it')}</Primary><Quiet onClick={end}>{y('Cancel')}</Quiet></div>
    </form>)
}

interface Props { project: Project; m: Model; x: Paper; acts: Acts; onFrom: (f: Found<unknown>) => void; onOpen: (id: string) => void; onAttach: () => void; onNewLabel: (ids: string[], name: string, tint: Tint) => void }
export default function Side({ project, m, x, acts, onFrom, onOpen, onAttach, onNewLabel }: Props) {
  const y = useY(), { p, i, k, at, newest } = x, d = i.data, half = halfKey(project.id, p.id), [writing, setWriting] = useState(() => draft(half) !== null), scan = k?.note?.is === 'scan', isNote = k?.note?.is === 'note', any = !!(d.supplier || d.number || d.day || d.total || d.net), me = loadPerson(), { on: together, people, me: mine } = useTogether(), older = olderSaid(p), before = older ? m.by.get(older) : undefined, talk = m.order.talk(p.id)
  const [picking, setPicking] = useState(false), [after, setAfter] = useState<{ p: string; old: Proof } | null>(null)
  // What was left half written is here again, open.
  useEffect(() => setWriting(draft(half) !== null), [half])
  const say = (set: Partial<NoteSaid>): Promise<boolean> => acts.tell(sayPaper([p.id], set), y('What {{name}} says is changed.', { name: i.name }))
  const row = (name: string, v: Datum<string | number> | undefined, text: string): React.ReactNode => (
    <div className="flex items-baseline gap-2 py-[5px]"><dt className="w-[78px] shrink-0 text-[12px] text-[var(--text-dim)]">{name}</dt>
      <dd className="m-0 min-w-0 flex-1 [overflow-wrap:anywhere]">{!v ? <span className="text-[var(--text-faint)]">{y('Not found')}</span> : v.from ? <button type="button" data-testid="where-from" onClick={() => onFrom(v.from!)} title={y('See where the paper says it')} className={`${link} !text-[var(--text)] inline-flex items-start gap-1.5`}><span>{text}</span><MapPin aria-hidden size={13} className="mt-[3px] shrink-0 text-[var(--accent-text)]" /></button> : text}
        {v?.doubt && <span className="flex items-start gap-1 text-[12px] text-[var(--warn)]"><TriangleAlert aria-hidden size={13} className="mt-[2px] shrink-0" />{y('It can be read in two ways: look at it.')} <button type="button" onClick={() => void say(name === y('Date') ? { day: String(v.v) } : name === y('Without taxes') ? { net: Number(v.v), money: d.money } : { total: Number(v.v), money: d.money })} className={`${link} !text-[12px]`}>{y('It is right')}</button></span>}
        {v?.by === 'person' && <span className="block text-[12px] text-[var(--text-dim)]">{v.from ? y('Written by a person. The paper says: {{text}}', { text: typeof v.from.v === 'number' ? money(v.from.v, (k?.note?.total ?? k?.note?.net)?.money ?? '') : /^\d{4}-\d\d-\d\d$/.test(String(v.from.v)) ? shortDay(String(v.from.v)) : String(v.from.v) }) : y('Written by a person')}</span>}</dd></div>)
  const head = (t: string): React.ReactNode => <h3 className="mb-1 text-[12px] font-medium text-[var(--text-dim)]">{t}</h3>
  return (
    <div className="space-y-5 p-4 text-[13px]" data-testid="paper-side">
      <section>
        <div className="flex items-center justify-between">{head(d.kind ? kindOfPaper(y, d.kind) : y('Its data'))}{(any || !scan) && !writing && <button type="button" onClick={() => setWriting(true)} aria-label={y('Write its data')} title={y('Write its data')} className={`grid h-[44px] w-[44px] sm:h-[28px] sm:w-[28px] place-items-center rounded-[6px] text-[var(--text-dim)] hover:text-[var(--text)] ${ring}`}><Pencil aria-hidden size={14} /></button>}</div>
        {writing ? <Write key={p.id} x={x} half={half} onSay={say} onEnd={() => setWriting(false)} /> : any || isNote ? <dl className="m-0">{row(y('Supplier'), d.supplier, d.supplier?.v ?? '')}{row(y('Number'), d.number, d.number?.v ?? '')}{row(y('Date'), d.day, d.day ? longDay(d.day.v) : '')}{(d.total || !d.net) && row(y('Total'), d.total, d.total ? money(d.total.v, d.money) : '')}{d.net && row(y('Without taxes'), d.net, money(d.net.v, d.money))}</dl>
          : scan ? <div><p>{y('This is a picture: write it.')}</p><p className="mt-0.5 text-[12px] text-[var(--text-dim)]">{y('It has no letters inside, so nothing is proposed.')}</p><div className="mt-2"><Quiet onClick={() => setWriting(true)}>{y('Write its data')}</Quiet></div></div>
            : <p className="text-[var(--text-dim)]">{k?.face.why ? y('It could not be opened, so nothing is read from it. You can write it.') : k ? y('It was not recognised as a delivery note or an invoice, so nothing is read from it. You can write it.') : y('It is being read…')}</p>}
        {!writing && <Named m={m} x={x} onOpen={onOpen} link={link} />}
      </section>
      <section>{head(y('Labels'))}<div className="flex flex-wrap items-center gap-1.5">{m.order.labels.filter((l) => i.labels.includes(l.id)).map((l) => <LabelMark key={l.id} l={l} y={y} onOff={() => void acts.tell(sayLabel([p.id], l.id, false), y('{{name}} has not the label {{label}} any more.', { name: i.name, label: l.name }))} />)}
        <Pop label={y('Labels')} width={280} button={({ toggle, ref, open }) => <button ref={ref} type="button" aria-expanded={open} onClick={toggle} className={link}>{y('Put a label')}</button>}>{() => <LabelPick labels={m.order.labels} on={new Set(i.labels)} onSay={(id, on) => void acts.tell(sayLabel([p.id], id, on), on ? y('{{name}} has a new label.', { name: i.name }) : y('{{name}} has one label less.', { name: i.name }))} onNew={(name, tint) => onNewLabel([p.id], name, tint)} />}</Pop></div></section>
      {isRoundOn() && <Suspense fallback={null}><OwnBlock on="document" projectId={project.id} thing={paperThing(p.id)} name={i.name} people={together ? people.map((q) => nameOf(q.id, people)).filter(Boolean) : me ? [me] : []} /></Suspense>}
      <section>{head(y('What it is attached to'))}{at.length ? <Places project={project} at={at} /> : <p className="text-[var(--text-dim)]">{y('Nothing yet.')}</p>}<button type="button" onClick={onAttach} className={link}>{y('Attach it to something')}</button></section>
      <section>{head(y('Versions'))}
        {newest ? <p><span className="font-medium">{y('This one is not the valid one.')}</span> <button type="button" onClick={() => onOpen(newest.id)} className={link}>{y('Open the newest: {{name}}', { name: m.by.get(newest.id)?.i.name ?? newest.name })}</button></p> : <p>{before ? y('This is the valid one.') : y('Nobody has said that there is another one.')}</p>}
        {before && <p><button type="button" onClick={() => onOpen(before.p.id)} className={link}>{y('The one before: {{name}}', { name: before.i.name })}</button></p>}
        <CameBack id={p.id} className="mt-1.5" />
        {after?.p === p.id ? <SameAsk key={after.old.id} picked={after.old} projectId={project.id} every={m.papers} p={p} act={(w) => { setAfter(null); acts.act(w) }} className="mt-1.5" /> : <SameAsk projectId={project.id} every={m.papers} p={p} act={(w) => acts.act(w)} className="mt-1.5" />}
        {!older && p.kind === 'document' && m.papers.length > 1 && <button type="button" onClick={() => setPicking(true)} className={link}>{y('It is a newer version of…')}</button>}
        {picking && <Suspense fallback={null}><PickPaper title={y('Which one does it take the place of?')} papers={m.papers.filter((q) => q.kind === 'document' && olderSaid(q) !== p.id && newestOf(m.papers, p.id)?.id !== q.id)} here={[p]} onPick={(q) => { setPicking(false); setAfter({ p: p.id, old: q }) }} onClose={() => setPicking(false)} /></Suspense>}</section>
      {(me || talk.length > 0) && <Fold open={talk.length > 0} testid="paper-talk" label={talk.length ? y('What is said of it: {{n}}', { n: talk.length }) : y('Say something about it')}>
        <Threads messages={talk} me={me} people={together ? people.filter((q) => q.id !== mine).map((q) => nameOf(q.id, people)).filter(Boolean) : []} draftOf={`paper|${project.id}|${p.id}`} onChange={async (l: Message[]) => { const had = new Set(talk.map((t) => t.id)); let ok = true; for (const q of l) if (!had.has(q.id)) ok = (await import('../../../lib/evidence/rows').then((r) => r.tellRows(project.id, me, 'person', sayMessage(p.id, q)))) !== null && ok; return ok }} /></Fold>}
      <section>{head(y('The file'))}<p className="[overflow-wrap:anywhere]">{[fmtBytes(p.bytes, wsLocale()), sizeText(y, k), folderOf(p.from)].filter(Boolean).join(' · ')}</p><p className="text-[var(--text-dim)]">{p.by.trim() ? y('Brought by {{name}} on {{day}}', { name: p.by.trim(), day: shortDay(p.addedAt) }) : y('Brought on {{day}}', { day: shortDay(p.addedAt) })}</p>{i.name !== p.name && <p className="text-[var(--text-dim)] [overflow-wrap:anywhere]" data-testid="name-came">{y('It came as {{name}}', { name: p.name })}</p>}</section>
    </div>
  )
}
