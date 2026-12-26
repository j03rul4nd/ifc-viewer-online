// The columns that two models draw: how many agree, which ones do not and which
// only one has. Said when the models are in their place, and not before: with
// one of them moved, every column would be out.

import { useMemo } from 'react'
import { Quiet } from '../../ui'
import { csvCell } from '../../../../lib/meeting/minutes'
import { twinsOf, type Apart, type Post, type Twins } from '../../../../lib/evidence/twins'
import type { LevelFloor } from '../../../../lib/evidence/levels'
import type { Way } from '../../../../lib/workspace/round-affected/types'
import type { Delivery, Project } from '../../../../lib/workspace/projects/model'
import { saveBlob } from '../issues/shared'
import { wayText } from '../round/clash/affected-words'
import { useC } from '../round/clash/strings'
import { useR } from '../round/strings'
import { chainText } from '../round/words'
import { asks } from './Fits'
import { bandOf } from './RoomHolds'
import { useS } from './strings'
import type { Models } from './useModels'
import { distance } from './words'

const SHOWN = 12
export interface Pair { a: Delivery; b: Delivery; t: Twins }
/** Of the models that are known to be together, the pairs that both draw the columns. */
export function usePosts(models: Models): Pair[] {
  return useMemo(() => {
    if (!models.whole || models.doubt || models.seats.some(asks)) return []
    const l = models.seats.filter((s) => s.fit?.say !== 'unknown' || s.standing === 'used').flatMap((s) => { const m = models.got.get(s.d.id); return m && typeof m === 'object' && m.fit ? [{ d: s.d, marks: m.fit.marks }] : [] })
    return l.flatMap((x, i) => l.slice(i + 1).flatMap((y): Pair[] => { const t = twinsOf(x.marks, y.marks); return t ? [{ a: x.d, b: y.d, t }] : [] }))
  }, [models])
}
const wayOf = (p: Pick<Apart, 'dx' | 'dy'>): Way => ((Math.round((90 - (Math.atan2(p.dy, p.dx) * 180) / Math.PI) / 45) + 8) % 8) as Way
const plain = (n: string): string => n.replace(/:\d{4,}$/, '')

