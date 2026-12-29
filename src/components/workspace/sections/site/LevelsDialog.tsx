// The levels of the project, as a person calls them. The files propose; here
// they are given a name, put in order, joined, or made when there is no model.
// One without a height is somewhere under or over another, and that is said.

import { useState } from 'react'
import { newLevel, UNDER_M, type Level, type LevelFloor } from '../../../../lib/evidence/levels'
import type { Telling } from '../../../../lib/evidence/rows'
import { wsLocale } from '../../i18n'
import { Dialog, Field, inputClass, Primary, Quiet } from '../../ui'
import { useS } from './strings'

const field = `${inputClass} !h-[44px] sm:!h-[36px]`
export const heightText = (z: number, lang: string): string => `${z > 0 ? '+' : ''}${z.toLocaleString(lang, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} m`
/** Read as people write it: a comma, a minus of any kind. Null: empty. NaN: not a number. */
export const readHeight = (s: string): number | null => { const x = s.trim().replace(/m$/i, '').trim().replace(/[−–]/, '-').replace(',', '.'); return x ? (/^[+-]?\d+(\.\d+)?$/.test(x) ? Number(x) : NaN) : null }

interface Draft { /** Null: by its height. */ under: boolean | null; key: string | null; name: string; z: string; to: string; side: 'over' | 'under'; same: string }

