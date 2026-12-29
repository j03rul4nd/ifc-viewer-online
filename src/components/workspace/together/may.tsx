// What this person may do in a project of the company, as the server holds it.
// What cannot be done is not offered; one line says why, and who can change it.

import type { ReactNode } from 'react'
import { inCompany } from '../../../lib/workspace/share/number'
import { useSharing } from '../../../lib/workspace/share/live'
import { mayChange, mayRaise, maySay, nameOf, togetherNow, useTogether } from '../../../lib/workspace/live/together'
import { said } from './NotHere'
import { useG, type Gt } from './strings'

export interface May { change: boolean; raise: boolean; say: boolean }
/** Moves by itself when somebody changes it. Of what is only here, everything. */
export function useMay(project: string | undefined): May { useTogether(); useSharing(); const p = project ?? ''; return { change: mayChange(p), raise: mayRaise(p), say: maySay(p) } }
/** "You look and comment here. Inma can change it." Empty when nothing is missing. */
export function mayText(g: Gt, project: string): string {
  if (!inCompany(project) || mayChange(project)) return ''
  const who = whoRules(), can = maySay(project) ? mayRaise(project) ? g('You look, comment and raise problems here. The rest is changed by whoever can edit.') : g('You look and comment here. The rest is changed by whoever can edit.') : g('You only look here.')
  return who.length ? `${can} ${g('{{who}} can give you more.', { who: said(who) })}` : can
}
export const whoRules = (): string[] => { const { people, me } = togetherNow(); const l = people.filter((p) => p.id !== me && p.name?.trim()), of = (r: string): string[] => l.flatMap((p) => (p.role === r ? [nameOf(p.id, people).split(/\s+/)[0]] : [])); return [...of('owner'), ...of('admin')].slice(0, 2) }

export function LookOnly({ project, thing, adds = false, className = '' }: { project: string; /** Only what waits of this one. */ thing?: string | null; /** Where a photo or a place can be written all the same: it is not thrown away, and it is said that nobody else has it. */ adds?: boolean; className?: string }) {
  const g = useG(), { mine } = useSharing(); useTogether()
  const text = mayText(g, project), all = mine[project]?.held ?? [], held = thing === undefined ? all : all.filter((x) => x.thing === thing), names = said([...new Set(held.map((x) => x.title).filter(Boolean))].map((x) => `“${x}”`))
  if (!text) return null
  return <p role="status" data-testid="look-only" className={`text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere] ${className}`}>{text}{held.length > 0 && <span className="text-[var(--warn)]"> {thing !== undefined || !names ? g('What you changed in it stays only on this computer.') : g('Changed by you and only on this computer: {{names}}.', { names })}</span>}{adds && <span className="text-[var(--warn)]"> {g('What you add here stays only on this computer.')}</span>}</p>
}
/** Read as always, and with nothing in it that can be pressed or written. */
export const Only = ({ may, children, className = '' }: { may: boolean; children: ReactNode; className?: string }) => <fieldset disabled={!may} className={`m-0 min-w-0 border-0 p-0 ${may ? 'contents' : '[&_:disabled]:cursor-default [&_:disabled]:opacity-100'} ${className}`}>{children}</fieldset>
/** The same, of the project it is in. */
export function OnlyOf({ project, children }: { project: string | undefined; children: ReactNode }) { const { change } = useMay(project); return <Only may={change}>{children}</Only> }
