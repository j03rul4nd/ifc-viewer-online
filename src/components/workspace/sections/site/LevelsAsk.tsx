// What is asked of the floors of several files: whether they are the same. Two
// that have the same name and height are drawn together and nothing is asked.

import type { Asked } from '../../../../lib/evidence/levels'
import type { Telling } from '../../../../lib/evidence/rows'
import type { Project } from '../../../../lib/workspace/projects/model'
import { chainText } from '../round/words'
import { useR } from '../round/strings'
import { Primary, Quiet } from '../../ui'
import { useS } from './strings'

/** Less than this, with the same name, there is nothing to decide. */
const SAME_FLOOR_M = 0.02
export const worthAsking = (l: readonly Asked[]): Asked[] => l.filter((q) => q.ask !== 'same' || Math.abs(q.dz) > SAME_FLOOR_M)

const answer = (l: readonly Asked[], yes: boolean): Telling<'level'>[] => l.map((q) => (q.ask === 'renamed' ? { id: q.a, kind: 'level', set: yes ? { into: q.b } : { not: [q.b] } } : { id: q.b, kind: 'level', set: yes ? { into: q.a } : { not: [q.a] } }))

export default function LevelsAsk({ project, asked, onAnswer }: { project: Project; asked: readonly Asked[]; onAnswer: (what: Telling<'level'>[], yes: boolean) => void }) {
  const { t, many } = useS(), r = useR(), file = (s: string): string => chainText(r, project, { stream: s }) || project.name
  const by = new Map<string, Asked[]>(); for (const q of worthAsking(asked)) { const k = `${q.ask === 'renamed' ? 'renamed' : ''}|${q.streams.join('|')}`; by.set(k, [...(by.get(k) ?? []), q]) }
  return <>{[...by].map(([k, l]) => {
    const cm = l.map((q) => Math.round(Math.abs(q.dz) * 100)), low = Math.min(...cm), high = Math.max(...cm), one = l.every((q) => Math.sign(q.dz) === Math.sign(l[0].dz)) && low > 0, by = low === high ? `${low} cm` : `${low}–${high} cm`, [a, b] = l[0].streams.map(file)
    return (
      <div key={k} role="group" data-testid="site-levels-ask" className="mb-3 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-[14px]">
        <p className="leading-snug">{l[0].ask === 'renamed' ? many('In this version of {{file}} {{n}} floor has another name, at the same height./In this version of {{file}} {{n}} floors have another name, at the same height.', l.length, { file: a }) : high === 0 ? t('The floors of {{b}} are at the same height as the ones of {{a}}.', { a, b }) : !one ? t('The floors of {{b}} are almost at the height of the ones of {{a}}.', { a, b }) : l[0].dz < 0 ? t('The floors of {{b}} are {{by}} lower than the ones of {{a}}.', { a, b, by }) : t('The floors of {{b}} are {{by}} higher than the ones of {{a}}.', { a, b, by })} <span className="font-medium">{many('Is it the same?/Are they the same?', l.length)}</span></p>
        <ul className="mt-1.5 flex flex-wrap gap-x-5 text-[13px] text-[var(--text-dim)]">{l.map((q) => <li key={q.a + q.b}>{q.names[0] === q.names[1] ? q.names[0] : `${q.names[0]} ${q.ask === 'renamed' ? '→' : '='} ${q.names[1]}`}</li>)}</ul>
        <div className="mt-2.5 flex flex-wrap gap-2"><Primary className="!h-[44px] sm:!h-[34px]" onClick={() => onAnswer(answer(l, true), true)}>{many('Yes, it is the same/Yes, they are the same', l.length)}</Primary><Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => onAnswer(answer(l, false), false)}>{many('No, it is another one/No, they are others', l.length)}</Quiet></div>
      </div>
    )
  })}</>
}
