// All of them at once, in the order of the review: what is left, what waits, and
// what was decided. From here one goes to any of them, gives several to one
// person or accepts them with one reason, and takes any of them back.

import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import type { Held, ReviewInput } from '../../../../../lib/workspace/decide/review'
import { PLACES, type Decision, type ReviewAction, type ReviewItem } from '../../../../../lib/workspace/decide/types'
import { streamOf } from '../../../../../lib/workspace/projects/model'
import { fmtInt, Primary } from '../../../ui'
import Failed from '../Failed'
import { useR } from '../strings'
import { chainText } from '../words'
import Actions, { type ActionsHandle, type Answer, type Asking } from './Actions'
import { samePerson } from './act'
import { decidedIn, type Row } from './decided'
import { isLater } from './list'
import { groupText, sentenceOf, shortName, type Words } from './say'
import { lengthText } from '../../../../../lib/workspace/round/length'

const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]', PAGE = 60
const undoLook = `shrink-0 min-h-[44px] px-3 text-[13px] text-[var(--accent-text)] hover:underline rounded-[6px] disabled:opacity-50 ${ring}`
export type Tab = 'open' | 'later' | 'decided'

/** "The finish crosses 9 fixings", twice: which finish, and how deep. */
function whichOne(i: ReviewItem, input: ReviewInput, w: Words): string[] {
  const run = input.clashes, c = i.about === 'cause' && run ? run.causes[i.cause!] : undefined, depth = c && c.kind !== 'duplicates' && i.proof.kind === 'clash' ? Math.max(i.most ?? 0, run!.clashes[i.proof.clash]?.depth ?? 0) || undefined : undefined, d = depth !== undefined ? lengthText(depth, w.lang) : ''
  // How many it holds, and what is measured: a length alone was read as the size of the thing.
  return c ? [i.size > 1 ? w.n('{{n}} clash/{{n}} clashes', i.size) : '', d && (i.size > 1 ? w.t('up to {{d}} into each other', { d }) : w.t('{{d}} into each other', { d })), c.main ? shortName(c.main.n) : ''] : []
}
/** With which discipline it is, to take them by what they are of: 'data' of a rule, 'issue' of an issue, and the discipline of the other side of a clash. */
function kindOf(i: ReviewItem, input: ReviewInput): string {
  if (i.about !== 'cause') return i.about === 'issue' ? 'issue' : 'data'
  const mine = streamOf(input.delivery), sides = [...new Set(i.prints.flatMap((p) => (p.k === 'clash' ? [p.a.s, p.b.s] : [])))]
  return `~${sides.find((s) => s !== mine) ?? mine}`
}

function Decisions({ rows, w, busy, may, onUndo }: { rows: readonly Row[]; w: Words; busy: boolean; may: boolean; onUndo: (x: Row) => void }) {
  const [shown, setShown] = useState(PAGE)
  return (
    <>
      <ul className="border-t border-[var(--border)]">
        {rows.slice(0, shown).map((x) => (
          <li key={x.key} data-testid="decided-row" className="flex items-start gap-2 border-b border-[var(--border)] py-2.5">
            <div className="flex-1 min-w-0 [overflow-wrap:anywhere]">
              <p className="text-[14px] leading-[1.45]">{x.text}</p>
              <p className="mt-0.5 text-[13px] leading-[1.45]">{x.what}{x.why && <span>{x.what && ': '}“{x.why}”</span>}</p>
              <p className="text-[12.5px] leading-[1.45] text-[var(--text-dim)]">{x.by}</p>
            </div>
            {may && (x.line || x.item) && <button type="button" disabled={busy} aria-label={`${w.t('Undo')}: ${x.what}, ${x.text}`} onClick={() => onUndo(x)} className={undoLook}>{w.t('Undo')}</button>}
          </li>
        ))}
      </ul>
      {rows.length > shown && <button type="button" onClick={() => setShown((n) => n + PAGE * 5)} className={`min-h-[44px] text-[13px] text-[var(--accent-text)] hover:underline rounded-[6px] ${ring}`}>{w.t('Show more ({{n}})', { n: fmtInt(rows.length - shown) })}</button>}
    </>
  )
}

