// Up to four plans of the job, one beside the other, with what each one does. The
// longest and the shortest are said in words; which one is good is said by a
// person, with a reason, and can be taken back.

import { useMemo, useState } from 'react'
import { Check, X } from 'lucide-react'
import { tellRows, untellRows, type Telling } from '../../../../lib/evidence/rows'
import { isoDay, type Day } from '../../../../lib/workspace/build/days'
import type { Job } from '../../../../lib/workspace/build/join'
import { factsOf, movesOf, PLAN_ROW, SOON, type Facts } from '../../../../lib/workspace/build/plans'
import { isOpen } from '../../../../lib/workspace/issues/model'
import { useIssues } from '../../../../lib/workspace/issues/store'
import { loadPerson } from '../../../../lib/workspace/projects/gate'
import { Dialog, fmtInt, inputClass, Primary, Quiet } from '../../ui'
import { shortDay } from './say'
import { useB } from './strings'
import { NOW, type UsePlans } from './usePlans'

export const MOST_PLANS = 4
interface Props { projectId: string; /** May only look. */ looks: boolean; plans: UsePlans; chosen: readonly string[]; onChosen: (l: string[]) => void; day: Day; /** Seen in the 3D against what is on the page: over it, or beside. */ against: string; onAgainst: (key: string) => void; onClose: () => void; onNote: (text: string, undo: string) => void }
type Num = 'workdays' | 'dated' | 'undated' | 'most' | 'empty' | 'soon' | 'issues' | 'first' | 'last'
const numOf = (f: Facts, k: Num): number => (k === 'soon' ? f.soon.length : k === 'issues' ? f.issues.length : f[k])

