// Team plan screen: who is here, the role each person has (from a template or
// the company's own), per-project exceptions, bulk changes, and a view of who
// can do what in one project. The rules live in ./access; this only shapes it.
import { useEffect, useMemo, useState } from 'react'
import { paidApi, type ApiRole } from '../../../../lib/cloud/paid-client'
import { usePaidQuery } from '../../../../hooks/usePaidQuery'
import { useTellSource } from '../../Connected'
import { SoonBanner } from '../../Soon'
import type { SectionProps } from '../../registry'
import { DataList, Dialog, Field, Head, Panel, Primary, Quiet, SectionLabel, Tabs, fmtInt, inputClass, type Column } from '../../ui'
import { useTeamTx, type TeamTx } from './i18n'
import { useTx } from '../../i18n'
import {
  AREAS, NO_ACCESS, OWNER_ROLE, TEMPLATES, assign, customRole, override, paidSeat, remove, risks, roleById, roleIn, seatOf, 
  seatsUsed, takesSeat, topLevel, visibleProjects, type Grants, type Person, type Refusal, type TeamRole,
} from './access'
import { AbilityList, RiskNotes, RoleBuilder, SeatBadge, accessText, type AccessText } from './RoleBuilder'

const SEATS = 5
const SAMPLE: Person[] = [
  { id: 'lm', name: 'Laura Mas', email: 'laura@estudionorte.example', roleId: 'owner', lastActive: '2026-10-16', overrides: {} },
  { id: 'jp', name: 'Jordi Puig', email: 'jordi@estudionorte.example', roleId: 'bim_manager', lastActive: '2026-10-15', overrides: {} },
  { id: 'as', name: 'Ana Soler', email: 'ana@estudionorte.example', roleId: 'modeller', lastActive: null, overrides: {} },
  { id: 'rv', name: 'Marc Vidal', email: 'marc@cliente.example', roleId: 'client', lastActive: '2026-10-12', overrides: {} },
  { id: 'dg', name: 'Núria Ferrer', email: 'nuria@estudionorte.example', roleId: 'reviewer', lastActive: '2026-10-01', overrides: {} },
  { id: 'gt', name: 'Eva Torres', email: 'eva@contrata.example', roleId: 'subcontractor', lastActive: '2026-10-02', overrides: {} },
]
/** A live member's server role, shown as the template closest to it. */
const FROM_API: Record<ApiRole, string> = { owner: 'owner', admin: 'bim_manager', editor: 'modeller', reviewer: 'reviewer', viewer: 'client', guest: 'subcontractor' }

type Tab = 'people' | 'roles' | 'matrix'

