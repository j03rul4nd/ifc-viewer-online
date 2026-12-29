// «Your models», in the window of «Open IFC» and on the empty viewer. One press
// opens the last version; the row has the others, and under it are its scenes.
// Only for who has projects: the free viewer never loads this.

import { useEffect, useMemo, useRef, useState } from 'react'
import { Pin } from 'lucide-react'
import VersionPicture from '../compare/any/VersionPicture'
import { chainName } from '../workspace/sections/projects/chain-name'
import { useJ } from '../workspace/sections/projects/strings'
import { given, isHere, type Why } from '../../lib/open-mine/bring'
import { matching, mineOf, type Mine } from '../../lib/open-mine/mine'
import { openMine } from '../../lib/open-mine/open'
import { alwaysOf, scenesOf, type Scene } from '../../lib/open-mine/scenes'
import { useMine } from '../../lib/open-mine/state'
import { isOption, officialStreams } from '../../lib/workspace/projects/lines'
import type { Delivery } from '../../lib/workspace/projects/model'
import { useProjects } from '../../lib/workspace/projects/store'
import { sharedOf } from '../../lib/workspace/share/state'
import ScenePicture, { nameOf } from './ScenePicture'
import { useA } from './strings'
import { useScenes } from './useScenes'
import { field, quiet, ring } from './words'

const FIRST = 4
const stem = (f: string): string => f.replace(/\.ifc$/i, '')

export default function MineDoor({ onOpened, titled = true }: { /** It is on its way to the screen: the window can close. */ onOpened?: () => void; titled?: boolean }) {
  const a = useA(), j = useJ(), projects = useProjects(), all = useMemo(() => mineOf(projects), [projects]), [find, setFind] = useState(''), [every, setEvery] = useState(false)
  const name = (m: Mine): string => (m.all.length && (isOption(m.stream) || officialStreams(m.project).length > 1) ? chainName(j, m.project, m.stream) : '')
  const found = matching(all, find, name), seen = every || find ? found : found.slice(0, FIRST), scenes = useScenes([...new Set(seen.map((m) => m.project.id))])
  if (!all.length) return null
  return (
    <section data-testid="mine-door" aria-label={a('Your models')}>
      {(titled || all.length > FIRST) && (
        <div className="flex items-center gap-3 mb-2.5">
          <h3 className="flex-1 text-[15px] font-semibold tracking-[-0.01em]">{a('Your models')}</h3>
          {all.length > FIRST && <input type="search" value={find} onChange={(e) => setFind(e.target.value)} aria-label={a('Search')} placeholder={a('Search')} className={`${field} !w-[150px] !text-[13px]`} />}
        </div>
      )}
      <ul className="grid gap-2">
        {seen.map((m) => <Row key={m.key} m={m} trade={name(m)} scenes={scenesOf((scenes ?? []).filter((s) => s.projectId === m.project.id), m.stream)} onOpened={onOpened} />)}
      </ul>
      {!seen.length && <p className="text-[13px] text-[var(--text-dim)]">{a('Nothing matches.')}</p>}
      {!every && !find && all.length > FIRST && <button type="button" onClick={() => setEvery(true)} className={`${quiet} mt-2 border-0 text-[var(--text-dim)]`}>{a('See all ({{n}})', { n: all.length })}</button>}
    </section>
  )
}

