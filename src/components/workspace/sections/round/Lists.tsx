// The two lists of a round: the problems, by rule, and what changed in the model.

import { useId, useMemo, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronRight } from 'lucide-react'
import { issueMessage } from '../../../../lib/issue-message'
import { fmtInt } from '../../ui'
import { wsLocale } from '../../i18n'
import { useRoundText } from './useRoundText'
import type { RevisionChange } from '../../../../lib/compare/revision-types'
import { emptyProperty, isRequirement } from '../../../../lib/workspace/projects/model'
import { emptyNow, ruleText } from '../../../../lib/workspace/round-send/minutes'
import { repeatsRule } from './plain-rule'
import { useS } from './send/strings'
import type { RoundChange, RoundElement, RoundItem, RoundState } from '../../../../lib/workspace/round/types'
import Rows, { type RowGroup } from './Rows'
import { alsoOf, alikeChange, alikeItem, canSeeChange, changeById, helperChange } from './alike'
import { ASIDE, complete, groupsOf, isBuilt, isFirst, kindCounts, lookAtChange, lookAtItem, MAIN, partsOf, type Listed, type Look } from './view'
import { shortName } from './review/say'
import { whyText } from './words'
import { form, useR, type Rt } from './strings'

const ring = 'has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--accent)]'

export const stateText = (r: Rt, s: RoundState, n: number): string => form({ new: r('New'), same: r('Still there'), fixed: r('Fixed'), gone: '', unknown: '' }[s], n, wsLocale())
const asideText = (r: Rt, s: RoundState, n: number): string => (s === 'gone' ? (n === 1 ? r('1 is gone: its element was removed') : r('{{n}} are gone: their elements were removed', { n: fmtInt(n) })) : n === 1 ? r('1 could not be compared') : r('{{n}} could not be compared', { n: fmtInt(n) }))

/** The three answers, which are also what the list shows. What is neither goes below, quieter, and only when there is some. */
export function Numbers({ round, value, onChange }: { round: Listed; value: RoundState; onChange: (s: RoundState) => void }) {
  const r = useR(), name = useId(), aside = ASIDE.filter((s) => round.counts[s] > 0), long = MAIN.some((s) => fmtInt(round.counts[s]).length > 6)
  const input = (s: RoundState) => <input type="radio" name={name} value={s} checked={value === s} onChange={() => onChange(s)} className="absolute inset-0 w-full h-full m-0 opacity-0 cursor-pointer" />
  return (
    <div role="radiogroup" aria-label={r('Problems')}>
      <div className="flex flex-wrap">
        {MAIN.map((s) => (
          <label key={s} data-state={s} className={`relative flex-1 px-1 sm:px-3 pt-2 pb-2.5 cursor-pointer border-b-2 rounded-t-[8px] ${ring} ${value === s ? 'border-[var(--accent)]' : 'border-[var(--border)] hover:bg-[var(--surface-2)]'}`}>
            {input(s)}
            <span className={`block ${long ? 'text-[17px] sm:text-[28px]' : 'text-[28px]'} leading-[1.15] font-semibold tabular-nums tracking-[-0.02em]`}>{fmtInt(round.counts[s])}</span>
            <span className={`block text-[13.5px] ${value === s ? 'text-[var(--text)] font-medium' : 'text-[var(--text-dim)]'}`}>{stateText(r, s, round.counts[s])}</span>
          </label>
        ))}
      </div>
      {aside.length > 0 && (
        <div className="mt-1.5 flex flex-wrap gap-x-1">
          {aside.map((s) => (
            <label key={s} data-state={s} className={`relative inline-flex items-center min-h-[44px] sm:min-h-[32px] px-1 sm:px-3 rounded-[7px] text-[13px] cursor-pointer ${ring} ${value === s ? 'text-[var(--text)] font-medium underline decoration-[var(--accent)] decoration-2 underline-offset-[6px]' : 'text-[var(--text-dim)] hover:text-[var(--text)]'}`}>{input(s)}{asideText(r, s, round.counts[s])}</label>
          ))}
        </div>
      )}
    </div>
  )
}

