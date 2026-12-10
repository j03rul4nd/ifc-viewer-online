import { describe, expect, it } from 'vitest'
import { ACTIONS, DEFAULTS } from '../../roles'
import {
  ABILITIES, AREAS, NO_ACCESS, OWNER_ROLE, TEMPLATES, actionsOf, assign, customRole, grantsOf, newRisks, normalize, override,
  paidSeat, remove, risks, roleIn, seatOf, seatRole, setLevel, summary, takesSeat, topLevel, visibleProjects, type Person,
} from './access'

const ROLES = [OWNER_ROLE, ...TEMPLATES]
const t = (id: string) => TEMPLATES.find((r) => r.id === id)!
const person = (id: string, roleId: string, overrides: Record<string, string> = {}): Person => ({ id, name: id, email: `${id}@x.example`, roleId, lastActive: null, overrides })

describe('team access model', () => {
  it('every workspace action belongs to exactly one area level', () => {
    const all = AREAS.flatMap((a) => Object.values(ABILITIES[a]).flat())
    expect([...new Set(all)].sort()).toEqual([...ACTIONS].sort())
    expect(all.filter((a) => a !== 'read').length).toBe(new Set(all.filter((a) => a !== 'read')).size)
  })

  it('templates take the seat their abilities need', () => {
    expect(Object.fromEntries(TEMPLATES.map((r) => [r.id, seatRole(r.grants)]))).toEqual({
      bim_manager: 'admin', coordinator: 'editor', modeller: 'editor', reviewer: 'reviewer', client: 'viewer', subcontractor: 'reviewer',
    })
    expect(TEMPLATES.filter((r) => takesSeat(r.grants)).map((r) => r.id)).toEqual(['bim_manager', 'coordinator', 'modeller'])
    expect(seatRole(OWNER_ROLE.grants)).toBe('owner')
  })

  it('editing needs seeing, the floor is locked, and seeing off takes the rest', () => {
    const g = normalize({ projects: [], files: ['approve'], quality: [], delivery: [], team: ['view'], billing: [] })
    expect(g.projects).toEqual(['view'])
    expect(g.files).toEqual(['view', 'approve'])
    expect(g.team).toEqual([])
    expect(setLevel(g, 'projects', 'view', false)).toBe(g)
    expect(setLevel(g, 'files', 'view', false).files).toEqual([])
    expect(setLevel(g, 'files', 'edit', true).files).toEqual(['view', 'edit', 'approve'])
  })

  it('goes back and forth from workspace actions', () => {
    for (const r of TEMPLATES) expect(grantsOf(actionsOf(r.grants))).toEqual(r.grants)
    expect(grantsOf(DEFAULTS.reviewer).quality).toEqual(['view', 'approve'])
  })

  it('says what a role can and cannot do', () => {
    const s = summary(t('client').grants)
    expect(s.can).toContainEqual({ area: 'quality', level: 'view' })
    expect(s.cannot).toContainEqual({ area: 'files', level: 'edit' })
    expect(s.can.length + s.cannot.length).toBe(AREAS.flatMap((a) => Object.keys(ABILITIES[a])).length)
    expect(topLevel(t('coordinator').grants, 'files')).toBe('approve')
    expect(topLevel(t('client').grants, 'team')).toBeNull()
  })

  it('warns about money and deletion', () => {
    expect(risks(OWNER_ROLE.grants)).toEqual(['billing', 'deletion'])
    expect(risks(t('reviewer').grants)).toEqual([])
    expect(newRisks(t('reviewer').grants, setLevel(t('reviewer').grants, 'team', 'edit', true))).toEqual(['deletion'])
    expect(seatRole(setLevel(t('modeller').grants, 'billing', 'edit', true))).toBe('owner')
  })

  it('names custom roles without clashing', () => {
    const a = customRole('Site lead', t('modeller').grants, [])
    expect(a.id).toBe('custom-site-lead')
    expect(customRole('Site lead', a.grants, [a.id]).id).toBe('custom-site-lead-2')
  })
})

describe('people and guard rails', () => {
  const people = [person('a', 'owner'), person('b', 'modeller'), person('c', 'client'), person('d', 'reviewer')]

  it('always keeps an owner', () => {
    expect(assign(people, ['a'], 'modeller', ROLES, 9).refused).toBe('last_owner')
    expect(remove(people, ['a', 'b']).refused).toBe('last_owner')
    const two = assign(people, ['b'], 'owner', ROLES, 9).people
    expect(assign(two, ['a'], 'modeller', ROLES, 9).refused).toBeUndefined()
  })

  it('refuses a bulk change that needs more paid seats than there are', () => {
    expect(assign(people, ['c', 'd'], 'modeller', ROLES, 3).refused).toBe('no_seat')
    expect(assign(people, ['c', 'd'], 'modeller', ROLES, 4).people.filter((p) => p.roleId === 'modeller')).toHaveLength(3)
    expect(assign(people, ['c', 'd'], 'reviewer', ROLES, 2).refused).toBeUndefined()
  })

  it('per-project overrides change the role there, hide projects, and count for the seat', () => {
    const c = override(override(people[2], 'P1', 'modeller'), 'P2', NO_ACCESS)
    expect(roleIn(c, 'P1', ROLES)?.id).toBe('modeller')
    expect(roleIn(c, 'P2', ROLES)).toBeNull()
    expect(roleIn(c, 'P3', ROLES)?.id).toBe('client')
    expect(visibleProjects(c, ['P1', 'P2', 'P3'])).toEqual(['P1', 'P3'])
    expect(visibleProjects(people[2], ['P1'])).toBeNull()
    expect(seatOf(c, ROLES)).toBe('editor')
    expect(paidSeat(people[2], ROLES)).toBe(false)
    expect(override(c, 'P1', 'client').overrides).toEqual({ P2: NO_ACCESS })
  })
})