function Row({ m, trade, scenes, onOpened }: { m: Mine; trade: string; scenes: Scene[]; onOpened?: () => void }) {
  const a = useA(), [id, setId] = useState(m.last.id), d = m.all.find((x) => x.id === id) ?? m.last, [here, setHere] = useState<'here' | 'shared' | 'none' | null>(null), [why, setWhy] = useState<Why | null>(null), [mine, setMine] = useState(false)
  const step = useMine((s) => s.step), always = alwaysOf(scenes, m.stream), input = useRef<HTMLInputElement>(null), next = useRef<Scene | null>(null), gone = useRef(false)
  useEffect(() => { let on = true; setWhy(null); void isHere(d).then(async (is) => (is ? 'here' : d.fileId && (await sharedOf(m.project.id)) ? 'shared' : 'none')).then((w) => { if (on) setHere(w) }); return () => { on = false } }, [d, m.project.id])
  useEffect(() => () => { gone.current = true }, [])
  // It closes when the file is in hand: until then, what comes down is said in its own row.
  useEffect(() => { if (mine && step?.what === 'open' && here === 'here') onOpened?.() }, [mine, step, here]) // eslint-disable-line react-hooks/exhaustive-deps
  const bringing = mine && step?.what === 'bring'
  const go = async (scene: Scene | null, file?: File, of: Delivery = d): Promise<void> => {
    next.current = scene
    if (here === 'none' && !file) { setWhy('none'); return }
    setWhy(null); setMine(true)
    const bad = await openMine({ project: m.project, delivery: of, scene, file })
    if (!gone.current) { setMine(false); if (bad && bad !== 'stopped') setWhy(bad) }
    if (!bad) onOpened?.()
  }
  const take = async (f: File | undefined): Promise<void> => { if (!f) return; const g = await given(m.project, d, f); if (g.ok) { setHere('here'); await go(next.current, g.file) } else setWhy(g.why) }
  const said = why === 'none' ? a('Choose the file and it opens.') : why === 'other-file' ? a('That file is not this version.') : why === 'no-net' ? a('There is no network. Try again later.') : why === 'signed-out' ? a('Sign in to bring it.') : why ? a('{{name}} could not be opened.', { name: d.fileName }) : ''
  const label = (x: Delivery): string => [x.label, a.day(x.at)].filter(Boolean).join(' · ')
  return (
    <li data-testid="mine-row" className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] overflow-hidden"
      onDragOver={why === 'none' ? (e) => { e.preventDefault(); e.stopPropagation() } : undefined} onDrop={why === 'none' ? (e) => { e.preventDefault(); e.stopPropagation(); void take(e.dataTransfer.files[0]) } : undefined}>
      <div className="flex items-stretch">
        <button type="button" data-testid="mine-open" onClick={() => void go(always)} disabled={bringing} aria-label={a('Open {{name}}', { name: [m.project.name, trade, d.label].filter(Boolean).join(' · ') })}
          className={`group flex-1 min-w-0 flex items-center gap-3 p-2 text-left hover:bg-[var(--surface-2)] ${ring} !outline-offset-[-2px] rounded-[12px]`}>
          {always?.picture ? <ScenePicture s={always} className="w-[96px] h-[60px] shrink-0" /> : <VersionPicture v={{ key: `sha:${d.sha256}` }} className="w-[96px] h-[60px] shrink-0" />}
          <span className="flex-1 min-w-0">
            <span className="block text-[14px] font-medium truncate">{[m.project.name, trade].filter(Boolean).join(' · ')}</span>
            <span className="block text-[12px] text-[var(--text-dim)] truncate" title={d.fileName}>{stem(d.fileName)}</span>
            {bringing ? <span className="block text-[12px] text-[var(--text-dim)]" role="status">{a('Bringing {{name}} · {{n}} %', { name: d.label, n: step.pct ?? 0 })}</span>
              : here === 'shared' ? <span className="block text-[12px] text-[var(--text-dim)]">{a('Downloads when you open it')}</span>
                : here === 'none' ? <span className="block text-[12px] text-[var(--text-dim)]">{a('Not on this computer')}</span>
                  : always ? <span className="flex items-center gap-1 text-[12px] text-[var(--text-dim)]"><Pin size={11} aria-hidden /><span className="truncate">{a('Opens in “{{name}}”', { name: nameOf(always) })}</span></span> : null}
          </span>
        </button>
        <span className="shrink-0 flex items-center pr-2 pl-1">
          {m.all.length > 1
            ? <select value={d.id} onChange={(e) => setId(e.target.value)} aria-label={a('Version')} data-testid="mine-version" className={`h-[44px] sm:h-[32px] max-w-[130px] px-1.5 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] text-[12.5px] ${ring}`}>{m.all.map((x) => <option key={x.id} value={x.id}>{label(x)}</option>)}</select>
            : <span className="text-[12.5px] text-[var(--text-dim)] whitespace-nowrap px-1">{label(d)}</span>}
        </span>
      </div>
      {bringing && <span aria-hidden className="block h-[3px] bg-[var(--surface-2)]"><span className="block h-full bg-[var(--accent)]" style={{ width: `${Math.max(3, step.pct ?? 0)}%` }} /></span>}
      {scenes.length > 0 && (
        <ul aria-label={a('Scenes')} className="flex gap-2 overflow-x-auto px-2 pb-2 pt-1">
          {scenes.map((s) => <li key={s.key} className="shrink-0"><Tile s={s} pinned={s.key === always?.key} onClick={() => void go(s)} /></li>)}
          {always && <li className="shrink-0"><button type="button" onClick={() => void go(null)} className={`w-[120px] text-left rounded-[8px] ${ring}`}><VersionPicture v={{ key: `sha:${d.sha256}` }} className="w-full h-[74px]" /><span className="block mt-1 text-[12px] truncate">{a('The model alone')}</span></button></li>}
        </ul>
      )}
      {said && (
        <div role="alert" className="flex flex-wrap items-center gap-2 px-3 pb-2.5 pt-1 text-[13px]">
          <span className="flex-1 min-w-[180px]">{said}</span>
          {(why === 'none' || why === 'other-file') && <button type="button" autoFocus onClick={() => input.current?.click()} className={quiet}>{a('Choose the file')}</button>}
          <input ref={input} type="file" accept=".ifc" className="hidden" onChange={(e) => { void take(e.target.files?.[0]); e.target.value = '' }} onClick={(e) => e.stopPropagation()} />
        </div>
      )}
    </li>
  )
}
function Tile({ s, pinned, onClick }: { s: Scene; pinned: boolean; onClick: () => void }) {
  const a = useA()
  return (
    <button type="button" data-testid="mine-scene" onClick={onClick} aria-label={a('Open {{name}}', { name: nameOf(s) })} className={`block w-[120px] text-left rounded-[8px] ${ring}`}>
      <span className="relative block"><ScenePicture s={s} className="w-full h-[74px]" />{pinned && <span className="absolute top-1 right-1 w-5 h-5 grid place-items-center rounded-full bg-[var(--surface)] text-[var(--accent)]"><Pin size={11} aria-hidden /></span>}</span>
      <span className="block mt-1 text-[12px] truncate" title={nameOf(s)}>{nameOf(s)}</span>
    </button>
  )
}