type Text = ReturnType<typeof useRoundText>
/** What the compare engine writes for nothing. */
const NOTHING = '—'
const isName = (c: RoundChange | undefined): boolean => c?.summary.key === 'property_changed' && c.summary.params.key === 'Name'
/** The name it had, when this version took it away. */
const nameBefore = (c: RoundChange | undefined): string => { const p = c?.summary.params; return c && p && isName(c) && p.after === NOTHING && p.before !== NOTHING ? String(p.before) : '' }
/** One thing is said of each change, the one that weighs more: another type does not hide that it is also smaller. */
export function changeText(r: Rt, text: Text, c: RoundChange): string {
  const also = alsoOf(c)
  return [mainText(r, text, c), ...also.map((summary) => turnText(r, text, summary) ?? text.phrase({ summary } as RevisionChange))].join(' · ')
}
/** The compare page has no words for a turn. Null: it is not one. */
function turnText(r: Rt, text: Text, s: RoundChange['summary']): string | null {
  if (s.key !== 'rotated_deg') return null
  const deg = Math.round(Math.abs(Number(s.params.deg)) * 10) / 10, turn = r('Turned {{n}}°', { n: text.num(deg, Number.isInteger(deg) ? 0 : 1) }), { mm, dir } = s.params
  return Number(mm) > 0 ? `${turn} · ${text.phrase({ summary: { key: 'moved_mm', params: { mm, dir } } } as unknown as RevisionChange)}` : turn
}
function mainText(r: Rt, text: Text, c: RoundChange): string {
  const turned = turnText(r, text, c.summary); if (turned) return turned
  const p = c.summary.params, say = (v: string | number): string => (v === NOTHING ? r('empty') : String(v))
  if (isName(c) && p.before === NOTHING && c.el.n) return r('It had no name before')
  // Same box and same volume: something inside went to another place.
  if (c.summary.key === 'reshaped' && !c.delta?.sizeAfter) return r('Same size, but a hole or a part of it has moved')
  return c.summary.key === 'property_changed' ? `${isName(c) ? r('Name') : p.key}: ${say(p.before)} → ${say(p.after)}` : text.phrase({ summary: c.summary } as RevisionChange)
}

/** Name, class and storey of an element, as on site. */
function Element({ el, text, was = '', many = false }: { el: RoundElement; text: Text; was?: string; /** It stands for several: what is only of this one is left out. */ many?: boolean }) {
  const r = useR(), rest = [text.className(el.c), el.storey].filter(Boolean).join(' · ')
  if (!el.n && was) return <><span title={was} className="[overflow-wrap:anywhere]">{shortName(was)}</span><span className="block [overflow-wrap:anywhere] text-[12.5px] text-[var(--text-dim)]">{[rest, r('no name now')].filter(Boolean).join(' · ')}</span></>
  // Without a name the class says more than "no name", and the end of the identifier tells two of them apart.
  return <><span title={(many ? shortName(el.n) : el.n) || undefined} className="[overflow-wrap:anywhere]">{shortName(el.n) || <>{text.className(el.c) || r('Element')}{el.g && !many && <span className="font-mono text-[12px] text-[var(--text-dim)]"> …{el.g.slice(-6)}</span>}</>}</span>{(el.n ? rest : el.storey) && <span className="block [overflow-wrap:anywhere] text-[12.5px] text-[var(--text-dim)]">{el.n ? rest : el.storey}</span>}</>
}

