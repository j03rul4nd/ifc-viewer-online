// Words, chips and lookups the issue screens share.

import { useEffect, useMemo, useState } from 'react'
import { Dot, Field, inputClass } from '../../ui'
import { wsLocale } from '../../i18n'
import type { TeamTx } from '../team/i18n'
import { allT } from '../all-work/strings'
import { useJ } from '../projects/strings'
import type { Project, StoredIssue } from '../../../../lib/workspace/projects/model'
import { getFindings } from '../../../../lib/workspace/projects/store'
import { isRoundOn } from '../../../../lib/workspace/round/flag'
import type { Round } from '../../../../lib/workspace/round/types'
import { loadPerson, savePerson } from '../../../../lib/workspace/projects/gate'
import { checksOf, isOverdue, lastWord, localDay, PRIORITIES, wordsOf, type Check, type Issue, type Priority, type Status } from '../../../../lib/workspace/issues/model'

export const STATUS_COLOR: Record<Status, string> = { open: 'var(--warn)', in_progress: 'var(--text)', resolved: 'var(--ok)', closed: 'var(--text-faint)' }
/** With the round on there is one list, Work, and its words are the ones of every page. */
const one = (tt: TeamTx, before: 'Open' | 'In progress' | 'Resolved' | 'Assignee' | 'Due', now: string): string => (isRoundOn() ? allT(wsLocale(), now) : tt(before))
export const whoLabel = (tt: TeamTx): string => one(tt, 'Assignee', 'Who')
export const dueLabel = (tt: TeamTx): string => one(tt, 'Due', 'Day')
export const statusText = (tt: TeamTx, s: Status): string => ({ open: one(tt, 'Open', 'To do'), in_progress: one(tt, 'In progress', 'Doing'), resolved: one(tt, 'Resolved', 'Done'), closed: tt('Closed') })[s]
export const priorityText = (tt: TeamTx, p: Priority): string => ({ low: tt('Low'), normal: tt('Normal'), high: tt('High'), critical: tt('Critical') })[p]

export const dayText = (d: string): string => new Date(`${d.slice(0, 10)}T12:00:00`).toLocaleDateString(wsLocale(), { day: 'numeric', month: 'short', year: 'numeric' })
export const momentText = (iso: string): string => new Date(iso).toLocaleString(wsLocale(), { dateStyle: 'medium', timeStyle: 'short' })

export function StatusChip({ s, tt }: { s: Status; tt: TeamTx }) {
  return <span className="inline-flex items-center gap-1.5 text-[12.5px] whitespace-nowrap"><Dot color={STATUS_COLOR[s]} />{statusText(tt, s)}</span>
}

export function DueText({ i, tt }: { i: Issue; tt: TeamTx }) {
  if (!i.due) return <span className="text-[12.5px] text-[var(--text-faint)]">{tt('No date')}</span>
  const late = isOverdue(i, localDay())
  return <span className={`text-[12.5px] tabular-nums whitespace-nowrap ${late ? 'text-[var(--danger)]' : 'text-[var(--text-dim)]'}`}>{dayText(i.due)}{late ? ` · ${tt('overdue')}` : ''}</span>
}

export function PrioritySelect({ value, onChange, tt, hint }: { value: Priority; onChange: (p: Priority) => void; tt: TeamTx; hint?: React.ReactNode }) {
  return (
    <Field label={tt('Priority')} hint={hint}>
      <select className={inputClass} value={value} onChange={(e) => onChange(e.target.value as Priority)}>
        {PRIORITIES.map((p) => <option key={p} value={p}>{priorityText(tt, p)}</option>)}
      </select>
    </Field>
  )
}

/** Free text with the people already named in issues: there are no accounts on this device. */
export function AssigneeField({ value, people, onChange, tt, commit }: { value: string; people: readonly string[]; onChange: (s: string) => void; tt: TeamTx; commit?: () => void }) {
  const j = useJ()
  return (
    <Field label={whoLabel(tt)}>
      <input className={inputClass} list="issue-people" value={value} maxLength={120} placeholder={j('Name or email')} onChange={(e) => onChange(e.target.value)} onBlur={commit} />
      <datalist id="issue-people">{people.map((p) => <option key={p} value={p} />)}</datalist>
    </Field>
  )
}

