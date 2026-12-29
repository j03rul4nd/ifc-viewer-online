// What is seen of a model, by what it is: storeys and classes at once; layers,
// systems, classifications and properties when somebody opens them.

import { useEffect, useMemo, useState } from 'react'
import { ChevronRight } from 'lucide-react'
import type { GroupList } from '../../lib/open-mine/groups'
import { groupsOf, insideOf } from '../../lib/open-mine/inside'
import { classOf, reached, ruleKey, type Inside } from '../../lib/open-mine/see'
import { handsNow, useMine } from '../../lib/open-mine/state'
import type { SeeRule } from '../../lib/scene-doc/scene-show'
import { useSceneStore } from '../../stores/sceneStore'
import { useUIStore } from '../../stores/uiStore'
import { useA } from './strings'
import { field, quiet, ring, useClassName } from './words'

type Item = { rule: SeeRule; name: string; n: number }
const MANY = 60

export default function SeePanel({ hidden, mainId }: { hidden: ReadonlySet<string>; mainId: string | undefined }) {
  const a = useA(), models = useSceneStore((s) => s.models), [pick, setPick] = useState(mainId), id = models.some((m) => m.id === pick) ? pick! : models[0]?.id, className = useClassName(), off = useUIStore((s) => s.hiddenElements), groups = useMine((s) => s.groups), said = useMemo(() => (id ? groups[id] ?? [] : []), [groups, id])
  const [inside, setInside] = useState<{ id: string; x: Inside } | null>(null), [deep, setDeep] = useState<{ id: string; l: GroupList | null } | null>(null), [asked, setAsked] = useState(false)
  useEffect(() => { let on = true; const api = handsNow()?.api(); if (id && api) void insideOf(api, id, []).then((x) => { if (on) setInside({ id, x }) }); return () => { on = false } }, [id])
  useEffect(() => { if (!asked || !id) return; let on = true; void groupsOf(id).then((l) => { if (on) setDeep({ id, l }) }); return () => { on = false } }, [asked, id])
  const x = inside?.id === id ? inside?.x : undefined, list = deep?.id === id ? deep?.l : undefined
  const storeys = useMemo((): Item[] => (x?.storeys ?? []).map((s) => ({ rule: { m: 'a', storey: s.name }, name: s.name, n: s.ids.filter((i) => x!.types.has(i)).length })), [x])
  const classes = useMemo((): Item[] => { const by = new Map<string, number>(); for (const t of x?.types.values() ?? []) { const c = classOf(t); by.set(c, (by.get(c) ?? 0) + 1) } return [...by].map(([c, n]) => ({ rule: { m: 'a', class: c }, name: className(c), n })).sort((p, q) => q.n - p.n) }, [x, className])
  const mine = useMemo(() => { const s = new Set<number>(); if (id) for (const k of off) if (k.startsWith(`${id}:`)) s.add(Number(k.slice(id.length + 1))); return s }, [off, id])
  if (!id) return null
  const keys = new Set(said.map((r) => ruleKey({ ...r, m: 'a' })))
  const isOff = (i: Item): boolean => {
    if (i.rule.class && !i.rule.storey && hidden.has(i.rule.class)) return true
    if (!mine.size) return false
    if (keys.has(ruleKey(i.rule))) return true
    if (!x || (!i.rule.storey && !i.rule.class)) return false
    let n = 0; for (const e of reached(i.rule, x) ?? []) { if (!x.types.has(e) || hidden.has(classOf(x.types.get(e)!))) continue; if (!mine.has(e)) return false; n++ }
    return n > 0
  }
  const put = async (i: Item, seen: boolean): Promise<void> => {
    const h = handsNow(), api = h?.api(); if (!h || !api) return
    const ids = [...reached(i.rule, await insideOf(api, id, [i.rule])) ?? []], now = useMine.getState().groups, rest = (now[id] ?? []).filter((r) => ruleKey({ ...r, m: 'a' }) !== ruleKey(i.rule))
    useUIStore.getState().setElementsVisible(ids, seen, id)
    useMine.getState().set({ groups: { ...now, [id]: seen ? rest : [...rest, i.rule] } })
    if (seen && i.rule.class) { const f = h.filters(), c = i.rule.class; if (f.hidden.has(c)) h.setFilters({ ...f, hidden: new Set([...f.hidden].filter((k) => k !== c)) }) }
  }
  const say = (k: 'layer' | 'system' | 'classification'): Item[] | undefined => list?.[k].map((g) => ({ rule: { m: 'a', [k]: g.name } as SeeRule, name: g.name, n: g.n }))
  const props = list?.property.flatMap((p) => p.values.map((v): Item => ({ rule: { m: 'a', property: { set: p.set, name: p.name, value: v.name } }, name: `${p.name}: ${v.name}`, n: v.n })))
  const sect = { isOff, put }, ask = (): void => setAsked(true), state = asked ? (deep?.id === id ? 'read' : 'reading') : 'no'
  return (
    <div className="grid gap-1" data-testid="see-panel">
      {models.length > 1 && <select value={id} onChange={(e) => setPick(e.target.value)} aria-label={a('Your models')} className={`${field} mb-2`}>{models.map((m) => <option key={m.id} value={m.id}>{m.fileName}</option>)}</select>}
      <Section key={`s${id}`} name={a('Storeys')} items={storeys} state="read" first {...sect} />
      <Section key={`c${id}`} name={a('Kinds')} items={classes} state="read" {...sect} />
      <Section key={`l${id}`} name={a('Layers')} items={say('layer')} state={state} ask={ask} {...sect} />
      <Section key={`y${id}`} name={a('Systems')} items={say('system')} state={state} ask={ask} {...sect} />
      <Section key={`k${id}`} name={a('Classification')} items={say('classification')} state={state} ask={ask} {...sect} />
      <Section key={`p${id}`} name={a('Properties')} items={props} state={state} ask={ask} {...sect} />
      {(mine.size > 0 || said.length > 0) && <button type="button" onClick={() => { useUIStore.getState().clearHiddenElementsForModel(id); const g = useMine.getState().groups; useMine.getState().set({ groups: { ...g, [id]: [] } }) }} className={`${quiet} mt-2`}>{a('See everything')}</button>}
    </div>
  )
}
function Section({ name, items, state, first, ask, isOff, put }: { name: string; items: Item[] | undefined; state: 'read' | 'reading' | 'no'; first?: boolean; ask?: () => void; isOff: (i: Item) => boolean; put: (i: Item, seen: boolean) => Promise<void> }) {
  const a = useA(), [open, setOpen] = useState(!!first), [find, setFind] = useState(''), q = find.trim().toLowerCase(), found = (items ?? []).filter((i) => !q || i.name.toLowerCase().includes(q)), out = open ? 0 : (items ?? []).slice(0, 400).filter(isOff).length
  return (
    <section className="border-b border-[var(--border)] last:border-0">
      <button type="button" aria-expanded={open} onClick={() => { setOpen(!open); if (!open) ask?.() }} className={`w-full flex items-center gap-2 min-h-[44px] sm:min-h-[36px] text-left text-[13.5px] font-medium rounded-[7px] ${ring}`}>
        <ChevronRight size={14} aria-hidden className={`shrink-0 text-[var(--text-dim)] transition-transform motion-reduce:transition-none ${open ? 'rotate-90' : ''}`} /><span className="flex-1">{name}</span>{out > 0 && <span className="text-[12px] text-[var(--text-dim)]">−{out}</span>}
      </button>
      {open && (state !== 'read' ? <p role="status" className="pb-3 pl-5 text-[13px] text-[var(--text-dim)]">{a('Reading the file…')}</p>
        : !items?.length ? <p className="pb-3 pl-5 text-[13px] text-[var(--text-dim)]">{a('This file has none.')}</p>
          : (
            <div className="pb-2.5 pl-5">
              {items.length > 12 && <input type="search" value={find} onChange={(e) => setFind(e.target.value)} onKeyDown={(e) => { if (e.key !== 'Escape') e.stopPropagation() }} aria-label={a('Search')} placeholder={a('Search')} className={`${field} mb-1.5 !h-[34px] !text-[13px]`} />}
              <ul>{found.slice(0, MANY).map((i) => <li key={ruleKey(i.rule)}><Switch i={i} off={isOff(i)} onPut={put} /></li>)}</ul>
              {found.length > MANY && <p className="text-[12px] text-[var(--text-dim)] pt-1">+{found.length - MANY}</p>}
              {!found.length && <p className="text-[13px] text-[var(--text-dim)]">{a('Nothing matches.')}</p>}
            </div>
          ))}
    </section>
  )
}
function Switch({ i, off, onPut }: { i: Item; off: boolean; onPut: (i: Item, seen: boolean) => Promise<void> }) {
  return (
    <button type="button" role="switch" aria-checked={!off} onClick={() => void onPut(i, off)} className={`w-full flex items-center gap-2 min-h-[44px] sm:min-h-[30px] text-left text-[13px] rounded-[7px] hover:bg-[var(--surface-2)] px-1 ${ring}`}>
      <span className={`flex-1 min-w-0 truncate ${off ? 'text-[var(--text-dim)]' : ''}`} title={i.name}>{i.name}</span><span className="shrink-0 text-[12px] tabular-nums text-[var(--text-dim)]">{i.n}</span>
      <span aria-hidden className={`shrink-0 w-[28px] h-[16px] rounded-full border transition-colors motion-reduce:transition-none ${off ? 'border-[var(--border-strong)] bg-[var(--surface-2)]' : 'border-[var(--accent)] bg-[var(--accent)]'}`}><span className={`block w-[12px] h-[12px] mt-[1px] rounded-full transition-transform motion-reduce:transition-none ${off ? 'translate-x-[1px] bg-[var(--text-dim)]' : 'translate-x-[13px] bg-[var(--accent-contrast)]'}`} /></span>
    </button>
  )
}