export default function LevelsDialog({ floors, held, first = '', waits = '', said, onSay, onMade, onClose }: { floors: readonly LevelFloor[]; /** Something is on it: it cannot be off the list. */ held: (f: LevelFloor) => boolean; /** The name that the new one begins with. */ first?: string; /** The plan that was dropped and has nowhere to go until there is one. */ waits?: string; /** What was just done, with its undo. */ said: React.ReactNode; /** The id of a new one. */ onMade?: (id: string) => void; onSay: (what: Telling<'level'>[], text: string) => Promise<boolean>; onClose: (/** One was added just now. */ added?: boolean) => void }) {
  const { t } = useS(), lang = wsLocale(), high = [...floors].reverse(), nameOf = (f: LevelFloor): string => f.name || f.key
  const blank = (): Draft => ({ under: null, key: null, name: first, z: '', to: floors[0]?.key ?? '', side: 'under', same: '' }), [d, set] = useState<Draft | null>(floors.length && !first ? null : blank()), [busy, setBusy] = useState(false)
  const one = d?.key ? floors.find((f) => f.key === d.key) ?? null : null, z = d ? readHeight(d.z) : null, bad = Number.isNaN(z), twin = d && d.name.trim() && floors.some((f) => f.key !== d.key && nameOf(f).toLowerCase() === d.name.trim().toLowerCase())
  /** Its height is of the file when a file has it. */
  const own = !one || (one.of.every((s) => !s))
  // Two floors of one file are never one: that file says that they are two.
  const mates = one ? floors.filter((f) => f.key !== one.key && !f.of.some((s, i) => s && one.of[i])) : []
  const open = (f: LevelFloor): void => { const i = floors.indexOf(f), below = floors[i - 1], above = floors[i + 1]; set({ under: !!f.under, key: f.key, name: nameOf(f), z: f.unknown ? '' : String(f.z).replace('.', lang.startsWith('en') ? '.' : ','), to: (above ?? below)?.key ?? '', side: above ? 'under' : 'over', same: '' }) }
  const save = async (): Promise<boolean> => {
    if (!d || bad || !d.name.trim() || busy) return false
    const name = d.name.trim(), next: Level['next'] = d.to ? { to: d.to, side: d.side } : undefined; setBusy(true)
    const what: Telling<'level'>[] = !one ? [newLevel(`lv${crypto.randomUUID()}`, name, z, z === null ? next : undefined)].map((x) => (d.under === null ? x : { ...x, set: { ...x.set, under: d.under } }))
      : d.same ? [{ id: one.key, kind: 'level', set: { into: d.same } }]
        : [{ id: one.key, kind: 'level', set: { ...(name !== nameOf(one) ? { name } : {}), ...(own ? { z, ...(z === null && next ? { next } : {}) } : {}), ...(d.under !== !!one.under && d.under !== null ? { under: d.under } : {}) } }]
    const ok = await onSay(what, one ? (d.same ? t('“{{a}}” and “{{b}}” are one floor now', { a: nameOf(one), b: nameOf(floors.find((f) => f.key === d.same)!) }) : t('“{{name}}” is saved', { name })) : t('Level added: {{name}}', { name }))
    setBusy(false); if (ok) { set(null); if (!one) onMade?.(what[0].id) }
    return !!ok
  }
  /** What is written and was not added goes in: nobody writes a name to throw it away. */
  const written = !!d && !!d.name.trim() && (!one || d.name.trim() !== nameOf(one) || !!d.same || (d.under !== null && d.under !== !!one.under) || (own && (bad || z !== (one.unknown ? null : one.z))))
  const done = (): void => { if (!written) { onClose(); return } void save().then((ok) => { if (ok) onClose(true) }) }
  const form = d && (
    <form data-testid="site-level-form" onSubmit={(e) => { e.preventDefault(); void save() }} className="grid gap-3 py-3">
      <Field label={t('Name, as on its signs')}><input autoFocus value={d.name} maxLength={80} onChange={(e) => set({ ...d, name: e.target.value })} className={field} /></Field>
      {twin && <p className="text-[13.5px] text-[var(--text-dim)]">{t('There is another one with this name: they will be told apart by their height.')}</p>}
      {own ? <Field help="height" label={t('Height in metres, if you know it')} hint={bad ? <span role="alert" className="text-[var(--danger)]">{t('Write a number, such as −5.40')}</span> : t('Leave it empty if nobody knows it.')}><input value={d.z} inputMode="text" aria-invalid={bad} onChange={(e) => set({ ...d, z: e.target.value })} className={`${field} !w-[140px]`} /></Field>
        : <p className="text-[13.5px] text-[var(--text-dim)]">{t('Height {{z}}, as the model says.', { z: heightText(one!.z, lang) })}</p>}
      {own && z === null && floors.some((f) => f.key !== d.key) && <Field label={t('Where does it go?')}><span className="flex flex-wrap gap-2"><select aria-label={t('Under or over')} value={d.side} onChange={(e) => set({ ...d, side: e.target.value as Draft['side'] })} className={`${field} !w-auto`}><option value="under">{t('Under')}</option><option value="over">{t('Over')}</option></select><select aria-label={t('Which level')} value={d.to} onChange={(e) => set({ ...d, to: e.target.value })} className={`${field} !w-auto max-w-[220px]`}>{high.filter((f) => f.key !== d.key).map((f) => <option key={f.key} value={f.key}>{nameOf(f)}</option>)}</select></span></Field>}
      {mates.length > 0 && <Field label={t('It is the same as')}><select value={d.same} onChange={(e) => set({ ...d, same: e.target.value })} className={`${field} !w-auto max-w-[260px]`}><option value="">{t('None')}</option>{[...mates].reverse().map((f) => <option key={f.key} value={f.key}>{nameOf(f)}{f.unknown ? '' : ` · ${heightText(f.z, lang)}`}</option>)}</select></Field>}
      <label className="flex items-start gap-2.5 min-h-[44px] sm:min-h-0 text-[14px]"><input type="checkbox" checked={d.under ?? (z !== null && !bad ? z <= UNDER_M : false)} onChange={(e) => set({ ...d, under: e.target.checked })} className="mt-0.5 w-[18px] h-[18px] accent-[var(--accent)]" /><span>{t('It is below ground')}<span className="block text-[13px] text-[var(--text-dim)]">{t('There a phone gives the last place it had in the street, so it is not used.')}</span></span></label>
      <div className="flex flex-wrap gap-2"><Primary type="submit" className="!h-[44px] sm:!h-[36px]" disabled={!d.name.trim() || bad || busy}>{one ? t('Save') : t('Add the level')}</Primary>
        {one && !held(one) && <Quiet className="!h-[44px] sm:!h-[36px]" onClick={() => void onSay(one.ids.map((id) => ({ id, kind: 'level' as const, set: { off: true as const } })), t('“{{name}}” is off the list', { name: nameOf(one) })).then((ok) => { if (ok) set(null) })}>{t('Take it off the list')}</Quiet>}
        {floors.length > 0 && <Quiet className="!h-[44px] sm:!h-[36px]" onClick={() => set(null)}>{t('Leave it')}</Quiet>}</div>
      {one && held(one) && one.made && <p className="text-[13px] text-[var(--text-dim)]">{t('It cannot be taken off the list while there are photos, plans, stairs or walks on it.')}</p>}
    </form>
  )
  return (
    <Dialog title={t('Levels')} onClose={() => onClose()} footer={<Primary className="!h-[44px] sm:!h-[36px]" disabled={busy} onClick={done}>{t('Done')}</Primary>}>
      {waits && !floors.length && <p data-testid="site-level-waits" className="mb-1.5 text-[15px]">{t('Which level is {{name}} of? It goes on the plan as soon as there is one.', { name: waits })}</p>}
      {!floors.length && <p className="text-[14px] text-[var(--text-dim)]">{t('Write the levels of the place, from the top or from the bottom. A model is not needed.')}</p>}
      <ul className="divide-y divide-[var(--border)]">{high.map((f, i) => <li key={f.key} data-testid="site-level">{d?.key === f.key ? form : <button type="button" onClick={() => open(f)} className="w-full min-h-[48px] flex items-baseline justify-between gap-4 py-2.5 text-left rounded-[6px] hover:bg-[var(--surface-2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"><span className="min-w-0 text-[15px] [overflow-wrap:anywhere]">{nameOf(f)}</span><span className="shrink-0 text-[13px] text-[var(--text-dim)] tabular-nums">{f.unknown ? (high[i - 1] ? t('Without a height, under {{name}}', { name: nameOf(high[i - 1]) }) : t('Without a height')) : heightText(f.z, lang)}</span></button>}</li>)}</ul>
      {said && <div className="mt-3">{said}</div>}
      {d && !d.key ? <div className={floors.length ? 'mt-2 border-t border-[var(--border)]' : ''}>{form}</div> : <div className="mt-3"><Quiet className="!h-[44px] sm:!h-[36px]" onClick={() => set(blank())}>{t('Add a level')}</Quiet></div>}
    </Dialog>
  )
}