export default function Queue({ may, start, bar, saved, items, at, input, held, w, busy, failed, tab, onTab, names, suggest, reasons, onGo, onUndo, onDo }: {
  /** They decide in this project. If not, nothing here is chosen, given or taken back. */ may: boolean
  /** Opened to decide these together: they are chosen already, and only they are seen. */ start?: ReadonlySet<string>
  bar: RefObject<ActionsHandle>; /** What was just done, and the way back: in sight, however long the list is. */ saved: ReactNode
  items: readonly ReviewItem[]; at: number; input: ReviewInput; held: readonly Held[]; w: Words; busy: boolean; failed: string; tab: Tab; onTab: (t: Tab) => void
  names: readonly string[]; suggest: (i: ReviewItem) => Asking['suggest']; reasons: (l: readonly ReviewItem[]) => string[]
  onGo: (k: number) => void; onUndo: (x: Row) => void; /** True: saved. */ onDo: (a: ReviewAction, l: readonly ReviewItem[], x: Answer) => Promise<boolean>
}) {
  const r = useR(), { i18n } = useTranslation(), lang = i18n?.language || 'en', box = useRef<HTMLDivElement>(null)
  const name = (stream: string): string => chainText(r, input.project, { stream })
  const [kind, setKind] = useState(start ? '=' : ''), [picked, setPicked] = useState<ReadonlySet<string>>(start ?? new Set<string>())
  const decided = useMemo(() => {
    const version = (d: Decision): string => [streamOf(d) === streamOf(input.delivery) ? '' : chainText(r, input.project, d), d.label].filter(Boolean).join(' ')
    return decidedIn({ input, items, held, version }, lang)
  }, [input, items, held, lang, r])
  const of = (t: Tab): ReviewItem[] => items.filter((x) => (t === 'later' ? isLater(x) : !x.done)), list = tab === 'decided' ? [] : of(tab)
  // The ones that wait since another version: not asked here, and it is said that they are there.
  const older = decided.before.filter((x) => x.later), part = decided.part, here = decided.here.filter((x) => !x.later), before = decided.before.filter((x) => !x.later)
  const kinds = useMemo(() => { const n = new Map<string, number>(); for (const x of list) { const k = kindOf(x, input); n.set(k, (n.get(k) ?? 0) + 1) } return [...n] }, [list, input]), alike = tab === 'open' && start ? list.filter((x) => start.has(x.id)) : [], on = kind === '=' ? (alike.length ? '=' : '') : kinds.some(([k]) => k === kind) ? kind : ''
  const seen = on === '=' ? alike : on ? list.filter((x) => kindOf(x, input) === on) : list, can = (x: ReviewItem): boolean => may && x.actions.includes('assign'), choose = seen.filter(can), chosen = choose.filter((x) => picked.has(x.id))
  const kindText = (k: string): string => (k === 'data' ? w.t('Data') : k === 'issue' ? w.t('Issues') : k === `~${streamOf(input.delivery)}` ? w.t('Inside {{name}}', { name: name(k.slice(1)) }) : w.t('With {{name}}', { name: name(k.slice(1)) }))
  // What had the focus is not there any more: the sentence, when it was opened with its key, or the button that was just pressed.
  useEffect(() => { if (document.activeElement === document.body) box.current?.querySelector<HTMLElement>('[aria-current=true]')?.focus({ preventScroll: true }) }, [tab, items])
  const toggle = (l: readonly ReviewItem[], yes: boolean): void => setPicked((s) => { const n = new Set(s); for (const x of l) if (yes) n.add(x.id); else n.delete(x.id); return n })

  const same = chosen.length ? chosen.map(suggest) : [], one = same[0] && same.every((x) => x && samePerson(x.who, same[0]!.who)) ? same[0] : null
  const ask: Asking = { slots: PLACES.decide, can: PLACES.decide, propose: 'assign', suggest: one && { who: one.who, because: chosen.length === 1 ? one.because : '' }, names, reasons: chosen.length ? reasons(chosen) : [], count: chosen.length }
  const sum = (about: ReviewItem['about']): number => chosen.reduce((n, x) => n + (x.about === about ? x.size : 0), 0)
  const tabs: Array<[Tab, string, number]> = [['open', w.t('Not decided'), of('open').length], ['later', w.t('For later'), of('later').length], ['decided', w.t('Decided'), here.length]]
  const chipLook = (yes: boolean): string => `inline-flex items-center min-h-[44px] md:min-h-[30px] px-3 rounded-[8px] border text-[13px] ${yes ? 'border-[var(--text)] bg-[var(--surface-2)] font-medium' : 'border-[var(--border-control)] text-[var(--text-dim)] hover:text-[var(--text)]'} ${ring}`
  return (
    <div data-testid="review-queue" ref={box}>
      <div role="group" aria-label={w.t('What to see')} className="mb-4 flex gap-x-5 gap-y-1 flex-wrap border-b border-[var(--border)]">
        {tabs.map(([t, text, n]) => <button key={t} type="button" data-tab={t} aria-current={tab === t} onClick={() => { setPicked(new Set()); onTab(t) }} className={`-mb-px min-h-[44px] md:min-h-[36px] border-b-2 text-[13.5px] tabular-nums ${tab === t ? 'border-[var(--text)] font-medium' : 'border-transparent text-[var(--text-dim)] hover:text-[var(--text)]'} ${ring}`}>{text} {fmtInt(n)}</button>)}
      </div>
      {tab !== 'decided' && (
        <>
          {(kinds.length > 1 || alike.length > 0) && (
            <div role="group" aria-label={w.t('Which ones')} className="mb-3 flex flex-wrap gap-1.5">
              <button type="button" aria-pressed={!on} onClick={() => setKind('')} className={chipLook(!on)}>{w.t('All')} · {fmtInt(list.length)}</button>
              {alike.length > 0 && <button type="button" aria-pressed={on === '='} onClick={() => setKind(on === '=' ? '' : '=')} className={chipLook(on === '=')}>{w.t('Of the same matter')} · {fmtInt(alike.length)}</button>}
              {kinds.length > 1 && kinds.map(([k, n]) => <button key={k} type="button" aria-pressed={on === k} onClick={() => setKind(on === k ? '' : k)} className={chipLook(on === k)}>{kindText(k)} · {fmtInt(n)}</button>)}
            </div>
          )}
          {choose.length > 1 ? (
            <label className="flex items-center min-h-[44px] md:min-h-[36px] cursor-pointer text-[13px] text-[var(--text-dim)]"><span className="w-[34px] shrink-0"><input type="checkbox" data-testid="choose-all" className="block w-[18px] h-[18px] accent-[var(--accent)]" ref={(el) => { if (el) el.indeterminate = chosen.length > 0 && chosen.length < choose.length }} checked={chosen.length === choose.length} onChange={(e) => toggle(choose, e.target.checked)} /></span>{w.t('Choose the {{n}} of this list', { n: fmtInt(choose.length) })}</label>
          ) : null}
          {seen.length > 0 ? (
            <ol className="border-t border-[var(--border)]">
              {seen.map((x) => {
                const k = items.indexOf(x), text = sentenceOf(x, input, w.lang), row = tab === 'later' ? decided.here.find((y) => y.key === x.id) : undefined
                return (
                  <li key={x.id} data-row={x.id} className="flex items-start border-b border-[var(--border)]">
                    <span className="w-[44px] -ml-[10px] shrink-0">{can(x) && <label className="flex items-center h-[48px] pl-[10px] cursor-pointer"><input type="checkbox" aria-label={w.t('Choose: {{x}}', { x: text })} className="w-[18px] h-[18px] accent-[var(--accent)]" checked={picked.has(x.id)} onChange={(e) => toggle([x], e.target.checked)} /></label>}</span>
                    <button type="button" data-go aria-current={k === at ? 'step' : undefined} onClick={() => onGo(k)} className={`flex-1 min-w-0 min-h-[48px] py-3 text-left rounded-[7px] hover:bg-[var(--surface-2)] ${ring} ${k === at ? 'font-medium' : ''}`}>
                      <span className="block text-[14px] leading-[1.45] [overflow-wrap:anywhere]">{text}</span>
                      <span className="block text-[12.5px] font-normal leading-[1.45] text-[var(--text-dim)] [overflow-wrap:anywhere]">{(row ? [row.what, row.by] : [groupText(x, w), ...whichOne(x, input, w)]).filter(Boolean).join(' · ')}</span>
                    </button>
                    {may && row && <button type="button" disabled={busy} aria-label={`${w.t('Undo')}: ${row.what}, ${text}`} onClick={() => onUndo(row)} className={undoLook}>{w.t('Undo')}</button>}
                  </li>
                )
              })}
            </ol>
          ) : (tab === 'open' || !older.length) && <div className="py-3 flex flex-wrap items-center gap-x-4 gap-y-3"><p className="text-[14px] text-[var(--text-dim)]">{tab === 'open' ? w.t('Nothing is left without a decision.') : w.t('Nothing waits for later.')}</p>{tab === 'open' && items.length > 0 && <Primary className="!h-[44px] sm:!h-[36px]" onClick={() => onGo(items.length)}>{w.t('Next')}</Primary>}</div>}
          {tab === 'later' && older.length > 0 && <section className="mt-6"><h3 className="mb-1 text-[13px] text-[var(--text-dim)]">{w.t('Put off in other versions, and not asked here · {{n}}', { n: fmtInt(older.length) })}</h3><Decisions may={may} rows={older} w={w} busy={busy} onUndo={onUndo} /></section>}
        </>
      )}
      {tab === 'decided' && (here.length + part.length + before.length + decided.elsewhere.length + decided.itself.length === 0 ? <p className="py-3 text-[14px] text-[var(--text-dim)]">{w.t('Nothing has been decided yet.')}</p> : (
        <div className="space-y-7">
          {([[w.t('In {{label}} · {{n}}', { label: input.delivery.label, n: fmtInt(here.length) }), here], [w.t('Also decided, and now it is part of something else in the list · {{n}}', { n: fmtInt(part.length) }), part], [w.t('In other versions, and it still counts · {{n}}', { n: fmtInt(before.length) }), before], [w.t('Issues made in another screen · {{n}}', { n: fmtInt(decided.elsewhere.length) }), decided.elsewhere], [w.t('Settled by the comparison itself · {{n}}', { n: fmtInt(decided.itself.length) }), decided.itself]] as const).map(([head, rows]) => (rows.length ? <section key={head}><h3 className="mb-1 text-[13px] text-[var(--text-dim)]">{head}</h3><Decisions may={may} rows={rows} w={w} busy={busy} onUndo={onUndo} /></section> : null))}
        </div>
      ))}
      {/* On a phone it rests on the menu, and is as high as what it asks for. */}
      {(chosen.length > 0 || !!saved || !!failed) && (
        <div data-testid="review-batch" className="sticky bottom-[calc(60px+var(--dock,0px)+env(safe-area-inset-bottom))] md:bottom-[calc(12px+var(--dock,0px))] z-[6] mt-3 max-h-[60dvh] overflow-y-auto rounded-[10px] border border-[var(--border-control)] bg-[var(--bg)] px-3 py-2.5 md:px-4 shadow-[0_6px_24px_rgba(0,0,0,.14)]">
          {chosen.length > 0 && <>
            <p role="status" className="mb-2 text-[13.5px] tabular-nums">{[w.n('{{n}} decision chosen/{{n}} decisions chosen', chosen.length), sum('cause') > 0 && w.n('{{n}} clash/{{n}} clashes', sum('cause')), sum('problems') > 0 && w.n('{{n}} problem/{{n}} problems', sum('problems'))].filter(Boolean).join(' · ')}</p>
            <Actions ref={bar} projectId={input.project.id} ask={ask} w={w} busy={busy} failed={failed} onDo={(a, x) => void onDo(a, chosen, x).then((ok) => { if (ok) setPicked(new Set()) })} />
          </>}
          {!chosen.length && <>{saved}{failed && <Failed className="text-[13.5px]">{failed}</Failed>}</>}
        </div>
      )}
    </div>
  )
}