/** Who is writing: asked once, kept on this device, the same name the gate log uses. */
export function usePerson(): [string, (s: string) => void] {
  const [me, setMe] = useState(loadPerson)
  return [me, (s) => { setMe(s); savePerson(s) }]
}
export function PersonField({ me, setMe, lacks }: { me: string; setMe: (s: string) => void; /** It was pressed without it (useLacks). */ lacks?: boolean }) {
  const j = useJ()
  return <Field label={j('Your name')} hint={lacks && <Lacks>{j('Write your name here: it says who wrote this.')}</Lacks>}><input className={inputClass} value={me} maxLength={120} autoComplete="name" aria-invalid={lacks || undefined} onChange={(e) => setMe(e.target.value)} /></Field>
}

/** Asked while there is no name. With its first letter there is one: it stays until the box is left, or that letter would be the name. */
export function AskName({ me, setMe, className, children }: { me: string; setMe: (s: string) => void; className?: string; children?: React.ReactNode }) {
  const [inside, setInside] = useState(false)
  return me && !inside ? null : <div className={className} onFocus={() => setInside(true)} onBlur={() => setInside(false)}><PersonField me={me} setMe={setMe} />{children}</div>
}

export const Lacks = ({ children }: { children: React.ReactNode }) => <span role="alert" className="text-[var(--danger)]">{children}</span>
/**
 * A main button that is off does not say why. With the round on it can always be pressed: what is missing is said at its
 * field, and the cursor goes there. Off, `off` is what turned the button off before.
 */
export function useLacks(round: boolean, ...missing: boolean[]): { off: boolean; lacks: boolean[]; press: (go: () => void) => void } {
  const [tried, setTried] = useState(0), some = missing.includes(true)
  useEffect(() => { if (tried) document.querySelector<HTMLElement>('[role=dialog] [aria-invalid=true]')?.focus() }, [tried])
  return { off: !round && some, lacks: missing.map((m) => round && tried > 0 && m), press: (go) => { if (some) setTried((n) => n + 1); else go() } }
}

type Kept = { stored: Record<string, StoredIssue[] | null>; rounds?: Record<string, Round | null> }
const wanted = (issues: readonly Issue[], projects: readonly Project[]): string[] => { const by = new Map(projects.map((p) => [p.id, p])); return [...new Set(issues.flatMap((i) => wordsOf(i, by.get(i.projectId ?? '')).map((d) => d.id)))].sort() }
async function keptOf(ids: readonly string[], projects: readonly Project[]): Promise<Kept> {
  const [all, made] = await Promise.all([
    Promise.all(ids.map(async (id) => [id, await getFindings(id)] as const)),
    isRoundOn() ? import('../../../../lib/workspace/decide/open').then(({ roundNow }) => Promise.all(ids.map(async (id) => { const p = projects.find((x) => x.deliveries.some((d) => d.id === id)); return [id, p ? await roundNow(p, id).catch(() => null) : null] as const }))) : undefined,
  ])
  return { stored: Object.fromEntries(all), ...(made ? { rounds: Object.fromEntries(made) } : {}) }
}
/** The same, asked once: what leaves the page does not leave before it is known. */
export async function checksNow(issues: readonly Issue[], projects: readonly Project[]): Promise<ReadonlyMap<string, Check>> { const { stored, rounds } = await keptOf(wanted(issues, projects), projects); return checksOf(issues, projects, stored, rounds) }

