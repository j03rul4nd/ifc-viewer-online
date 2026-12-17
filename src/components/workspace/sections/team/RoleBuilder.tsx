// The role builder: start from a template, switch abilities on per area and
// level, and read in plain words what the person will be able to do, which
// seat it takes and what deserves a second look.
import { useMemo, useState } from 'react'
import { Check, Minus, TriangleAlert } from 'lucide-react'
import { Dialog, Field, Primary, Quiet, Toggle, inputClass } from '../../ui'
import type { Role } from '../../roles'
import type { TeamTx } from './i18n'
import { ABILITIES, AREAS, LEVELS, LOCKED, TEMPLATES, newRisks, normalize, risks, seatRole, setLevel, summary, takesSeat, type Area, type Grants, type Level, type Risk, type TeamRole, type TemplateId } from './access'

export interface AccessText {
  area: Record<Area, string>
  areaHint: Record<Area, string>
  level: Record<Level, string>
  says: (area: Area, level: Level) => string
  role: (r: TeamRole) => string
  pitch: (r: TeamRole) => string
  seat: Record<Role, string>
  risk: Record<Risk, string>
}

export function accessText(tt: TeamTx): AccessText {
  const SAYS: Record<Area, Partial<Record<Level, string>>> = {
    projects: { view: tt('See the projects they are in and comment'), edit: tt('Raise, assign and close issues') },
    files: { view: tt('Open and download models'), edit: tt('Upload, share and replace versions'), approve: tt('Publish versions to the client') },
    quality: { view: tt('Read quality results and the audit log'), edit: tt('Change the house standard and automations'), approve: tt('Approve or reject versions') },
    delivery: { view: tt('See delivery status and the value report'), edit: tt('Manage suppliers, deliveries and integrations') },
    team: { edit: tt('Invite and remove people, and change roles') },
    billing: { edit: tt('Change the plan, seats and invoices') },
  }
  const NAME: Record<TemplateId | 'owner', string> = {
    owner: tt('Owner'), bim_manager: tt('BIM manager'), coordinator: tt('BIM coordinator'), modeller: tt('Modeller'), reviewer: tt('Reviewer'), client: tt('Client'), subcontractor: tt('Subcontractor'),
  }
  const PITCH: Record<TemplateId | 'owner', string> = {
    owner: tt('Runs the account: everything, billing included. There is always at least one.'),
    bim_manager: tt('Runs the BIM process for the studio: sets the standard, manages people and approves deliveries.'),
    coordinator: tt('Coordinates the disciplines on a project: uploads, publishes and approves versions.'),
    modeller: tt('Models and uploads new versions, and fixes the issues assigned to them.'),
    reviewer: tt('Checks the work and approves or rejects versions.'),
    client: tt('Follows progress and quality results without changing anything.'),
    subcontractor: tt('Sees the projects they are invited to and answers their issues.'),
  }
  return {
    area: { projects: tt('Projects'), files: tt('Files'), quality: tt('Quality'), delivery: tt('Delivery'), team: tt('Team'), billing: tt('Billing') },
    areaHint: {
      projects: tt('Projects, comments and issues'), files: tt('Models, versions and publishing'), quality: tt('Checks, standard and approvals'),
      delivery: tt('Suppliers, deliveries and integrations'), team: tt('People and roles'), billing: tt('Plan, seats and invoices'),
    },
    level: { view: tt('Can view'), edit: tt('Can edit'), approve: tt('Can approve') },
    says: (a, l) => SAYS[a][l] ?? '',
    role: (r) => (r.owner ? NAME.owner : r.template ? NAME[r.template] : r.name),
    pitch: (r) => (r.owner ? PITCH.owner : r.template ? PITCH[r.template] : tt('Your own role.')),
    seat: { owner: tt('Owner'), admin: tt('Admin'), editor: tt('Editor'), reviewer: tt('Reviewer'), viewer: tt('Viewer'), guest: tt('Guest') },
    risk: {
      billing: tt('Billing: this person can change the plan and see invoices. Billing makes the role an owner seat.'),
      deletion: tt('Deletion: this person can replace files or remove people from the workspace.'),
    },
  }
}

