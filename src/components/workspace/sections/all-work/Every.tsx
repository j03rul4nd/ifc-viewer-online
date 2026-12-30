// How often something comes back, in words, and the way to say it.

import { EVERIES, type Every } from '../../../../lib/workspace/work/extra'
import type { Entry } from '../../../../lib/workspace/work/work-all'
import { inputClass } from '../../ui'
import type { All } from './data'
import { useA, type At } from './strings'

export const everyText = (a: At, e: Every): string => (e === 'day' ? a('every day') : e === 'week' ? a('every week') : e === '2weeks' ? a('every two weeks') : a('every month'))

export function EveryPick({ e, all }: { e: Entry; all: All }) {
  const a = useA()
  return <select aria-label={a('It comes back')} value={e.every ?? ''} onChange={(x) => { const every = x.target.value as Every | ''; void all.act([[e, { every, ...(every && !e.due ? { due: all.today } : {}) }]]) }} className={inputClass}>
    <option value="">{a('No, only this time')}</option>{EVERIES.map((x) => <option key={x} value={x}>{everyText(a, x)}</option>)}
  </select>
}