export function Problems({ round, state, chosen, onLook }: { round: Listed; state: RoundState; chosen: string | null; onLook: (l: Look) => void }) {
  const r = useR(), { t } = useTranslation('validation', { useSuspense: false }), text = useRoundText(), { tr, lang } = useS()
  const title = (rule: string): string => ruleText(tr, rule, lang)
  const first = isFirst(round), groups = useMemo(() => groupsOf(round, first ? 'all' : state), [round, state, first])
  const moved = useMemo(() => changeById(round), [round])
  // Empty before in some, and in more since: the line of the new ones says it of all of them.
  const empty = useMemo(() => ({ now: emptyNow(round), before: new Map(round.items.flatMap((i) => (i.state === 'same' && i.count && emptyProperty(i) ? [[emptyProperty(i), i.count.before] as const] : []))) }), [round])
  const countOf = (i: RoundItem): RoundItem['count'] => { const k = emptyProperty(i), was = empty.before.get(k); return i.state === 'new' && i.count && k && was ? { before: was, after: empty.now.get(k) ?? i.count.after } : i.count }
  const say = (i: RoundItem): string => (isRequirement(i.rule) || (i.m && (repeatsRule(i.rule, i.m) || (i.rule === 'RULE_DUPLICATE_NAME' && !!i.el?.n && i.m.includes(`"${i.el.n}"`)))) ? '' : i.m ? issueMessage(i.m, t) : '')
  if (!groups.length) return <p className="py-8 text-[14px] text-[var(--text-dim)]">{first ? r('No problems found.') : state === 'new' ? r('Nothing new fails.') : state === 'same' ? r('Nothing from before still fails.') : r('Nothing was fixed in this version.')}</p>
  const list = groups.map((g): RowGroup<RoundItem> => {
    const said = new Set(g.items.map(say)), whys = new Set(g.items.map((i) => i.why))
    const one = g.items.every((i) => i.el) && said.size === 1 ? [...said][0] : ''
    // What is the same in all of them is said once.
    return { id: g.rule, title: title(g.rule), n: g.items.length, rows: g.items, note: [state === 'unknown' && whys.size === 1 && g.items[0].why && whyText(r, g.items[0].why), one].filter(Boolean).join(' ') || undefined }
  })
  const oneWhy = new Map(groups.map((g) => [g.rule, new Set(g.items.map((i) => i.why)).size === 1])), oneText = new Map(groups.map((g) => [g.rule, g.items.every((i) => i.el) && new Set(g.items.map(say)).size === 1]))
  return (
    <>
      <Rows groups={list} rowId={(i) => i.id} chosen={chosen} look={lookAtItem} onLook={onLook} alike={(i) => alikeItem(i, i.el ? moved.get(i.el.g) : undefined)}
        row={(i, many) => {
          const c = i.el?.g ? moved.get(i.el.g) : undefined, message = oneText.get(i.rule) ? '' : say(i)
          return (
            <>
              {i.el ? <Element el={i.el} text={text} was={nameBefore(c)} many={many} /> : <span className="[overflow-wrap:anywhere]">{message || emptyProperty(i) || (i.count ? r('Not listed one by one') : title(i.rule))}</span>}
              {i.el && message && <span className="block text-[12.5px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{message}</span>}
              {((k) => k && <span className="block text-[12.5px] tabular-nums text-[var(--text-dim)]">{!first && k.before !== null && k.after !== null ? r('Before: {{a}} · now: {{b}}', { a: fmtInt(k.before), b: fmtInt(k.after) }) : k.after !== null ? r('Now: {{n}}', { n: fmtInt(k.after) }) : k.before !== null ? r('Before: {{n}}', { n: fmtInt(k.before) }) : ''}</span>)(countOf(i))}
              {i.again && <span data-testid="again" className="block text-[12.5px] text-[var(--text-dim)]">{r('It had been fixed before, and it fails again.')}</span>}
              {i.why && !oneWhy.get(i.rule) && <span className="block text-[12.5px] text-[var(--text-dim)]">{whyText(r, i.why)}</span>}
              {c && c.kind !== 'added' && c.kind !== 'removed' && !(nameBefore(c) && !i.el?.n) && <span className="block text-[12.5px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{changeText(r, text, c)}</span>}
            </>
          )
        }} />
      {round.cut && <p className="mt-3 text-[13px] text-[var(--text-dim)]">{r('Only the first {{n}} are listed. The numbers count them all.', { n: fmtInt(round.items.length) })}</p>}
    </>
  )
}

export function Changes({ round, chosen, onLook }: { round: Listed; chosen: string | null; onLook: (l: Look) => void }) {
  const r = useR(), text = useRoundText(), counts = kindCounts(round), m = round.model, parts = partsOf(round)
  const kindName = (k: string): string => (text.t as unknown as (key: string) => string)(`rc.kind.${k}`)
  const groups = useMemo(() => counts.map(({ kind, n }): RowGroup<RoundChange> => ({ id: kind, title: kindName(kind), n, rows: m.changes.filter((c) => c.kind === kind) })), [round, text.t]) // eslint-disable-line react-hooks/exhaustive-deps
  const only = (built: boolean): RowGroup<RoundChange>[] => groups.flatMap((g) => { const rows = g.rows.filter((c) => isBuilt(c) === built); return rows.length ? [{ ...g, n: rows.length, rows }] : [] })
  // Hundreds that changed only in their data buried the few that are something else on site.
  const [first, rest] = useMemo(() => (parts ? [only(true), only(false)] : [groups, []]), [groups]) // eslint-disable-line react-hooks/exhaustive-deps
  const rows = (l: RowGroup<RoundChange>[]): ReactNode => <Rows groups={l} rowId={(c) => lookAtChange(c).key} chosen={chosen} look={canSeeChange} onLook={onLook} alike={alikeChange} last={helperChange}
    row={(c, many) => <><Element el={c.el} text={text} was={nameBefore(c)} many={many} />{c.kind !== 'added' && c.kind !== 'removed' && !(nameBefore(c) && !c.el.n) && <span className="block text-[12.5px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{changeText(r, text, c)}</span>}</>} />
  const n = m.notCompared, lost = [
    n.noIdentity > 0 && r('Without an identifier, or with one that is repeated: {{n}}', { n: fmtInt(n.noIdentity) }),
    n.unreadable > 0 && r('Lines of the file that could not be read: {{n}}', { n: fmtInt(n.unreadable) }),
    n.noGeometry > 0 && r('Without a shape that can be measured: {{n}}', { n: fmtInt(n.noGeometry) }),
    n.meshOnly > 0 && r('Same size, but drawn in another way: {{n}}', { n: fmtInt(n.meshOnly) }),
    !!n.notRecognised?.before && r('From the version before and not recognised in this one: {{n}}', { n: fmtInt(n.notRecognised.before) }),
    !!n.notRecognised?.after && r('In this version and not recognised in the one before: {{n}}', { n: fmtInt(n.notRecognised.after) }),
  ].filter(Boolean) as string[]
  if (m.failure) return <p className="py-8 text-[14px] text-[var(--text-dim)]">{r('The two models were not compared.')}</p>
  return (
    <>
      {m.originShift && <p className="mb-3 text-[13px] text-[var(--text-dim)]">{r('The whole model moved {{d}} m. That is not counted element by element.', { d: text.num(Math.hypot(...m.originShift), 2) })}</p>}
      {!!m.turn && <p data-testid="whole-turn" className="mb-3 text-[13px] text-[var(--text-dim)]">{r('The whole model turned {{deg}}. That is not counted element by element.', { deg: `${text.num(Math.abs(m.turn), 1)}°` })}</p>}
      {m.place && <p className="mb-3 text-[13px] text-[var(--text)]">{r('The file says another place on the map than before. Check that it is right.')}</p>}
      {!groups.length && !m.place && <p className="py-8 text-[14px] text-[var(--text-dim)]">{complete(round) ? r('Nothing changed in the model.') : r('No changes in what could be compared.')}</p>}
      {first.length > 0 && rows(first)}
      {parts && <details data-testid="only-data" className="group/data mt-2"><summary className="list-none cursor-pointer flex items-start gap-2 min-h-[44px] py-2.5 rounded-[6px] text-[14px] text-[var(--text-dim)] hover:text-[var(--text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]"><ChevronRight aria-hidden size={15} className="mt-[3px] shrink-0 motion-safe:transition-transform group-open/data:rotate-90" />{r('Only their data changed: {{n}}', { n: fmtInt(parts.data) })}</summary>{rows(rest)}</details>}
      {m.changes.length < groups.reduce((s, g) => s + g.n, 0) && <p className="mt-3 text-[13px] text-[var(--text-dim)]">{r('Only the first {{n}} are listed. The numbers count them all.', { n: fmtInt(m.changes.length) })}</p>}
      {lost.length > 0 && <div className="mt-4 text-[13px] text-[var(--text-dim)]"><p className="font-medium text-[var(--text)]">{r('Not compared')}</p><ul className="mt-1 space-y-1">{lost.map((x) => <li key={x}>{x}</li>)}</ul></div>}
    </>
  )
}