export default function Plans(p: Props) {
  const { t, many, lang } = useB(), issues = useIssues(), [why, setWhy] = useState<{ key: string; text: string } | null>(null), [bad, setBad] = useState(false), { plans, chosen } = p, { lines, jobFor, counts } = plans
  const mine = useMemo(() => (issues ?? []).filter((i) => i.projectId === p.projectId).map((i) => ({ id: i.guid, open: isOpen(i), guids: i.elements.map((e) => e.g) })), [issues, p.projectId])
  const cols = useMemo(() => [NOW, ...chosen.filter((k) => k !== NOW)].slice(0, MOST_PLANS).flatMap((key) => { const line = lines.find((l) => l.key === key), job = jobFor(key); return line ? [{ key, line, job }] : [] }), [chosen, lines, jobFor])
  const facts = useMemo(() => cols.map((c) => (typeof c.job === 'object' ? factsOf(c.job, mine, p.day) : null)), [cols, mine, p.day]), base = cols[0]?.job, moves = useMemo(() => cols.map((c, i) => (i && typeof c.job === 'object' && typeof base === 'object' ? movesOf(base as Job, c.job) : null)), [cols, base])
  const upTo = Math.max(0, cols.length), day = (d: Day): string => shortDay(d, lang)
  const rows: Array<{ k: Num; name: string; how: string; say: (f: Facts) => string; low: string; high: string }> = [
    { k: 'first', name: t('First day'), how: '', say: (f) => day(f.first), low: t('begins first'), high: t('begins last') },
    { k: 'last', name: t('Last day'), how: '', say: (f) => day(f.last), low: t('ends first'), high: t('ends last') },
    { k: 'workdays', name: t('Working days'), how: t('From Monday to Friday, from the first to the last. Holidays are not known.'), say: (f) => fmtInt(f.workdays), low: t('the shortest'), high: t('the longest') },
    { k: 'dated', name: t('Pieces with a day'), how: '', say: (f) => fmtInt(f.dated), low: t('the fewest'), high: t('the most') },
    { k: 'undated', name: t('Pieces without a day'), how: '', say: (f) => fmtInt(f.undated), low: t('the fewest'), high: t('the most') },
    { k: 'most', name: t('Most pieces at once'), how: t('In the works in the same week.'), say: (f) => `${fmtInt(f.most)} · ${t('week of {{day}}', { day: day(f.week) })}`, low: t('the fewest'), high: t('the most') },
    { k: 'empty', name: t('Weeks with nothing'), how: t('Between the first and the last, with no piece in the works.'), say: (f) => fmtInt(f.empty), low: t('the fewest'), high: t('the most') },
    { k: 'soon', name: t('Pieces that begin too soon'), how: t('Before what they wait for has ended, by the tasks of the files.'), say: (f) => fmtInt(f.soon.length), low: t('the fewest'), high: t('the most') },
    { k: 'issues', name: t('Open issues in their way'), how: t('On pieces that begin in the {{n}} days from {{day}}.', { n: SOON, day: day(p.day) }), say: (f) => fmtInt(f.issues.length), low: t('the fewest'), high: t('the most') },
  ]
  /** The lowest and the highest are said only when they are not all the same. */
  const word = (r: (typeof rows)[number], f: Facts): string => { const l = facts.flatMap((x) => (x ? [numOf(x, r.k)] : [])), a = Math.min(...l), b = Math.max(...l), n = numOf(f, r.k); return l.length < 2 || a === b ? '' : n === a ? r.low : n === b ? r.high : '' }
  const keep = async (): Promise<void> => { if (!why) return; const line = lines.find((l) => l.key === why.key)!, id = await tellRows(p.projectId, loadPerson(), 'person', [{ id: PLAN_ROW, kind: 'plan', set: { plan: planKey(why.key, plans), name: line.name, why: why.text.trim(), gone: false } } as Telling]).catch(() => null); if (id === null) { setBad(true); return } setWhy(null); setBad(false); p.onNote(t('{{name}} is the plan that counts.', { name: line.name }), id) }
  const free = lines.filter((l) => l.key !== NOW && !chosen.includes(l.key)), cell = 'px-3 py-2 align-top text-left', dim = 'block text-[12px] text-[var(--text-dim)]', ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]'
  return (
    <section data-testid="build-plans" aria-label={t('Versions of the plan')} className="mt-5">
      <header className="flex items-center gap-2"><h2 className="flex-1 text-[15px] font-semibold">{t('Versions of the plan')}</h2><button type="button" aria-label={t('Close')} title={t('Close')} onClick={p.onClose} className={`grid place-items-center w-11 h-11 sm:w-8 sm:h-8 rounded-[8px] text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] ${ring}`}><X aria-hidden size={16} /></button></header>
      {lines.length < 2 ? <p className="mt-1 max-w-[64ch] text-[13px] text-[var(--text-dim)]">{t('There is only one. When you bring another table with days, or another version of a model, the one of before stays here to compare.')}</p> : <>
        {/* On a phone the table goes sideways inside its box, and the page does not. */}
        <div className="mt-2 overflow-x-auto rounded-[8px] border border-[var(--border)]" tabIndex={0} role="group" aria-label={t('Versions of the plan')}>
          <table className="w-full border-collapse text-[13px]" style={{ minWidth: 170 + upTo * 170 }}>
            <thead><tr className="border-b border-[var(--border)]"><th scope="col" className={`${cell} w-[190px]`}><span className="sr-only">{t('What is counted')}</span></th>
              {cols.map((c) => <th key={c.key} scope="col" className={`${cell} font-medium border-l border-[var(--hair,var(--border))]`}>
                <span className="flex items-start gap-1"><span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{c.line.name}<span className={`${dim} font-normal`}>{c.key === NOW ? [t('On the page now'), c.line.sub].filter(Boolean).join(' · ') : c.line.sub}</span></span>{c.key !== NOW && <button type="button" aria-label={t('Take {{name}} out', { name: c.line.name })} title={t('Take {{name}} out', { name: c.line.name })} onClick={() => p.onChosen(chosen.filter((k) => k !== c.key))} className={`k-still grid place-items-center w-11 h-11 -m-2.5 sm:w-7 sm:h-7 sm:-m-1 rounded-[6px] text-[var(--text-dim)] hover:text-[var(--text)] ${ring}`}><X aria-hidden size={13} /></button>}</span>
              </th>)}</tr></thead>
            <tbody>
              {rows.map((r) => <tr key={r.k} className="border-b border-[var(--hair,var(--border))]"><th scope="row" className={`${cell} font-normal`}>{r.name}{r.how && <span className={dim}>{r.how}</span>}</th>
                {cols.map((c, i) => { const f = facts[i]; return <td key={c.key} className={`${cell} tabular-nums border-l border-[var(--hair,var(--border))]`}>{f ? <>{r.say(f)}{word(r, f) && <span className={dim}>{word(r, f)}</span>}</> : r.k === 'first' ? <span className="text-[var(--text-dim)]">{c.job === 'reading' ? t('Reading its days…') : c.job === 'gone' ? t('Its file is no longer in Files.') : t('It says no days of these models.')}</span> : '—'}</td> })}</tr>)}
              <tr className="border-b border-[var(--hair,var(--border))]"><th scope="row" className={`${cell} font-normal`}>{t('What moves')}<span className={dim}>{t('Against the one on the page: the last day of each piece.')}</span></th>
                {cols.map((c, i) => { const m = moves[i]; return <td key={c.key} className={`${cell} tabular-nums border-l border-[var(--hair,var(--border))]`}>{!m ? '—' : !m.later.length && !m.earlier.length && !m.onlyHere.length && !m.onlyThere.length ? t('Nothing moves.') : <>{m.later.length > 0 && <span className="block">{many('{{n}} later/{{n}} later', m.later.length)}</span>}{m.earlier.length > 0 && <span className="block">{many('{{n}} earlier/{{n}} earlier', m.earlier.length)}</span>}{m.most > 0 && <span className={dim}>{many('at most {{n}} day/at most {{n}} days', m.most)}</span>}{m.onlyHere.length > 0 && <span className={dim}>{many('{{n}} only here/{{n}} only here', m.onlyHere.length)}</span>}{m.onlyThere.length > 0 && <span className={dim}>{many('{{n}} without a day here/{{n}} without a day here', m.onlyThere.length)}</span>}</>}</td> })}</tr>
              <tr><td className={cell} />{cols.map((c, i) => { const is = counts && counts.plan === planKey(c.key, plans); return <td key={c.key} className={`${cell} border-l border-[var(--hair,var(--border))]`}><div className="grid justify-items-start gap-1.5">
                {is && <p className="text-[13px]"><span className="inline-flex items-center gap-1.5 font-medium"><Check aria-hidden size={14} />{t('This is the one that counts')}</span><span className={dim}>{[counts.by, day(isoDay(counts.at)!)].filter(Boolean).join(', ')}</span>{counts.why && <span className="block mt-0.5 [overflow-wrap:anywhere]">{counts.why}</span>}</p>}
                {i > 0 && facts[i] && <Quiet aria-pressed={p.against === c.key} onClick={() => p.onAgainst(p.against === c.key ? '' : c.key)}>{p.against === c.key ? t('Stop comparing') : t('See it in the 3D')}</Quiet>}
                {!is && !p.looks && facts[i] && <Quiet className="!h-auto min-h-[44px] sm:!min-h-[34px] !whitespace-normal text-left" onClick={() => { setBad(false); setWhy({ key: c.key, text: '' }) }}>{t('It is the one that counts…')}</Quiet>}
              </div></td> })}</tr>
            </tbody>
          </table>
        </div>
        {free.length > 0 && cols.length < MOST_PLANS && <label className="mt-3 block text-[13px] text-[var(--text-dim)]">{t('Add another one')}<select value="" onChange={(e) => { if (e.target.value) p.onChosen([...chosen, e.target.value]) }} className={`${inputClass} mt-0.5 block !w-auto max-w-full`}><option value="">{t('Choose one')}</option>{free.map((l) => <option key={l.key} value={l.key}>{[l.name, l.sub].filter(Boolean).join(' · ')}</option>)}</select></label>}
        <p className="mt-2 max-w-[70ch] text-[12px] text-[var(--text-dim)]">{t('A plan of before is read on the models of now. Which one is better is not said here: it depends on the job.')}</p>
      </>}
      {why && <Dialog title={t('The plan that counts')} onClose={() => setWhy(null)} footer={<><Quiet onClick={() => setWhy(null)}>{t('Cancel')}</Quiet><Primary disabled={!why.text.trim()} onClick={() => void keep()}>{t('Keep it')}</Primary></>}>
        <p className="text-[13px] [overflow-wrap:anywhere]">{lines.find((l) => l.key === why.key)?.name}</p>
        <label className="mt-3 block text-[13px]">{t('Why this one?')}<textarea autoFocus rows={3} maxLength={600} value={why.text} onChange={(e) => setWhy({ ...why, text: e.target.value })} className={`${inputClass} mt-1 !h-auto py-2`} /></label>
        <p className="mt-2 text-[12px] text-[var(--text-dim)]">{t('It is kept with your name and the day. It changes no plan.')}</p>
        {bad && <p role="alert" className="mt-2 text-[13px] text-[var(--danger)]">{t('It could not be kept: this browser has no room left.')}</p>}
      </Dialog>}
    </section>
  )
}
/** The one on the page is, tomorrow, the one that was brought last: it is kept by that name. */
const planKey = (key: string, p: UsePlans): string => (key === NOW ? p.nowKey : key)
