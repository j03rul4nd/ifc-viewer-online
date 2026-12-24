// Which models are opened when all of them are too much for a tab.

import { useState } from 'react'
import { thatFit, togetherLimit } from '../../../../lib/evidence/together'
import { fmtInt } from '../../ui'
import { useS } from './strings'

export interface Heavy { s: string; name: string; bytes: number }
export const mbText = (n: number): string => `${fmtInt(Math.max(1, Math.round(n / 1048576)))} MB`
const limitHere = (): number => togetherLimit((navigator as { deviceMemory?: number }).deviceMemory), sumOf = (l: readonly Heavy[]): number => l.reduce((n, x) => n + x.bytes, 0)
export const tooMuch = (l: readonly Heavy[]): boolean => sumOf(l) > limitHere()

/** `list` is null when they all fit, and then all are picked. */
export function useChoose(all: readonly Heavy[]): { sum: number; much: boolean; picked: Heavy[]; list: React.ReactNode } {
  const { t } = useS(), limit = limitHere(), sum = sumOf(all), much = sum > limit
  const [mine, setMine] = useState<ReadonlySet<string> | null>(null), on = mine ?? new Set(thatFit(all, limit).map((x) => x.s)), picked = all.filter((x) => !much || on.has(x.s)), heavy = sumOf(picked)
  return { sum, much, picked, list: much ? <>
    <ul className="mt-2 grid gap-x-6 sm:grid-cols-2">{all.map((x) => <li key={x.s}><label className="flex items-center gap-2.5 min-h-[44px] sm:min-h-[32px] text-[14px]"><input type="checkbox" className="w-[18px] h-[18px] accent-[var(--accent)]" checked={on.has(x.s)} onChange={() => { const n = new Set(on); if (!n.delete(x.s)) n.add(x.s); setMine(n) }} /><span className="min-w-0 truncate">{x.name}</span><span className="text-[var(--text-dim)] tabular-nums">{mbText(x.bytes)}</span></label></li>)}</ul>
    {heavy > limit && <p role="status" className="mt-1 text-[13.5px] text-[var(--danger)]">{t('{{mb}} chosen: more than this browser usually holds.', { mb: mbText(heavy) })}</p>}
  </> : null }
}
