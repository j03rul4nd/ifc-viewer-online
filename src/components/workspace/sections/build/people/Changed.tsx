// How the plan and the days of the work have changed, and who changed them.

import { useState } from 'react'
import { tellRows, untellRows, valueOf, type Row } from '../../../../../lib/evidence/rows'
import type { Change } from '../../../../../lib/workspace/build-people/changes'
import { deliveryIn, ME } from '../../../../../lib/workspace/work/work-all'
import { Quiet } from '../../../ui'
import { shortMoment } from '../../../dates'
import type { All } from '../../all-work/data'
import { link } from './Rows'
import { dayText, useP } from './strings'

const PAGE = 30
export default function Changed({ list, rows, all, projectId, looks, onOpen, versions }: { list: readonly Change[]; rows: readonly Row[]; all: All; projectId: string; looks: boolean; onOpen: (key: string) => void; /** Of the models: when each one came. */ versions: ReadonlyArray<{ at: string; name: string }> }) {
  const { t, lang } = useP(), [n, setN] = useState(PAGE), every = [...list, ...versions.map((v) => ({ what: 'version' as const, by: '', ...v }))].sort((a, b) => (a.at < b.at ? 1 : -1))
  // What is taken back can be put again: the same words, said now.
  const back = async (line: string): Promise<void> => {
    const its = rows.flatMap((r) => r.said.filter((l) => l.id === line).map((l) => ({ id: r.id, kind: r.kind, set: l.set }))), ok = await untellRows(projectId, line)
    if (ok) all.say(t('Taken back.'), async () => (await tellRows(projectId, all.me, 'person', its)) !== null); else all.say(t('It was not saved: this browser has no room left.'), null, true)
  }
  const live = (line: string): boolean => rows.some((r) => r.said.some((l) => l.id === line && !l.undone) && !!valueOf(r))
  if (!every.length) return <p className="px-4 pb-3 text-[13px] text-[var(--text-dim)]">{t('Nothing has changed yet.')}</p>
  return <>
    <ul className="k-rows">{every.slice(0, n).map((c, i) => {
      const e = c.what === 'due' ? all.by.get(c.key) : undefined, who = c.by === ME ? all.name(ME) : c.by, undone = 'undone' in c && c.undone
      const says = c.what === 'version' ? t('New version: {{name}}', { name: c.name }) : c.what === 'days' ? (c.label ? t('Days of {{name}}', { name: c.label }) : t('Days of the file again')) : c.what === 'plan' ? (c.label ? t('This plan counts: {{name}}', { name: c.label }) : t('No plan is said to count')) : ''
      return <li key={`${c.at}${i}`} className="px-4 py-2 text-[13px]">
        {c.what === 'due' ? <button type="button" onClick={() => onOpen(c.key)} className="block w-full text-left [overflow-wrap:anywhere] hover:underline underline-offset-2">{e?.title} <span className="tabular-nums">{c.was ? `${dayText(c.was, lang)} → ` : '→ '}{c.to ? dayText(c.to, lang) : t('No day')}</span></button> : <span className={`block [overflow-wrap:anywhere] ${undone ? 'line-through text-[var(--text-dim)]' : ''}`}>{says}</span>}
        <span className="flex items-center gap-3 text-[12px] text-[var(--text-dim)]"><span className="flex-1">{[who, shortMoment(c.at)].filter(Boolean).join(', ')}{undone && ` · ${t('Taken back')}`}</span>
          {!looks && (c.what === 'days' || c.what === 'plan') && !undone && live(c.line) && <button type="button" onClick={() => void back(c.line)} className={link}>{t('Undo')}</button>}
          {!looks && c.what === 'due' && c.was && e && !deliveryIn(e) && e.due === c.to && <button type="button" onClick={() => void all.act([[e, { due: c.was! }]])} className={link}>{t('Undo')}</button>}</span>
      </li> })}</ul>
    {every.length > n && <div className="px-4 pt-2"><Quiet onClick={() => setN(n + PAGE * 3)}>{t('See more')}</Quiet></div>}
  </>
}
