// The two lists of a round: the problems, by rule, and what changed in the model.

import { aboutCheck } from '../../../../lib/workspace/what/about'
import { useId, useMemo, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronRight } from 'lucide-react'
import { issueMessage } from '../../../../lib/issue-message'
import { fmtInt } from '../../ui'
import { wsLocale } from '../../i18n'
import { useRoundText } from './useRoundText'
import type { RevisionChange } from '../../../../lib/compare/revision-types'
import { ABSENT, emptyProperty, isRequirement, type Delivery, type Project } from '../../../../lib/workspace/projects/model'
import { emptyNow, ruleText } from '../../../../lib/workspace/round-send/minutes'
import { repeatsRule } from './plain-rule'
import { useS } from './send/strings'
import { standsFor, type RoundChange, type RoundElement, type RoundItem, type RoundState } from '../../../../lib/workspace/round/types'
import Rows, { type RowGroup } from './Rows'
import { alsoOf, alikeChange, alikeItem, canSeeChange, changeById, helperChange } from './alike'
import { ASIDE, changesIn, complete, groupsOf, isBuilt, isFirst, kindCounts, KINDS, lookAtChange, lookAtItem, MAIN, partsOf, type Listed, type Look, type Shown } from './view'
import { isNow, markOf, type MarkOf } from '../../../../lib/workspace/round/marks'
import { Dot, Mark } from '../../kit/seen/Changed'
import { useSeen } from '../../kit/seen/strings'
import { isPiece } from '../../../../lib/workspace/round/parts'
import { shortName } from './review/say'
import { failsAnyway } from '../../../../lib/workspace/decide/print'
import { looseText, whyText } from './words'
import { form, many, useR, type Rt } from './strings'
import { own } from '../../../../lib/workspace/theirs/words'

const ring = 'has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--accent)]'

export const stateText = (r: Rt, s: RoundState, n: number): string => form({ new: r('New'), same: r('Still there'), fixed: r('Fixed'), gone: '', unknown: '' }[s], n, wsLocale())
const asideText = (r: Rt, s: RoundState, n: number, items: readonly RoundItem[]): string => {
  if (s === 'gone') return n === 1 ? r('1 is gone: its element was removed') : r('{{n}} are gone: their elements were removed', { n: fmtInt(n) })
  const fails = items.filter((i) => failsAnyway(i))
  if (!fails.length) return n === 1 ? r('1 could not be compared') : r('{{n}} could not be compared', { n: fmtInt(n) })
  return [looseText(r, { n, now: fails.length, rules: fails.filter((i) => isRequirement(i.rule)).length }), n > fails.length && many(r('{{n}} more could not be compared/{{n}} more could not be compared'), n - fails.length, wsLocale())].filter(Boolean).join(' · ')
}

