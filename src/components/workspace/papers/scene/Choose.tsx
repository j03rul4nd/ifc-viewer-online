// What the project already has, with its faces, to be put in the 3D: the ones of
// this version first, then the ones that already have a place, then the rest.

import { useMemo, useState } from 'react'
import { fold } from '../../search/fuzzy'
import { saidOf } from '../../../../lib/evidence/facts'
import { spotsOf } from '../../../../lib/evidence/spots'
import { useMap } from '../../../../lib/evidence/store'
import type { Proof } from '../../../../lib/evidence/types'
import type { KeptFace } from '../../../../lib/workspace/papers/faces-store'
import Thumb from '../../sections/site/Thumb'
import { TextField } from '../../kit/Fields'
import { fmtInt, Quiet } from '../../ui'
import Face from '../Face'
import { useModel } from '../model'
import { useY } from '../strings'
import type { Main } from './on'

const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'
interface One { p: Proof; name: string; k: KeptFace | null; rank: number; more: string }

export default function Choose({ main, on, onPick, most = 24, search = true }: { main: Main; /** Already in the 3D. */ on: ReadonlySet<string>; onPick: (p: Proof, name: string) => void; most?: number; search?: boolean }) {
  const y = useY(), m = useModel(main.project), map = useMap(main.project.id), [text, setText] = useState(''), [n, setN] = useState(most)
  const all = useMemo((): One[] => {
    if (!m || map === 'loading') return []
    const laid = new Set((map?.over ?? []).map((o) => o.proof)), here = (p: Proof): boolean => spotsOf(p).some((s) => (s.to === 'version' && s.id === main.own.deliveryId) || (s.to === 'element' && s.d === main.own.deliveryId)), rank = (p: Proof): number => (here(p) ? 0 : laid.has(p.id) || saidOf(p, 'where') ? 1 : 2)
    return [...m.list.filter((x) => !x.i.old).map((x) => ({ p: x.p, name: x.i.name, k: x.k, rank: rank(x.p), more: [x.i.data.supplier?.v, x.i.data.number?.v].join(' ') })), ...m.proofs.filter((p) => p.kind === 'photo' || p.kind === 'panorama').map((p) => ({ p, name: p.name, k: null, rank: rank(p), more: '' }))].sort((a, b) => a.rank - b.rank || (a.p.addedAt < b.p.addedAt ? 1 : -1))
  }, [m, map, main.own.deliveryId])
  const t = fold(text.trim()), list = t ? all.filter((x) => fold(`${x.name} ${x.more}`).includes(t)) : all
  if (!m || map === 'loading') return <p className="text-[13px] text-[var(--text-dim)]">{y('Looking…')}</p>
  if (!all.length) return <p className="text-[13px] text-[var(--text-dim)]">{y('This project has no papers and no photos yet. Drop one on the 3D: it is kept in the project.')}</p>
  return (
    <div data-testid="choose-3d">
      {search && all.length > 6 && <div className="mb-2"><TextField label={y('Search in {{name}}', { name: main.project.name })} value={text} onChange={(v) => { setText(v); setN(most) }} clear /></div>}
      <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(84px,1fr))] gap-1.5 p-0">{list.slice(0, n).map(({ p, name, k, rank }) => (
        <li key={p.id} className="min-w-0"><button type="button" onClick={() => onPick(p, name)} title={name} aria-label={y('Put {{name}} in the 3D', { name })} className={`block w-full rounded-[8px] p-1 text-left hover:bg-[var(--point)] ${ring}`}>
          <span className="relative block aspect-[5/6] w-full overflow-hidden rounded-[6px] shadow-[0_0_0_1px_var(--hair)]">{p.kind === 'document' || p.kind === 'scan' ? <Face p={p} k={k} small /> : <Thumb id={p.id} alt="" turn={0} />}{on.has(p.id) && <span className="absolute inset-x-0 bottom-0 bg-[var(--surface)] px-1 text-center text-[12px]">{y('In the 3D')}</span>}</span>
          <span className="mt-1 line-clamp-2 text-[12px] leading-[15px] [overflow-wrap:anywhere]">{name}</span>{rank === 0 && <span className="block text-[12px] text-[var(--text-dim)]">{y('Of this version')}</span>}</button></li>))}</ul>
      {t && !list.length && <p className="text-[13px] text-[var(--text-dim)]">{y('Nothing is called that.')}</p>}
      {search && list.length > n && <Quiet className="mt-2" onClick={() => setN(n + 48)}>{y('Show more: {{n}}', { n: fmtInt(list.length - n) })}</Quiet>}
    </div>
  )
}
