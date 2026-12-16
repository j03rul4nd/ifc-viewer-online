// ─── Team roles in plain language ─────────────────────────────────────────────
// People get a role; a role is a set of abilities grouped by area (projects,
// files, quality, delivery, team, billing) at three levels: view, edit,
// approve. Each ability maps to the workspace actions in ../../roles, so the
// server still decides with the same six seat roles: the seat a role needs is
// the smallest of those whose limits (GRANTABLE) hold every ability it has.
// Pure functions only; the screens in this folder shape it.

import { GRANTABLE, PAID_ROLES, ROLES, type Action, type Role } from '../../roles'

export const AREAS = ['projects', 'files', 'quality', 'delivery', 'team', 'billing'] as const
export type Area = (typeof AREAS)[number]
export const LEVELS = ['view', 'edit', 'approve'] as const
export type Level = (typeof LEVELS)[number]

/** What each level of each area lets someone do. A missing level does not exist for that area. */
export const ABILITIES: Record<Area, Partial<Record<Level, readonly Action[]>>> = {
  projects: { view: ['read', 'comment'], edit: ['issue.create', 'issue.edit'] },
  files: { view: ['read'], edit: ['version.upload', 'version.move'], approve: ['version.publish'] },
  quality: { view: ['audit.read'], edit: ['standard.edit', 'automations.manage'], approve: ['version.review'] },
  delivery: { view: ['value.read'], edit: ['reception.manage', 'webhooks.manage', 'middleware.manage'] },
  team: { edit: ['members.manage'] },
  billing: { edit: ['billing'] },
}

export type Grants = Record<Area, readonly Level[]>
export const levelsOf = (area: Area): Level[] => LEVELS.filter((l) => ABILITIES[area][l])

/** Seeing the projects you are in is the floor of every role. */
export const LOCKED: { area: Area; level: Level } = { area: 'projects', level: 'view' }

const grants = (g: Partial<Record<Area, Level[]>>): Grants => normalize(Object.fromEntries(AREAS.map((a) => [a, g[a] ?? []])) as unknown as Grants)

/** Editing or approving also needs seeing; the locked floor is always there. */
export function normalize(g: Grants): Grants {
  const out = {} as Record<Area, Level[]>
  for (const a of AREAS) {
    const ls = new Set((g[a] ?? []).filter((l) => ABILITIES[a][l]))
    if (a === LOCKED.area) ls.add(LOCKED.level)
    if ((ls.has('edit') || ls.has('approve')) && ABILITIES[a].view) ls.add('view')
    out[a] = LEVELS.filter((l) => ls.has(l))
  }
  return out
}

export function setLevel(g: Grants, area: Area, level: Level, on: boolean): Grants {
  if (area === LOCKED.area && level === LOCKED.level) return g
  // Turning seeing off takes editing and approving with it.
  const next = on ? [...g[area], level] : g[area].filter((l) => l !== level && !(level === 'view'))
  return normalize({ ...g, [area]: next })
}

export function actionsOf(g: Grants): Action[] {
  const out = new Set<Action>()
  for (const a of AREAS) for (const l of g[a]) for (const x of ABILITIES[a][l] ?? []) out.add(x)
  return [...out]
}

/** The workspace actions back to areas and levels (for roles the server sends). */
export function grantsOf(actions: readonly Action[]): Grants {
  const has = new Set(actions)
  return normalize(Object.fromEntries(AREAS.map((a) => [a, levelsOf(a).filter((l) => (ABILITIES[a][l] ?? []).every((x) => has.has(x)))])) as unknown as Grants)
}

/** Least seat role whose limits hold every ability, cheapest first. */
const LADDER: Role[] = ['guest', 'viewer', 'reviewer', 'editor', 'admin', 'owner']
export function seatRole(g: Grants): Role {
  const need = actionsOf(g)
  return LADDER.find((r) => need.every((a) => GRANTABLE[r].includes(a))) ?? 'owner'
}
export const takesSeat = (g: Grants): boolean => PAID_ROLES.includes(seatRole(g))

export type Risk = 'billing' | 'deletion'
/** Abilities worth a second look: money, and removing people or replacing files. */
export function risks(g: Grants): Risk[] {
  const out: Risk[] = []
  if (g.billing.includes('edit')) out.push('billing')
  if (g.team.includes('edit') || g.files.includes('edit')) out.push('deletion')
  return out
}
/** Risks the new grants add over the old ones. */
export const newRisks = (before: Grants, after: Grants): Risk[] => risks(after).filter((r) => !risks(before).includes(r))

// ─── Roles: the owner, six templates, and the company's own ──────────────────

export type TemplateId = 'bim_manager' | 'coordinator' | 'modeller' | 'reviewer' | 'client' | 'subcontractor'
export interface TeamRole { id: string; name: string; template?: TemplateId; grants: Grants; owner?: boolean }

export const OWNER_ROLE: TeamRole = { id: 'owner', name: 'Owner', owner: true, grants: grants({ projects: ['view', 'edit'], files: ['view', 'edit', 'approve'], quality: ['view', 'edit', 'approve'], delivery: ['view', 'edit'], team: ['edit'], billing: ['edit'] }) }

