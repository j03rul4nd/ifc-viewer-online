// What a project asks for, by model: each thing is one line with the number that
// it has on the picture. Pointed at in one place it is lit in the other, and
// pressed in either it opens the review on that very thing.

import type { Pin, Places } from '../../kit/seen/ModelMap'
import { placeOf } from '../../kit/seen/ModelMap'
import Num from '../../kit/seen/Number'
import { useSeen } from '../../kit/seen/strings'
import { TOLD, type Told } from './asks'
import { leaving } from './came-back'
import type { Delivery } from '../../../../lib/workspace/projects/model'
import type { VersionRead } from './reads'
import { openAt } from './review/place'

export interface Asked extends Pin { project: string; d: string; item: string }
/** Of two models, a clash is one thing: whoever has it second points at the same pin. */
const keyOf = (v: VersionRead, x: Told): string => { const l = v.left.find((y) => y.id === x.id); return l?.about === 'cause' ? x.id : l?.issue ? `issue:${l.issue.guid}` : `${v.d.id}|${x.id}` }

/** A clash of two models is measured by each of them, and not always with the same versions: what is said is what the ones of now give, and one that only an old version gives says which. */
function current(v: VersionRead, x: Told, all: readonly VersionRead[], name?: (d: Delivery) => string): Told {
  const now = new Set(all.map((y) => y.d.id)), fits = (y: Told): boolean => !!y.of?.every((d) => now.has(d)); if (!x.of || fits(x)) return x
  for (const w of all) for (const y of w.told ?? []) if (y.id === x.id && fits(y)) return { ...x, text: y.text, parts: y.parts, at: y.at }
  const old = v.project.deliveries.find((d) => x.of!.includes(d.id) && !now.has(d.id)); return old && name ? { ...x, text: `${x.text} · ${name(old)}` } : x
}
/** Seven at the most among all the models, one of each in turn, so that none is without its own. The numbers go down the page. */
export function askedOf(versions: readonly VersionRead[], /** Of a version that is not the last one. */ name?: (d: Delivery) => string): { pins: Asked[]; rows: ReadonlyMap<string, Asked[]> } {
  const took = new Map<string, Told[]>(), keys = new Set<string>(), most = Math.max(0, ...versions.map((v) => v.told?.length ?? 0))
  for (let i = 0; i < most; i++) for (const v of versions) { const x = v.told?.[i]; if (!x) continue; const k = keyOf(v, x); if (!keys.has(k) && keys.size >= TOLD) continue; keys.add(k); took.set(v.d.id, [...(took.get(v.d.id) ?? []), x]) }
  const by = new Map<string, Asked>(), rows = new Map<string, Asked[]>()
  for (const v of versions) rows.set(v.d.id, (took.get(v.d.id) ?? []).map((x) => { const id = keyOf(v, x), y = current(v, x, versions, name), has = by.get(id), a: Asked = { id, n: has?.n ?? by.size + 1, label: y.text, parts: y.parts, ...(y.at ? { at: y.at } : {}), project: v.project.id, d: v.d.id, item: x.id }; if (!has) by.set(id, a); return a }))
  return { pins: [...by.values()], rows }
}
export const goTo = (a: Asked): void => { leaving(a.d); openAt(a.project, a.d, a.item) }

export default function ToDecide({ rows, all, places, lit, onLit }: { rows: readonly Asked[]; /** How many this model has. */ all: number; places: Places; lit: string | null; onLit: (id: string | null) => void }) {
  const { t } = useSeen(); if (!rows.length) return null
  return <>
    <ol data-testid="to-decide" className="mt-1.5 -mx-2">
      {rows.map((a) => { const at = places?.get(a.id), s = at && placeOf(at), on = lit === a.id
        return <li key={a.id}><button type="button" data-ask={a.id} data-n={a.n} onClick={() => goTo(a)} onPointerEnter={() => onLit(a.id)} onPointerLeave={() => onLit(null)} onFocus={() => onLit(a.id)} onBlur={() => onLit(null)}
          className={`w-full flex items-start gap-2.5 min-h-[44px] sm:min-h-[34px] px-2 py-[6px] rounded-[8px] text-left text-[13px] leading-[22px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)] ${on ? 'bg-[var(--chosen)]' : 'hover:bg-[var(--point)]'}`}>
          <Num n={a.n} how={s?.behind ? 'behind' : at && !s ? 'none' : 'seen'} on={on} /><span className="min-w-0 [overflow-wrap:anywhere]">{a.label}{at && !s && <span className="text-[var(--text-dim)]"> · {t('No place in the picture')}</span>}</span></button></li> })}
    </ol>
    {all > rows.length && <button type="button" data-testid="see-all" data-figure={all} onClick={() => { leaving(rows[0].d); openAt(rows[0].project, rows[0].d, null) }} className="min-h-[44px] sm:min-h-[28px] text-[13px] text-[var(--accent-text)] hover:underline rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]">{t('See all {{n}}', { n: all.toLocaleString() })}</button>}
  </>
}
/** Under the picture, only when it is needed. */
export function PinsNote({ places, pins }: { places: Places; pins: readonly Asked[] }) {
  const { t } = useSeen(), behind = !!places && pins.some((p) => placeOf(places.get(p.id) ?? [])?.behind)
  return places === null && pins.length ? <p data-testid="pins-note" className="mt-2 text-[12px] text-[var(--text-dim)]">{t('The picture could not say where they are.')}</p> : behind ? <p data-testid="pins-note" className="mt-2 text-[12px] text-[var(--text-dim)]">{t('The outlined ones are behind something.')}</p> : null
}
