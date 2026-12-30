// What a file says when it comes in and is not simply new: what is damaged, what
// had been deleted here, and long lists of names, that go under a fold.

import { Fold, Quiet } from '../../ui'
import { tagOf } from '../../../../lib/workspace/share/number'
import { localDay } from '../../../../lib/workspace/issues/model'
import { askKey, GONE, type Deleted } from '../../../../lib/workspace/bcf/bring'
import { useB } from './bcf-strings'
import { dayText } from './shared'
import { listed } from './Went'

const FIRST = 3
/** The first three, and the rest under a fold. */
export function Names({ list }: { list: readonly string[] }) {
  const { b, lang } = useB(), rest = list.slice(FIRST)
  return <div className="text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{rest.length ? list.slice(0, FIRST).join(', ') : listed(list, lang)}{rest.length > 0 && <Fold label={b('and {{n}} more', { n: rest.length })}><ul className="m-0 p-0 list-none flex flex-col gap-0.5">{rest.map((x, k) => <li key={k}>{x}</li>)}</ul></Fold>}</div>
}

export function Damaged({ folders }: { folders: readonly string[] }) {
  const { many } = useB(); if (!folders.length) return null
  return <div role="alert" data-testid="bcf-damaged" className="text-[13px]"><p className="font-medium text-[var(--danger)]">{many('{{n}} issue is damaged and did not come in. Ask for the file again./{{n}} issues are damaged and did not come in. Ask for the file again.', folders.length)}</p><Names list={folders} /></div>
}

/** The new ones, all ticked: who gets forty and wants three does not delete thirty-seven afterwards. */
export function ComeIn({ list, off, set }: { list: ReadonlyArray<{ guid: string; title: string }>; off: ReadonlySet<string>; set: (off: ReadonlySet<string>) => void }) {
  const { b } = useB()
  return (
    <Fold testid="bcf-come-in" label={b('Choose which ones come in')}>
      {list.length > FIRST && <div className="mb-1 flex flex-wrap gap-2"><Quiet onClick={() => set(new Set())}>{b('All of them')}</Quiet><Quiet onClick={() => set(new Set(list.map((t) => t.guid)))}>{b('None of them')}</Quiet></div>}
      <ul className="m-0 p-0 list-none">{list.map((t) => <li key={t.guid}><label className="flex min-h-[44px] sm:min-h-[34px] items-start gap-2 py-1.5 cursor-pointer text-[13px]">
        <input type="checkbox" className="mt-0.5 h-[18px] w-[18px] shrink-0 accent-[var(--accent)]" checked={!off.has(t.guid)} onChange={(e) => { const n = new Set(off); if (e.target.checked) n.delete(t.guid); else n.add(t.guid); set(n) }} />
        <span className="min-w-0 [overflow-wrap:anywhere]">{t.title}</span></label></li>)}</ul>
    </Fold>
  )
}

/** `taken`: the numbers that are in use. */
export function DeletedHere({ list, me, taken, chosen, set }: { list: readonly Deleted[]; me: string; taken: ReadonlySet<number>; chosen: ReadonlySet<string>; set: (k: string, yes: boolean) => void }) {
  const { b } = useB(); if (!list.length) return null
  const same = (x: string): boolean => !!x.trim() && x.trim().toLowerCase() === me.trim().toLowerCase()
  return (
    <section data-testid="bcf-deleted" aria-label={b('Deleted here, and in the file')} className="flex flex-col gap-2 rounded-[10px] border border-[var(--border)] p-3">
      <div><h3 className="text-[14px] font-medium">{b('Deleted here, and in the file')}</h3><p className="text-[13px] text-[var(--text-dim)]">{b('They stay deleted, unless you tick them.')}</p></div>
      <ul className="m-0 p-0 list-none">{list.map(({ issue: i, gone: g }) => { const k = askKey(i.guid, GONE), day = dayText(localDay(new Date(g.at))); return (
        <li key={i.guid}><label className="flex min-h-[44px] sm:min-h-[34px] items-start gap-2 py-1.5 cursor-pointer text-[13px]">
          <input type="checkbox" className="mt-0.5 h-[18px] w-[18px] shrink-0 accent-[var(--accent)]" checked={chosen.has(k)} onChange={(e) => set(k, e.target.checked)} />
          <span className="min-w-0 [overflow-wrap:anywhere]"><span className="font-medium">{tagOf(i, ' · ')}{i.title}</span><span className="block text-[var(--text-dim)]">{same(g.by) ? b('You deleted it on {{day}}.', { day }) : g.by ? b('{{who}} deleted it on {{day}}.', { who: g.by, day }) : b('It was deleted here on {{day}}.', { day })}{chosen.has(k) && taken.has(i.n) ? ` ${b('Its number is of another issue now, so it gets a new one.')}` : ''}</span></span>
        </label></li>) })}</ul>
    </section>
  )
}
