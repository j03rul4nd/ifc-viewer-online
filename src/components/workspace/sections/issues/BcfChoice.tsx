// What a BCF brings to an issue that is here: said in a line, and what is
// different in both, one next to the other to choose from.

import type { ReactNode } from 'react'
import { tagOf } from '../../../../lib/workspace/share/number'
import { useTeamTx, type TeamTx } from '../team/i18n'
import type { Issue, Priority, Status } from '../../../../lib/workspace/issues/model'
import { askKey, type Returned } from '../../../../lib/workspace/bcf/bring'
import { pictureKey, wordsKey, type FieldName, type Value } from '../../../../lib/workspace/bcf/back'
import { paperKey, type Paper } from '../../../../lib/workspace/bcf/papers'
import { fmtBytes } from '../../../../lib/workspace/cde/model'
import { theirsOf } from '../../../../lib/workspace/bcf/words'
import { useB, type BcfWords } from './bcf-strings'
import { eventWords, useE, type Say } from './event-strings'
import { dayText, dueLabel, priorityText, statusText, whoLabel } from './shared'

export const fieldText = (tt: TeamTx, { b }: BcfWords, f: FieldName): string => ({ title: () => tt('Title'), description: () => tt('Description'), status: () => tt('Status'), priority: () => tt('Priority'), assignee: () => whoLabel(tt), due: () => dueLabel(tt), type: () => b('Kind'), labels: () => b('Labels') })[f]()
export const valueText = (tt: TeamTx, { b }: BcfWords, f: FieldName, v: Value): string => (Array.isArray(v) ? v.join(', ') : f === 'status' ? statusText(tt, v as Status) : f === 'priority' ? priorityText(tt, v as Priority) : f === 'due' && v ? dayText(v) : v ?? '') || b('Empty')

/** With the word of the file, when it is not ours. */
const theirText = (tt: TeamTx, w: BcfWords, e: Say, f: FieldName, r: Returned, v: Value): string => { const said = valueText(tt, w, f, v), word = f === 'status' || f === 'priority' ? theirsOf(r.topic.status, r.topic.priority)?.[f] : ''; return word ? `${said} · ${e('in the file: {{word}}', { word })}` : said }

export function newsText(tt: TeamTx, w: BcfWords, r: Returned, next: Partial<Issue>): string {
  const { many } = w, { issue, topic, back } = r, e = eventWords(w.lang)
  return [
    ...back.take.map((f) => `${fieldText(tt, w, f)}: ${valueText(tt, w, f, issue[f])} → ${theirText(tt, w, e, f, r, next[f])}`),
    ...(back.terms ? (['status', 'priority'] as const).flatMap((f) => (back.take.includes(f) || !next.theirs?.[f] || next.theirs[f] === issue.theirs?.[f] ? [] : [`${fieldText(tt, w, f)}: ${theirText(tt, w, e, f, r, next[f])}`])) : []),
    back.comments.length && many('{{n}} comment/{{n}} comments', back.comments.length), back.edited.length && many('{{n}} comment edited/{{n}} comments edited', back.edited.length), back.shots.length && many('{{n}} picture/{{n}} pictures', back.shots.length),
    back.views.length && many('{{n}} view/{{n}} views', back.views.length), back.elements.length && many('{{n}} element/{{n}} elements', back.elements.length),
  ].filter(Boolean).join(' · ') || topic.title
}

const radio = 'min-h-[44px] sm:min-h-[34px] min-w-0 flex-1 rounded-[8px] border px-3 py-1.5 text-left text-[13px] [overflow-wrap:anywhere] cursor-pointer has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--accent)]'
/** `papers`: the ones that came in the place of another. */
export function Choice({ r, papers, seen, chosen, set }: { r: Returned; papers: readonly Paper[]; seen: Readonly<Record<string, string>>; chosen: ReadonlySet<string>; set: (k: string, theirs: boolean) => void }) {
  const tt = useTeamTx(), w = useB(), { b } = w, e = useE()
  const picture = (url: string | undefined): ReactNode => (url ? <img src={url} alt={b('Picture')} className="mt-1 block max-h-[160px] w-full rounded-[6px] object-contain bg-[var(--surface-2)]" /> : b('Not seen: something in it is covered.'))
  const rows: Array<{ key: string; name: string; here: ReactNode; there: ReactNode }> = [
    ...r.back.ask.map((a) => ({ key: a.field as string, name: fieldText(tt, w, a.field), here: valueText(tt, w, a.field, a.ours), there: theirText(tt, w, e, a.field, r, a.theirs) })),
    ...r.back.words.map((x) => ({ key: wordsKey(x.guid), name: x.by ? b('Comment by {{who}}, changed by {{other}}', { who: x.author || b('No name'), other: x.by }) : b('Comment by {{who}}, changed outside. The file does not say by whom.', { who: x.author || b('No name') }), here: x.ours, there: x.theirs || b('Empty') })),
    ...r.back.pictures.map((x) => ({ key: pictureKey(x.guid), name: b('Picture'), here: picture(seen[x.guid]), there: picture(x.theirs) })),
    ...papers.map((x) => ({ key: paperKey(x.id), name: b('Attached file. If you choose the new one, both stay.'), here: x.instead!.name, there: `${x.name} · ${fmtBytes(x.b.length, w.lang)}` })),
  ]
  return (
    <li className="flex flex-col gap-2">
      <p className="text-[13.5px] font-medium [overflow-wrap:anywhere]">{tagOf(r.issue, ' · ')}{r.issue.title}</p>
      {rows.map((a) => {
        const k = askKey(r.issue.guid, a.key), theirs = chosen.has(k)
        return (
          <fieldset key={k} className="min-w-0">
            <legend className="mb-1 text-[12.5px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{a.name}</legend>
            <div className="flex flex-col sm:flex-row gap-2">
              {([[false, b('Here'), a.here], [true, b('In the file'), a.there]] as const).map(([t, where, v]) => (
                <label key={String(t)} className={`${radio} ${theirs === t ? 'border-[var(--accent)] bg-[var(--surface-2)]' : 'border-[var(--border-control)]'}`}>
                  <input type="radio" className="sr-only" name={k} checked={theirs === t} onChange={() => set(k, t)} />
                  <span className="block text-[12px] text-[var(--text-dim)]">{theirs === t ? '✓ ' : ''}{where}</span>{typeof v === 'string' ? <span className="line-clamp-4">{v}</span> : v}
                </label>
              ))}
            </div>
          </fieldset>
        )
      })}
    </li>
  )
}