/** The three answers, which are also what the list shows. What is neither goes below, quieter, and only when there is some. */
export function Numbers({ round, value, onChange }: { round: Listed; value: Shown; onChange: (s: RoundState) => void }) {
  // The minutes count them apart: without saying it here too, the page and the paper seem to say two things.
  const names = round.cut ? 0 : round.items.filter((i) => (value === 'now' ? isNow(i) : i.state === value) && i.rule === 'RULE_DUPLICATE_NAME').length
  // A nought opens an empty list: it is said, and it is not a figure to press. The chosen one stays, whatever it says.
  const shown = MAIN.filter((s) => round.counts[s] > 0 || s === value), none = MAIN.filter((s) => !shown.includes(s))
  const r = useR(), { lang } = useS(), name = useId(), aside = ASIDE.filter((s) => round.counts[s] > 0)
  const { t: seen } = useSeen()
  const input = (s: RoundState) => <input type="radio" name={name} value={s} checked={value === s} onChange={() => onChange(s)} className="absolute inset-0 w-full h-full m-0 opacity-0 cursor-pointer" />
  return (
    <div role="radiogroup" aria-label={r('Problems')}>
      {value === 'now' && <p data-testid="shown-now" className="mb-1 text-[13px]">{seen('All the problems that it has now, new and old')}</p>}
      <div className="flex flex-wrap gap-1">
        {shown.map((s) => (
          <label key={s} data-state={s} className={`relative inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[34px] px-2.5 sm:px-3 cursor-pointer rounded-[8px] text-[13px] ${ring} ${value === s ? 'bg-[var(--chosen)] text-[var(--text)] font-medium' : 'text-[var(--text-dim)] hover:bg-[var(--surface-2)]'}`}>
            {input(s)}
            <Dot k={s} /><span className="text-[15px] font-semibold tabular-nums text-[var(--text)]">{fmtInt(round.counts[s])}</span>{stateText(r, s, round.counts[s])}
          </label>
        ))}
      </div>
      {none.length > 0 && <p data-testid="noughts" className="mt-2 px-1 sm:px-3 text-[13px] tabular-nums text-[var(--text-dim)]">{none.map((s) => `${fmtInt(0)} ${stateText(r, s, 0)}`).join(' · ')}</p>}
      {aside.length > 0 && (
        <div className="mt-1.5 flex flex-wrap gap-x-1">
          {aside.map((s) => (
            <label key={s} data-state={s} className={`relative inline-flex items-center min-h-[44px] sm:min-h-[32px] px-1 sm:px-3 rounded-[6px] text-[13px] cursor-pointer ${ring} ${value === s ? 'text-[var(--text)] font-medium underline decoration-[var(--accent)] decoration-2 underline-offset-[6px]' : 'text-[var(--text-dim)] hover:text-[var(--text)]'}`}>{input(s)}{asideText(r, s, round.counts[s], round.items)}</label>
          ))}
        </div>
      )}
      {names > 0 && <p data-testid="only-names" className="mt-1.5 text-[13px] text-[var(--text-dim)]">{many(r('Of them, {{n}} is a repeated name, that is seldom a fault./Of them, {{n}} are repeated names, that are seldom a fault.'), names, lang)}</p>}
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
  if (!el.n && was) return <><span title={was} className="[overflow-wrap:anywhere]">{shortName(was)}</span><span className="block [overflow-wrap:anywhere] text-[13px] text-[var(--text-dim)]">{[rest, r('no name now')].filter(Boolean).join(' · ')}</span></>
  // Without a name the class says more than "no name", and the end of the identifier tells two of them apart.
  return <><span title={(many ? shortName(el.n) : el.n) || undefined} className="[overflow-wrap:anywhere]">{shortName(el.n) || <>{text.className(el.c) || r('Element')}{el.g && !many && <span className="font-mono text-[12px] text-[var(--text-dim)]"> …{el.g.slice(-6)}</span>}</>}</span>{(el.n ? rest : el.storey) && <span className="block [overflow-wrap:anywhere] text-[13px] text-[var(--text-dim)]">{el.n ? rest : el.storey}</span>}</>
}

export function Problems({ round, project, d, state, chosen, onLook }: { round: Listed; project: Project; d: Delivery; state: Shown; chosen: string | null; onLook: (l: Look) => void }) {
  const r = useR(), { t } = useTranslation('validation', { useSuspense: false }), text = useRoundText(), { tr, lang } = useS()
  const title = (rule: string): string => ruleText(tr, rule, lang)
  const first = isFirst(round), groups = useMemo(() => groupsOf(round, first ? 'all' : state), [round, state, first])
  const moved = useMemo(() => changeById(round), [round])
  // Empty before in some, and in more since: the line of the new ones says it of all of them.
  const empty = useMemo(() => ({ now: emptyNow(round), before: new Map(round.items.flatMap((i) => (i.state === 'same' && i.count && emptyProperty(i) ? [[emptyProperty(i), i.count.before] as const] : []))) }), [round])
  const countOf = (i: RoundItem): RoundItem['count'] => { const k = emptyProperty(i), was = empty.before.get(k); return i.state === 'new' && i.count && k && was ? { before: was, after: empty.now.get(k) ?? i.count.after } : i.count }
  const say = (i: RoundItem): string => (i.m === ABSENT ? r('At least one is required, and the model has none') : isRequirement(i.rule) || (i.m && (repeatsRule(i.rule, i.m) || (i.rule === 'RULE_DUPLICATE_NAME' && !!i.el?.n && i.m.includes(`"${i.el.n}"`)))) ? '' : i.m ? issueMessage(i.m, t, (k, s) => own(lang, k, s)) : '')
  if (!groups.length) return <p className="py-8 text-[15px] text-[var(--text-dim)]">{first ? r('No problems found.') : state === 'new' ? r('Nothing new fails.') : state === 'same' ? r('Nothing from before still fails.') : r('Nothing was fixed in this version.')}</p>
  const list = groups.map((g): RowGroup<RoundItem> => {
    const said = new Set(g.items.map(say)), whys = new Set(g.items.map((i) => i.why))
    const one = g.items.every((i) => i.el) && said.size === 1 ? [...said][0] : '', asked = state === 'new' && g.items.every((i) => i.asked)
    // What is the same in all of them is said once.
    return { id: g.rule, title: title(g.rule), what: ((of) => of && { of, name: title(g.rule) })(aboutCheck(g.rule, project, d)), n: g.items.reduce((n, i) => n + standsFor(i), 0), rows: g.items, note: [asked && r('It was already like that. It is now that it is asked for.'), state === 'unknown' && whys.size === 1 && g.items[0].why && whyText(r, g.items[0].why), one].filter(Boolean).join(' ') || undefined }
  })
  const allAsked = new Map(groups.map((g) => [g.rule, g.items.every((i) => i.asked)] as const)), oneWhy = new Map(groups.map((g) => [g.rule, new Set(g.items.map((i) => i.why)).size === 1])), oneText = new Map(groups.map((g) => [g.rule, g.items.every((i) => i.el) && new Set(g.items.map(say)).size === 1]))
  return (
    <>
      <Rows groups={list} rowId={(i) => i.id} chosen={chosen} look={lookAtItem} onLook={onLook} alike={(i) => alikeItem(i, i.el ? moved.get(i.el.g) : undefined)}
        row={(i, many) => {
          const c = i.el?.g ? moved.get(i.el.g) : undefined, message = oneText.get(i.rule) ? '' : say(i)
          return (
            <>
              {i.el ? <Element el={i.el} text={text} was={nameBefore(c)} many={many} /> : <span className="[overflow-wrap:anywhere]">{message || emptyProperty(i) || (i.count ? r('Not listed one by one') : title(i.rule))}</span>}
              {i.el && message && <span className="block text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{message}</span>}
              {((k) => k && <span className="block text-[13px] tabular-nums text-[var(--text-dim)]">{!first && k.before !== null && k.after !== null ? r('Before: {{a}} · now: {{b}}', { a: fmtInt(k.before), b: fmtInt(k.after) }) : k.after !== null ? r('Now: {{n}}', { n: fmtInt(k.after) }) : k.before !== null ? r('Before: {{n}}', { n: fmtInt(k.before) }) : ''}</span>)(countOf(i))}
              {i.asked && !allAsked.get(i.rule) && <span data-testid="asked" className="block text-[13px] text-[var(--text-dim)]">{r('It was already like that. It is now that it is asked for.')}</span>}
              {i.again && <span data-testid="again" className="block text-[13px] text-[var(--text-dim)]">{r('It had been fixed before, and it fails again.')}</span>}
              {i.why && !oneWhy.get(i.rule) && <span className="block text-[13px] text-[var(--text-dim)]">{whyText(r, i.why)}</span>}
              {c && c.kind !== 'added' && c.kind !== 'removed' && !(nameBefore(c) && !i.el?.n) && <span className="block text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{changeText(r, text, c)}</span>}
            </>
          )
        }} />
      {round.cut && <p className="mt-3 text-[13px] text-[var(--text-dim)]">{r('Only the first {{n}} are listed. The numbers count them all.', { n: fmtInt(round.items.length) })}</p>}
    </>
  )
}

/** `as`: how each one is counted, where a picture beside it counts by what is seen: another type and another shape is another shape. */
const ONLY: Record<MarkOf, string> = { added: /* seen */ 'Only what is new', changed: /* seen */ 'Only what moved or changed', removed: /* seen */ 'Only what is gone' }
/** The kinds of each mark. One with another type is there because it moved too. */
const OF: Record<MarkOf, ReadonlyArray<RoundChange['kind']>> = { added: ['added'], changed: ['moved', 'reshaped', 'type_changed', 'properties_changed', 'relations_changed'], removed: ['removed'] }
export function Changes({ round, chosen, onLook, as, only: mark, onAll }: { round: Listed; chosen: string | null; onLook: (l: Look) => void; /** The list of one of the figures of what changed, and nothing else. */ only?: MarkOf | null; onAll?: () => void; as?: (c: RoundChange) => RoundChange['kind'] | null }) {
  const m = round.model, whole = m.changes.length >= changesIn(round), kindOf = (c: RoundChange): RoundChange['kind'] => (whole && as?.(c)) || c.kind
  // Beside a number of pieces, what nobody builds is said apart (lib/workspace/round/parts).
  const mine = as && whole ? m.changes.filter((c) => isPiece(c.el.c)) : m.changes, frame = as && whole ? m.changes.filter((c) => !isPiece(c.el.c)) : []
  const { t: seen } = useSeen()
  const r = useR(), text = useRoundText(), counts = mark ? OF[mark].flatMap((kind) => { const n = whole ? m.changes.filter((c) => c.kind === kind && markOf(c) === mark).length : kind === 'type_changed' || kind === 'properties_changed' || kind === 'relations_changed' ? 0 : m.byKind[kind] ?? 0; return n ? [{ kind, n }] : [] }) : as && whole ? KINDS.flatMap((kind) => { const n = mine.filter((c) => kindOf(c) === kind).length; return n ? [{ kind, n }] : [] }) : kindCounts(round), split = partsOf(round), parts = !split ? null : !frame.length ? split : ((built) => (built && built < mine.length ? { built, data: mine.length - built } : null))(mine.filter(isBuilt).length)
  const kindName = (k: string): string => (text.t as unknown as (key: string) => string)(`rc.kind.${k}`)
  const groups = useMemo(() => counts.map(({ kind, n }): RowGroup<RoundChange> => ({ id: kind, title: kindName(kind), n, rows: mine.filter((c) => kindOf(c) === kind && (!mark || markOf(c) === mark)) })), [round, text.t, mark]) // eslint-disable-line react-hooks/exhaustive-deps
  const only = (built: boolean): RowGroup<RoundChange>[] => groups.flatMap((g) => { const rows = g.rows.filter((c) => isBuilt(c) === built); return rows.length ? [{ ...g, n: rows.length, rows }] : [] })
  // Hundreds that changed only in their data buried the few that are something else on site.
  const [first, rest] = useMemo(() => (parts ? [only(true), only(false)] : [groups, []]), [groups]) // eslint-disable-line react-hooks/exhaustive-deps
  const rows = (l: RowGroup<RoundChange>[]): ReactNode => <Rows groups={l} rowId={(c) => lookAtChange(c).key} chosen={chosen} look={canSeeChange} onLook={onLook} alike={alikeChange} last={helperChange}
    row={(c, many) => <><Element el={c.el} text={text} was={nameBefore(c)} many={many} />{c.kind !== 'added' && c.kind !== 'removed' && !(nameBefore(c) && !c.el.n) && <span className="block text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{changeText(r, text, c)}</span>}</>} />
  const n = m.notCompared, lost = [
    n.noIdentity > 0 && r('Without an identifier, or with one that is repeated: {{n}}', { n: fmtInt(n.noIdentity) }),
    n.unreadable > 0 && r('Lines of the file that could not be read: {{n}}', { n: fmtInt(n.unreadable) }),
    n.noGeometry > 0 && r('Without a shape that can be measured: {{n}}', { n: fmtInt(n.noGeometry) }),
    n.meshOnly > 0 && r('Same size, but drawn in another way: {{n}}', { n: fmtInt(n.meshOnly) }),
    !!n.notRecognised?.before && r('From the version before and not recognised in this one: {{n}}', { n: fmtInt(n.notRecognised.before) }),
    !!n.notRecognised?.after && r('In this version and not recognised in the one before: {{n}}', { n: fmtInt(n.notRecognised.after) }),
  ].filter(Boolean) as string[]
  if (mark && !m.failure) return <div data-testid="only-changes" data-only={mark}>
    <p className="mb-3 flex flex-wrap items-center gap-x-4 text-[13px]"><span className="inline-flex items-center gap-1.5"><Mark of={mark} />{seen(ONLY[mark])}</span><button type="button" onClick={onAll} className="min-h-[44px] sm:min-h-[28px] text-[var(--accent-text)] hover:underline rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]">{seen('See every change')}</button></p>
    {rows(groups)}{!whole && <p className="mt-3 text-[13px] text-[var(--text-dim)]">{r('Only the first {{n}} are listed. The numbers count them all.', { n: fmtInt(m.changes.length) })}</p>}
  </div>
  if (m.failure) return <p className="py-8 text-[15px] text-[var(--text-dim)]">{r('The two models were not compared.')}</p>
  return (
    <>
      {m.originShift && <p className="mb-3 text-[13px] text-[var(--text-dim)]">{r('The whole model moved {{d}} m. That is not counted element by element.', { d: text.num(Math.hypot(...m.originShift), 2) })}</p>}
      {!!m.turn && <p data-testid="whole-turn" className="mb-3 text-[13px] text-[var(--text-dim)]">{r('The whole model turned {{deg}}. That is not counted element by element.', { deg: `${text.num(Math.abs(m.turn), 1)}°` })}</p>}
      {m.place && <p className="mb-3 text-[13px] text-[var(--text)]">{r('The file says another place on the map than before. Check that it is right.')}</p>}
      {!groups.length && !frame.length && !m.place && <p className="py-8 text-[15px] text-[var(--text-dim)]">{complete(round) ? r('Nothing changed in the model.') : r('No changes in what could be compared.')}</p>}
      {first.length > 0 && rows(first)}
      {parts && <details data-testid="only-data" className="group/data mt-2"><summary className="list-none cursor-pointer flex items-start gap-2 min-h-[44px] py-2.5 rounded-[6px] text-[13px] text-[var(--text-dim)] hover:text-[var(--text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]"><ChevronRight aria-hidden size={15} className="mt-[3px] shrink-0 motion-safe:transition-transform group-open/data:rotate-90" />{r('Only their data changed: {{n}}', { n: fmtInt(parts.data) })}</summary>{rows(rest)}</details>}
      {frame.length > 0 && <details data-testid="not-pieces" className="group/data mt-2"><summary className="list-none cursor-pointer flex items-start gap-2 min-h-[44px] py-2.5 rounded-[6px] text-[13px] text-[var(--text-dim)] hover:text-[var(--text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]"><ChevronRight aria-hidden size={15} className="mt-[3px] shrink-0 motion-safe:transition-transform group-open/data:rotate-90" />{r('Openings, storeys and connections: {{n}}', { n: fmtInt(frame.length) })}</summary>{rows(KINDS.flatMap((kind): RowGroup<RoundChange>[] => { const l = frame.filter((c) => kindOf(c) === kind); return l.length ? [{ id: `frame ${kind}`, title: kindName(kind), n: l.length, rows: l }] : [] }))}</details>}
      {m.changes.length < frame.length + groups.reduce((s, g) => s + g.n, 0) && <p className="mt-3 text-[13px] text-[var(--text-dim)]">{r('Only the first {{n}} are listed. The numbers count them all.', { n: fmtInt(m.changes.length) })}</p>}
      {lost.length > 0 && <div className="mt-4 text-[13px] text-[var(--text-dim)]"><p className="font-medium text-[var(--text)]">{r('Not compared')}</p><ul className="mt-1 space-y-1">{lost.map((x) => <li key={x}>{x}</li>)}</ul></div>}
    </>
  )
}