export default function Posts({ project, pairs, floors, lang, onSee }: { onSee: (g: string, floor: string) => void; project: Project; pairs: readonly Pair[]; floors: readonly LevelFloor[]; lang: string }) {
  const { t, many } = useS(), r = useR(), c = useC(); if (!pairs.length) return null
  const name = (d: Delivery): string => chainText(r, project, d) || d.fileName, floorOf = (p: Post): LevelFloor | undefined => { const foot = p.z - p.h / 2 + 0.3; return floors.find((f) => { const b = bandOf(f, floors); return !!b && foot >= b[0] - 0.05 && foot < b[1] }) }
  const called = (p: Post): string => plain(p.n ?? '') || t('Column'), at = (p: Post): string => { const f = floorOf(p); return f?.name || '' }
  const row = (p: Post, says: string, k: string) => { const f = floorOf(p); return <li key={k} className="flex flex-wrap items-center gap-x-2 leading-snug"><span className="min-w-0 [overflow-wrap:anywhere]">{[called(p), at(p)].filter(Boolean).join(', ')}{': '}{says}</span>{p.g && f && <Quiet className="!h-[44px] sm:!h-[28px]" onClick={() => onSee(p.g!, f.key)}>{t('See it on the plan')}</Quiet>}</li> }
  return <>{pairs.map(({ a, b, t: w }) => {
    const A = name(a), B = name(b), rows = [...w.apart.map((p, i) => ({ p: p.a, k: `p${i}`, says: t('in {{b}} it is {{by}} {{way}}', { b: B, by: distance(p.by, lang), way: wayText(c, wayOf(p)) }), by: p.by })), ...w.onlyA.map((p, i) => ({ p, k: `a${i}`, says: t('{{b}} does not have it', { b: B }), by: null })), ...w.onlyB.map((p, i) => ({ p, k: `b${i}`, says: t('{{b}} does not have it', { b: A }), by: null }))]
    const save = (): void => { const lines = [[t('Column'), 'GlobalId', t('Level'), 'X (m)', 'Y (m)', t('What it is'), t('Difference (m)')], ...rows.map((x) => [x.p.n ?? '', x.p.g ?? '', at(x.p), x.p.x.toFixed(3), x.p.y.toFixed(3), x.says, x.by === null ? '' : x.by.toFixed(3)])]; saveBlob(`${[project.name, A, B].join(' ').replace(/[\\/:*?"<>|]+/g, '-')}.csv`, new Blob([`\uFEFF${lines.map((l) => l.map(csvCell).join(',')).join('\r\n')}\r\n`], { type: 'text/csv;charset=utf-8' })) }
    const says = [many('{{n}} agrees/{{n}} agree', w.same), w.apart.length ? many('{{n}} is not in the same place/{{n}} are not in the same place', w.apart.length) : '', w.unlike ? many('{{n}} has another shape, and it cannot be said/{{n}} have another shape, and it cannot be said', w.unlike) : '', w.onlyA.length ? many('{{n}} only in {{a}}/{{n}} only in {{a}}', w.onlyA.length, { a: A }) : '', w.onlyB.length ? many('{{n}} only in {{a}}/{{n}} only in {{a}}', w.onlyB.length, { a: B }) : ''].filter(Boolean).join(' · ')
    return !rows.length ? <p key={`${a.id}|${b.id}`} data-testid="site-posts" data-n={0} className="mb-3 text-[13.5px] text-[var(--text-dim)]">{t('Columns of {{a}} and {{b}}: {{says}}', { a: A, b: B, says })}</p> : (
      <details key={`${a.id}|${b.id}`} data-testid="site-posts" data-n={rows.length} className="mb-3 text-[13.5px]">
        <summary className="cursor-pointer min-h-[44px] sm:min-h-[28px] inline-flex items-center rounded-[4px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]">{t('Columns of {{a}} and {{b}}: {{says}}', { a: A, b: B, says })}</summary>
        <p className="mt-1 text-[var(--text-dim)]">{t('Which of the two is right is not known here.')}</p>
        <ul className="mt-1 mb-2 m-0 p-0 list-none space-y-1.5">{rows.slice(0, SHOWN).map((x) => row(x.p, x.says, x.k))}</ul>
        {rows.length > SHOWN && <p className="mb-2 text-[var(--text-dim)]">{t('The rest is in the list.')}</p>}
        <Quiet className="!h-[44px] sm:!h-[34px]" onClick={save}>{t('Take the list to Excel')}</Quiet>
      </details>)
  })}</>
}

/** Of the column that was pressed. */
export function PostSaid({ project, pairs, g, lang }: { project: Project; pairs: readonly Pair[]; g: string; lang: string }) {
  const { t } = useS(), r = useR(), c = useC(), name = (d: Delivery): string => chainText(r, project, d) || d.fileName
  const said = pairs.flatMap(({ a, b, t: w }): string[] => {
    const p = w.apart.find((x) => x.a.g === g || x.b.g === g); if (p) { const mine = p.a.g === g; return [t('The same column in {{b}} is {{by}} {{way}}.', { b: name(mine ? b : a), by: distance(p.by, lang), way: wayText(c, wayOf(mine ? p : { dx: -p.dx, dy: -p.dy })) })] }
    return w.onlyA.some((x) => x.g === g) ? [t('{{b}} does not have this column.', { b: name(b) })] : w.onlyB.some((x) => x.g === g) ? [t('{{b}} does not have this column.', { b: name(a) })] : []
  })
  return said.length ? <p data-testid="post-said" className="mt-3 text-[14px] leading-relaxed max-w-[56ch]">{said.join(' ')}</p> : null
}
