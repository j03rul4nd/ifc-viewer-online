// An address that opens nothing here. If the company shares what may hold it, that
// is said, with one press to bring it, and what was asked for opens by itself.

import { useEffect, useRef, type ReactNode } from 'react'
import { bringNow, useSharing } from '../../../lib/workspace/share/live'
import { Primary } from '../ui'
import { useBring } from './bring'
import { MovedAt } from './Moved'
import { said, useNotHere } from './NotHere'
import { useG } from './strings'

const Bad = ({ bad }: { bad: boolean }) => { const g = useG(); return bad ? <p role="alert" className="mt-2 text-[13px] text-[var(--danger)]">{g('It could not be brought. Try again.')}</p> : null }
/** The page of a project. `children`: what is said when nobody shares it. */
export function TheirProject({ id, children }: { id: string; children: ReactNode }) {
  const g = useG(), p = useNotHere().find((x) => x.id === id), { how } = useSharing(), { busy, bad, bring } = useBring(), h = how[id]
  if (!p) return <>{children}</>
  return (
    <div data-testid="their-project" className="py-4 max-w-[560px]">
      <h1 className="text-[20px] font-semibold [overflow-wrap:anywhere]">{g('{{name}} is not on this computer yet', { name: p.name })}</h1>
      <p className="mt-2 mb-5 text-[15px] leading-relaxed text-[var(--text-dim)]">{g('Your company shares it. Bring it, and it opens here.')}</p>
      <Primary disabled={busy} onClick={() => void bring([() => bringNow(id)])}>{busy ? `${g('Bringing it')}${h?.now === 'working' && h.pct ? ` ${h.pct} %` : '…'}` : g('Bring it')}</Primary>
      <Bad bad={bad} />
    </div>)
}
/** One task or one issue. What was open here and is deleted is said in another place. */
export function MissingThing({ asked, found, className = '' }: { asked: string | null | undefined; found: boolean; className?: string }) {
  const g = useG(), away = useNotHere(), had = useRef(''), { busy, bad, bring } = useBring()
  useEffect(() => { if (asked && found) had.current = asked }, [asked, found])
  if (!asked || found || had.current === asked) return null
  return <MovedAt asked={asked} otherwise={(
    <div role="status" data-testid="missing-thing" className={`rounded-[8px] bg-[var(--surface-2)] px-4 py-3 text-[13px] ${className}`}>
      <p className="font-medium">{g('What this address opens is not on this computer.')}</p>
      <p className="mt-0.5 text-[var(--text-dim)] [overflow-wrap:anywhere]">{away.length ? g('It may be in what your company shares and is not here: {{names}}.', { names: said(away.map((p) => p.name)) }) : g('It may have been deleted, or not have arrived yet.')}</p>
      {away.length > 0 && <div className="mt-2.5"><Primary disabled={busy} onClick={() => void bring(away.map((p) => () => bringNow(p.id)))}>{busy ? `${g('Bringing it')}…` : away.length === 1 ? g('Bring it') : g('Bring them')}</Primary></div>}
      <Bad bad={bad} />
    </div>)} />
}