/** What the newest version of its discipline says about each issue made from a rule. */
export function useChecks(issues: readonly Issue[], projects: readonly Project[]): ReadonlyMap<string, Check> {
  const [{ stored, rounds }, setKept] = useState<Kept>({ stored: {} })
  const key = useMemo(() => wanted(issues, projects).join(), [issues, projects])
  useEffect(() => {
    let live = true
    void keptOf(key.split(',').filter(Boolean), projects).then((k) => { if (live) setKept(k) })
    return () => { live = false }
    // `projects`: the ones the key is made of.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return useMemo(() => checksOf(issues, projects, stored, rounds), [issues, projects, stored, rounds])
}

/** Its version was checked with other rules: do they still ask for what the issue is about? Null while it is not known. */
function useAskedNow(c: Check, i?: Issue, p?: Project): 'gone' | 'other' | null {
  const [is, setIs] = useState<'gone' | 'other' | null>(null), look = c.state === 'other-check' && isRoundOn(), was = i?.origin?.checkKey, now = look && i ? lastWord(i, p)?.checkKey : '', set = p?.check
  useEffect(() => {
    let live = true; setIs(null)
    if (!look || !i || !p) return
    void import('../../../../lib/workspace/issues/asked').then((m) => m.askedOf(i, p)).then((a) => { if (live) setIs(a?.how ?? null) }).catch(() => undefined)
    return () => { live = false }
  }, [look, i?.guid, i?.origin?.rule, was, now, set]) // eslint-disable-line react-hooks/exhaustive-deps -- what it is worked out from
  return is
}

/** With the issue and its project it also says when the rules of now do not ask for it any more. It is never called fixed for that. */
export function CheckLine({ c, i, p }: { c: Check; i?: Issue; p?: Project }) {
  const j = useJ(), asked = useAskedNow(c, i, p)
  if (asked) return <span data-testid="asked-now" className="text-[var(--text-dim)]">{asked === 'gone' ? j('The requirements of {{label}} do not ask for this any more. It is not fixed: decide whether it is still needed.', { label: c.label }) : j('The requirements of {{label}} ask for something else here now. Look at it again before fixing it.', { label: c.label })}</span>
  if (c.state === 'fixed') return <span className="text-[var(--ok)]">{j('Fixed in {{label}}', { label: c.label })}</span>
  if (c.state === 'still') return <span className="text-[var(--text-dim)]">{j('Still failing in {{label}}: {{left}} of {{of}}', { label: c.label, left: c.left, of: c.of })}</span>
  return <span className="text-[var(--text-faint)]">{c.state === 'gone' && c.rest ? j('In {{label}} none fails: {{n}} of {{of}} are fixed and the rest were deleted', { label: c.label, n: c.rest.of - c.rest.gone, of: c.rest.of }) : c.state === 'gone' ? j('Its elements are not in {{label}} any more', { label: c.label }) : c.state === 'other-check' ? j('{{label}} was checked with other requirements', { label: c.label }) : j('{{label}} cannot say whether it is fixed', { label: c.label })}</span>
}

export function saveBlob(name: string, blob: Blob): void {
  const url = URL.createObjectURL(blob), a = document.createElement('a')
  a.href = url; a.download = name; a.click()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}

// One address per issue, so it can be opened from a delivery and kept as a link.
const BASE = `${import.meta.env.BASE_URL ?? '/'}workspace/issues`
/** Its name, or the number that it had in an address of before (lib share/number). */
export const issueInUrl = (): string | null => { try { return decodeURIComponent(location.pathname.split('/workspace/issues/')[1]?.split('/')[0] ?? '') || null } catch { return null } }
/** In the address of an issue: straight to it in the model, and back to where one came from. */
export const SEE = 'see'
/** `project` opens the list on that project. */
export function issueUrl(guid: string | null, project?: string): string {
  const q = new URLSearchParams(location.search); q.delete(SEE)
  if (project) q.set('project', project); else q.delete('project')
  return `${guid ? `${BASE}/${guid}` : BASE}${q.size ? `?${q}` : ''}`
}
/** Goes there the way the rest of the workspace does: the shell listens to popstate. */
export function goToIssue(guid: string | null): void { history.pushState(null, '', issueUrl(guid)); dispatchEvent(new PopStateEvent('popstate')) }
