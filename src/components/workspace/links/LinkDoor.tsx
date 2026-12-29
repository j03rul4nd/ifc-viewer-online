// /workspace/go/…: whoever opens a link comes in here. It says whose it is only
// to them, brings the project when the company shares it, and goes on to the very
// thing (docs/LINKS.md, D1–D8). What is decided is in lib/workspace/links/open.

import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { usePaidLive } from '../../../hooks/usePaidQuery'
import { useCloudAccountStore } from '../../../stores/cloudAccountStore'
import { useEvidence, useMap } from '../../../lib/evidence/store'
import { loadFileScenes } from '../../../lib/workspace/cde/file-scenes'
import { useIssues } from '../../../lib/workspace/issues/store'
import { readLink, type Link } from '../../../lib/workspace/links/link'
import { answer, type Answer, type Here } from '../../../lib/workspace/links/open'
import { useProjects } from '../../../lib/workspace/projects/store'
import { useRuleSets } from '../../../lib/workspace/rules/store'
import { againNow, bringNow, useSharing } from '../../../lib/workspace/share/live'
import { allShared } from '../../../lib/workspace/share/state'
import { loadWork, WORK_EVENT } from '../../../lib/workspace/work/store'
import { workKeys } from '../../../lib/workspace/work/work-all'
import { openWorkspace, replaceWorkspace } from '../sections/MyChecklist'
import { loadLibrary } from '../sections/rules/library-sync'
import { Primary, Quiet, Skeleton } from '../ui'
import { kindOf } from './useLink'
import { useL } from './strings'

const LATE_MS = 12_000, tall = '!h-[44px] sm:!h-[36px]'

/** What there is in this browser, and whose session it is. */
function useHere(k: Link | null, late: boolean): Here {
  const live = usePaidLive(), status = useCloudAccountStore((s) => s.status), sharing = useSharing(), projects = useProjects(), issues = useIssues(), own = useRuleSets(), evidence = useEvidence(k?.project || undefined), map = useMap(k?.project ?? '')
  const [orgs, setOrgs] = useState<ReadonlyMap<string, string>>(new Map()), [library, setLibrary] = useState<readonly string[] | null>(null), [turn, setTurn] = useState(0), rules = k?.kind === 'rules'
  useEffect(() => { let on = true; void allShared().then((l) => { if (on) setOrgs(new Map(l.map((s) => [s.id, s.org]))) }); return () => { on = false } }, [])
  useEffect(() => { const f = (): void => setTurn((n) => n + 1); addEventListener(WORK_EVENT, f); return () => removeEventListener(WORK_EVENT, f) }, [])
  // The rules of a company are on its server, and only its page brings them. It is asked for a link to rules and for no other one.
  useEffect(() => { if (!rules || !live) return; let on = true; const done = (l: string[]): void => { if (on) setLibrary(l) }; void loadLibrary().then((r) => done(r.ok ? r.sets.map((s) => s.id) : []), () => done([])); return () => { on = false } }, [rules, live])
  return useMemo((): Here => ({
    session: status === 'disabled' || (status === 'signed-in' && !live) ? { at: 'none' } : status === 'loading' ? { at: 'loading' } : status === 'anonymous' ? { at: 'out' } : { at: 'in', company: sharing.company },
    projects: new Map(projects.map((p) => [p.id, { versions: new Set(p.deliveries.map((d) => d.id)), ...(orgs.has(p.id) ? { shared: orgs.get(p.id)! } : {}) }])),
    company: sharing.list ? new Map(sharing.list.map((p) => [p.id, { by: p.by_me ? null : p.updated_by }])) : null,
    issues: issues && new Map(issues.map((i) => [i.guid, i.n])), tasks: [...workKeys(loadWork() ?? []).values()],
    proofs: evidence === 'loading' ? null : new Set([...evidence.proofs, ...evidence.papers].map((p) => p.id)), plans: map === 'loading' ? null : new Map((map?.over ?? []).map((o) => [o.id, o.storey])),
    rules: rules && live && !library ? null : new Set([...own.map((s) => s.id), ...(library ?? [])]), scenes: new Set(loadFileScenes().map((s) => s.id)), late,
  }), [status, live, sharing, projects, orgs, issues, evidence, map, own, library, rules, late, turn]) // eslint-disable-line react-hooks/exhaustive-deps
}