export default function TeamAccess({ data }: SectionProps) {
  const tt = useTeamTx(), tx = useTx()
  const text = useMemo(() => accessText(tt), [tt])
  // A new account has only its owner until someone is invited.
  const [people, setPeople] = useState<Person[]>(() => (data.projects.length === 0 ? SAMPLE.slice(0, 1) : SAMPLE))
  const [custom, setCustom] = useState<TeamRole[]>([])
  const roles = useMemo(() => [OWNER_ROLE, ...TEMPLATES, ...custom], [custom])
  const [tab, setTab] = useState<Tab>('people')
  const [picked, setPicked] = useState<string[]>([])
  const [bulkRole, setBulkRole] = useState('')
  const [inviting, setInviting] = useState(false)
  const [building, setBuilding] = useState<{ name: string; grants: Grants; editing?: TeamRole } | null>(null)
  const [scoping, setScoping] = useState<Person | null>(null)
  const [err, setErr] = useState<string | null>(null)

  const q = usePaidQuery(() => paidApi.members(), { members: [], seats: { paid: SEATS, used: 0 } })
  const versions = usePaidQuery(() => paidApi.versions(), { versions: [] })
  const live = q.source === 'live'
  useTellSource(q.source, q.error)
  useEffect(() => {
    if (live) setPeople(q.data.members.map((m) => ({ id: m.user_id, name: m.user_id, email: '', roleId: FROM_API[m.role] ?? 'client', lastActive: m.since.slice(0, 10), overrides: {} })))
  }, [live, q.data])
  const projects = live ? [...new Set(versions.data.versions.map((v) => v.container.split('-')[0]))] : data.projects.map((p) => p.name)
  const seats = live ? q.data.seats.paid : SEATS
  const used = seatsUsed(people, roles)
  const name = (id: string) => { const r = roleById(roles, id); return r ? text.role(r) : id }

  const REFUSED: Record<Refusal, string> = {
    last_owner: tt('The workspace needs at least one owner. Make someone else an owner first.'),
    no_seat: tt('All paid seats are in use. Add a seat in Credits & billing, or pick a free role.'),
  }
  const report = (r: { ok: boolean; error?: { code: string; message?: string } }) => setErr(r.ok ? null : r.error?.code === 'no_seat' ? REFUSED.no_seat : r.error?.message ?? r.error?.code ?? null)

  const sync = (before: Person[], after: Person[]) => {
    if (!live) return
    for (const p of after) {
      const was = before.find((x) => x.id === p.id)
      if (!was) continue
      if (seatOf(was, roles) !== seatOf(p, roles)) void paidApi.setRole(p.id, seatOf(p, roles) as ApiRole).then((r) => { report(r); q.reload() })
      const vis = visibleProjects(p, projects), wasVis = visibleProjects(was, projects)
      if (JSON.stringify(vis) !== JSON.stringify(wasVis)) void paidApi.setMemberProjects(p.id, vis ?? []).then((r) => { report(r); if (!r.ok) q.reload() })
    }
  }
  const apply = (r: { people: Person[]; refused?: Refusal }) => {
    if (r.refused) { setErr(REFUSED[r.refused]); return false }
    setErr(null); sync(people, r.people); setPeople(r.people); return true
  }
  const changeRole = (ids: string[], roleId: string) => apply(assign(people, ids, roleId, roles, seats))

  const roleOptions = (current?: string) => roles.map((r) => (
    <option key={r.id} value={r.id}>{text.role(r)}{r.id === current || !takesSeat(r.grants) ? '' : ` · ${tt('paid seat')}`}</option>
  ))

  const columns: Column<Person>[] = [
    { key: 'role', header: tt('Role'), cell: (p) => (
      <select aria-label={tt('Role of {{name}}', { name: p.name })} className={`${inputClass} sm:!h-[32px] w-auto max-w-[220px]`} value={p.roleId} onChange={(e) => changeRole([p.id], e.target.value)}>
        {roleOptions(p.roleId)}
      </select>
    ) },
    { key: 'projects', header: tt('Projects'), cell: (p) => {
      const n = Object.keys(p.overrides).length
      return <button className="min-h-[40px] sm:min-h-0 text-[12.5px] text-[var(--accent-text)] hover:underline text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)] rounded-[4px]" onClick={() => setScoping(p)}>{n ? tt('{{n}} exceptions', { n }) : tt('All, same role')}</button>
    } },
    { key: 'seat', header: tt('Seat'), hideOnPhone: true, cell: (p) => <span className={`text-[12.5px] ${paidSeat(p, roles) ? '' : 'text-[var(--text-dim)]'}`}>{paidSeat(p, roles) ? tt('Paid') : tt('Free')}</span> },
    { key: 'active', header: tt('Last active'), desktopOnly: true, cell: (p) => p.lastActive ?? <span className="text-[var(--text-faint)]">{tt('Invite sent')}</span>, className: 'tabular-nums' },
  ]
  const toggle = (id: string) => setPicked(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id])

  return (
    <>
      <Head title={tt('Team')} sub={data.account.org} action={live ? undefined : <Primary onClick={() => setInviting(true)}>{tt('Invite people')}</Primary>} />
      {!live && <p className="mb-4 text-[12.5px] text-[var(--text-dim)]">{tx('This is the design on sample data. Nothing here is saved yet.')}</p>}
      {live && <SoonBanner section="team" source={q.source} error={q.error} />}
      {err && <p role="alert" className="mb-3 text-[12.5px] text-[var(--danger)]">{err}</p>}

      <Panel className="p-4 sm:p-5 mb-6 grid gap-4 sm:grid-cols-[auto_1fr] sm:gap-8">
        <div>
          <p className="text-[28px] font-semibold tabular-nums tracking-[-0.02em] leading-none">{fmtInt(used)}<span className="text-[15px] font-normal text-[var(--text-dim)]"> / {seats}</span></p>
          <p className="mt-1.5 text-[13px] text-[var(--text-dim)]">{tt('Paid seats')}</p>
        </div>
        <p className="text-[13px] text-[var(--text-dim)] sm:self-center max-w-[600px]">{tt('A role takes a paid seat only if it uploads, publishes, changes the standard or manages people. Reviewers, clients and subcontractors are free, so whoever checks the work or follows it never needs a licence.')}</p>
      </Panel>

      <div className="mb-4"><Tabs tabs={[{ id: 'people' as const, label: tt('People'), count: people.length }, { id: 'roles' as const, label: tt('Roles'), count: roles.length }, { id: 'matrix' as const, label: tt('Who can do what') }]} value={tab} onChange={setTab} label={tt('Team')} /></div>

      {tab === 'people' && (
        <>
          {picked.length > 0 && (
            <div className="mb-3 flex flex-wrap items-center gap-2 rounded-[10px] border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2" role="region" aria-label={tt('Bulk changes')}>
              <span className="text-[12.5px] font-medium mr-1">{tt('{{n}} selected', { n: picked.length })}</span>
              <select aria-label={tt('New role')} className={`${inputClass} sm:!h-[32px] w-auto`} value={bulkRole} onChange={(e) => setBulkRole(e.target.value)}>
                <option value="">{tt('Change role to…')}</option>
                {roleOptions()}
              </select>
              <Primary disabled={!bulkRole} onClick={() => { if (changeRole(picked, bulkRole)) { setPicked([]); setBulkRole('') } }}>{tt('Apply')}</Primary>
              <Quiet onClick={() => { if (apply(remove(people, picked))) setPicked([]) }}>{tt('Remove')}</Quiet>
              <Quiet onClick={() => setPicked([])}>{tt('Clear')}</Quiet>
            </div>
          )}
          <SectionLabel>{tt('Members')}</SectionLabel>
          <DataList rows={people} rowKey={(p) => p.id} primaryHeader={tt('Name')} columns={columns}
            primary={(p) => (
              <label className="flex items-start gap-2.5 min-w-0">
                <input type="checkbox" className="mt-1 w-4 h-4 shrink-0 accent-[var(--accent)]" aria-label={tt('Select {{name}}', { name: p.name })} checked={picked.includes(p.id)} onChange={() => toggle(p.id)} />
                <span className="min-w-0"><span className="block font-medium">{p.name}</span><span className="block text-[12px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{p.email}</span></span>
              </label>
            )}
            actions={(p) => <Quiet onClick={() => apply(remove(people, [p.id]))}>{tt('Remove')}</Quiet>} />
        </>
      )}

      {tab === 'roles' && (
        <>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-[13px] leading-[1.5] text-[var(--text-dim)] max-w-[620px]">{tt('Start from a template that fits the job, or build your own. Templates stay as they are; duplicate one to change it.')}</p>
            <Primary onClick={() => setBuilding({ name: '', grants: TEMPLATES[2].grants })}>{tt('Create a role')}</Primary>
          </div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {roles.map((r) => (
              <RoleCard key={r.id} role={r} tt={tt} text={text} count={people.filter((p) => p.roleId === r.id).length}
                onDuplicate={r.owner ? undefined : () => setBuilding({ name: tt('{{name}} (copy)', { name: text.role(r) }), grants: r.grants })}
                onEdit={r.template || r.owner ? undefined : () => setBuilding({ name: r.name, grants: r.grants, editing: r })}
                onDelete={r.template || r.owner || people.some((p) => p.roleId === r.id || Object.values(p.overrides).includes(r.id)) ? undefined : () => setCustom(custom.filter((x) => x.id !== r.id))} />
            ))}
          </div>
        </>
      )}

      {tab === 'matrix' && <WhoCanDo people={people} roles={roles} projects={projects} tt={tt} text={text} />}

      {building && (
        <RoleBuilder start={building} tt={tt} text={text} onClose={() => setBuilding(null)}
          onSave={(n, g) => {
            if (building.editing) {
              const next = custom.map((x) => (x.id === building.editing!.id ? { ...x, name: n.trim(), grants: g } : x))
              const all = [OWNER_ROLE, ...TEMPLATES, ...next]
              if (seatsUsed(people, all) > Math.max(seats, used)) { setErr(REFUSED.no_seat); return }
              setCustom(next)
            } else setCustom([...custom, customRole(n, g, roles.map((x) => x.id))])
            setErr(null); setBuilding(null)
          }} />
      )}

      {scoping && (
        <ProjectExceptions person={scoping} roles={roles} projects={projects} tt={tt} text={text} onClose={() => setScoping(null)}
          onSave={(p) => { if (apply({ people: people.map((x) => (x.id === p.id ? p : x)), refused: seatsUsed(people.map((x) => (x.id === p.id ? p : x)), roles) > Math.max(seats, used) ? 'no_seat' : undefined })) setScoping(null) }} />
      )}

      {inviting && (
        <Invite roles={roles} tt={tt} text={text} seatsLeft={seats - used} onClose={() => setInviting(false)}
          onInvite={(emails, roleId) => {
            const add = emails.filter((e) => !people.some((p) => p.email === e)).map((e) => ({ id: e, name: e.split('@')[0], email: e, roleId, lastActive: null, overrides: {} }))
            setPeople([...people, ...add]); setInviting(false)
          }} />
      )}
    </>
  )
}