/** "Paid seat" or "Free seat", with the server role it works as. */
export function SeatBadge({ grants, tt, owner }: { grants: Grants; tt: TeamTx; owner?: boolean }) {
  const paid = owner || takesSeat(grants)
  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-[1px] text-[11.5px] whitespace-nowrap ${paid ? 'border-[var(--accent)] text-[var(--accent-text)]' : 'border-[var(--border)] text-[var(--text-dim)]'}`}>
      {paid ? tt('Paid seat') : tt('Free seat')}
    </span>
  )
}

/** What a role lets someone do, in plain words. */
export function AbilityList({ grants, text, tt, compact }: { grants: Grants; text: AccessText; tt: TeamTx; compact?: boolean }) {
  const s = summary(grants)
  return (
    <div className={compact ? '' : 'grid gap-3'}>
      <div>
        {!compact && <p className="text-[12px] font-medium mb-1.5">{tt('This person will be able to…')}</p>}
        <ul className="flex flex-col gap-1">
          {s.can.map((x) => <li key={x.area + x.level} className="flex items-start gap-1.5 text-[12.5px]"><Check size={14} className="mt-[2px] shrink-0 text-[var(--ok)]" aria-hidden />{text.says(x.area, x.level)}</li>)}
        </ul>
      </div>
      {!compact && s.cannot.length > 0 && (
        <div>
          <p className="text-[12px] font-medium mb-1.5">{tt('…but not')}</p>
          <ul className="flex flex-col gap-1">
            {s.cannot.map((x) => <li key={x.area + x.level} className="flex items-start gap-1.5 text-[12.5px] text-[var(--text-dim)]"><Minus size={14} className="mt-[2px] shrink-0" aria-hidden />{text.says(x.area, x.level)}</li>)}
          </ul>
        </div>
      )}
    </div>
  )
}

export function RiskNotes({ list, text }: { list: Risk[]; text: AccessText }) {
  if (!list.length) return null
  return (
    <ul className="flex flex-col gap-1.5" role="status">
      {list.map((r) => (
        <li key={r} className="flex items-start gap-2 rounded-[8px] border px-2.5 py-2 text-[12.5px]" style={{ borderColor: 'var(--warn)', background: 'color-mix(in srgb, var(--warn) 8%, transparent)' }}>
          <TriangleAlert size={14} className="mt-[2px] shrink-0 text-[var(--warn)]" aria-hidden />{text.risk[r]}
        </li>
      ))}
    </ul>
  )
}

/** The permissions matrix: areas down, levels across, a switch where the level exists. */
export function Matrix({ grants, onChange, text }: { grants: Grants; onChange: (g: Grants) => void; text: AccessText }) {
  return (
    <div className="overflow-x-auto rounded-[10px] border border-[var(--border)]">
      <table className="w-full sm:min-w-[440px] text-[12.5px]">
        <thead><tr className="border-b border-[var(--border)] text-left text-[var(--text-dim)]">
          <th scope="col" className="px-3 py-2 font-medium" />
          {LEVELS.map((l) => <th key={l} scope="col" className="px-1 sm:px-2 py-2 font-medium text-center leading-tight">{text.level[l]}</th>)}
        </tr></thead>
        <tbody>
          {AREAS.map((a) => (
            <tr key={a} className="border-b last:border-b-0 border-[var(--border)]">
              <th scope="row" className="pl-3 pr-1 sm:px-3 py-2 font-normal text-left">
                <span className="block font-medium">{text.area[a]}</span>
                <span className="block text-[11.5px] text-[var(--text-dim)]">{text.areaHint[a]}</span>
              </th>
              {LEVELS.map((l) => (
                <td key={l} className="px-1 sm:px-2 py-2.5 text-center">
                  {ABILITIES[a][l]
                    ? <span className="inline-flex" title={text.says(a, l)}><Toggle checked={grants[a].includes(l)} disabled={a === LOCKED.area && l === LOCKED.level} label={`${text.area[a]}: ${text.level[l]}`} onChange={(on) => onChange(setLevel(grants, a, l, on))} /></span>
                    : <span className="text-[var(--text-faint)]" aria-hidden>—</span>}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function RoleBuilder({ start, tt, text, onClose, onSave }: {
  start: { name: string; grants: Grants; editing?: TeamRole }
  tt: TeamTx; text: AccessText
  onClose: () => void
  onSave: (name: string, grants: Grants) => void
}) {
  const [name, setName] = useState(start.name)
  const [grants, setGrants] = useState<Grants>(normalize(start.grants))
  const added = useMemo(() => newRisks(start.editing?.grants ?? normalize({ projects: [], files: [], quality: [], delivery: [], team: [], billing: [] }), grants), [grants, start.editing])
  const seat = seatRole(grants)
  return (
    <Dialog size="lg" title={start.editing ? tt('Edit role') : tt('Create a role')} onClose={onClose}
      footer={<><Quiet onClick={onClose}>{tt('Cancel')}</Quiet><Primary disabled={!name.trim()} onClick={() => onSave(name, grants)}>{start.editing ? tt('Save role') : tt('Create role')}</Primary></>}>
      <div className="grid gap-5 md:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="grid gap-4 content-start min-w-0">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={tt('Role name')}><input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} placeholder={tt('For example: Site lead')} /></Field>
            <Field label={tt('Start from')}>
              <select className={inputClass} value="" onChange={(e) => { const t = TEMPLATES.find((x) => x.id === e.target.value); if (t) setGrants(t.grants) }}>
                <option value="">{tt('Pick a template…')}</option>
                {TEMPLATES.map((t) => <option key={t.id} value={t.id}>{text.role(t)}</option>)}
              </select>
            </Field>
          </div>
          <Matrix grants={grants} onChange={setGrants} text={text} />
        </div>
        <aside className="grid gap-3 content-start min-w-0 rounded-[10px] bg-[var(--surface-2)] p-3.5" aria-live="polite">
          <div className="flex flex-wrap items-center gap-2">
            <SeatBadge grants={grants} tt={tt} />
            <span className="text-[12px] text-[var(--text-dim)]">{tt('Works as {{role}}', { role: text.seat[seat] })}</span>
          </div>
          <AbilityList grants={grants} text={text} tt={tt} />
          <RiskNotes list={start.editing ? added : risks(grants)} text={text} />
        </aside>
      </div>
    </Dialog>
  )
}