export const TEMPLATES: TeamRole[] = [
  { id: 'bim_manager', template: 'bim_manager', name: 'BIM manager', grants: grants({ projects: ['view', 'edit'], files: ['view', 'edit', 'approve'], quality: ['view', 'edit', 'approve'], delivery: ['view', 'edit'], team: ['edit'] }) },
  { id: 'coordinator', template: 'coordinator', name: 'BIM coordinator', grants: grants({ projects: ['view', 'edit'], files: ['view', 'edit', 'approve'], quality: ['view', 'approve'], delivery: ['view', 'edit'] }) },
  { id: 'modeller', template: 'modeller', name: 'Modeller', grants: grants({ projects: ['view', 'edit'], files: ['view', 'edit'], quality: ['view'] }) },
  { id: 'reviewer', template: 'reviewer', name: 'Reviewer', grants: grants({ projects: ['view', 'edit'], files: ['view'], quality: ['view', 'approve'] }) },
  { id: 'client', template: 'client', name: 'Client', grants: grants({ projects: ['view'], files: ['view'], quality: ['view'], delivery: ['view'] }) },
  { id: 'subcontractor', template: 'subcontractor', name: 'Subcontractor', grants: grants({ projects: ['view', 'edit'], files: ['view'] }) },
]

export interface Ability { area: Area; level: Level }
/** "This person will be able to…": every ability, split into held and not held. */
export function summary(g: Grants): { can: Ability[]; cannot: Ability[] } {
  const can: Ability[] = [], cannot: Ability[] = []
  for (const area of AREAS) for (const level of levelsOf(area)) (g[area].includes(level) ? can : cannot).push({ area, level })
  return { can, cannot }
}

/** The level shown in a "who can do what" cell: the highest one held. */
export function topLevel(g: Grants, area: Area): Level | null {
  return [...g[area]].sort((x, y) => LEVELS.indexOf(y) - LEVELS.indexOf(x))[0] ?? null
}

export function customRole(name: string, from: Grants, taken: readonly string[]): TeamRole {
  const base = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'role'
  let id = `custom-${base}`, n = 2
  while (taken.includes(id)) id = `custom-${base}-${n++}`
  return { id, name: name.trim(), grants: normalize(from) }
}

// ─── People ───────────────────────────────────────────────────────────────────

export const NO_ACCESS = 'none'
export interface Person {
  id: string; name: string; email: string; roleId: string; lastActive: string | null
  /** Project → another role there, or NO_ACCESS. Missing projects use the main role. */
  overrides: Record<string, string>
}

export const roleById = (roles: readonly TeamRole[], id: string): TeamRole | undefined => roles.find((r) => r.id === id)

/** The role a person has in a project, or null when they cannot see it. */
export function roleIn(p: Person, project: string, roles: readonly TeamRole[]): TeamRole | null {
  const id = p.overrides[project] ?? p.roleId
  return id === NO_ACCESS ? null : roleById(roles, id) ?? null
}

/** Their seat is the most a role of theirs needs, across the main role and overrides. */
export function seatOf(p: Person, roles: readonly TeamRole[]): Role {
  const ids = [p.roleId, ...Object.values(p.overrides)].filter((id) => id !== NO_ACCESS)
  const seats = ids.map((id) => { const r = roleById(roles, id); return r?.owner ? 'owner' : r ? seatRole(r.grants) : 'guest' })
  return seats.reduce<Role>((m, s) => (ROLES.indexOf(s) < ROLES.indexOf(m) ? s : m), 'guest')
}
export const paidSeat = (p: Person, roles: readonly TeamRole[]): boolean => PAID_ROLES.includes(seatOf(p, roles))
export const seatsUsed = (people: readonly Person[], roles: readonly TeamRole[]): number => people.filter((p) => paidSeat(p, roles)).length

const isOwner = (p: Person) => p.roleId === OWNER_ROLE.id

export type Refusal = 'last_owner' | 'no_seat'
/**
 * Give several people one role. Refuses rather than leave the workspace
 * without an owner, or use more paid seats than there are.
 */
export function assign(people: readonly Person[], ids: readonly string[], roleId: string, roles: readonly TeamRole[], seats: number): { people: Person[]; refused?: Refusal } {
  const next = people.map((p) => (ids.includes(p.id) ? { ...p, roleId } : p))
  if (!next.some(isOwner)) return { people: [...people], refused: 'last_owner' }
  if (seatsUsed(next, roles) > Math.max(seats, seatsUsed(people, roles))) return { people: [...people], refused: 'no_seat' }
  return { people: next }
}

export function remove(people: readonly Person[], ids: readonly string[]): { people: Person[]; refused?: Refusal } {
  const next = people.filter((p) => !ids.includes(p.id))
  if (!next.some(isOwner)) return { people: [...people], refused: 'last_owner' }
  return { people: next }
}

export function override(p: Person, project: string, roleId: string | null): Person {
  const overrides = { ...p.overrides }
  if (roleId === null || roleId === p.roleId) delete overrides[project]
  else overrides[project] = roleId
  return { ...p, overrides }
}

/** The projects someone can open at all; null means every project. */
export function visibleProjects(p: Person, projects: readonly string[]): string[] | null {
  const hidden = projects.filter((x) => p.overrides[x] === NO_ACCESS)
  return hidden.length ? projects.filter((x) => !hidden.includes(x)) : null
}