function RoleCard({ role, count, tt, text, onDuplicate, onEdit, onDelete }: { role: TeamRole; count: number; tt: TeamTx; text: AccessText; onDuplicate?: () => void; onEdit?: () => void; onDelete?: () => void }) {
  return (
    <Panel className="p-4 flex flex-col gap-3 min-w-0">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[14px] font-medium [overflow-wrap:anywhere]">{text.role(role)}</p>
          <p className="text-[12px] text-[var(--text-dim)] mt-0.5">{text.pitch(role)}</p>
        </div>
        <SeatBadge grants={role.grants} owner={role.owner} tt={tt} />
      </div>
      <AbilityList grants={role.grants} text={text} tt={tt} compact />
      <RiskNotes list={risks(role.grants)} text={text} />
      <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
        <span className="text-[12px] text-[var(--text-dim)] mr-auto">{count === 1 ? tt('1 person') : tt('{{n}} people', { n: count })}</span>
        {onEdit && <Quiet onClick={onEdit}>{tt('Edit')}</Quiet>}
        {onDuplicate && <Quiet onClick={onDuplicate}>{tt('Duplicate')}</Quiet>}
        {onDelete && <Quiet onClick={onDelete}>{tt('Delete')}</Quiet>}
      </div>
    </Panel>
  )
}

