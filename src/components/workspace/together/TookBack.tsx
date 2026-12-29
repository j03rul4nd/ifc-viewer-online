// What somebody had passed and took back: a line in the bell instead of a notice
// that disappears, and a line on the copy that was kept.

import { useSyncExternalStore } from 'react'
import type { ApiColleague } from '../../../lib/cloud/together-api'
import { nameOf, useTogether } from '../../../lib/workspace/live/together'
import { readBack, useTakenBack, type Back } from '../../../lib/workspace/pass/back'
import { cameOf, onCame } from '../../../lib/workspace/pass/came'
import { hourOf, shortDay } from '../dates'
import { small } from './bits'
import Face, { firstName } from './Face'
import { useG } from './strings'

const whenOf = (at: string): string => (new Date(at).toDateString() === new Date().toDateString() ? hourOf(at) : `${shortDay(at.slice(0, 10))}, ${hourOf(at)}`)
export const useBackLines = (): Back[] => useTakenBack().filter((x) => !x.read)
export function BackRows({ l, people }: { l: readonly Back[]; people: readonly ApiColleague[] }) {
  const g = useG(); if (!l.length) return null
  return <ul className="divide-y divide-[var(--border)] border-b border-[var(--border)]">{l.map((x) => { const name = nameOf(x.from, people), who = firstName(name) || g('Somebody'); return (
    <li key={x.id} data-notice="back" className="flex items-start gap-3 px-4 py-3 text-[13px]"><Face name={name} size={32} />
      <div className="min-w-0 flex-1"><p className="leading-snug [overflow-wrap:anywhere]">{x.title ? g('{{who}} took back “{{what}}”.', { who, what: x.title }) : g('{{who}} took back what they had passed you.', { who })}</p>{x.at && <p className="mt-0.5 text-[12px] text-[var(--text-dim)]">{whenOf(x.at)}</p>}</div>
      <button type="button" className={small} onClick={() => readBack(x.id)}>{g('Understood')}</button>
    </li>) })}</ul>
}
/** On a paper of a project: `id` is what it holds. */
export function CameBack({ id, className = '' }: { id: string; className?: string }) {
  const g = useG(), { people } = useTogether(), key = useSyncExternalStore(onCame, () => { const c = cameOf(id); return c?.back ? `${c.from}|${c.back}` : '' }, () => ''); if (!key) return null
  const [from, back] = key.split('|')
  return <p data-testid="came-back" className={`text-[13px] text-[var(--warn)] [overflow-wrap:anywhere] ${className}`}>{g('{{who}} took this back on {{when}}. This copy stays.', { who: firstName(nameOf(from, people)) || g('Somebody'), when: `${shortDay(back.slice(0, 10))}, ${hourOf(back)}` })}</p>
}