export default function LinkDoor() {
  const l = useL(), [at] = useState(() => location.pathname + location.search), k = useMemo(() => { const [path, s = ''] = at.split('?'); return readLink(path, s) }, [at])
  const [tries, setTries] = useState(0), [late, setLate] = useState(false), here = useHere(k, late), sharing = useSharing(), how = k ? sharing.how[k.project] : undefined, [bringing, setBringing] = useState(false), [failed, setFailed] = useState('')
  useEffect(() => { setLate(false); const t = setTimeout(() => setLate(true), LATE_MS); return () => clearTimeout(t) }, [tries])
  // While it is being brought, half of it is here: what is missing is on its way.
  const told = answer(k, here), a: Answer = bringing ? { what: 'bring', project: k!.project } : told.what === 'missing' && how?.now === 'working' && how.pct > 0 ? { what: 'wait' } : told, path = a.what === 'open' ? a.path : null
  useEffect(() => { if (path) replaceWorkspace(path) }, [path])
  const again = (): void => { setTries((n) => n + 1); setFailed(''); againNow() }
  const bring = async (id: string): Promise<void> => { setBringing(true); setFailed(''); const r = await bringNow(id).catch(() => 'failed' as const); setBringing(false); if (r !== 'fine') setFailed(r === 'no-net' ? l('The server could not be reached. Check your connection.') : r === 'no-room' ? l('There is no room in this browser for it.') : l('It could not be brought. Try again.')) }
  const home = <Quiet className={tall} onClick={() => openWorkspace('projects')}>{l('Open my projects')}</Quiet>
  switch (a.what) {
    case 'open': case 'wait': return <div role="status" data-testid="link-door" data-says="wait"><span className="sr-only">{l('Opening the link…')}</span><Skeleton rows={4} /></div>
    case 'broken': return <Says is="broken" title={l('This link is not complete')} act={home}>{l('It may have been cut when it was copied. Ask for it again.')}</Says>
    case 'sign-in': return <Says is="sign-in" title={l('Sign in to open this link')} act={<Primary className={tall} onClick={() => location.assign(`/sign-in?redirect_url=${encodeURIComponent(at)}`)}>{l('Sign in')}</Primary>}>{l('Only the people of one company can open it. When you sign in, it opens by itself.')}</Says>
    case 'closed': return <Says is="closed" title={l('This link is not of your company')} act={home}>{l('Only the people of the company it belongs to can open it. If you work there too, sign in with the account that you use with them.')}</Says>
    case 'unchecked': return <Says is="unchecked" title={l('The link could not be checked')} act={<Primary className={tall} onClick={again}>{l('Try again')}</Primary>}>{l('The server does not answer. Check your connection.')}</Says>
    case 'bring': return <Says is="bring" title={l('It is in a project of your company')} act={<Primary className={tall} disabled={bringing} onClick={() => void bring(a.project)}>{l('Bring it and open')}</Primary>} bad={failed}>{bringing ? l('Bringing it… {{pct}} %', { pct: how?.now === 'working' ? how.pct : 0 }) : l('The project is not on this computer yet.')}</Says>
    case 'away': return <Says is="away" title={l('The project of this link is not in this browser')} act={home}>{here.session.at === 'in' ? l('Nobody shares it with your company yet. Whoever sent you the link can: in the project, More, “Share with your company”.') : l('It is in the browser of whoever made it. Ask the person who sent you the link to give you the project.')}</Says>
    case 'missing': return <Says is="missing" title={l('It is not here')} act={<>{here.session.at === 'in' && <Primary className={tall} onClick={again}>{l('Look again')}</Primary>}{a.project ? <Quiet className={tall} onClick={() => openWorkspace(`projects/${a.project}`)}>{l('Open the project')}</Quiet> : home}</>}>
      <span className="block text-[var(--text)]">{kindOf(l, a.kind)}</span>{l('It may have been deleted, or not have arrived yet.')}{a.by && <span className="block mt-1">{l('The last one to change the project was {{who}}.', { who: a.by })}</span>}</Says>
    case 'which': return <Says is="which" title={l('Which one is it?')} act={home}>{l('These were written at the same moment, and the link cannot tell them apart.')}<Which keys={a.keys} /></Says>
  }
}

function Which({ keys }: { keys: readonly string[] }) {
  const all = useMemo(() => { const work = loadWork() ?? [], by = workKeys(work); return work.filter((w) => keys.includes(by.get(w.n) ?? '')).map((w) => ({ key: by.get(w.n)!, title: w.title })) }, [keys])
  return <span className="mt-3 block">{all.map((x) => <button key={x.key} type="button" onClick={() => replaceWorkspace(`work?${new URLSearchParams({ open: x.key })}`)} className="block w-full min-h-[44px] text-left text-[15px] text-[var(--accent-text)] hover:underline underline-offset-2 rounded-[4px] [overflow-wrap:anywhere] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]">{x.title}</button>)}</span>
}
const Says = ({ is, title, children, act, bad }: { is: Answer['what']; title: string; children: ReactNode; act: ReactNode; bad?: string }) => (
  <section data-testid="link-door" data-says={is} className="py-10 sm:py-16 max-w-[52ch]">
    <h1 className="text-[24px] sm:text-[28px] leading-tight font-semibold tracking-[-0.02em] text-balance">{title}</h1>
    <p role="status" className="mt-3 text-[15.5px] leading-relaxed text-[var(--text-dim)]">{children}</p>
    {bad && <p role="alert" className="mt-2 text-[14px] text-[var(--danger)]">{bad}</p>}
    <div className="mt-6 flex flex-wrap gap-2.5">{act}</div>
  </section>)