function WhoCanDo({ people, roles, projects, tt, text }: { people: Person[]; roles: TeamRole[]; projects: string[]; tt: TeamTx; text: AccessText }) {
  const [project, setProject] = useState(projects[0] ?? '')
  const rows = people.map((p) => ({ p, r: roleIn(p, project, roles) }))
  const out = rows.filter((x) => !x.r)
  return (
    <>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <Field label={tt('Project')} className="w-full sm:w-[320px]">
          <select className={inputClass} value={project} onChange={(e) => setProject(e.target.value)}>{projects.map((p) => <option key={p} value={p}>{p}</option>)}</select>
        </Field>
        <p className="text-[12.5px] text-[var(--text-dim)] max-w-[460px] pb-1.5">{tt('The role each person has here, with project exceptions applied.')}</p>
      </div>
      <div className="overflow-x-auto rounded-[10px] border border-[var(--border)]">
        <table className="w-full min-w-[720px] text-[12.5px]">
          <thead><tr className="border-b border-[var(--border)] text-left text-[var(--text-dim)]">
            <th scope="col" className="px-3 py-2 font-medium">{tt('Person')}</th>
            {AREAS.map((a) => <th key={a} scope="col" className="px-2 py-2 font-medium">{text.area[a]}</th>)}
          </tr></thead>
          <tbody>
            {rows.filter((x) => x.r).map(({ p, r }) => (
              <tr key={p.id} className="border-b last:border-b-0 border-[var(--border)]">
                <th scope="row" className="px-3 py-2 font-normal text-left">
                  <span className="block font-medium">{p.name}</span>
                  <span className="block text-[12px] text-[var(--text-dim)]">{text.role(r!)}{p.overrides[project] ? ` · ${tt('exception')}` : ''}</span>
                </th>
                {AREAS.map((a) => {
                  const l = topLevel(r!.grants, a)
                  return <td key={a} className={`px-2 py-2 ${l ? '' : 'text-[var(--text-faint)]'}`}>{l ? text.level[l] : '—'}</td>
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {out.length > 0 && <p className="mt-3 text-[12.5px] text-[var(--text-dim)]">{tt('Cannot see this project: {{names}}', { names: out.map((x) => x.p.name).join(', ') })}</p>}
    </>
  )
}

function ProjectExceptions({ person, roles, projects, tt, text, onClose, onSave }: { person: Person; roles: TeamRole[]; projects: string[]; tt: TeamTx; text: AccessText; onClose: () => void; onSave: (p: Person) => void }) {
  const [p, setP] = useState(person)
  const main = roleById(roles, p.roleId)
  return (
    <Dialog title={tt('{{name}} by project', { name: person.name })} onClose={onClose}
      footer={<><Quiet onClick={onClose}>{tt('Cancel')}</Quiet><Primary onClick={() => onSave(p)}>{tt('Save')}</Primary></>}>
      <div className="flex flex-col gap-3">
        <p className="text-[12.5px] leading-[1.5] text-[var(--text-dim)]">{tt('Everywhere they are {{role}}. Give them another role in one project, or hide a project from them.', { role: main ? text.role(main) : '' })}</p>
        {projects.map((x) => (
          <label key={x} className="grid gap-1.5 sm:grid-cols-[1fr_220px] sm:items-center text-[13px]">
            <span className="[overflow-wrap:anywhere]">{x}</span>
            <select className={inputClass} value={p.overrides[x] ?? ''} onChange={(e) => setP(override(p, x, e.target.value || null))}>
              <option value="">{tt('Same as everywhere')}</option>
              {roles.filter((r) => r.id !== p.roleId && !r.owner).map((r) => <option key={r.id} value={r.id}>{text.role(r)}</option>)}
              <option value={NO_ACCESS}>{tt('No access')}</option>
            </select>
          </label>
        ))}
        {person.roleId === OWNER_ROLE.id && <p className="text-[12px] text-[var(--text-faint)]">{tt('Owners keep billing and people everywhere, whatever the project.')}</p>}
      </div>
    </Dialog>
  )
}

function Invite({ roles, tt, text, seatsLeft, onClose, onInvite }: { roles: TeamRole[]; tt: TeamTx; text: AccessText; seatsLeft: number; onClose: () => void; onInvite: (emails: string[], roleId: string) => void }) {
  const [raw, setRaw] = useState('')
  const [roleId, setRoleId] = useState('modeller')
  const emails = [...new Set(raw.split(/[\s,;]+/).map((e) => e.trim().toLowerCase()).filter(Boolean))]
  const bad = emails.filter((e) => !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e))
  const role = roleById(roles, roleId)!
  const paid = takesSeat(role.grants)
  const full = paid && emails.length > seatsLeft
  return (
    <Dialog size="lg" title={tt('Invite people')} onClose={onClose}
      footer={<><Quiet onClick={onClose}>{tt('Cancel')}</Quiet><Primary disabled={!emails.length || bad.length > 0 || full} onClick={() => onInvite(emails, roleId)}>{emails.length > 1 ? tt('Send {{n}} invites', { n: emails.length }) : tt('Send invite')}</Primary></>}>
      <div className="grid gap-4">
        <Field label={tt('Email addresses')} hint={bad.length ? tt('Check: {{list}}', { list: bad.join(', ') }) : tt('Several at once: separate them with commas or new lines.')}>
          <textarea rows={2} autoComplete="off" className={`${inputClass} !h-auto py-2`} value={raw} onChange={(e) => setRaw(e.target.value)} />
        </Field>
        <fieldset>
          <legend className="text-[12px] text-[var(--text-dim)] mb-1.5">{tt('Role')}</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {roles.filter((r) => !r.owner).map((r) => (
              <label key={r.id} className={`flex items-start gap-2.5 rounded-[10px] border p-3 cursor-pointer ${r.id === roleId ? 'border-[var(--accent)]' : 'border-[var(--border)]'}`}>
                <input type="radio" name="invite-role" className="mt-1" checked={r.id === roleId} onChange={() => setRoleId(r.id)} />
                <span className="min-w-0 grid gap-1">
                  <span className="flex flex-wrap items-center gap-2"><span className="text-[13px] font-medium">{text.role(r)}</span><SeatBadge grants={r.grants} tt={tt} /></span>
                  <span className="text-[12px] text-[var(--text-dim)]">{text.pitch(r)}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        {full && <p role="alert" className="text-[12.5px] text-[var(--danger)]">{tt('All paid seats are in use. Add a seat in Credits & billing, or pick a free role.')}</p>}
        <RiskNotes list={risks(role.grants)} text={text} />
      </div>
    </Dialog>
  )
}
