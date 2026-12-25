// What is built against the plan, from a scan that is laid on this level: the
// faces that are not where they were drawn, and what stands that nobody drew.
// Which of the two is right is not known here.

import { useEffect, useMemo, useState } from 'react'
import { csvCell } from '../../../../lib/meeting/minutes'
import { paperOf } from '../../../../lib/evidence/paper'
import { layPairs } from '../../../../lib/evidence/place'
import type { Plan } from '../../../../lib/evidence/plan'
import { isScanFile } from '../../../../lib/evidence/scan'
import { against, extra, SAME_M, type Against, type Face } from '../../../../lib/evidence/scan-against'
import type { Over, PlanPoint } from '../../../../lib/evidence/types'
import type { Way } from '../../../../lib/workspace/round-affected/types'
import { Quiet } from '../../ui'
import { saveBlob } from '../issues/shared'
import { wayText } from '../round/clash/affected-words'
import { useC } from '../round/clash/strings'
import { useS } from './strings'
import { distance } from './words'

const SHOWN = 8, link = 'text-[var(--accent-text)] hover:underline rounded-[4px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'
const wayOf = (p: Pick<Face, 'dx' | 'dy'>): Way => ((Math.round((90 - (Math.atan2(p.dy, p.dx) * 180) / Math.PI) / 45) + 8) % 8) as Way
const plain = (n: string): string => n.replace(/:\d{4,}$/, '')
export interface Compared { o: Over; list: Against[]; more: Array<{ x: number; y: number; long: number }> }

/** The scans that are seen on this level, each one against its walls. */
export function useBuilt(over: readonly Over[], plan: Plan | null): Compared[] {
  const scans = useMemo(() => over.filter((o) => o.on && !o.loose && isScanFile(o)), [over]), key = JSON.stringify(scans.map((o) => [o.id, o.proof, o.page, o.pairs])), [got, set] = useState<Compared[]>([])
  useEffect(() => {
    let on = true; set([]); if (!plan || !scans.length || !plan.elements.some((e) => e.g)) return
    void Promise.all(scans.map(async (o): Promise<Compared[]> => {
      const p = await paperOf(o.proof, o.name, o.page), l = layPairs(o.pairs)?.placement; if (typeof p === 'string' || !p.scan || !l) return []
      const { x0, y1, wide, walls } = p.scan, c = Math.cos(l.rotation) * l.scale, s = Math.sin(l.rotation) * l.scale, at = new Float32Array(walls.length)
      for (let i = 0; i < walls.length; i += 2) { const u = (walls[i] - x0) / wide, v = (walls[i + 1] - y1) / wide; at[i] = u * c - v * s + l.x - plan.origin[0]; at[i + 1] = u * s + v * c + l.y - plan.origin[1] }
      return [{ o, list: against(plan, at), more: extra(plan, at) }]
    })).then((l) => { if (on) set(l.flat()) }, () => undefined)
    return () => { on = false }
  }, [key, plan]) // eslint-disable-line react-hooks/exhaustive-deps
  return got
}

export default function Built({ list, plan, name, lang, onSee }: { list: readonly Compared[]; plan: Plan; /** Of the file that is written. */ name: string; lang: string; onSee: (g: string | null, at: PlanPoint) => void }) {
  const { t, many } = useS(), c = useC(), at = (p: { x: number; y: number }): PlanPoint => ({ x: p.x + plan.origin[0], y: p.y + plan.origin[1] })
  return <>{list.map(({ o, list: all, more }) => {
    const off = all.filter((x) => x.main.off > SAME_M), called = (x: Against): string => plain(plan.elements.find((e) => e.g === x.g)?.n ?? '') || t('Element without a name'), says = (f: Face): string => t('{{by}} {{way}}', { by: distance(Math.round(f.off * 100) / 100, lang), way: wayText(c, wayOf(f)) })
    if (!all.length) return <p key={o.id} data-testid="site-built" data-n={0} className="mt-3 text-[13.5px] text-[var(--text-dim)]">{t('No wall of this plan can be compared with {{name}}: hardly any of them is seen in it.', { name: o.name })}</p>
    // Eight rows with the same name say nothing eight times.
    const same = off.length > 1 && new Set(off.slice(0, SHOWN).map(called)).size === 1
    const save = (): void => { const rows = [[t('Element'), 'GlobalId', 'X (m)', 'Y (m)', t('What it is'), t('Difference (m)'), t('Seen (%)')], ...all.map((x) => { const p = at(x.main.at); return [called(x), x.g, p.x.toFixed(2), p.y.toFixed(2), x.main.off > SAME_M ? says(x.main) : t('Where the plan says'), x.main.off.toFixed(2), String(Math.round(x.main.seen * 100))] }), ...more.map((m) => { const p = at(m); return ['', '', p.x.toFixed(2), p.y.toFixed(2), t('It stands, and it is not on the plan'), '', ''] })]; saveBlob(`${[name, o.name].join(' ').replace(/[\\/:*?"<>|]+/g, '-')}.csv`, new Blob([`\uFEFF${rows.map((l) => l.map(csvCell).join(',')).join('\r\n')}\r\n`], { type: 'text/csv;charset=utf-8' })) }
    const line = [many('{{n}} wall or column where the plan says/{{n}} walls and columns where the plan says', all.length - off.length), off.length ? many('{{n}} somewhere else/{{n}} somewhere else', off.length) : '', more.length ? many('{{n}} thing that is not on the plan/{{n}} things that are not on the plan', more.length) : ''].filter(Boolean).join(' · ')
    return (
      <details key={o.id} data-testid="site-built" data-n={off.length} className="mt-3 text-[13.5px]">
        <summary className="cursor-pointer min-h-[44px] sm:min-h-[28px] inline-flex items-center rounded-[4px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]">{t('What is built, by {{name}}: {{says}}', { name: o.name, says: line })}</summary>
        <p className="mt-1 max-w-[72ch] text-[var(--text-dim)]">{t('Of each one, the face that is best seen. Less than 5 cm is not told apart, and what nobody scanned is not here. It is not a survey: measure before you order anything.')}</p>
        <ul className="mt-1 mb-2 m-0 p-0 list-none">{off.slice(0, SHOWN).map((x) => <li key={x.g} className="leading-snug"><button type="button" data-testid="site-built-row" onClick={() => onSee(x.g, at(x.main.at))} className={`w-full text-left min-h-[44px] sm:min-h-[30px] ${link}`}>{says(x.main)}</button>{!same && <span className="block -mt-1 mb-1 text-[var(--text-dim)] [overflow-wrap:anywhere]">{called(x)}</span>}</li>)}</ul>
        {same && <p className="-mt-1 mb-2 text-[var(--text-dim)] [overflow-wrap:anywhere]">{t('All of them are {{name}}.', { name: called(off[0]) })}</p>}
        {more.length > 0 && <p className="mb-2 leading-relaxed">{t('It stands, and it is not on the plan')}: {more.slice(0, SHOWN).map((m, i) => <span key={i}>{i > 0 && ', '}<button type="button" onClick={() => onSee(null, at(m))} className={`min-h-[44px] sm:min-h-[26px] ${link}`}>{t('{{m}} long', { m: distance(Math.round(m.long * 10) / 10, lang) })}</button></span>)}</p>}
        {(off.length > SHOWN || more.length > SHOWN) && <p className="mb-2 text-[var(--text-dim)]">{t('The rest is in the list.')}</p>}
        <Quiet className="!h-[44px] sm:!h-[34px]" onClick={save}>{t('Take the list to Excel')}</Quiet>
      </details>)
  })}</>
}

/** Of the wall that was pressed. */
export function BuiltSaid({ list, g, lang }: { list: readonly Compared[]; g: string; lang: string }) {
  const { t } = useS(), c = useC(), said = list.flatMap(({ o, list: all }) => { const x = all.find((q) => q.g === g); return x ? [x.main.off > SAME_M ? t('In {{name}}, its best seen face is {{by}} {{way}} from its line.', { name: o.name, by: distance(Math.round(x.main.off * 100) / 100, lang), way: wayText(c, wayOf(x.main)) }) : t('In {{name}} it is where the plan says, within 5 cm.', { name: o.name })] : list.length === 1 ? [t('In {{name}} hardly anything of it is seen.', { name: o.name })] : [] })
  return said.length ? <p data-testid="built-said" className="mt-3 text-[14px] leading-relaxed max-w-[56ch]">{said.join(' ')}</p> : null
}
